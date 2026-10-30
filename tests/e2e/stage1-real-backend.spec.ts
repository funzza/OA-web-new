import { test, expect, type Locator, type Page, type Response } from '@playwright/test'

/** /sm/menu/nav 响应中本用例关心的菜单字段（对应 src/api/sys/types.ts 的 MenuNode） */
interface NavMenu {
  menuName?: string
  menuUrl?: string
  state?: number
  /** 真机实测：叶子节点的 subMenus 是空字符串 ""，并非 null 或 []，读取前必须用 Array.isArray 判定 */
  subMenus?: NavMenu[] | string | null
}

/** 已迁移到新前端的路由（src/app/router.ts），不属于"未迁移菜单" */
const MIGRATED_PATHS = new Set([
  '/',
  '/index',
  '/index/mfindex',
  '/dashboard',
  '/under-construction'
])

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

/** 深度优先查找第一个"路径合法且未迁移"的叶子菜单 */
function findUnmigratedLeaf(nodes: NavMenu[]): string | null {
  for (const node of nodes) {
    if (Array.isArray(node.subMenus) && node.subMenus.length > 0) {
      const found = findUnmigratedLeaf(node.subMenus)
      if (found) return found
      continue
    }
    const path = toRoutePath(node.menuUrl)
    if (!path) continue
    const lower = path.toLowerCase()
    if (MIGRATED_PATHS.has(lower) || lower.startsWith('/auth') || lower.startsWith('/notlogin')) {
      continue
    }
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

test.describe('阶段 1 本机后端联调测试 (stage1-real-backend.spec.ts, D19)', () => {
  // 由 playwright.config.ts 从工程根目录 .env.local 加载；进程环境变量优先于文件
  const loginCode = process.env.E2E_LOGIN_CODE
  const loginPwd = process.env.E2E_LOGIN_PWD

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

    await fillSecret(page.locator('input[autocomplete="username"]'), loginCode, '测试账号')
    await fillSecret(page.locator('input[autocomplete="current-password"]'), loginPwd, '测试密码')
    await page.locator('.submit-btn').click()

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

    // 6. 点击一个未迁移的真实菜单，外壳内展示“功能模块建设中”（只读导航，不触发写操作）
    const leafPath = findUnmigratedLeaf(menus)
    expect(leafPath, '菜单树中应存在至少一个未迁移的叶子菜单').not.toBeNull()
    const leafSelector = `a.menu-link[href="#${leafPath}" i]`
    const leafLink = page.locator('.sidebar-nav-menu').locator(leafSelector).first()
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
    await expect(leafLink).toBeVisible()
    await leafLink.click()
    await expect(page).toHaveURL(
      new RegExp(`#${leafPath}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    )
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toBeVisible()
    await page.goto('/#/index/mfindex')
    await expect(page.locator('.home-hero-banner')).toBeVisible()

    // 7. 三档视口：布局正常，期间无未捕获页面错误
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.portal-dashboard-grid')).toBeVisible()

    await page.setViewportSize({ width: 820, height: 1180 })
    await expect(page.locator('.app-topbar')).toBeVisible()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.quick-access-grid')).toBeVisible()

    // 8. 退出登录
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.user-trigger').click()
    await page.locator('.el-dropdown-menu .danger-item').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await expect(page).toHaveURL(/.*#\/auth\/login/)

    expect(pageErrors, '联调全程未捕获的页面错误').toEqual([])
  })
})
