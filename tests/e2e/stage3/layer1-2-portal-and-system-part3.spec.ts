import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import { attachPageProbe, type PageProbe } from '../helpers/pageProbe'

/**
 * 阶段 3 第一、二层巡检补充分片（layer1-2-portal-and-system-part3.spec.ts）
 *
 * 依据：docs/tasks/T-0056.md §2.1（阶段 3 全量真机 E2E 深度验收）与 §3.3（验收报告
 * 口径：对照 docs/migration-ledger.md 313 条非暂缓非废弃路由实现 100% 覆盖）；
 * 独立审查阻塞缺陷 2：245 条已验收路由漏测以下 7 条，本分片补齐真机导航与落定断言。
 *
 * 各路由真值证据（docs/migration-ledger.md + src/app/router.ts + 模块 routes）：
 * 1. /notLoginOnlineFilePreview → /notLoginOnlineFilePreview/Index（src/app/router.ts:76-78；
 *    台账:628）；组件 src/app/views/NotLoginPreviewView.vue：壳外（不挂 AppShell/水印）、
 *    requiresAuth:false、标题「免登录文件预览」。
 * 2. /notLoginOnlineFilePreview/index 小写直达同一路由记录不重定向（router sensitive:false，
 *    src/app/router.ts:293；LI-043/D15；台账:629,777），URL 保持小写。
 * 3. /index → /index/mfindex（src/app/router.ts:104-107；台账:65）。
 * 4. /flow → /flow/index（src/app/router.ts:145-147；台账:135；容忍 D15 软拦截分支）。
 * 5. /personal → /personal/index（src/app/router.ts:197-199；台账:271，白名单路由）。
 * 6. /system → /system/smdict 系统字典（src/modules/system/dict/routes.ts:11-17；台账:335）；
 *    审查文字所述落点 /system/user 与源码/台账不符，按真值 /system/smdict 断言。
 * 7. /auth → /auth/login（src/app/router.ts:52-54；台账:608），已登录（token+isLogend）
 *    访问被守卫回跳 /index/mfindex（src/app/guards.ts:33-39）。
 *
 * 实现模式：redirect 源不适用 gotoStage3Route（其 URL 判定面向落点路径），改用
 * page.goto + waitForURL + 落点分流断言；先例：layer1-2-portal-and-system.spec.ts:335-353
 * （/system/RoleAuthOrg）与 layer1-2-portal-and-system-part2.spec.ts:343-358（/workflow）。
 * 探针先于 goto 挂载，每条用例 expectClean 收口（noauth 分支放行 code 0/2）。
 */

/**
 * D15 软拦截落定断言（/auth/noauth）：如实断言无权限页可见与探针健康度，
 * 严禁把权限拦截场景改写成 mounted 断言。
 */
async function assertNoauthOutcome(page: Page, probe: PageProbe): Promise<void> {
  await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
  await probe.expectClean({ allowCodes: [0, 2] })
}

/**
 * 重定向源路由落定判定：redirect 记录不适用 gotoStage3Route 的目标 URL 判定，
 * 故直接 goto 源路径后等待落点（或 D15 软拦截至 /auth/noauth），返回落定结局。
 */
async function gotoRedirectSource(
  page: Page,
  sourcePath: string,
  settlePattern: RegExp
): Promise<'mounted' | 'noauth'> {
  await page.goto(`/#${sourcePath}`)
  await page.waitForURL(settlePattern, { timeout: 20000 })
  // 落定后短暂稳定观察：覆盖页面数据接口异步返回 code=2 触发拦截器跳 noauth 的路径
  // （与 pageProbe.ts gotoStage3Route 的 mounted 稳定观察同口径，仅如实归类不改写断言）
  await page.waitForTimeout(600)
  return /#\/auth\/noauth/i.test(page.url()) ? 'noauth' : 'mounted'
}

/**
 * 免登录文件预览页落定断言（src/app/views/NotLoginPreviewView.vue）：
 * 壳外路由（不挂 AppShell 外壳与水印，requiresAuth:false，src/app/router.ts:79-84），
 * 断言容器、标题、下载按钮与禁用的文件名输入框，并校验侧栏计数为 0。
 */
async function expectNotLoginPreviewMounted(page: Page): Promise<void> {
  await expect(page).toHaveTitle(/免登录文件预览/)
  await expect(page.locator('.not-login-preview-container')).toBeVisible()
  await expect(page.locator('h1.preview-title')).toHaveText('公司内部文件查阅申请')
  await expect(page.getByRole('button', { name: '下载文件' })).toBeVisible()
  // 文件名输入框为禁用态（:model-value + disabled，仅回显授权文件名）
  await expect(page.locator('.field-disabled input')).toBeDisabled()
  // 壳外路由：AppShell 侧栏不应挂载
  await expect(page.locator('.app-sidebar')).toHaveCount(0)
}

test.describe('阶段 3 第一、二层巡检补充分片（layer1-2-portal-and-system-part3.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  // ---------- 一、免登录文件预览 2 条（T-0006；壳外免登路由） ----------

  test('免登录文件预览：/notLoginOnlineFilePreview 重定向至 /notLoginOnlineFilePreview/Index 并挂载', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 重定向源（src/app/router.ts:76-78；台账:628）：直接 goto 后按落点断言
    await page.goto('/#/notLoginOnlineFilePreview')
    await page.waitForURL(/#\/notLoginOnlineFilePreview\/Index/i, { timeout: 20000 })
    await expect(page).toHaveURL(/#\/notLoginOnlineFilePreview\/Index/i)
    await expectNotLoginPreviewMounted(page)
    await probe.expectClean()
  })

  test('免登录文件预览：/notLoginOnlineFilePreview/index 小写直达同一路由记录不重定向（LI-043/D15）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 小写兼容（router sensitive:false，src/app/router.ts:293；台账:629,777）：
    // 旧系统调用方全用大写 Index、旧注册子 path 为小写 index，依赖大小写不敏感匹配
    await page.goto('/#/notLoginOnlineFilePreview/index')
    await page.waitForURL(/#\/notLoginOnlineFilePreview\/index/i, { timeout: 20000 })
    // URL 保持小写不被归一化（大小写敏感包含匹配，锁死不重定向、不改写为 Index）
    expect(page.url(), '小写直达 URL 保持小写').toContain('/notLoginOnlineFilePreview/index')
    await expectNotLoginPreviewMounted(page)
    await probe.expectClean()
  })

  // ---------- 二、门户 / 流程 / 个人 / 系统根重定向 4 条 ----------

  test('门户首页：/index 重定向至 /index/mfindex 并渲染门户页（台账:65）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 重定向源（src/app/router.ts:104-107；台账:65）
    await page.goto('/#/index')
    await page.waitForURL(/#\/index\/mfindex/i, { timeout: 20000 })
    await expect(page).toHaveURL(/#\/index\/mfindex/i)
    // afterEach 对 /index/mfindex 将文档标题覆写为 <企业简称>OA协同平台（router.ts:312-313）
    await expect(page).toHaveTitle(/OA协同平台/)
    await expect(page.locator('.portal-home-page')).toBeVisible()
    await probe.expectClean()
  })

  test('流程中心：/flow 重定向至 /flow/index 我的请求列表（容忍 D15 软拦截）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 重定向源（src/app/router.ts:145-147；台账:135）
    const outcome = await gotoRedirectSource(page, '/flow', /#\/flow\/index|#\/auth\/noauth/i)
    if (outcome === 'noauth') {
      await assertNoauthOutcome(page, probe)
      return
    }
    await expect(page).toHaveURL(/#\/flow\/index/i)
    await expect(page).toHaveTitle(/我的请求/)
    await expect(page.getByRole('columnheader', { name: '流程标题' })).toBeVisible()
    await expect(page.locator('.table-pagination')).toBeVisible()
    await expect(page.locator('.table-pagination .el-pagination__total')).toContainText(/共 \d+ 条/)
    await probe.expectClean()
  })

  test('个人事务：/personal 重定向至 /personal/index 日程列表（台账:271，白名单路由）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 重定向源（src/app/router.ts:197-199；台账:271；/personal/index 命中 ignoreAuthPage 白名单）
    const outcome = await gotoRedirectSource(
      page,
      '/personal',
      /#\/personal\/index|#\/auth\/noauth/i
    )
    if (outcome === 'noauth') {
      await assertNoauthOutcome(page, probe)
      return
    }
    await expect(page).toHaveURL(/#\/personal\/index/i)
    await expect(page).toHaveTitle(/个人日程/)
    await expect(page.getByRole('columnheader', { name: '日程标题' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system 重定向至 /system/smdict 系统字典（真实落点，非 /system/user）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 重定向源真实落点为系统字典：src/modules/system/dict/routes.ts:11-17（redirect '/system/smdict'）
    // 与 docs/migration-ledger.md:335（「重定向至 /system/smdict」）一致；审查文字所述
    // /system/user 与源码/台账不符，按真值 /system/smdict 断言
    const outcome = await gotoRedirectSource(page, '/system', /#\/system\/smdict|#\/auth\/noauth/i)
    if (outcome === 'noauth') {
      await assertNoauthOutcome(page, probe)
      return
    }
    await expect(page).toHaveURL(/#\/system\/smdict/i)
    await expect(page).toHaveTitle(/系统字典/)
    await expect(page.getByPlaceholder('字典名称')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '字典编码' })).toBeVisible()
    await probe.expectClean()
  })

  // ---------- 三、认证入口 /auth 1 条（已登录回跳分支） ----------

  test('认证入口：/auth 重定向至 /auth/login，已登录会话被守卫回跳 /index/mfindex', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 重定向源（src/app/router.ts:52-54；台账:608）；已登录（token+isLogend）访问
    // /auth 或 /auth/login 会被守卫回跳门户首页（src/app/guards.ts:33-39）。
    // 本套件 beforeEach 已播种会话，预期走回跳分支；仅当会话失效落登录页时如实断言登录表单。
    await page.goto('/#/auth')
    await page.waitForURL(/#\/index\/mfindex|#\/auth\/login/i, { timeout: 20000 })
    if (/#\/auth\/login/.test(page.url())) {
      await expect(page.locator('.login-card')).toBeVisible()
      await expect(page.getByRole('heading', { name: '账号登录' })).toBeVisible()
      await expect(page.getByPlaceholder('请输入用户名 / 账号')).toBeVisible()
      await expect(page.getByPlaceholder('请输入密码')).toBeVisible()
      await expect(page.getByRole('button', { name: '登 录' })).toBeVisible()
      await probe.expectClean()
      return
    }
    await expect(page).toHaveURL(/#\/index\/mfindex/i)
    await expect(page).toHaveTitle(/OA协同平台/)
    await expect(page.locator('.portal-home-page')).toBeVisible()
    await probe.expectClean()
  })
})
