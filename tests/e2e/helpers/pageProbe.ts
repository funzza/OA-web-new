/**
 * T-0056 阶段 3 真机 E2E 统一页面探针
 * 依据：docs/tasks/T-0056.md §2.2.1
 *
 * 职责：挂载监听器自动捕获 pageerror、console.error、/oa/** 接口 HTTP ≥ 400
 * 及后端业务 code 分布，并提供路由导航落定判定与健康度断言。
 * 所有记录只含接口名与状态数字，严禁保存响应体（防员工敏感信息外泄）。
 */

import { expect, type Locator, type Page, type Response } from '@playwright/test'

/** 路由导航落定结局 */
export type RouteOutcome = 'mounted' | 'noauth' | 'login-redirect'

/** 后端业务 code 记录（endpoint 为路径名，不含 query） */
export interface ApiCodeRecord {
  endpoint: string
  code: number
}

/** HTTP ≥ 400 记录 */
export interface HttpFailureRecord {
  endpoint: string
  status: number
}

/** 未捕获页面错误记录 */
export interface PageErrorRecord {
  message: string
  stack: string
}

/** expectClean 放行选项（每处放行必须在调用处注释原因，并在验收报告登记） */
export interface ExpectCleanOptions {
  /** 允许出现的后端业务 code（默认仅 0；权限拦截 2 需显式放行） */
  allowCodes?: number[]
  /** 允许非零 code 的接口路径后缀（后端既有缺陷场景） */
  allowedNonZeroEndpoints?: string[]
  /** 允许的 console.error 正则（第三方库既有噪音） */
  ignoreConsolePatterns?: string[]
  /**
   * 允许的未捕获页面错误正则（仅限本机环境缺失外部依赖等已文档化场景，
   * 如 /management 外部 PHP 代理本机无服务；每处必须注释原因并在报告登记）
   */
  ignorePageErrorPatterns?: string[]
  /**
   * 允许的 HTTP ≥ 400 端点路径后缀（同上，仅限已文档化环境场景，
   * 如 /management_*.php 外部代理经 Vite 代理转发至隔离后端返回 404）
   */
  allowedHttpFailureEndpoints?: string[]
}

/** 路由导航选项 */
export interface GotoRouteOptions {
  /** 目标页文档标题特征（router.afterEach 按 meta.title 覆写后判定挂载完成） */
  title?: string
  /** 目标路由是否位于 AppShell 外壳内（/404 等壳外路由传 false） */
  shell?: boolean
}

export interface PageProbe {
  readonly pageErrors: PageErrorRecord[]
  readonly consoleErrors: string[]
  readonly httpFailures: HttpFailureRecord[]
  readonly apiCodes: ApiCodeRecord[]
  /** 登记一个接口响应等待（吞掉提前失败时的悬挂拒绝） */
  waitForApi(method: string, pathSuffix: string, queryPart?: string): Promise<Response>
  /** 断言接口 HTTP 200 且后端 code === 0，返回 data；失败信息只含接口名与数字 */
  expectApiOk(response: Response, label: string): Promise<unknown>
  /** 健康度断言：零 pageerror、零 console.error、零 HTTP≥400、业务 code 全部落在放行清单 */
  expectClean(options?: ExpectCleanOptions): Promise<void>
}

/** 取 URL 路径名（去掉 query，防敏感参数进入记录） */
function endpointOf(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}

/** 转义路由路径为正则源（大小写不敏感匹配，对齐 router sensitive:false） */
function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 外壳兜底占位页标题（NotFoundFallback → UnderConstructionView） */
export function fallbackHeading(page: Page): Locator {
  return page.getByRole('heading', { name: '功能模块建设中' })
}

/**
 * 挂载页面探针：自动收集未捕获错误、console.error、/oa 接口失败与业务 code。
 * 必须在导航之前调用，保证覆盖整个页面生命周期。
 */
export function attachPageProbe(page: Page): PageProbe {
  const pageErrors: PageErrorRecord[] = []
  const consoleErrors: string[] = []
  const httpFailures: HttpFailureRecord[] = []
  const apiCodes: ApiCodeRecord[] = []
  const pendingParses: Promise<void>[] = []

  page.on('pageerror', (err) => {
    pageErrors.push({ message: err.message, stack: err.stack ?? '' })
  })

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })

  page.on('response', (res) => {
    const url = res.url()
    if (!url.includes('/oa/')) return
    const endpoint = endpointOf(url)
    if (res.status() >= 400) {
      httpFailures.push({ endpoint, status: res.status() })
    }
    // 响应体解析加上限：个别长连接/流式响应体可能长时间不完成，
    // 无上限的 await 会把 expectClean 的 flush 挂起直至测试超时（真机实测）
    const parseTask = (async () => {
      const timeout = new Promise<void>((resolve) => setTimeout(resolve, 3000))
      const parse = (async () => {
        try {
          const contentType = res.headers()['content-type'] ?? ''
          if (!contentType.includes('json')) return
          const body = (await res.json()) as { code?: unknown }
          if (body && typeof body === 'object' && typeof body.code === 'number') {
            apiCodes.push({ endpoint, code: body.code })
          }
        } catch {
          // 非 JSON 或流式响应：忽略
        }
      })()
      await Promise.race([parse, timeout])
    })()
    pendingParses.push(parseTask)
  })

  async function flush(): Promise<void> {
    await Promise.all(pendingParses)
  }

  return {
    pageErrors,
    consoleErrors,
    httpFailures,
    apiCodes,

    waitForApi(method: string, pathSuffix: string, queryPart = ''): Promise<Response> {
      const pending = page.waitForResponse(
        (res) => {
          const url = new URL(res.url())
          return (
            res.request().method() === method &&
            url.pathname.endsWith(pathSuffix) &&
            (!queryPart || url.search.includes(queryPart))
          )
        },
        { timeout: 20000 }
      )
      pending.catch(() => undefined)
      return pending
    },

    async expectApiOk(response: Response, label: string): Promise<unknown> {
      expect(response.status(), `${label} HTTP 状态`).toBe(200)
      const body = (await response.json()) as { code?: number; data?: unknown }
      expect(body.code, `${label} 后端 code`).toBe(0)
      return body.data
    },

    async expectClean(options?: ExpectCleanOptions): Promise<void> {
      await flush()
      const allowCodes = options?.allowCodes ?? [0]
      const allowedEndpoints = options?.allowedNonZeroEndpoints ?? []
      const ignorePatterns = (options?.ignoreConsolePatterns ?? []).map((p) => new RegExp(p))
      const ignorePageErrors = (options?.ignorePageErrorPatterns ?? []).map((p) => new RegExp(p))
      const allowedHttpFailures = options?.allowedHttpFailureEndpoints ?? []
      const httpViolations = httpFailures.filter(
        (record) => !allowedHttpFailures.some((suffix) => record.endpoint.endsWith(suffix))
      )
      const codeViolations = apiCodes.filter(
        (r) =>
          !allowCodes.includes(r.code) &&
          !allowedEndpoints.some((suffix) => r.endpoint.endsWith(suffix))
      )
      const consoleViolations = consoleErrors.filter(
        (text) => !ignorePatterns.some((pattern) => pattern.test(text))
      )
      const pageErrorViolations = pageErrors.filter(
        (record) => !ignorePageErrors.some((pattern) => pattern.test(record.message))
      )
      expect(pageErrorViolations, '全程未捕获的页面错误（pageerror）').toEqual([])
      expect(httpViolations, '/oa 接口 HTTP ≥ 400 失败').toEqual([])
      expect(consoleViolations, 'console.error 输出').toEqual([])
      expect(codeViolations, '后端业务 code 非预期（端点/code）').toEqual([])
    }
  }
}

/**
 * 导航到目标路由并判定落定结局：
 * - mounted：外壳渲染且（可选）标题落定 → 进入真实业务页；
 * - noauth：被 D15 软拦截/后端 code=2 拦截至 /auth/noauth（权限受限，如实记录）；
 * - login-redirect：会话失效被弹回登录页（系统性失败，立即抛出）。
 */
export async function gotoStage3Route(
  page: Page,
  routePath: string,
  options?: GotoRouteOptions
): Promise<Exclude<RouteOutcome, 'login-redirect'>> {
  const useShell = options?.shell !== false
  const targetPattern = new RegExp(`#${escapeRegExp(routePath)}`, 'i')
  await page.goto(`/#${routePath}`)

  const deadline = Date.now() + 25000
  let outcome: RouteOutcome | null = null
  while (!outcome && Date.now() < deadline) {
    const url = page.url()
    if (/#\/auth\/noauth/.test(url)) {
      outcome = 'noauth'
      break
    }
    if (/#\/auth\/login/.test(url)) {
      throw new Error(
        `导航 ${routePath} 时会话失效被弹回登录页（系统性失败：请检查共享登录态，停止继续跑后续用例）`
      )
    }
    const onTarget = targetPattern.test(url)
    let settled = false
    if (onTarget) {
      if (options?.title) {
        settled = (await page.title()).includes(options.title)
      } else if (useShell) {
        settled = (await page.locator('.app-sidebar').count()) > 0
      } else {
        settled = true
      }
    }
    if (onTarget && settled) {
      outcome = 'mounted'
      break
    }
    await page.waitForTimeout(150)
  }

  if (!outcome) {
    throw new Error(`导航 ${routePath} 25s 内未落定（既未挂载也未触发权限拦截）`)
  }

  // 挂载后短暂稳定观察：覆盖页面数据接口返回 code=2 触发拦截器跳 noauth 的异步路径
  if (outcome === 'mounted') {
    await page.waitForTimeout(600)
    const url = page.url()
    if (/#\/auth\/noauth/.test(url)) return 'noauth'
    if (/#\/auth\/login/.test(url)) {
      throw new Error(`导航 ${routePath} 挂载后会话失效被弹回登录页（系统性失败）`)
    }
  }
  return outcome
}
