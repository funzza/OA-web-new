import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe,
  type ExpectCleanOptions
} from '../helpers/pageProbe'

/**
 * 隔离栈数据前置受限端点放行（T-0058 补授菜单后真机查明，属隔离库真实数据问题，
 * 非新前端缺陷；本项目按 D17 不改后端与库结构，前端已做异常降级）：
 * 隔离库 `stm_conbook` 既有真实数据行的 `contract_price` 为自由文本（如「以实际提货
 * 结算为准」、「7,520,000.00 \n2,856,000.00」），后端 `queryConbook` 映射 BigDecimal
 * 抛 TransientDataAccessResourceException，`/project/conbook/pageConbook` 与
 * `/project/conbook/addConbook` 均返回 code=-1。放行仅作用于上述端点，
 * 挂载/渲染/pageerror 断言一律不放宽。
 */
const ISOLATED_CONBOOK_DATA_EXEMPT: ExpectCleanOptions = {
  allowedNonZeroEndpoints: ['/project/conbook/pageConbook', '/project/conbook/addConbook']
}

/**
 * 紧凑挂载断言（任务卡 §3.1）：导航落定 → 未落入「功能模块建设中」兜底 →
 * 页面级稳定文案 → 探针健康度。outcome 为 noauth 时如实记录 D15 软拦截
 * （测试账号无该菜单权限，后端 code=2 跳 /auth/noauth），不伪造 mounted（§3.2）。
 */
async function assertMounted(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string,
  expectText?: string,
  cleanOptions?: ExpectCleanOptions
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
  await probe.expectClean(cleanOptions)
}

/**
 * 参数依赖详情页断言（任务卡 §3.3）：缺 conbookId 查询参数时分页接口会带空 conbookId
 * 请求（后端可能缺参拒绝），对该端点放行非零 code 并注明原因，只断言挂载、空态容错
 * 与零 pageerror，不伪造业务成功。
 */
async function assertParamDependentRoute(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string,
  expectText: string,
  allowedEndpoint: string
): Promise<void> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return
  }
  expect(outcome, `${routePath} 挂载结局`).toBe('mounted')
  await expect(fallbackHeading(page)).toHaveCount(0)
  await expect(page.locator('.content')).toContainText(expectText)
  await probe.expectClean({ allowedNonZeroEndpoints: [allowedEndpoint] })
}

test.describe('阶段 3 第三层业务台账巡检（layer3-business-ledgers-part5.spec.ts，part5：项目家族 20 条与写库闭环）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ===== 一、在建项目核心管理（T-0032，7 条）===== */

  test('路由挂载：/project（根重定向至 /project/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project', '项目查询', '项目名称')
  })

  test('路由挂载：/project/index（项目查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/index', '项目查询', '项目名称')
  })

  test('路由挂载：/project/maintain（项目维护，新增与批量删除）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/maintain', '项目维护', '项目名称')
  })

  test('路由挂载：/project/edit（项目登记表单，保存按钮）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/edit', '项目登记', '保存')
  })

  test('路由挂载：/project/detail（项目详情，参数依赖 projectId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/detail', '项目详情', '项目台账')
  })

  test('路由挂载：/project/detailIndex（项目详情首页，新增项目）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/detailIndex', '项目详情首页', '新增项目')
  })

  test('路由挂载：/project/detailProjectEdit（项目子项七页签管理，参数依赖 projectId）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/detailProjectEdit', '项目详情', '基本信息')
  })

  /* ===== 二、项目财务、结算与法务台账（T-0033，6 条）===== */

  test('路由挂载：/project/deposit（项目保证金）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/deposit', '项目保证金', '项目名称：')
  })

  test('路由挂载：/project/account（项目资金台账）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/account', '项目资金台账', '项目名称：')
  })

  test('路由挂载：/project/invoicepay（发票付款台账）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/invoicepay', '发票付款台账', '项目名称：')
  })

  test('路由挂载：/project/equipmentRental（设备租赁费结算单）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/equipmentRental', '设备租赁费结算单', '承租方名称：')
  })

  test('路由挂载：/project/materialPurchase（物资采购结算单）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/materialPurchase', '物资采购结算单', '项目名称：')
  })

  test('路由挂载：/project/legal（法务台账）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/legal', '法务台账', '原告：')
  })

  /* ===== 三、项目合同台账、开票收款与归档（T-0034，7 条；LI-113）===== */

  test('路由挂载：/project/contractIndex（合同台账）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/contractIndex', '合同台账', '导出')
  })

  test('路由挂载：/project/contract（合同项目台账 V1）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // [D25.2 补授后真实 mounted] 账号原无 /project/contract 菜单授权被 D15 软拦截，
    // 本卡补授后真实挂载（侧栏「项目管理」与面包屑「项目管理 / 合同项目台账」均已可见）。
    // 数据前置受限（隔离库真实数据问题，非前端缺陷，见文件头说明）：`stm_conbook`
    // 既有行 `contract_price` 为自由文本致后端 BigDecimal 映射失败，`pageConbook`
    // 返回 code=-1。如实放行该端点非 0 code，仍硬断言挂载与页面级稳定文案。
    await assertMounted(page, probe, '/project/contract', '合同项目台账', '合同名称', {
      allowedNonZeroEndpoints: ['/project/conbook/pageConbook']
    })
  })

  test('路由挂载：/project/contractTest（合同项目台账 V2）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/contractTest', '合同项目台账', '新增')
  })

  test('路由挂载：/project/ticket（付款信息，参数依赖 conbookId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertParamDependentRoute(
      page,
      probe,
      '/project/ticket',
      '付款信息',
      '新增',
      '/project/conbook/pageTake'
    )
  })

  test('路由挂载：/project/invoice（开票信息，参数依赖 conbookId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertParamDependentRoute(
      page,
      probe,
      '/project/invoice',
      '开票信息',
      '新增',
      '/project/conbook/pageInvoice'
    )
  })

  test('路由挂载：/project/contractRegister（合同登记，高级筛选）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/contractRegister', '合同登记', '高级筛选')
  })

  test('路由挂载：/project/ContractArchive（合同归档，状态页签与导出）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/project/ContractArchive', '合同归档', '导出所有数据')
  })

  /* ===== 四、查询筛选 / 弹窗交互深测 ===== */

  test('查询筛选交互：/project/index 项目名称关键字查询 + 高级筛选展开', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/project/index', { title: '项目查询' })
    expect(outcome, '/project/index 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    // 高级筛选默认收起：点击后展开项目经理/项目总工/承包责任人等条件项
    await expect(page.locator('.project-list-view .filter-advanced')).toBeHidden()
    await page.locator('.project-list-view').getByRole('button', { name: '高级筛选' }).click()
    await expect(page.locator('.project-list-view .filter-advanced')).toBeVisible()
    await expect(page.locator('.project-list-view .filter-advanced')).toContainText('项目经理：')

    // 基础关键字查询：填项目名称 → 查询 → 分页接口重新拉起（POST /project/build/page）
    const queryWait = probe.waitForApi('POST', '/project/build/page')
    await page.getByPlaceholder('输入项目名称关键字查询').fill('E2E不存在的项目')
    await page.locator('.project-list-view').getByRole('button', { name: '查询' }).click()
    await probe.expectApiOk(await queryWait, '/project/index 项目名称查询')
    // 项目列表用原生 el-table（ProjectListTable，非 OaTable 壳）：数据行或空态文案二者其一
    // （Element Plus 空态类名在不同小版本有差异，真机快照证实空态文案「没有数据」稳定渲染）
    await expect(
      page
        .locator('.project-list-view .el-table__row')
        .first()
        .or(page.getByText('没有数据').first()),
      '/project/index 查询后呈现数据行或空态'
    ).toBeVisible({ timeout: 20000 })
    await probe.expectClean()
  })

  test('弹窗交互：/project/contract 点击新增打开合同台账登记弹窗后关闭', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/project/contract', { title: '合同项目台账' })
    if (outcome === 'noauth') {
      // 权限受限（账号菜单未授权 /project/contract）：如实断言拦截态，报告 §六 单列
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/project/contract 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.locator('.conbook-view .toolbar').getByRole('button', { name: '新增' }).click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // ConbookEditDialog 新增态：项目名称（只读选择）+ 合同名称/合同编号/签约人/结算方式必填
    await expect(dialog).toContainText('合同名称')
    await expect(dialog).toContainText('结算方式')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    // 隔离库真实数据问题致 pageConbook 返回 code=-1（见文件头说明），按文档化端点放行
    await probe.expectClean(ISOLATED_CONBOOK_DATA_EXEMPT)
  })

  /* ===== 五、[E2E-AUTO] 写库闭环四：/project/contract 合同台账 新增→查询回显→删除 ===== */

  test('写库闭环：/project/contract 合同台账 [E2E-AUTO] 新增→按合同名称查询回显→删除清理', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 列表接口在挂载时即发出，先登记等待再导航，保证能取到响应体
    const listWait = probe.waitForApi('POST', '/project/conbook/pageConbook')
    const outcome = await gotoStage3Route(page, '/project/contract', { title: '合同项目台账' })
    if (outcome === 'noauth') {
      // 权限受限（账号菜单未授权 /project/contract）：写库闭环无法执行，报告 §六 单列
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/project/contract 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    const listRes = await listWait
    const listBody = (await listRes.json()) as { code?: number }
    if (listBody.code !== 0) {
      // 数据前置受限（隔离库真实数据问题，非新前端缺陷，见文件头说明）：
      // `stm_conbook` 既有行 `contract_price` 为自由文本，后端 BigDecimal 映射失败，
      // 写库闭环在本环境无法执行。如实断言前端真实降级行为（后端 -1 "未知错误" 由 http
      // 拦截器收敛为友好提示 + 空态渲染 + 零未捕获 pageerror），严禁伪造闭环成功。
      await expect(page.locator('.el-message')).toContainText('服务暂时开小差，请稍后重试')
      await expect(page.locator('.conbook-view .toolbar')).toContainText('新增')
      await expect(page.locator('.conbook-view .oa-search-bar')).toContainText('合同名称')
      await probe.expectClean(ISOLATED_CONBOOK_DATA_EXEMPT)
      return
    }

    const marker = `[E2E-AUTO] 合同台账闭环-${Date.now()}`
    // 1) 新增：合同台账登记弹窗填写四项必填 → 确定（POST /project/conbook/addConbook）
    await page.locator('.conbook-view .toolbar').getByRole('button', { name: '新增' }).click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByPlaceholder('请输入合同名称').fill(marker)
    await dialog.getByPlaceholder('请输入合同编号').fill(`E2E-${Date.now()}`)
    await dialog.getByPlaceholder('请输入签约人及联系方式').fill('E2E自动化测试')
    await dialog.getByPlaceholder('请输入结算方式').fill('E2E一次性结算')
    const saveWait = probe.waitForApi('POST', '/project/conbook/addConbook')
    await dialog.locator('.confirm-btn').click()
    await probe.expectApiOk(await saveWait, '合同台账新增保存')
    await expect(dialog).toBeHidden()

    // 2) 查询回显：按合同名称筛选 → 分页接口返回且列表含刚写入的标记行
    //    （exact 精确匹配占位符，避免误中弹窗内「请输入合同名称」）
    const queryWait = probe.waitForApi('POST', '/project/conbook/pageConbook')
    await page.getByPlaceholder('合同名称', { exact: true }).fill(marker)
    await page.locator('.conbook-view .oa-search-bar').getByRole('button', { name: '查询' }).click()
    await probe.expectApiOk(await queryWait, '合同台账按合同名称查询')
    const savedRow = page.locator('.conbook-view .el-table__row', { hasText: marker })
    await expect(savedRow, '新增的 [E2E-AUTO] 合同台账应在筛选结果中回显').toHaveCount(1)

    // 3) 删除：行内删除 → 消息框确定（POST /project/conbook/delConbook）→ 列表不再显示
    const delWait = probe.waitForApi('POST', '/project/conbook/delConbook')
    const delReloadWait = probe.waitForApi('POST', '/project/conbook/pageConbook')
    await savedRow.getByRole('button', { name: '删除' }).click()
    await page.locator('.el-message-box .el-button--primary').click()
    await probe.expectApiOk(await delWait, '合同台账删除')
    await delReloadWait
    await expect(page.locator('.conbook-view')).not.toContainText(marker)
    await probe.expectClean()
  })
})
