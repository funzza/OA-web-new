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
 * 外部 PHP 代理环境豁免（/management_*.php）：本机无对应 PHP 服务，视图 loadData 调用
 * 经 http 客户端发出后收到 404，拦截器抛 BusinessError「请求地址出错」成为未捕获
 * pageerror（旧系统同链路；本机无该服务属环境前置，验收报告 §六 单列）。
 * 仅放行该已知环境性 pageerror，其余断言不放宽。
 */
const PHP_PROXY_EXEMPT: ExpectCleanOptions = {
  ignorePageErrorPatterns: ['请求地址出错'],
  allowedHttpFailureEndpoints: ['.php'],
  // PHP 代理 404 同时触发浏览器通用的资源加载 console.error，一并放行
  ignoreConsolePatterns: ['Failed to load resource'],
  // PHP 代理 404 响应体被探针按 JSON 解析出 code=404，按文档化端点放行
  allowedNonZeroEndpoints: ['.php']
}

/**
 * 隔离栈数据/schema 前置受限端点放行（T-0058 补授菜单后真机查明，均为后端/隔离库问题，
 * 非新前端缺陷，本项目按 D17 不改后端与库结构，前端已做异常降级）：
 * - `/materialSuppliers/pageList`、`/materialSuppliers/editSave`：隔离库缺
 *   `material_suppliers` 表，后端 MaterialSuppliersMapper 抛 BadSqlGrammarException；
 * - `/project/conbook/pageConbook`、`/project/conbook/addConbook`：隔离库 `stm_conbook`
 *   既有真实数据行的 `contract_price` 为自由文本（如「以实际提货结算为准」、
 *   「7,520,000.00 \n2,856,000.00」），后端映射 BigDecimal 抛
 *   TransientDataAccessResourceException。
 * 放行仅作用于上述端点，挂载/渲染/pageerror 断言一律不放宽。
 */
const ISOLATED_SCHEMA_GAP_EXEMPT: ExpectCleanOptions = {
  allowedNonZeroEndpoints: [
    '/materialSuppliers/pageList',
    '/materialSuppliers/editSave',
    '/project/conbook/pageConbook',
    '/project/conbook/addConbook'
  ]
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
 * 参数依赖详情页断言（任务卡 §3.3）：缺业务 ID 查询参数时详情接口会被后端缺参校验
 * 拒绝（旧前端同样行为，源码注释已注明「缺少bidId」），故对该端点放行非零 code 并
 * 注明原因，只断言挂载、空态容错与零 pageerror，不伪造业务成功。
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

/**
 * 重定向记录断言（LI-109①：/bid/index redirect 至 /bid/manage，与原路径无前缀关系，
 * 共享导航辅助按「原路径仍在 URL 中」判定会超时）。兼容 mounted 与 noauth 两种真实结局。
 */
async function assertRedirectLanded(
  page: Page,
  probe: PageProbe,
  fromPath: string,
  toPathPattern: RegExp,
  title: string,
  expectText: string
): Promise<void> {
  await page.goto(`/#${fromPath}`)
  let noauth = false
  const deadline = Date.now() + 20000
  while (Date.now() < deadline && !toPathPattern.test(page.url())) {
    if (/#\/auth\/noauth/.test(page.url())) {
      noauth = true
      break
    }
    await page.waitForTimeout(150)
  }
  if (noauth) {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return
  }
  expect(toPathPattern.test(page.url()), `${fromPath} 重定向落点`).toBe(true)
  await expect(page).toHaveTitle(new RegExp(`${title} \\|`))
  await expect(fallbackHeading(page)).toHaveCount(0)
  await expect(page.locator('.content')).toContainText(expectText)
  await probe.expectClean()
}

test.describe('阶段 3 第三层业务台账巡检（layer3-business-ledgers-part4.spec.ts，part4：物资/投标检测/租客园区）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ===== 一、进销存物资（T-0027，/drp 根重定向 + 7 条子路由；LI-102）===== */

  test('路由挂载：/drp（根重定向至 /drp/goodsTypeSettings）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp', '物资类别设置', '添加顶级')
  })

  test('路由挂载：/drp/goodsTypeSettings（物资类别树）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/goodsTypeSettings', '物资类别设置', '添加顶级')
  })

  test('路由挂载：/drp/goodsEdit（物资新增与编辑）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/goodsEdit', '物资新增与编辑', '添加')
  })

  test('路由挂载：/drp/goodMaintain（物资盘点与维护）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/goodMaintain', '物资盘点与维护', '查询')
  })

  test('路由挂载：/drp/goodsSearch（物资盘点及查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/goodsSearch', '物资盘点及查询', '查询')
  })

  test('路由挂载：/drp/goodsbaseadd（物资入库）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/goodsbaseadd', '物资入库', '添加')
  })

  test('路由挂载：/drp/storeRecord（物资出入库记录，类别树 + 退退货）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/storeRecord', '物资出入库记录', '物资类别')
  })

  test('路由挂载：/drp/outStore（物资出库）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/drp/outStore', '物资出库', '添加')
  })

  /* ===== 二、材料库（T-0027，/material 根重定向 + 4 条子路由；LI-102）===== */

  test('路由挂载：/material（根重定向至 /material/catalog）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/material', '材料字典', '导入数据')
  })

  test('路由挂载：/material/catalog（材料字典，标准/待批改双模式）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/material/catalog', '材料字典', '导入数据')
  })

  test('路由挂载：/material/category（材料类别树）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/material/category', '材料类别', '添加顶级')
  })

  test('路由挂载：/material/suppliers（供应商目录，行内编辑）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // [D25.2 补授后真实 mounted] 账号原无 /material/* 菜单授权被 D15 软拦截至 /auth/noauth，
    // 本卡在 13307 隔离库补授后真实挂载（侧栏「物资管理 → 供应商目录」与面包屑均已可见）。
    // 数据前置受限（隔离栈 schema 缺口，非前端缺陷，见文件头说明）：隔离库缺
    // `material_suppliers` 表，后端 MaterialSuppliersMapper 抛 BadSqlGrammarException，
    // `/materialSuppliers/pageList` 返回 code=-1。此时如实放行该端点非 0 code，
    // 仍硬断言挂载、无兜底、页面级稳定文案与零未捕获 pageerror。
    await assertMounted(page, probe, '/material/suppliers', '供应商目录', '添加供应商', {
      allowedNonZeroEndpoints: ['/materialSuppliers/pageList']
    })
  })

  test('路由挂载：/material/decompose（材料分解表，配比编辑）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/material/decompose', '材料分解表', '材料配比')
  })

  /* ===== 三、投标管理（T-0030，/bid 家族 6 条；LI-109 根与 index 重定向）===== */

  test('路由挂载：/bid（根重定向至 /bid/manage）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/bid', '投标项目管理', '项目名称：')
  })

  test('路由挂载：/bid/index（旧空占位重定向至 /bid/manage）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertRedirectLanded(
      page,
      probe,
      '/bid/index',
      /#\/bid\/manage/i,
      '投标项目管理',
      '项目名称：'
    )
  })

  test('路由挂载：/bid/manage（投标项目管理，查询筛选与行内修改/删除）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/bid/manage', '投标项目管理', '项目名称：')
  })

  test('路由挂载：/bid/log（投标修改日志）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/bid/log', '投标修改日志', '前往投标项目管理')
  })

  test('路由挂载：/bid/detail（项目详情，参数依赖 bidId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertParamDependentRoute(
      page,
      probe,
      '/bid/detail',
      '项目详情',
      '返回项目列表',
      '/busi/bid/getBid'
    )
  })

  test('路由挂载：/bid/edit（项目修改，参数依赖 bidId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertParamDependentRoute(
      page,
      probe,
      '/bid/edit',
      '项目修改',
      '返回项目列表',
      '/busi/bid/getBid'
    )
  })

  /* ===== 四、检测业务管理（T-0030，3 条；根重定向至 index）===== */

  test('路由挂载：/detectionServiceManagement（根重定向至 /detectionServiceManagement/index）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/detectionServiceManagement', '首页', '导出明细表')
  })

  test('路由挂载：/detectionServiceManagement/index（检测业务列表）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/detectionServiceManagement/index', '首页', '导出明细表')
  })

  test('路由挂载：/detectionServiceManagement/detail（检测详情，参数依赖 wfInstId）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/detectionServiceManagement/detail', '详情', '项目名称：')
  })

  /* ===== 五、租客信息管理与园区经营台账（T-0031，4 条）===== */

  test('路由挂载：/management（根重定向至 /management/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/management', '租客信息管理', '返回列表')
  })

  test('路由挂载：/management/index（租客信息与经营台账详情，外部 PHP 代理）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // LI-110①：本页数据来自旧外部 PHP 代理（/management_*.php，不经 /oa 前缀，探针不采集），
    // 本机无对应服务时如实记录代理响应状态，不断言业务成功（任务卡 §2.2 约定）。
    // 参数依赖：缺 projectId 时 loadTenantInfo 直接返回、不发代理请求
    // （src/modules/management/views/ManagementDetailView.vue:47-49），
    // 故此处携带 projectId=1 以真实触发一次代理调用并记录其响应状态。
    const phpStatuses: number[] = []
    page.on('response', (res) => {
      if (res.url().includes('.php')) phpStatuses.push(res.status())
    })
    const outcome = await gotoStage3Route(page, '/management/index?projectId=1', {
      title: '租客信息管理'
    })
    if (outcome === 'noauth') {
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/management/index 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expect(page.locator('.management-detail-view')).toHaveCount(1)
    await expect(page.locator('.content')).toContainText('返回列表')
    expect(
      phpStatuses.length,
      'PHP 代理端点已实际发起请求（状态码集合供验收报告记录）'
    ).toBeGreaterThan(0)
    expect([200, 404, 502, 504]).toContain(phpStatuses[0])
    await probe.expectClean()
  })

  test('路由挂载：/managementinfo（根重定向至 /managementinfo/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // PHP 代理端点本机无服务：放行「请求地址出错」环境性 pageerror（详见文件头豁免说明）
    await assertMounted(
      page,
      probe,
      '/managementinfo',
      '租客信息管理',
      '项目名称：',
      PHP_PROXY_EXEMPT
    )
  })

  test('路由挂载：/managementinfo/index（租客项目列表，外部 PHP 代理）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 同上：/management_select.php 等为旧外部 PHP 代理端点，本机无服务时如实记录状态
    const phpStatuses: number[] = []
    page.on('response', (res) => {
      if (res.url().includes('.php')) phpStatuses.push(res.status())
    })
    const outcome = await gotoStage3Route(page, '/managementinfo/index', { title: '租客信息管理' })
    if (outcome === 'noauth') {
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/managementinfo/index 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expect(page.locator('.management-info-list-view')).toHaveCount(1)
    await expect(page.locator('.content')).toContainText('项目名称：')
    expect(
      phpStatuses.length,
      'PHP 代理端点已实际发起请求（状态码集合供验收报告记录）'
    ).toBeGreaterThan(0)
    expect([200, 404, 502, 504]).toContain(phpStatuses[0])
    // PHP 代理端点本机无服务：放行「请求地址出错」环境性 pageerror（详见文件头豁免说明）
    await probe.expectClean(PHP_PROXY_EXEMPT)
  })

  /* ===== 六、查询筛选 / 弹窗交互深测 ===== */

  test('查询筛选交互：/bid/manage 填项目名称查询后列表刷新', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/bid/manage', { title: '投标项目管理' })
    expect(outcome, '/bid/manage 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    const queryWait = probe.waitForApi('POST', '/busi/bid/page')
    await page
      // .query-input 是 el-input 外壳 div，需定位其内层 input 才能 fill
      .locator('.bid-manage-view .oa-search-bar .query-input input')
      .first()
      .fill('E2E不存在的项目')
    await page.locator('.bid-manage-view .oa-search-bar .action-btn').first().click()
    await probe.expectApiOk(await queryWait, '/bid/manage 项目名称查询')
    await expect(
      page.locator('.oa-table .el-table__row, .oa-table .oa-table-empty').first()
    ).toBeVisible()
    await probe.expectClean()
  })

  test('弹窗交互：/managementinfo/index 点击新增打开租客项目弹窗后关闭', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/managementinfo/index', { title: '租客信息管理' })
    // Carbon #207 / T-0083 (SEC-028) 已移除 /managementinfo/index 的历史 skipMenuAuth 漏洞，
    // 账号无该顶级菜单权限时守卫正确拦截至 /auth/noauth（与上方挂载用例一致，安全纵深防御）
    if (outcome === 'noauth') {
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/managementinfo/index 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.getByRole('button', { name: '新增' }).click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // 租客项目弹窗：项目编号/项目名称/项目状态/备注（ManagementInfoListView.vue:264-280）
    await expect(dialog).toContainText('项目编号：')
    await expect(dialog).toContainText('项目名称：')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    // PHP 代理端点本机无服务：放行「请求地址出错」环境性 pageerror（详见文件头豁免说明）
    await probe.expectClean(PHP_PROXY_EXEMPT)
  })

  /* ===== 七、[E2E-AUTO] 写库闭环三：/material/suppliers 供应商 新增→列表回显→删除 ===== */

  test('写库闭环：/material/suppliers 供应商 [E2E-AUTO] 新增→列表回显→删除清理', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // 列表接口在挂载时即发出，先登记等待再导航，保证能取到响应体
    const listWait = probe.waitForApi('POST', '/materialSuppliers/pageList')
    const outcome = await gotoStage3Route(page, '/material/suppliers', { title: '供应商目录' })
    if (outcome === 'noauth') {
      // 权限受限（账号菜单未授权 /material/suppliers，非白名单路由）：如实断言拦截态，
      // 写库闭环无法执行，验收报告 §六 单列（任务卡 §3.2 第三子项）
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    expect(outcome, '/material/suppliers 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    const listRes = await listWait
    const listBody = (await listRes.json()) as { code?: number }
    if (listBody.code !== 0) {
      // 数据前置受限（隔离栈 schema 缺口，非新前端缺陷）：隔离库缺 `material_suppliers`
      // 表，后端抛 BadSqlGrammarException，写库闭环在本环境无法执行。
      // 此处如实断言前端的真实降级行为（后端 -1 "未知错误" 由 http 拦截器收敛为友好提示 +
      // 空态渲染 + 零未捕获 pageerror），严禁伪造闭环成功；补表后本分支自动走完整闭环。
      await expect(page.locator('.el-message')).toContainText('服务暂时开小差，请稍后重试')
      await expect(page.locator('.material-suppliers-view .el-table')).toContainText('暂无数据')
      await expect(page.locator('.material-suppliers-view .page-toolbar')).toContainText(
        '添加供应商'
      )
      await probe.expectClean(ISOLATED_SCHEMA_GAP_EXEMPT)
      return
    }

    const marker = `[E2E-AUTO] 供应商闭环-${Date.now()}`
    // 1) 新增：添加供应商 → 末行进入行内编辑态 → 填公司名称 → 完成（消息框确定，POST /materialSuppliers/editSave）
    await page.locator('.material-suppliers-view .page-toolbar .el-button').first().click()
    const editRow = page.locator('.material-suppliers-view .el-table__row').last()
    await expect(editRow.getByRole('button', { name: '完成' })).toBeVisible()
    await editRow.locator('.el-input__inner').first().fill(marker)
    const saveWait = probe.waitForApi('POST', '/materialSuppliers/editSave')
    const reloadWait = probe.waitForApi('POST', '/materialSuppliers/pageList')
    await editRow.getByRole('button', { name: '完成' }).click()
    await page.locator('.el-message-box .el-button--primary').click()
    await probe.expectApiOk(await saveWait, '供应商新增保存')
    // 保存成功后列表自动重查，等待其落定后再断言回显行
    await reloadWait

    // 2) 列表查询回显：列表刷新后应含刚写入的 [E2E-AUTO] 供应商
    const savedRow = page.locator('.material-suppliers-view .el-table__row', { hasText: marker })
    await expect(savedRow, '新增的 [E2E-AUTO] 供应商应在列表中回显').toHaveCount(1)

    // 3) 删除：行内删除 → 消息框确定（POST /materialSuppliers/remove）→ 列表不再显示
    const delWait = probe.waitForApi('POST', '/materialSuppliers/remove')
    const delReloadWait = probe.waitForApi('POST', '/materialSuppliers/pageList')
    await savedRow.getByRole('button', { name: '删除' }).click()
    await page.locator('.el-message-box .el-button--primary').click()
    await probe.expectApiOk(await delWait, '供应商删除')
    await delReloadWait
    await expect(page.locator('.material-suppliers-view')).not.toContainText(marker)
    await probe.expectClean()
  })
})
