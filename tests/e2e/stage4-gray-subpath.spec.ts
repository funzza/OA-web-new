import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import { ensureStage3Session, hasRealCredentials, STAGE3_SKIP_REASON } from './helpers/authSession'
import { attachPageProbe } from './helpers/pageProbe'

/**
 * T-0061：/next/ 灰度子路径生产包（pnpm build:gray 产物）双模态 E2E 验收
 * 依据：docs/tasks/T-0061.md §3.2、docs/decisions.md（D8 / D12 / D15 / D19 / D25）
 *
 * 用例一（离线 mock，始终执行，零后端依赖）：
 *   经本地 scripts/preview-gray-next.mjs（5175）访问 /next/，硬断言 JS/CSS 全部以
 *   /next/assets/ 开头且 HTTP 200（零 404、零 pageerror）；mock 登录后核验
 *   _SW_PRODUCTION_token 信封结构兼容旧前端（D8）；侧栏跳转业务页并整页刷新恢复会话；
 *   退出登录后仅清除 _SW_PRODUCTION_ 登录键、保留记住账号与同域外键（D15）。
 * 用例二（真机联调，未配凭据或 E2E_FORCE_OFFLINE='1' 时安全跳过）：
 *   复用 authSession 共享会话态（严禁调用 /sm/logout 以免全量套件 token 失效），
 *   经 /oa 反代直连 14930 隔离栈拉取真实菜单、首页待办与业务列表，全程零 pageerror、
 *   零静态资源 404。
 */

/** 仓库根目录：本规格位于 tests/e2e/，需上溯两级 */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
/** 灰度预览端口：与开发服 5174 及 playwright webServer 互不冲突 */
const GRAY_PORT = Number.parseInt(process.env.GRAY_PREVIEW_PORT ?? '5175', 10)
const GRAY_ORIGIN = `http://localhost:${GRAY_PORT}`
const GRAY_BASE = `${GRAY_ORIGIN}/next/`
const DIST_INDEX = path.join(REPO_ROOT, 'dist', 'index.html')
const VITE_BIN = path.join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const HEALTH_URL = `${GRAY_ORIGIN}/__gray_health__`
/** localStorage 信封前缀（生产构建环境名，src/core/storage/index.ts buildStorePrefix 同口径） */
const STORAGE_PREFIX = '_SW_PRODUCTION_'

/** 灰度预览子进程（beforeAll 拉起、afterAll 干净关闭） */
let grayServer: ChildProcess | null = null

/** 确保 dist/ 为 /next/ 子路径灰度构建（产物缺失或非灰度时自动重建） */
function ensureGrayDist(): void {
  const isGrayBuild = (): boolean =>
    existsSync(DIST_INDEX) && readFileSync(DIST_INDEX, 'utf8').includes('/next/assets/')
  if (isGrayBuild()) return
  const result = spawnSync(process.execPath, [VITE_BIN, 'build', '--base=/next/'], {
    cwd: REPO_ROOT,
    stdio: 'inherit'
  })
  if (result.status !== 0) {
    throw new Error('vite build --base=/next/ 灰度产物构建失败（已熔断，严禁带病继续）')
  }
  if (!isGrayBuild()) {
    throw new Error('构建后 dist/index.html 仍未包含 /next/assets/ 灰度标记')
  }
}

/** 拉起本地灰度预览子进程（直 spawn node，无 shell 包装，保证 kill 可达） */
function startGrayPreview(): ChildProcess {
  const child = spawn(
    process.execPath,
    [path.join(REPO_ROOT, 'scripts', 'preview-gray-next.mjs')],
    {
      cwd: REPO_ROOT,
      env: { ...process.env, GRAY_PREVIEW_PORT: String(GRAY_PORT) },
      stdio: ['ignore', 'pipe', 'pipe']
    }
  )
  child.stdout?.on('data', (chunk: Buffer) => process.stdout.write(`[gray-preview] ${chunk}`))
  child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(`[gray-preview] ${chunk}`))
  return child
}

/** 轮询健康探针直至 200（含子进程异常退出的快速失败） */
async function waitForHealth(timeoutMs = 30000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  let lastError = '未知'
  while (Date.now() < deadline) {
    if (grayServer && grayServer.exitCode !== null) {
      throw new Error(
        `灰度预览子进程提前退出（exitCode=${grayServer.exitCode}），常见原因：端口 ${GRAY_PORT} 被占用`
      )
    }
    try {
      const res = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(3000) })
      if (res.ok) return
      lastError = `HTTP ${res.status}`
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`灰度预览 ${HEALTH_URL} 健康探针 ${timeoutMs}ms 内未就绪：${lastError}`)
}

/** 等待子进程退出（超时返回 false，交由调用方 SIGKILL 兜底） */
function waitChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeoutMs)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve(true)
    })
  })
}

/** 静态资源与页面错误收集器：所有同源 /next/ 响应必须 200；JS/CSS 必须以 /next/assets/ 开头 */
function trackStaticAssets(page: Page): {
  violations: string[]
  pageErrors: string[]
  /** 用 getter 暴露计数器：原始类型按值返回会拿到 0 快照，数组引用语义才需直接暴露 */
  readonly jsCssCount: number
} {
  const violations: string[] = []
  const pageErrors: string[] = []
  let jsCssCount = 0
  page.on('pageerror', (err) => pageErrors.push(err.message))
  page.on('requestfailed', (req) => {
    violations.push(`请求失败：${req.url()}（${req.failure()?.errorText ?? '未知原因'}）`)
  })
  page.on('response', (res) => {
    let urlObj: URL
    try {
      urlObj = new URL(res.url())
    } catch {
      return
    }
    // 按端口 + 路径判定，兼容 Chromium 将 localhost 解析为 IPv6 [::1] 的场景
    if (urlObj.port !== String(GRAY_PORT) || !urlObj.pathname.startsWith('/next/')) return
    const pathname = urlObj.pathname
    if (res.status() !== 200) {
      violations.push(`静态资源 HTTP ${res.status()}：${pathname}`)
      return
    }
    if (/\.(js|css)(\?|$)/i.test(pathname)) {
      jsCssCount += 1
      if (!pathname.startsWith('/next/assets/')) {
        violations.push(`JS/CSS 路径不合规（应以 /next/assets/ 开头）：${pathname}`)
      }
    }
  })
  return {
    violations,
    pageErrors,
    get jsCssCount() {
      return jsCssCount
    }
  }
}

/** 转义路由路径为正则源（大小写不敏感，对齐 router sensitive:false） */
function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 灰度域导航落定：URL 命中目标 hash 且文档标题落定（对齐 gotoStage3Route 口径，绝对灰度地址） */
async function gotoGrayRoute(page: Page, routePath: string, title: string): Promise<void> {
  const targetPattern = new RegExp(`#${escapeRegExp(routePath)}`, 'i')
  await page.goto(`${GRAY_BASE}#${routePath}`)
  const deadline = Date.now() + 25000
  while (Date.now() < deadline) {
    const url = page.url()
    if (/#\/auth\/noauth/.test(url)) {
      throw new Error(`导航 ${routePath} 被 D15 软拦截至 /auth/noauth（灰度子路径下权限判定异常）`)
    }
    if (/#\/auth\/login/.test(url)) {
      throw new Error(`导航 ${routePath} 会话失效被弹回登录页（系统性失败：共享登录态异常）`)
    }
    if (targetPattern.test(url) && (await page.title()).includes(title)) return
    await page.waitForTimeout(150)
  }
  throw new Error(`导航 ${routePath} 25s 内未落定（既未挂载也未触发拦截）`)
}

/** 拦截全部 /oa/ 接口的离线 mock（与 stage1-smoke.spec.ts 同口径，零后端依赖） */
async function mockOaRoutes(page: Page): Promise<void> {
  const json = (data: unknown) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 0, msg: 'success', data })
  })
  await page.route('**/oa/**', async (route) => {
    const url = route.request().url()
    if (url.includes('/sm/login')) {
      await route.fulfill(
        json({
          token: 'mock-e2e-token-123456',
          jwtToken: 'mock-e2e-jwt-abcdef',
          isTemporary: false,
          days: 0
        })
      )
    } else if (url.includes('/sm/user/getCurrUser')) {
      await route.fulfill(
        json({
          userId: 1001,
          loginCode: 'admin',
          userName: '测试工程师',
          entShortName: '宏发路桥',
          orgName: '工程一部'
        })
      )
    } else if (url.includes('/sm/menu/nav')) {
      await route.fulfill(
        json({
          menus: [
            { menuId: 1, menuName: '工作台首页', menuUrl: '#/index/mfindex', state: 1 },
            {
              menuId: 2,
              menuName: '人事流程',
              menuUrl: '#',
              state: 1,
              subMenus: [{ menuId: 21, menuName: '请假申请', menuUrl: '#/flow/holiday', state: 1 }]
            }
          ],
          permissions: ['flow:holiday:add']
        })
      )
    } else if (url.includes('/sm/user/availablePartTimeJobs')) {
      await route.fulfill(json([]))
    } else if (url.includes('/msg/getNewestMsg')) {
      await route.fulfill(json(null))
    } else if (url.includes('/msg/listUnreadMsg')) {
      await route.fulfill(json([]))
    } else if (url.includes('/sm/dict/getDictValByKeyCode')) {
      await route.fulfill(json([{ keyCode: 'infoBigCate', keyValue: 1, valueName: '行业动态' }]))
    } else if (url.includes('/busi/index/listInfoByBigCates')) {
      await route.fulfill(
        json([
          {
            bigCate: 1,
            bigCateName: '行业动态',
            infos: [
              {
                wfInstId: 9001,
                infoTitle: '交通强国建设试点纪实报道',
                important: 3,
                issueDate: '2026-10-29'
              }
            ]
          }
        ])
      )
    } else if (url.includes('/process/inst/pageWaitDealTask')) {
      await route.fulfill(json({ list: [], total: 0 }))
    } else if (url.includes('/process/inst/pageDealedTask')) {
      await route.fulfill(json({ list: [], total: 0 }))
    } else if (
      url.includes('/busi/index/listSchedule') ||
      url.includes('/busi/index/listContact')
    ) {
      await route.fulfill(json([]))
    } else if (url.includes('/busi/index/filedownList')) {
      await route.fulfill(
        json([{ datumId: 801, datumName: '施工安全手册2026版.pdf', modifyTime: '2026-10-29' }])
      )
    } else {
      await route.fulfill(json(null))
    }
  })
}

test.describe('阶段 4 /next/ 灰度子路径生产构建演练 (stage4-gray-subpath.spec.ts, D8/D12/D15)', () => {
  // 冷构建 vite build 可能超过默认 hook 超时，显式放宽本 hook 超时至 5 分钟；产物已就绪时跳过构建
  test.beforeAll(async () => {
    test.setTimeout(300000)
    ensureGrayDist()
    grayServer = startGrayPreview()
    await waitForHealth()
  })

  test.afterAll(async () => {
    const child = grayServer
    if (!child) return
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM')
      if (!(await waitChildExit(child, 5000))) {
        child.kill('SIGKILL')
        await waitChildExit(child, 2000)
      }
    }
    grayServer = null
  })

  test('离线 mock 全流程：/next/ 零 404 静态托管 → mock 登录 → D8 信封 → 业务页刷新恢复 → D15 安全登出', async ({
    page
  }) => {
    await mockOaRoutes(page)
    // 预置同域"外键"：异环境前缀键与无前缀键——D8/D15 登出仅清 _SW_PRODUCTION_ 登录态，严禁误伤同域其他键
    await page.addInitScript((prefix: string) => {
      window.localStorage.setItem(`${prefix}foreignToken`, 'foreign-token-value')
      window.localStorage.setItem('plain_foreign_key', 'plain-foreign-value')
    }, '_SW_DEVELOPMENT_')

    const tracker = trackStaticAssets(page)

    // 1. 灰度子路径入口：未登录自动重定向至登录页（/next/ SPA 回退生效）
    await page.goto(GRAY_BASE)
    await expect(page).toHaveURL(/.*#\/auth\/login/)
    await expect(page.locator('.login-card')).toBeVisible()

    // 2. mock 登录（勾选记住账号）并核验跳转工作台首页
    await page.locator('input[autocomplete="username"]').fill('admin')
    await page.locator('input[autocomplete="current-password"]').fill('123456')
    await page.locator('.el-checkbox').click()
    await page.locator('.submit-btn').click()
    await expect(page).toHaveURL(/.*#\/index\/mfindex/)

    // 3. D8：_SW_PRODUCTION_token 信封结构与旧前端 {value, expires, time} 严格一致
    const tokenRecord = await page.evaluate(
      (prefix) => window.localStorage.getItem(`${prefix}token`),
      STORAGE_PREFIX
    )
    expect(tokenRecord, '_SW_PRODUCTION_token 应已写入').toBeTruthy()
    const envelope = JSON.parse(tokenRecord as string) as {
      value?: unknown
      expires?: unknown
      time?: unknown
    }
    expect(envelope.value, '信封 value 应为登录令牌').toBe('mock-e2e-token-123456')
    expect(typeof envelope.expires, '信封 expires 应为毫秒数').toBe('number')
    expect(typeof envelope.time, '信封 time 应为写入时间戳').toBe('number')

    // 4. 侧栏动态菜单跳转真实业务页（/flow/holiday 已迁移，非占位页）
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await page.locator('.sidebar-sub-menu').click()
    await page.locator('.sidebar-menu-item', { hasText: '请假申请' }).click()
    await expect(page).toHaveURL(/.*#\/flow\/holiday/)
    await expect(page).toHaveTitle(/休假流程申请/)
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toHaveCount(0)

    // 5. 整页刷新恢复会话：仍在业务页且外壳/标题恢复（localStorage 会话态生效）
    await page.reload()
    await expect(page).toHaveURL(/.*#\/flow\/holiday/)
    await expect(page).toHaveTitle(/休假流程申请/)
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toHaveCount(0)

    // 6. 退出登录（mock /sm/logout），回登录页
    await page.locator('.user-trigger').click()
    await page.locator('.el-dropdown-menu .danger-item').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await expect(page).toHaveURL(/.*#\/auth\/login/)

    // 7. D15：仅清除 _SW_PRODUCTION_ 登录键；保留显式保留键与同域外键
    const postLogout = await page.evaluate((prefix) => {
      const read = (key: string) => window.localStorage.getItem(key)
      return {
        token: read(`${prefix}token`),
        userInfo: read(`${prefix}userInfo`),
        authMenus: read(`${prefix}authMenus`),
        rememberStatus: read(`${prefix}rememberStatus`),
        loginCode: read(`${prefix}loginCode`),
        foreignToken: read('_SW_DEVELOPMENT_foreignToken'),
        plainForeign: read('plain_foreign_key')
      }
    }, STORAGE_PREFIX)
    expect(postLogout.token, '登录令牌应被清除').toBeNull()
    expect(postLogout.userInfo, '用户信息应被清除').toBeNull()
    expect(postLogout.authMenus, '菜单权限应被清除').toBeNull()
    expect(postLogout.rememberStatus, '记住账号状态应保留').toContain('accepted')
    expect(postLogout.loginCode, '记住的账号应保留').toContain('admin')
    expect(postLogout.foreignToken, '同域异环境前缀外键应保留').toBe('foreign-token-value')
    expect(postLogout.plainForeign, '同域无前缀外键应保留').toBe('plain-foreign-value')

    // 8. 灰度静态托管健康度：零 404、零请求失败、零 pageerror，且 JS/CSS 全部经 /next/assets/ 下发
    expect(tracker.jsCssCount, '应实际加载到 JS/CSS 静态资源（防止断言空跑）').toBeGreaterThan(0)
    expect(tracker.violations, '静态资源违规（非 200 / 路径不合规 / 请求失败）').toEqual([])
    expect(tracker.pageErrors, '全程未捕获的页面错误').toEqual([])
  })

  test('真机联调：/next/ 灰度子路径经 /oa 反代直连 14930 隔离栈的真实菜单与业务列表', async ({
    page,
    request
  }) => {
    // D19：未配置凭据或离线模式时安全跳过，严禁伪造测试结果
    test.skip(
      !hasRealCredentials() || process.env.E2E_FORCE_OFFLINE === '1',
      `${STAGE3_SKIP_REASON}（或处于 E2E_FORCE_OFFLINE=1 离线模式）`
    )

    const probe = attachPageProbe(page)
    const tracker = trackStaticAssets(page)
    // 先登记接口等待再播种会话态并导航
    const navWait = probe.waitForApi('GET', '/sm/menu/nav')
    const waitDealWait = probe.waitForApi('GET', '/process/inst/pageWaitDealTask')
    await ensureStage3Session(page, request)

    // 1. 灰度子路径工作台首页：真实菜单与待办数据经 /oa 反代从 14930 拉取
    await page.goto(`${GRAY_ORIGIN}/next/#/index/mfindex`)
    await expect(page.locator('.home-hero-banner')).toBeVisible()
    await expect(page.locator('.app-sidebar')).toBeVisible()
    const navData = (await probe.expectApiOk(await navWait, '/sm/menu/nav')) as {
      menus?: { menuName?: string; state?: number }[]
    }
    const menus = (navData.menus ?? []).filter((m) => Number(m.state) === 1)
    expect(menus.length, '/sm/menu/nav 返回的启用菜单数').toBeGreaterThan(0)
    const firstMenuName = (menus[0].menuName ?? '').trim()
    expect(firstMenuName, '首个启用菜单名称').not.toBe('')
    await expect(page.locator('.sidebar-nav-menu')).toContainText(firstMenuName)
    await probe.expectApiOk(await waitDealWait, '/process/inst/pageWaitDealTask')

    // 2. 业务列表联调：流程中心新建流程与系统用户管理均真实挂载（全部接口由 expectClean 统一断言）
    await gotoGrayRoute(page, '/flow/new', '新建流程')
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await gotoGrayRoute(page, '/system/user', '系统用户')
    await expect(page.locator('.app-sidebar')).toBeVisible()

    // 3. 灰度子路径整页刷新：刷新后业务页与登录态恢复（子路径部署刷新不丢会话）
    await page.reload()
    await expect(page).toHaveURL(/#\/system\/user/)
    await expect(page).toHaveTitle(/系统用户/)
    await expect(page.locator('.app-sidebar')).toBeVisible()

    // 4. 全程健康度：零 pageerror、零 console.error、零 /oa 接口 HTTP≥400、业务 code 全为 0；
    //    灰度静态资源零 404、JS/CSS 全部经 /next/assets/ 下发。
    //    注意：本用例严禁调用 /sm/logout（登出仅由上方 mock 用例覆盖），以免全量套件共享 token 失效。
    await probe.expectClean({})
    expect(tracker.jsCssCount, '应实际加载到 JS/CSS 静态资源（防止断言空跑）').toBeGreaterThan(0)
    expect(tracker.violations, '灰度静态资源违规（非 200 / 路径不合规 / 请求失败）').toEqual([])
  })
})
