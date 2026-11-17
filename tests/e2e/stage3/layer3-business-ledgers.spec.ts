import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
} from '../helpers/pageProbe'

/**
 * 紧凑挂载断言（任务卡 §3.1）：导航落定 → 未落入「功能模块建设中」兜底 →
 * 页面级稳定文案 → 探针健康度（零 pageerror / 零 console.error / 零 HTTP≥400 / 业务 code 合规）。
 * outcome 为 noauth 时如实记录 D15 软拦截（测试账号无该菜单权限，后端 code=2 跳 /auth/noauth），
 * 绝不伪造 mounted（任务卡 §3.2）。
 */
async function assertMounted(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string,
  expectText?: string
): Promise<void> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return
  }
  expect(outcome, `${routePath} 挂载结局`).toBe('mounted')
  await expect(fallbackHeading(page)).toHaveCount(0)
  if (expectText) {
    await expect(page.locator('.content')).toContainText(expectText)
  }
  await probe.expectClean()
}

test.describe('阶段 3 第三层业务台账巡检（layer3-business-ledgers.spec.ts，part1：信息资料与人事档案）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ===== 一、信息管理与寻呼消息中心（T-0020，10 条路由）===== */

  test('路由挂载：/info（根重定向至 /info/index，标题取目标页）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info', '信息列表', '发布时间：')
  })

  test('路由挂载：/info/index（信息列表，查询栏与分页跳转）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/index', '信息列表', '发布时间：')
  })

  test('路由挂载：/info/manage（信息管理，详情/删除行内操作）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/manage', '信息管理', '信息标题：')
  })

  test('路由挂载：/info/detail（信息详情，参数依赖 wfInstId/infoModId/msgId）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/info/detail', { title: '信息详情' })
    expect(outcome, '/info/detail 挂载结局').toBe('mounted')
    // 缺 ID 查询参数时 mode 归一化为 none：不发详情接口、渲染空态（src/modules/info/views/InfoDetailView.vue:51-59）
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expect(page.locator('.info-detail-view')).toHaveCount(1)
    await probe.expectClean()
  })

  test('路由挂载：/info/update（信息修改表单）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/update', '信息修改', '标题：')
  })

  test('路由挂载：/info/mod（模板管理，添加进入内联编辑面板）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/mod', '模板管理', '模板名称')
  })

  test('路由挂载：/info/commmanage（消息管理，批量删除与行内详情）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/commmanage', '消息管理', '消息标题：')
  })

  test('路由挂载：/info/commpublish（寻呼发布表单）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/commpublish', '寻呼发布', '寻呼主题：')
  })

  test('路由挂载：/info/unreadmsg（未读消息，页签切换与全部已读）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/unreadmsg', '未读消息', '未读消息')
  })

  test('路由挂载：/info/officialDocument（发文字号管理，机关代字增删）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/info/officialDocument', '发文字号管理', '添加机关代字')
  })

  /* ===== 二、我的资料 / 上传资料 / 流程委托（T-0021，7 条路由）===== */

  test('路由挂载：/myProfile（根重定向至 /myProfile/list）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/myProfile', '我的资料', '资料名称：')
  })

  test('路由挂载：/myProfile/list（我的资料列表与项目筛选）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/myProfile/list', '我的资料', '资料名称：')
  })

  test('路由挂载：/myProfile/detail（详情列表，参数依赖）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/myProfile/detail', '详情列表', '资料名称：')
  })

  test('路由挂载：/filedown（根重定向至 /filedown/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/filedown', '资料详细', '资料名称：')
  })

  test('路由挂载：/filedown/index（上传资料列表）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/filedown/index', '资料详细', '资料名称：')
  })

  test('路由挂载：/processEntrust（根重定向至 /processEntrust/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/processEntrust', '流程委托', '委托开始时间：')
  })

  test('路由挂载：/processEntrust/index（流程委托列表与添加）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/processEntrust/index', '流程委托', '委托开始时间：')
  })

  /* ===== 三、人事档案域（T-0022，/crm 根重定向 + 8 条子路由）===== */

  test('路由挂载：/crm（根重定向至 /crm/staff）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm', '员工管理', '姓名：')
  })

  test('路由挂载：/crm/staff（员工管理，机构树 + 基本信息/人员信息双页签）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/staff', '员工管理', '姓名：')
  })

  test('路由挂载：/crm/staffstate（员工状态管理，添加弹窗）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/staffstate', '员工状态管理', '批量删除')
  })

  test('路由挂载：/crm/duty（职务管理，职务类别 + 职务双栏）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/duty', '职务管理', '职务类型')
  })

  test('路由挂载：/crm/post（岗位管理，表格与添加弹窗）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/post', '岗位管理', '职务名称')
  })

  test('路由挂载：/crm/training（培训管理，培训安排 + 培训活动双栏）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/training', '培训管理', '培训活动名称')
  })

  test('路由挂载：/crm/contract（合同模板与种类管理双栏）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/contract', '合同管理', '模板名称')
  })

  test('路由挂载：/crm/staffContract（员工合同查询与添加）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/staffContract', '员工合同', '姓名：')
  })

  test('路由挂载：/crm/rosterManage（花名册导入导出）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/rosterManage', '花名册管理', '选择文件')
  })

  /* ===== 四、查询筛选 / 弹窗交互深测 ===== */

  test('查询筛选交互：/info/index 填信息标题查询后列表刷新（/busi/info/pageInfo）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/info/index', { title: '信息列表' })
    expect(outcome, '/info/index 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    // 登记查询请求：点「查询」必须再次拉起分页接口（POST 参数在请求体，URL 无 query，按方法+路径匹配）
    const queryWait = probe.waitForApi('POST', '/busi/info/pageInfo')
    // .query-input 是 el-input 外壳 div，需定位其内层 input 才能 fill
    await page.locator('.oa-search-bar .query-input input').nth(0).fill('E2E不存在的标题')
    await page.locator('.oa-search-bar .action-btn').first().click()
    const response = await queryWait
    await probe.expectApiOk(response, '/info/index 信息标题查询')
    // 查询后列表区呈现：有数据则渲染列表项，无数据则渲染「暂无数据」空态（二者必居其一）
    const listOrEmpty = page.locator('.info-list-view .text-list, .info-list-view .list-empty')
    await expect(listOrEmpty.first()).toBeVisible()
    await probe.expectClean()
  })

  test('弹窗交互：/info/mod 点击添加进入模板编辑面板并可返回列表', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/info/mod', { title: '模板管理' })
    expect(outcome, '/info/mod 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.locator('.info-mod-view .list-toolbar .el-button').first().click()
    // 新增态进入内联编辑面板（InfoModEditPanel：模板名称/模板描述必填 + 保存/返回列表）
    await expect(page.locator('.info-mod-view')).toContainText('模板名称：')
    await expect(page.getByRole('button', { name: '返回列表' })).toBeVisible()
    await page.getByRole('button', { name: '返回列表' }).click()
    await expect(page.locator('.info-mod-view .oa-table')).toBeVisible()
    await probe.expectClean()
  })

  test('弹窗交互：/crm/post 点击添加打开岗位编辑弹窗（字段标签回显）后关闭', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/crm/post', { title: '岗位管理' })
    expect(outcome, '/crm/post 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.locator('.crm-post-view .table-toolbar .el-button').first().click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // 关键字段标签可见（StationEditDialog：职务/岗位简称/岗位全称/排序）
    await expect(dialog).toContainText('岗位简称：')
    await expect(dialog).toContainText('岗位全称：')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    await probe.expectClean()
  })

  test('查询筛选交互：/crm/staffContract 按姓名查询员工合同列表', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/crm/staffContract', { title: '员工合同' })
    expect(outcome, '/crm/staffContract 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    // .query-input 是 el-input 外壳 div，需定位其内层 input 才能 fill
    await page.locator('.oa-search-bar .query-input input').first().fill('E2E不存在的姓名')
    await page.locator('.oa-search-bar .action-btn').first().click()
    // 查询后表格呈现数据行或空态占位（OaTable 空态文案）
    await expect(
      page.locator('.oa-table .el-table__row, .oa-table .oa-table-empty').first()
    ).toBeVisible()
    await probe.expectClean()
  })
})
