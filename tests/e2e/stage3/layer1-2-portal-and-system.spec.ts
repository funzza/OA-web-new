import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
} from '../helpers/pageProbe'

/**
 * 路由落定断言（容忍 D15 软拦截）：
 * - mounted：调用方继续做页面级断言，返回 true；
 * - noauth（测试账号无该菜单权限被软拦截到 /auth/noauth）：如实断言无权限页可见与探针
 *   健康度后返回 false，调用方据此结束用例；严禁把权限拦截场景改写成 mounted 断言。
 */
async function expectRouteSettled(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string
): Promise<boolean> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return false
  }
  expect(outcome, `${routePath} 挂载结局`).toBe('mounted')
  await expect(fallbackHeading(page)).toHaveCount(0)
  return true
}

test.describe('阶段 3 第一、二层巡检（layer1-2-portal-and-system.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  // ---------- 一、首页别名轻量抽检（meta.skipMenuAuth，各 1 条挂载断言） ----------

  test('首页别名轻量抽检：/index/mfindex 挂载（文档标题 <企业简称>OA协同平台）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/index/mfindex', { title: 'OA协同平台' })
    expect(outcome, '/index/mfindex 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expect(page.locator('.portal-home-page')).toBeVisible()
    await probe.expectClean()
  })

  test('首页别名轻量抽检：/dashboard 挂载（LI-021 历史书签别名）', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/dashboard', { title: 'OA协同平台' })
    expect(outcome, '/dashboard 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expect(page.locator('.portal-home-page')).toBeVisible()
    await probe.expectClean()
  })

  test('首页别名轻量抽检：/under-construction 挂载（该路由即兜底占位页本身）', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/under-construction', { title: '模块建设中' })
    expect(outcome, '/under-construction 挂载结局').toBe('mounted')
    // 与业务页相反：该路由组件即 UnderConstructionView，兜底标题计数应为 1
    await expect(fallbackHeading(page)).toHaveCount(1)
    await expect(page.getByRole('button', { name: '返回协同办公工作台' })).toBeVisible()
    await probe.expectClean()
  })

  // ---------- 二、个人中心 3 页 ----------

  test('个人中心：/system/change 修改密码表单渲染（暂存态，严禁真实提交改密）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/change', '修改密码'))) return
    await expect(page.getByRole('heading', { name: '修改密码' })).toBeVisible()
    await expect(page.getByPlaceholder('请输入原密码')).toBeVisible()
    await expect(page.getByPlaceholder('请输入新密码')).toBeVisible()
    await expect(page.getByPlaceholder('请再次输入新密码')).toBeVisible()
    await expect(page.getByRole('button', { name: '确认修改' })).toBeVisible()
    await probe.expectClean()
  })

  test('个人中心：/personal/index T-0054 日程卡片计算样式（背景与边框非透明）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/personal/index', '个人日程'))) return
    // T-0054 簇 B：个人中心 4 文件 31 处 --oa-* 未定义令牌曾导致卡片无背景色、边框透明失效；
    // 此处经 getComputedStyle 实读计算值做修复回归防线（查询卡 + 列表卡两处）
    const cardStyles = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '.personal-schedule-container .filter-card, .personal-schedule-container .table-card'
        )
      ).map((el) => {
        const style = window.getComputedStyle(el)
        return {
          backgroundColor: style.backgroundColor,
          borderTopColor: style.borderTopColor,
          borderTopWidth: style.borderTopWidth
        }
      })
    )
    expect(cardStyles.length, '日程卡片数量（查询卡 + 列表卡）').toBe(2)
    for (const [index, style] of cardStyles.entries()) {
      expect(style.backgroundColor, `日程卡片${index} 背景色`).not.toBe('rgba(0, 0, 0, 0)')
      expect(style.backgroundColor, `日程卡片${index} 背景色`).not.toBe('transparent')
      expect(style.borderTopColor, `日程卡片${index} 边框色`).not.toBe('rgba(0, 0, 0, 0)')
      expect(style.borderTopColor, `日程卡片${index} 边框色`).not.toBe('transparent')
      expect(style.borderTopWidth, `日程卡片${index} 边框宽度`).toBe('1px')
    }
    await probe.expectClean()
  })

  test('个人中心：/personal/index 日程 [E2E-AUTO] 新增→读取→删除写库闭环', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/personal/index', '个人日程'))) return
    await expect(page.getByRole('columnheader', { name: '日程标题' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '开始时间' })).toBeVisible()

    const schTitle = '[E2E-AUTO] 阶段3巡检日程标题'
    const schRecord = '[E2E-AUTO] 阶段3巡检日程内容（真机写库闭环，验收后删除）'
    // 列表默认查询当天（getTodayYmd），故起止时间取当天，保证新增后可被当天列表读到
    const today = new Date()
    const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
      today.getDate()
    ).padStart(2, '0')}`

    // 新增：打开弹窗并填写（标题/内容带 [E2E-AUTO] 前缀，日程类型取字典首项）
    await page.getByRole('button', { name: '添加' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('新增日程')).toBeVisible()
    await page.getByPlaceholder('请输入日程标题').fill(schTitle)
    await page.getByPlaceholder('请输入日程内容').fill(schRecord)
    const startInput = page.locator('.schedule-date-picker input').first()
    await startInput.fill(`${ymd} 09:00:00`)
    await startInput.press('Enter')
    const endInput = page.locator('.schedule-date-picker input').nth(1)
    await endInput.fill(`${ymd} 18:00:00`)
    await endInput.press('Enter')
    await page.locator('.schedule-type-select').click()
    await page.getByRole('option').first().click()
    await page.getByRole('button', { name: '确定' }).click()
    await expect(dialog).toBeHidden()

    // 读取：当天列表应能查到刚写入的日程，且开始时间按 YYYY-MM-DD HH:mm:ss 回显
    const titleCell = page.getByRole('cell', { name: schTitle, exact: true })
    await expect(titleCell).toBeVisible()
    const row = page.locator('tr', { has: titleCell })
    await expect(row.getByRole('cell', { name: `${ymd} 09:00:00` })).toBeVisible()

    // 删除：二次确认后清理，列表应不再包含该条
    await row.getByRole('button', { name: '删除' }).click()
    await expect(page.getByText('您确认删除该条信息吗？')).toBeVisible()
    await page.getByRole('button', { name: '确定' }).click()
    await expect(titleCell).toHaveCount(0)
    await probe.expectClean()
  })

  test('个人中心：/personal/curruser 用户信息页签切换', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/personal/curruser', '用户信息'))) return
    await expect(page.getByRole('button', { name: /登录信息/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /更换头像/ })).toBeVisible()
    // 登录信息面板详情网格：标签与取值分属 .detail-label / .detail-text（取值缺省回落 “-”，必有文本）
    const entItem = page
      .locator('.detail-item')
      .filter({ has: page.locator('.detail-label', { hasText: /^所属企业$/ }) })
    await expect(entItem).toBeVisible()
    await expect(entItem.locator('.detail-text')).not.toHaveText('')
    await expect(page.getByText('累计登录次数：')).toBeVisible()
    // 页签交互：切到「更换头像」面板应展示方形/圆形头像预览
    await page.getByRole('button', { name: /更换头像/ }).click()
    await expect(page.getByText('方形头像')).toBeVisible()
    await expect(page.getByText('圆形头像')).toBeVisible()
    await probe.expectClean()
  })

  // ---------- 三、流程中心 7 页 ----------

  test('流程中心：/flow/new 新建流程分类加载（分类列表非空）', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/new', '新建流程'))) return
    await expect(page.getByRole('button', { name: '全部流程' })).toBeVisible()
    await expect(page.getByRole('button', { name: '我的常用' })).toBeVisible()
    // 流程发起大厅（方案 A）：桌面端左轻分类导航栏 + 隐藏窄屏顶栏 + 右侧分组与宽卡非空
    await expect(page.getByRole('navigation', { name: '按业务分类筛选' })).toBeVisible()
    await expect(page.locator('.hall-sticky-bar')).toBeHidden()
    const cateSections = page.locator('.category-section')
    await expect(cateSections.first()).toBeVisible()
    expect(await cateSections.count(), '/flow/new 流程分类分区数量').toBeGreaterThan(0)
    const workflowTiles = page.locator('.workflow-item')
    await expect(workflowTiles.first()).toBeVisible()
    expect(await workflowTiles.count(), '/flow/new 可发起流程条目数量').toBeGreaterThan(0)
    await probe.expectClean()
  })

  test('流程中心：/flow/newmod 新建流程模板页挂载', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/newmod', '新建流程'))) return
    await expect(page.getByRole('button', { name: '全部流程' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '新建流程模板' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: '按业务分类筛选' })).toBeVisible()
    await expect(page.locator('.hall-sticky-bar')).toBeHidden()
    await expect(page.locator('.category-section').first()).toBeVisible()
    await expect(page.locator('.workflow-item').first()).toBeVisible()
    await probe.expectClean()
  })

  test('流程中心：/flow/new 窄屏视口切换顶部横向分类胶囊栏并隐藏左栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    await page.setViewportSize({ width: 900, height: 720 })
    if (!(await expectRouteSettled(page, probe, '/flow/new', '新建流程'))) return
    await expect(page.getByRole('tablist', { name: '按业务分类筛选' })).toBeVisible()
    await expect(page.locator('.flow-category-side-nav')).toBeHidden()
    await expect(page.locator('.workflow-item').first()).toBeVisible()
    await probe.expectClean()
  })

  test('流程中心：/flow/index 我的请求列表与归档筛选交互', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/index', '我的请求'))) return
    await expect(page.getByRole('button', { name: '全部' })).toBeVisible()
    await expect(page.getByRole('button', { name: '未归档' })).toBeVisible()
    await expect(page.getByRole('button', { name: '已归档' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '流程标题' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '流程状态' })).toBeVisible()
    await expect(page.locator('.table-pagination')).toBeVisible()
    await expect(page.locator('.table-pagination .el-pagination__total')).toContainText(/共 \d+ 条/)
    await expect(page.locator('.table-pagination .el-pagination__sizes')).toBeVisible()
    // 筛选交互：点击「未归档」应重新拉取我的请求分页接口
    const listApi = probe.waitForApi('GET', '/process/inst/pageReqProc')
    await page.getByRole('button', { name: '未归档' }).click()
    await probe.expectApiOk(await listApi, '/flow/index 未归档筛选')
    await probe.expectClean()
  })

  test('流程中心：/flow/waitdeal 待办事项关键字查询交互', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/waitdeal', '待办事项'))) return
    await expect(page.getByPlaceholder('输入流程名称或标题关键字查询')).toBeVisible()
    await expect(page.getByRole('button', { name: '批量审批' })).toBeVisible()
    await expect(page.getByRole('button', { name: '批量知晓' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '当前节点' })).toBeVisible()
    // 查询交互：点击「查询」应重新拉取待办任务分页接口
    const listApi = probe.waitForApi('GET', '/process/inst/pageWaitDealTask')
    await page.getByRole('button', { name: '查询' }).click()
    await probe.expectApiOk(await listApi, '/flow/waitdeal 查询')
    await probe.expectClean()
  })

  test('流程中心：/flow/dealed 已办事项列表挂载', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/dealed', '已办事项'))) return
    await expect(page.getByRole('button', { name: '全部' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '发起时间' })).toBeVisible()
    await expect(page.locator('.table-pagination')).toBeVisible()
    await expect(page.locator('.table-pagination .el-pagination__total')).toContainText(/共 \d+ 条/)
    await probe.expectClean()
  })

  test('流程中心：/flow/search 流程查询高级筛选展开交互', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/search', '流程查询'))) return
    await expect(page.getByRole('button', { name: '催办' })).toBeVisible()
    await expect(page.getByRole('button', { name: '高级筛选' })).toBeVisible()
    // 高级筛选交互：展开前高级面板不可见，展开后流程类型/创建日期等字段可见
    await expect(page.getByText('流程类型：')).toBeHidden()
    await page.getByRole('button', { name: '高级筛选' }).click()
    await expect(page.getByText('流程类型：')).toBeVisible()
    await expect(page.getByText('创建日期：')).toBeVisible()
    await expect(page.getByRole('button', { name: '全部数据' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程中心：/flow/control 流程监控列表与催办工具栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/control', '流程监控'))) return
    await expect(page.getByRole('button', { name: '催办' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '归属企业' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '当前处理人' })).toBeVisible()
    await expect(page.locator('.table-pagination')).toBeVisible()
    await expect(page.locator('.table-pagination .el-pagination__total')).toContainText(/共 \d+ 条/)
    await probe.expectClean()
  })

  // ---------- 四、系统管理：用户与角色权限矩阵 ----------

  test('系统管理：/system/user 用户列表与新增弹窗开合', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/user', '系统用户'))) return
    await expect(page.getByRole('button', { name: '批量重置密码' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '登录账号' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '启用状态' })).toBeVisible()
    // 新增弹窗交互：打开后可见且可关闭（UserEditDialog 标题「用户编辑」）
    await page.getByRole('button', { name: '添加' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: '用户编辑' })).toBeVisible()
    await page.getByRole('button', { name: '取消' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await probe.expectClean()
  })

  test('系统管理：/system/role 角色列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/role', '系统角色'))) return
    await expect(page.getByRole('button', { name: '添加' })).toBeVisible()
    await expect(page.getByRole('button', { name: '刷新' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '角色名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '角色描述' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/rolemenu 角色菜单左栏点选联动右栏权限树', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/rolemenu', '角色菜单'))) return
    await expect(page.getByText('角色列表')).toBeVisible()
    // 未选角色时右栏为空态标题（LI-073 修正旧 auth_manage/AuthTree.vue:209 笔误后的口径）
    await expect(page.getByText('系统菜单【未选择角色】')).toBeVisible()
    // 联动交互：点击左栏首行角色，右栏应加载该角色的菜单权限树
    const roleRows = page.locator('.role-select-grid .el-table__row')
    if ((await roleRows.count()) > 0) {
      const menuApi = probe.waitForApi('GET', '/sm/role/listRoleMenu')
      await roleRows.first().click()
      await probe.expectApiOk(await menuApi, '/system/rolemenu 角色菜单树')
      // 右栏标题文案：作用域收敛到权限树面板，避免与侧栏同名菜单项构成 strict mode 冲突
      await expect(page.getByRole('tree').getByText('系统菜单').first()).toBeVisible()
    }
    await probe.expectClean()
  })

  test('系统管理：/system/roleuser 角色用户查询与列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/roleuser', '角色用户'))) return
    await expect(page.getByText('是否配置角色：')).toBeVisible()
    await expect(page.getByRole('button', { name: '批量配置角色' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '登录账号' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '角色配置情况' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/authmanage 权限管理双栏与考照赋权入口', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/authmanage', '权限管理'))) return
    await expect(page.getByText('用户列表')).toBeVisible()
    await expect(page.getByRole('button', { name: '考照赋权' })).toBeVisible()
    await expect(page.getByText('系统菜单【未选择用户】')).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/roleauth 角色流程权限双栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/roleauth', '角色流程权限'))) return
    await expect(page.getByText('角色列表')).toBeVisible()
    await expect(page.getByText('系统流程【未选择角色】')).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/RoleAuthOrg 重定向至 /system/roleauth（LI-074 测试桩收敛）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // LI-074：该路由为 redirect 记录（旧 16 行测试桩），gotoStage3Route 的目标 URL 判定
    // 不适用于重定向落点，故直接导航后按落点分流断言（重定向成功 / D15 软拦截两种真实结局）
    await page.goto('/#/system/RoleAuthOrg')
    await page.waitForURL(/#\/system\/roleauth|#\/auth\/noauth/i, { timeout: 20000 })
    if (/#\/auth\/noauth/.test(page.url())) {
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    await expect(page).toHaveURL(/#\/system\/roleauth/i)
    await expect(page).toHaveTitle(/角色流程权限 \| .+ · 协同办公平台/)
    await expect(page.getByText('角色列表')).toBeVisible()
    await expect(page.getByText('系统流程【未选择角色】')).toBeVisible()
    await probe.expectClean()
  })

  // ---------- 五、流程引擎配置（一）：流程类型 / 流程信息（T-0018） ----------

  test('流程引擎配置：/flow/flowCate 流程类型列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/flowCate', '流程类型'))) return
    await expect(page.getByRole('button', { name: '从流程类型库中添加' })).toBeVisible()
    await expect(page.getByText('流程类型名称：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '类型名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '启用状态' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/flowCateMod 流程类型模板列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/flowCateMod', '流程类型模板'))) return
    await expect(page.getByRole('button', { name: '添加' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '类型名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '类型简介' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/flowInfo 流程信息列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/flowInfo', '流程信息'))) return
    await expect(page.getByText('流程名称：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '流程名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '创建日期' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/flowInfoMod 流程信息模板列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/flowInfoMod', '流程信息模板'))) return
    await expect(page.getByText('流程名称：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '流程名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '流程简介' })).toBeVisible()
    await probe.expectClean()
  })
})
