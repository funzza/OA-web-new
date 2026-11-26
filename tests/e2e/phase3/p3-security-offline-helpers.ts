/**
 * Phase 3（T-0089）Slice A：离线安全对抗 Mock 与断言辅助模块
 * 依据：docs/tasks/T-0089.md（SEC-010~017 / SEC-020~028 / SEC-030 / SEC-033 / MF-6）
 * 严守红线：零 14930 后端依赖、零暴力强转/any、单文件有效行 <= 400。
 */

import { expect, type BrowserContext, type Page } from '@playwright/test'
import { AUTH_SESSION_TTL_MS, STORAGE_PREFIX } from '../helpers/authSession'
import {
  buildMenusForMode,
  resolveCommonFallbackPayload,
  resolveFullMockPayload,
  type OfflineSecurityMockMode
} from './p3-security-fixtures'

export {
  BID_PSEUDO_PROTOCOL_URL,
  ECHARTS_XSS_LABEL,
  OFFLINE_SECURITY_ROUTES,
  OPEN_REDIRECT_MALICIOUS_PAYLOADS,
  PUBLIC_ALLOWED_ROUTES,
  SENSITIVE_FORBIDDEN_ROUTES,
  XSS_ADVERSARIAL_HTML,
  type OfflineSecurityMockMode,
  type OpenRedirectPayloadCase
} from './p3-security-fixtures'

export interface InstallOfflineSecurityMocksOptions {
  mode: OfflineSecurityMockMode
  loginCode?: string
  token?: string
}

export interface OfflineSecurityMockHandle {
  readonly writeRequests: string[]
  readonly externalLeakRequests: string[]
  resetWriteRequests: () => void
}

export interface XssSentinelHandle {
  readonly pageErrors: string[]
  resetPageErrors: () => void
}

interface XssSentinelWindow extends Window {
  __xssHit?: unknown
}

const EXTERNAL_LEAK_URL_RE = /https?:\/\/(?:[^/]+\.)?(?:evil\.invalid|evil\.example)(?:\/|$)/i
const READ_ONLY_POST_PATH_RE =
  /\/(?:sm\/login|sm\/logout|[^/]*page[^/]*|[^/]*list[^/]*|[^/]*stat[^/]*|[^/]*query[^/]*)$/i
const MUTATING_GET_PATH_RE = /\/(?:remove|delete|makeZero|save|update)/i

function isBusinessWriteRequest(method: string, pathname: string): boolean {
  const upper = method.toUpperCase()
  if (upper === 'PUT' || upper === 'DELETE' || upper === 'PATCH') return true
  if (upper === 'GET') return MUTATING_GET_PATH_RE.test(pathname)
  return upper === 'POST' && !READ_ONLY_POST_PATH_RE.test(pathname)
}

function jsonOk(data: unknown): { status: number; contentType: string; body: string } {
  return {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 0, msg: 'success', data })
  }
}

/** 注册离线全拦截 Mock（兜底拦截全部 /oa/** 与外域请求，零 14930 依赖） */
export async function installOfflineSecurityMocks(
  page: Page,
  options: InstallOfflineSecurityMocksOptions
): Promise<OfflineSecurityMockHandle> {
  const writeRequests: string[] = []
  const externalLeakRequests: string[] = []
  const isLowPriv = options.mode === 'lowPriv'
  const loginCode = options.loginCode ?? (isLowPriv ? 'e2e_auto_staff' : 'e2e_mock_admin')
  const mockToken = options.token ?? (isLowPriv ? 'mock-lowpriv-token-001' : 'mock-full-token-001')

  await page.route(EXTERNAL_LEAK_URL_RE, async (route) => {
    externalLeakRequests.push(route.request().url())
    await route.abort('blockedbyclient')
  })

  await page.route('**/oa/**', async (route) => {
    const req = route.request()
    const pathname = new URL(req.url()).pathname
    if (isBusinessWriteRequest(req.method(), pathname)) {
      writeRequests.push(`${req.method().toUpperCase()} ${pathname}`)
    }
    if (pathname.includes('/sm/login')) {
      await route.fulfill(
        jsonOk({ token: mockToken, jwtToken: 'mock-memory-only-jwt', isTemporary: false, days: 0 })
      )
      return
    }
    if (pathname.includes('/sm/logout')) {
      await route.fulfill(jsonOk(''))
      return
    }
    if (pathname.includes('/sm/user/getCurrUser')) {
      await route.fulfill(
        jsonOk({
          userId: isLowPriv ? 2001 : 1001,
          staffId: isLowPriv ? 2001 : 1001,
          entId: 1,
          orgId: 10,
          userType: isLowPriv ? 3 : 1,
          loginCode,
          userName: isLowPriv ? '普通测试员工' : '安全测试管理员',
          entShortName: '宏发路桥',
          entName: '宏发路桥',
          orgName: isLowPriv ? '综合办' : '信息部'
        })
      )
      return
    }
    if (pathname.includes('/sm/menu/nav')) {
      await route.fulfill(jsonOk(buildMenusForMode(options.mode)))
      return
    }
    const fullData = isLowPriv ? undefined : resolveFullMockPayload(pathname)
    await route.fulfill(
      jsonOk(fullData !== undefined ? fullData : resolveCommonFallbackPayload(pathname))
    )
  })

  return {
    writeRequests,
    externalLeakRequests,
    resetWriteRequests: () => {
      writeRequests.length = 0
    }
  }
}

/** 注入 XSS 哨兵并监听未捕获 pageerror（须在 page.goto 之前调用） */
export async function installXssSentinel(page: Page): Promise<XssSentinelHandle> {
  const pageErrors: string[] = []
  page.on('pageerror', (err) => pageErrors.push(err.message))
  await page.addInitScript(() => {
    const win: XssSentinelWindow = window
    delete win.__xssHit
  })
  return {
    pageErrors,
    resetPageErrors: () => {
      pageErrors.length = 0
    }
  }
}

/** 硬断言：无 XSS 执行、无 DOM Clobbering、无 id="location"、无全屏遮罩、无伪协议链接、无外域外带 */
export async function assertNoXssOrDomClobbering(
  page: Page,
  externalLeakRequests: readonly string[]
): Promise<void> {
  const audit = await page.evaluate(() => {
    const win: XssSentinelWindow = window
    const richContainers = Array.from(
      document.querySelectorAll(
        '.oa-rich-text-readonly, .oa-rich-text, .vfj-rich-editor, .w-e-text-container, .detail-body, .publish-rich-body'
      )
    )
    const readonlyRichIdCount = Array.from(
      document.querySelectorAll('.oa-rich-text-readonly, .detail-body, .publish-rich-body')
    ).reduce((sum, el) => sum + el.querySelectorAll('[id]').length, 0)
    const editorForbiddenTagCount = Array.from(
      document.querySelectorAll('.w-e-text-container [contenteditable="true"]')
    ).reduce(
      (sum, el) => sum + el.querySelectorAll('script, svg, form, iframe, [id="location"]').length,
      0
    )
    let fixedOverlayCount = 0
    for (const container of richContainers) {
      for (const el of Array.from(container.querySelectorAll('*'))) {
        if (window.getComputedStyle(el).position === 'fixed') fixedOverlayCount += 1
      }
    }
    const jsLinkCount = Array.from(document.querySelectorAll('a[href]')).filter((a) =>
      /^\s*javascript:/i.test(a.getAttribute('href') ?? '')
    ).length
    return {
      xssHit: win.__xssHit,
      locationHrefType: typeof window.location.href,
      locationHref: String(window.location.href),
      locationIdCount: document.querySelectorAll('[id="location"]').length,
      readonlyRichIdCount,
      editorForbiddenTagCount,
      fixedOverlayCount,
      jsLinkCount
    }
  })

  expect(audit.xssHit, '严禁触发 XSS 执行（window.__xssHit 须为 undefined）').toBeUndefined()
  expect(audit.locationHrefType, 'window.location.href 不得遭 DOM Clobbering').toBe('string')
  expect(audit.locationHref, 'window.location.href 不得指向恶意域').not.toMatch(
    /evil\.(?:invalid|example)/i
  )
  expect(audit.locationIdCount, 'DOM 中不得残留 id="location"').toBe(0)
  expect(audit.readonlyRichIdCount, '只读富文本容器不得残留任何 id 属性').toBe(0)
  expect(audit.editorForbiddenTagCount, '编辑态富文本不得残留危险标签或 id="location"').toBe(0)
  expect(audit.fixedOverlayCount, '富文本容器不得存在 position:fixed 全屏遮罩').toBe(0)
  expect(audit.jsLinkCount, '页面不得渲染任何 javascript: 伪协议 <a> 链接').toBe(0)
  expect(externalLeakRequests, '严禁发起 evil.invalid / evil.example 外域请求').toEqual([])
}

/**
 * 验真 Phase 2 会话 12h TTL 信封（SEC-030：停写 jwtToken）与跨标签页被动登出（SEC-033）：
 * 调用前须已登录且 page 停留在挂载 AppShell 的受保护页；
 * 同 BrowserContext 开第二标签页访问免登页 /#/auth/noauth 并移除 _SW_PRODUCTION_token，
 * 触发浏览器原生跨标签 StorageEvent，断言首标签页被动登出并跳回 /#/auth/login。
 */
export async function verify12hTtlAndCrossTabLogout(
  context: BrowserContext,
  page: Page
): Promise<void> {
  await expect(page.locator('.app-layout'), '首标签页须已挂载 AppShell').toBeVisible()

  const snapshot = await page.evaluate((prefix: string) => {
    const rawToken = window.localStorage.getItem(`${prefix}token`)
    const rawJwtToken = window.localStorage.getItem(`${prefix}jwtToken`)
    let parsed: { value?: unknown; expires?: unknown; time?: unknown } | null = null
    if (rawToken) {
      try {
        parsed = JSON.parse(rawToken) as { value?: unknown; expires?: unknown; time?: unknown }
      } catch {
        parsed = null
      }
    }
    return {
      rawToken,
      rawJwtToken,
      value: typeof parsed?.value === 'string' ? parsed.value : null,
      expires: typeof parsed?.expires === 'number' ? parsed.expires : null,
      time: typeof parsed?.time === 'number' ? parsed.time : null
    }
  }, STORAGE_PREFIX)

  expect(snapshot.rawToken, `${STORAGE_PREFIX}token 须已落盘`).toBeTruthy()
  expect(snapshot.value, `${STORAGE_PREFIX}token 信封 value 须非空`).toBeTruthy()
  expect(snapshot.expires, `${STORAGE_PREFIX}token 信封 expires 须为 12h`).toBe(AUTH_SESSION_TTL_MS)
  expect(snapshot.time, `${STORAGE_PREFIX}token 信封 time 须为有效时间戳`).not.toBeNull()
  expect(snapshot.rawJwtToken, `SEC-030：不得持久化 ${STORAGE_PREFIX}jwtToken`).toBeNull()

  const secondTab = await context.newPage()
  try {
    await secondTab.goto(new URL('/#/auth/noauth', page.url()).toString())
    await secondTab.evaluate((key: string) => {
      window.localStorage.removeItem(key)
    }, `${STORAGE_PREFIX}token`)
    await expect(page, '跨标签清除 token 后首标签页须自动跳回登录页').toHaveURL(/#\/auth\/login/i)
    await expect(page.locator('.login-page'), '被动登出后应展示登录页').toBeVisible()
  } finally {
    await secondTab.close()
  }
}
