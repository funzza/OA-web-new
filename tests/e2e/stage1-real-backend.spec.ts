import { test, expect, type Locator, type Page, type Response } from '@playwright/test'

/** /sm/menu/nav 响应中本用例关心的菜单字段（对应 src/api/sys/types.ts 的 MenuNode） */
interface NavMenu {
  menuName?: string
  menuUrl?: string
  state?: number
  /** 真机实测：叶子节点的 subMenus 是空字符串 ""，并非 null 或 []，读取前必须用 Array.isArray 判定 */
  subMenus?: NavMenu[] | string | null
}

/** 首页 / 工作台别名路径：不属于"业务叶子菜单"（与 src/app/router.ts 首页路由对齐） */
const HOME_PATHS = new Set(['/', '/index', '/index/mfindex', '/dashboard', '/under-construction'])

/** D9 暂缓的合同管理子系统路径（总纲 D9：`localhost:5173` 相关对接与页面，本项目不迁移） */
const DEFERRED_CONTRACT_PATHS = ['/contractManageRouter', '/contractManageRouter/SubsystemRedirect']

/** 顶层未知探测路径：既不在菜单树、也不在 46 条免授权白名单中（D15 软拦截） */
const TOP_LEVEL_PROBE_PATH = '/__e2e_unmigrated_probe__'

/** 外壳兜底探测路径：挂在免授权白名单 /dashboard 分段前缀之下的未知深层路径（D15） */
const SHELL_FALLBACK_PROBE_PATH = '/dashboard/__e2e_unmigrated_probe__'

/** 菜单 menuUrl → 路由路径，规则与 src/layouts/composables/useNavTree.ts 的 normalizeMenuPath 一致 */
function toRoutePath(url?: string): string | null {
  const trimmed = (url ?? '').trim()
  if (!trimmed || trimmed === '#' || /^https?:\/\//.test(trimmed)) return null
  let clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  const queryIdx = clean.indexOf('?')
  if (queryIdx !== -1) clean = clean.slice(0, queryIdx)
  if (!clean.startsWith('/')) clean = `/${clean}`
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1)
  return clean
}

/** 仅保留 state === 1 的节点（与侧栏渲染口径一致） */
function enabledMenus(nodes: NavMenu[]): NavMenu[] {
  return nodes
    .filter((n) => Number(n.state) === 1)
    .map((n) => ({
      ...n,
      subMenus: enabledMenus(Array.isArray(n.subMenus) ? n.subMenus : [])
    }))
}

/** 是否命中 D9 暂缓的合同管理子系统路径（分段前缀，大小写不敏感） */
function isDeferredContractPath(path: string): boolean {
  const lower = path.toLowerCase()
  return DEFERRED_CONTRACT_PATHS.some((deferred) => {
    const normalized = deferred.toLowerCase()
    return lower === normalized || lower.startsWith(`${normalized}/`)
  })
}

/**
 * 深度优先查找第一个"非首页、非 D9 暂缓"的业务叶子菜单。
 * 阶段 3 已把全部非暂缓业务路由迁移完毕（T-0054 收口），故该叶子菜单必须进入真实业务页，
 * 不能再像阶段 1 那样断言落到"功能模块建设中"占位页。
 */
function findFirstBusinessLeaf(nodes: NavMenu[]): string | null {
  for (const node of nodes) {
    if (Array.isArray(node.subMenus) && node.subMenus.length > 0) {
      const found = findFirstBusinessLeaf(node.subMenus)
      if (found) return found
      continue
    }
    const path = toRoutePath(node.menuUrl)
    if (!path) continue
    const lower = path.toLowerCase()
    if (HOME_PATHS.has(lower) || lower.startsWith('/auth') || lower.startsWith('/notlogin')) {
      continue
    }
    if (isDeferredContractPath(path)) continue
    return path
  }
  return null
}

/** 登记一个接口响应等待；吞掉提前失败时的悬挂拒绝，真正的超时仍在 await 处抛出 */
function waitForApi(
  page: Page,
  method: string,
  pathSuffix: string,
  queryPart = ''
): Promise<Response> {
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
}

/** 判定以 HTTP 状态与后端 code 字段为准；失败信息只含接口名与数字，不输出响应体 */
async function expectApiOk(response: Response, label: string): Promise<unknown> {
  expect(response.status(), `${label} HTTP 状态`).toBe(200)
  const body = (await response.json()) as { code?: number; data?: unknown }
  expect(body.code, `${label} 后端 code`).toBe(0)
  return body.data
}

/** 填写敏感值：失败时抹掉异常信息里可能回显的明文（D19，凭据不得进入日志） */
async function fillSecret(locator: Locator, secret: string, what: string): Promise<void> {
  try {
    await locator.fill(secret)
  } catch {
    throw new Error(`填写${what}失败（已隐藏明文）`)
  }
}

/** 按文档顺序自外向内逐级展开侧栏子菜单，并点击目标叶子菜单（只读导航，不触发写操作） */
async function clickSidebarLeaf(page: Page, leafPath: string): Promise<void> {
  const leafSelector = `a.menu-link[href="#${leafPath}" i]`
  // has 的内层定位器相对外层元素求值，故此处只传相对选择器；按文档顺序先外层后内层逐级展开
  const ancestors = page
    .locator('.sidebar-nav-menu li.el-sub-menu')
    .filter({ has: page.locator(leafSelector) })
  const ancestorCount = await ancestors.count()
  for (let i = 0; i < ancestorCount; i++) {
    const subMenu = ancestors.nth(i)
    const opened = ((await subMenu.getAttribute('class')) ?? '').includes('is-opened')
    if (!opened) await subMenu.locator(':scope > .el-sub-menu__title').click()
  }
  const leafLink = page.locator('.sidebar-nav-menu').locator(leafSelector).first()
  await expect(leafLink).toBeVisible()
  // T-0056 真机实测加固：el-sub-menu 展开过渡动画期间叶子链接容器仍在位移，此时点击会因
  // 落点漂移误触子菜单标题（菜单被折叠、路由不跳转；快照见验收报告）。等待叶子链接纵坐标
  // 在两轮采样间不再变化（动画落定）后再点击；仅消除点击时序漂移，不改变任何断言强度。
  let previousY = Number.NaN
  for (let i = 0; i < 20; i++) {
    const box = await leafLink.boundingBox()
    const y = box ? Math.round(box.y) : -1
    if (y >= 0 && y === previousY) break
    previousY = y
    await page.waitForTimeout(100)
  }
  await leafLink.click()
}

/**
 * 清空登录页账号密码输入框（D19：严禁凭据进入日志、截图与磁盘快照）。
 *
 * Playwright 在 expect 断言失败瞬间就会把页面 aria 快照附加到错误对象上，随后写入
 * test-results 下的 error-context.md；该快照捕获于测试体与 afterEach 之前，无法用
 * 配置关闭，也无法靠 afterEach 收尾补救。因此必须在任一可能失败的断言之前清空。
 * 登录请求一旦上线路，请求参数即已定型，此时清空不影响本次登录。
 */
async function clearLoginSecretInputs(page: Page): Promise<void> {
  const loginInputs = page.locator(
    '.login-card input[autocomplete="username"], .login-card input[autocomplete="current-password"]'
  )
  const total = await loginInputs.count()
  for (let i = 0; i < total; i++) {
    await loginInputs
      .nth(i)
      .fill('')
      .catch(() => undefined)
  }
}

test.describe('阶段 1 本机后端联调测试 (stage1-real-backend.spec.ts, D19/D25)', () => {
  // 由 playwright.config.ts 从工程根目录 .env.local 加载；进程环境变量优先于文件
  const loginCode = process.env.E2E_LOGIN_CODE
  const loginPwd = process.env.E2E_LOGIN_PWD

  // 纵深防御：非匹配器类失败（超时、fillSecret 抛错等）不会在失败瞬间附带 aria 快照，
  // Playwright 改在夹具拆解时捕获整页快照写入 error-context.md 的 "Page snapshot" 段，
  // 该时机晚于 afterEach，故此处再清一次可覆盖该路径。
  test.afterEach(async ({ page }) => {
    await clearLoginSecretInputs(page)
  })

  test('真机联调：直连本地启动的非生产后端执行完整登录与数据渲染', async ({ page }) => {
    // 依据 D19：未配置测试账号时安全跳过，严禁伪造测试结果
    if (!loginCode || !loginPwd) {
      test.skip(
        true,
        '未配置 E2E_LOGIN_CODE / E2E_LOGIN_PWD（进程环境变量或工程根目录 .env.local），跳过真机联调测试（D19）'
      )
      return
    }

    // 全程收集未捕获页面错误，覆盖三档视口切换
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // 1. 访问登录页面
    await page.goto('/#/auth/login')
    await expect(page.locator('.login-card')).toBeVisible()

    // 2. 先登记接口等待，再注入测试凭据并提交登录
    const navWait = waitForApi(page, 'GET', '/sm/menu/nav')
    const dictWait = waitForApi(page, 'GET', '/sm/dict/getDictValByKeyCode', 'keyCode=infoBigCate')
    const infoWait = waitForApi(page, 'POST', '/busi/index/listInfoByBigCates')
    const waitDealWait = waitForApi(page, 'GET', '/process/inst/pageWaitDealTask')
    // 登记登录请求：凭据一旦上线路即可安全清空输入框（登录参数在请求发出时已定型）
    const loginRequestWait = page.waitForRequest(
      (req) => req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/sm/login'),
      { timeout: 15000 }
    )
    loginRequestWait.catch(() => undefined)

    await fillSecret(page.locator('input[autocomplete="username"]'), loginCode, '测试账号')
    await fillSecret(page.locator('input[autocomplete="current-password"]'), loginPwd, '测试密码')
    await page.locator('.submit-btn').click()

    // 2.1 凭据已随请求发出（或已确定不会发出），立即清空输入框：
    //     确保后续任一断言失败时 Playwright 附加的 aria 快照不回显账号密码明文（D19）
    await loginRequestWait.catch(() => undefined)
    await clearLoginSecretInputs(page)

    // 3. 验证真实登录跳转与工作台首页加载
    await expect(page).toHaveURL(/.*#\/index\/mfindex/, { timeout: 15000 })
    await expect(page.locator('.home-hero-banner')).toBeVisible()
    await expect(page.locator('.app-sidebar')).toBeVisible()

    // 4. 真实动态菜单：/sm/menu/nav 成功，且侧栏渲染出来自该响应的菜单项
    const navData = (await expectApiOk(await navWait, '/sm/menu/nav')) as { menus?: NavMenu[] }
    const menus = enabledMenus(navData?.menus ?? [])
    expect(menus.length, '/sm/menu/nav 返回的启用菜单数').toBeGreaterThan(0)
    const firstMenuName = (menus[0].menuName ?? '').trim()
    expect(firstMenuName, '首个启用菜单名称').not.toBe('')
    await expect(page.locator('.sidebar-nav-menu .menu-title').first()).toBeVisible()
    await expect(page.locator('.sidebar-nav-menu')).toContainText(firstMenuName)

    // 5. 真实首页数据：三个接口 HTTP 200 且 code = 0
    await expectApiOk(await dictWait, '/sm/dict/getDictValByKeyCode(infoBigCate)')
    await expectApiOk(await infoWait, '/busi/index/listInfoByBigCates')
    await expectApiOk(await waitDealWait, '/process/inst/pageWaitDealTask')

    // 6. 阶段 3 已全部迁移：点击第 1 个非暂缓业务叶子菜单，必须进入真实业务页
    const leafPath = findFirstBusinessLeaf(menus)
    expect(leafPath, '菜单树中应存在至少一个非暂缓的业务叶子菜单').not.toBeNull()
    const targetPath = leafPath ?? ''
    expect(targetPath, '业务叶子菜单路径应为合法字符串').not.toBe('')
    await clickSidebarLeaf(page, targetPath)
    await expect(page).toHaveURL(
      new RegExp(`#${targetPath}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    )
    // router.afterEach 在异步视图组件装载完成后才按 meta.title 覆写文档标题，
    // 借此等待真实业务页渲染完成，再断言未落入"功能模块建设中"兜底
    await expect(page).not.toHaveTitle(/OA协同平台$/)
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await expect(page.locator('.app-topbar')).toBeVisible()
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toHaveCount(0)
    await page.goto('/#/index/mfindex')
    await expect(page.locator('.home-hero-banner')).toBeVisible()

    // 7. 未知探测路径（一）：顶层路径既不在菜单树也不在 46 条免授权白名单，
    //    按 D15 软拦截应被重定向到 /auth/noauth，而非静默落入外壳兜底
    await page.goto(`/#${TOP_LEVEL_PROBE_PATH}`)
    await expect(page).toHaveURL(/.*#\/auth\/noauth/, { timeout: 15000 })
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()

    // 8. 未知探测路径（二）：挂在免授权白名单 /dashboard 分段前缀之下的未知深层路径，
    //    放行后无对应路由记录，应落入外壳内 NotFoundFallback → "功能模块建设中"
    await page.goto(`/#${SHELL_FALLBACK_PROBE_PATH}`)
    await expect(page).toHaveURL(new RegExp(`#${SHELL_FALLBACK_PROBE_PATH}`, 'i'), {
      timeout: 15000
    })
    await expect(page.locator('.app-sidebar')).toBeVisible()
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toBeVisible()
    await expect(page.locator('.route-path')).toContainText(SHELL_FALLBACK_PROBE_PATH)
    await page.goto('/#/index/mfindex')
    await expect(page.locator('.home-hero-banner')).toBeVisible()

    // 9. 三档视口：布局正常，期间无未捕获页面错误
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.portal-dashboard-grid')).toBeVisible()

    await page.setViewportSize({ width: 820, height: 1180 })
    await expect(page.locator('.app-topbar')).toBeVisible()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.quick-access-grid')).toBeVisible()

    // 10. 退出登录
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.user-trigger').click()
    await page.locator('.el-dropdown-menu .danger-item').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await expect(page).toHaveURL(/.*#\/auth\/login/)

    expect(pageErrors, '联调全程未捕获的页面错误').toEqual([])
  })
})
