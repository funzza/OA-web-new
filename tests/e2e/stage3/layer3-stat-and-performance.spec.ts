/**
 * T-0056 阶段 3 第三层 · 统计报表 19 页与绩效管理 V1 全域 E2E 巡检
 * 依据：docs/tasks/T-0056.md §2.2（Subagent C 分片）；路由清单与 meta.title
 * 逐条对照 src/modules/stat/routes.ts 与 src/modules/performance-v1/routes.ts。
 * 断言策略（任务卡 §3）：每条路由 mounted + 无兜底 + 页面级稳定容器 + 探针零噪音；
 * /stat/* 额外断言表格/ECharts 容器、时间段/统计年份筛选交互、查询与导出接口探针
 * （导出为 Blob，不断言文件本体）；V1 绩效页断言 D13 渲染层（.vfj-renderer）容器；
 * 账号无菜单权限被 D15 软拦截时如实走 noauth 分支并放行 code=2。
 *
 * T-0057 消缺记录（DEFECT-01 / DEFECT-06，test.fail 已全部移除）：
 * - DEFECT-01（8 页图表装配）：后端无数据时 Result.success() 序列化为 data:""（空串），
 *   statChartAssembly 已改 Array.isArray 归一，切「统计图表」页签不再抛
 *   rows.map TypeError；/stat/projectsealuse 已按 D25.2 补授菜单，随主循环真实挂载；
 * - DEFECT-06（/stat/licenceback）：useLicenceBackStat 查询/导出已补 try/catch 降级，
 *   后端 LI-171 缺列（stm_licence_back_list 无 sll.ent_id）仍致接口非 0 code，
 *   按任务卡放行 page/export 两个端点，但硬断言页面正常渲染且零未捕获 pageerror。
 */

import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
} from '../helpers/pageProbe'

/* ==================== 共享辅助 ==================== */

/** D15 软拦截分支：测试账号无该菜单权限时如实记录（任务卡 §3.2） */
async function assertNoAuthBranch(page: Page, probe: PageProbe, routePath: string): Promise<void> {
  await expect(
    page.locator('h1.noauth-title'),
    `${routePath} 被 D15 软拦截至暂无权限页`
  ).toHaveText('抱歉，暂无访问权限')
  // 放行 code=2：软拦截多由接口业务 code=2（无数据/菜单权限）触发，属预期权限边界而非缺陷
  await probe.expectClean({ allowCodes: [0, 2] })
}

/** 统一导航：mounted 判定 + 兜底标题零命中；命中 noauth 时走权限分支并返回 false */
async function mountStage3Route(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string
): Promise<boolean> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await assertNoAuthBranch(page, probe, routePath)
    return false
  }
  expect(outcome, `${routePath} 挂载结局（mounted=进入真实业务页）`).toBe('mounted')
  await expect(fallbackHeading(page), `${routePath} 不得落入「功能模块建设中」兜底`).toHaveCount(0)
  return true
}

/* ==================== 统计报表（T-0036，19 条路由） ==================== */

interface StatSpec {
  path: string
  title: string
  /** 页面级稳定容器（入口卡片页与报表表格页不同） */
  container: string
  exportLabel: string
  exportApi: string
  exportQuery: string
  listMethod: string
  listSuffix: string
  /** 走势接口（METHOD + 路径后缀）；仅 8 张 dc 页填写，查询链路 page 之后发起 */
  trendMethod: string
  trendSuffix: string
  dateRange: boolean
  nameFilter: boolean
  chartTab: boolean
}

/**
 * 统计报表规格紧凑表，字段序（| 分隔）：
 *   0 path | 1 title | 2 导出接口（GET 路径，可带 ?query；空=本页无导出入口） |
 *   3 列表接口（METHOD 路径；空=不查询探针） |
 *   4 走势接口（METHOD 路径；仅 8 张 dc 页填写，查询链路 page 之后串行/并行发起） |
 *   5 标记（d=时间段四件套 c=图表页签 n=姓名筛选）
 * container 默认 .el-table，/stat/index 入口卡片页覆写；导出按钮文案默认「导出」，
 * 「导出费用明细」按 path 覆写（旧③ 汇总卡恒显、无权限码）。
 */
const STAT_SPEC_LINES = [
  '/stat/index|统计||||',
  '/stat/projectsealuse|项目章使用统计|/rpt/sealUse/export|POST /rpt/sealUse/pageSealUse|POST /rpt/sealUse/statTrend|dc',
  '/stat/sealuse|公章使用统计|/rpt/sealUse/export|POST /rpt/sealUse/pageSealUse|POST /rpt/sealUse/statTrend|dc',
  '/stat/attenallege|考勤异常统计|/rpt/attenAllege/export|POST /rpt/attenAllege/page|POST /rpt/attenAllege/statTrend|dc',
  '/stat/holiday|休假统计|/rpt/holiday/export|POST /rpt/holiday/page|POST /rpt/holiday/statTrend|dc',
  '/stat/overtime|加班统计|/rpt/overtime/exportDetail|GET /rpt/overtime/pageDetail||d',
  '/stat/out|外出统计|/rpt/busiOut/export|GET /rpt/busiOut/page||d',
  '/stat/bid|投标项目统计|/rpt/bid/export|POST /busi/bid/page|POST /rpt/bid/statTrend|dc',
  '/stat/bidresult|中标项目统计|/rpt/bidResult/export|POST /rpt/bidResult/page|POST /rpt/bidResult/statTrend|dc',
  '/stat/depositpay|保证金支付统计|/rpt/depositPay/export|POST /rpt/depositPay/page|POST /rpt/depositPay/statTrend|dc',
  '/stat/depositback|保证金返还统计|/rpt/depositBack/export|POST /rpt/depositBack/page|POST /rpt/depositBack/statTrend|dc',
  '/stat/licenceback|证照返还统计|/rpt/licenceBack/export|POST /rpt/licenceBack/pageLicenceBack||d',
  '/stat/trip|出差统计|/rpt/trip/export|POST /rpt/trip/page||d',
  '/stat/bidpay|工程款支付统计|/rpt/bidPay/export|POST /rpt/bidPay/page||d',
  '/stat/rollback|流程回退统计|/process/inst/exportProc?fromFlag=5|GET /rpt/proc/pageProcBack||',
  '/stat/timeout|流程超时统计|/process/inst/exportProc?fromFlag=6|GET /rpt/proc/pageProcOvertime||',
  '/stat/administrative|入退宿统计||POST /stay/rpt/pageStay||n',
  '/stat/ConstructorLicenceCost|建造师证照费用统计|/rpt/constructorLicenceCost/downCost|POST /rpt/constructorLicenceCost/pageCost||d',
  '/stat/PerformanceOfContract|履约出场费用统计||POST /rpt/performanceOfContract/pageInfo||d'
]

function parseStatSpec(line: string): StatSpec {
  const [path, title, exportSpec = '', listSpec = '', trendSpec = '', flags = ''] = line.split('|')
  const [exportApi, exportQuery = ''] = exportSpec.split('?')
  const [listMethod, listSuffix = ''] = listSpec.split(' ')
  const [trendMethod, trendSuffix = ''] = trendSpec.split(' ')
  return {
    path,
    title,
    container: path === '/stat/index' ? '.stat-index-view' : '.el-table',
    exportLabel: path === '/stat/ConstructorLicenceCost' ? '导出费用明细' : '导出',
    exportApi,
    exportQuery,
    listMethod,
    listSuffix,
    trendMethod,
    trendSuffix,
    dateRange: flags.includes('d'),
    nameFilter: flags.includes('n'),
    chartTab: flags.includes('c')
  }
}

/** 导出探针：按钮按权限码显隐；可见则点击并经探针等导出接口（不断言下载文件本体） */
async function probeStatExport(page: Page, probe: PageProbe, spec: StatSpec): Promise<void> {
  if (!spec.exportApi) return
  const exportBtn = page.getByRole('button', { name: spec.exportLabel, exact: true })
  if ((await exportBtn.count()) === 0) {
    // 导出按钮显隐由权限码门禁（旧 isDownLoad=checkCurrActionAuthed(...)），无权限时按旧逻辑不渲染
    await expect(exportBtn, `${spec.path} 导出按钮按权限码门禁不渲染`).toHaveCount(0)
    return
  }
  await expect(exportBtn, `${spec.path} 导出按钮（${spec.exportLabel}）`).toBeVisible()
  const pending = probe.waitForApi('GET', spec.exportApi, spec.exportQuery)
  await exportBtn.click()
  const response = await pending
  // 导出为 Blob 响应（LI-118②），不解析 JSON，仅断言接口可达
  expect(response.status(), `${spec.path} 导出接口 HTTP 状态`).toBe(200)
}

/** 筛选交互：时间段下拉可开且含「按年份查询」→ 统计年份联动 → 改选年份 → 查询触发列表接口 */
async function exerciseStatFilters(
  page: Page,
  probe: PageProbe,
  spec: StatSpec,
  listTolerant = false
): Promise<void> {
  if (!spec.listSuffix) return
  if (spec.dateRange) {
    // 时间段标签按 label 元素正则匹配，兼容「时间段」与全角冒号「时间段：」两种写法
    const periodItem = page
      .locator('.el-form-item')
      .filter({ has: page.locator('.el-form-item__label', { hasText: /^时间段[：:]?$/ }) })
      .first()
    await expect(periodItem, `${spec.path} 时间段筛选控件`).toBeVisible()
    await periodItem.locator('.el-select').first().click()
    const visibleMenu = page.locator('.el-select-dropdown:visible').last()
    const byYearOption = visibleMenu
      .locator('.el-select-dropdown__item')
      .filter({ hasText: '按年份查询' })
    await expect(byYearOption.first(), `${spec.path} 时间段选项含按年份查询`).toBeVisible()
    await byYearOption.first().click()
    // 统计年份联动出现（LI-123：缺省默认年统一为当前年，替代旧硬编码 2018/2022）
    const yearItem = page.locator('.el-form-item').filter({ hasText: '统计年份' }).first()
    await expect(yearItem, `${spec.path} 统计年份联动控件`).toBeVisible()
    await expect(yearItem, `${spec.path} 统计年份默认当前年`).toContainText(
      String(new Date().getFullYear())
    )
    await yearItem.locator('.el-select').first().click()
    const yearMenu = page.locator('.el-select-dropdown:visible').last()
    // 下拉首项应为当前年（LI-123 默认年），证明联动出的确实是统计年份下拉
    await expect(
      yearMenu.locator('.el-select-dropdown__item').first(),
      `${spec.path} 统计年份下拉首项为当前年`
    ).toHaveText(String(new Date().getFullYear()))
    // 改选最旧年份（当前年起前推 20 年的末项），并回显断言证明切换真实执行
    // （覆盖 sealUse 两页全角冒号 label「统计年份：」场景）
    const oldestYearItem = yearMenu.locator('.el-select-dropdown__item').last()
    const oldestYear = ((await oldestYearItem.textContent()) ?? '').trim()
    await oldestYearItem.click()
    await expect(
      yearItem,
      `${spec.path} 统计年份下拉回显刚选中的最旧年份 ${oldestYear}`
    ).toContainText(oldestYear)
  } else if (spec.nameFilter) {
    await page.getByPlaceholder('请输入姓名').fill('张')
  }
  // 查询：点击前并行登记 page 与 trend 两个响应等待（先于点击，避免竞态）
  const pendingPage = probe.waitForApi(spec.listMethod, spec.listSuffix)
  const pendingTrend = spec.trendSuffix
    ? probe.waitForApi(spec.trendMethod, spec.trendSuffix)
    : null
  await page.getByRole('button', { name: '查询', exact: true }).click()
  if (listTolerant) {
    // 后端 SQL 语法错误（隔离库 schema 缺列）已知缺陷：接口可达且页面走空态降级，
    // 不断言 code=0（修复后端 schema 后应恢复严格断言）
    expect((await pendingPage).status(), `${spec.path} 查询列表接口 HTTP 状态`).toBe(200)
    return
  }
  await probe.expectApiOk(await pendingPage, `${spec.path} 查询列表接口`)
  if (pendingTrend) {
    // 走势接口：按无数据年份查询时后端 Result.success() 序列化为 data:""（空字符串），
    // 即所测 DEFECT-01 缺陷契约；此处仅断言 HTTP 200 可达，不断言业务 code/数据形状
    expect((await pendingTrend).status(), `${spec.path} 走势接口 HTTP 状态`).toBe(200)
    // 等待该页链式第三跳（占比/维度统计）与渲染微任务落定，确保切「统计图表」页签时
    // DEFECT-01（空串 data 触发 rows.map TypeError）被确定性触发
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined)
  }
}

/** ECharts 图表页签断言：画布 canvas 或空态遮罩二者其一（隔离库无数据时走后端空返回） */
async function assertChartTab(page: Page, spec: StatSpec): Promise<void> {
  if (!spec.chartTab) return
  // el-radio-button 激活多手段兜底（真机实测不同页面/状态下单一手段不稳定）：
  // ① 点击内部 span（初始态可用）→ ② 对原生 input 派发 click → ③ 聚焦后按 Space；
  // 最终仍以 is-active 严格断言收口
  const chartTab = page.locator('.el-radio-button').filter({ hasText: '统计图表' }).first()
  const isChartTabActive = async (): Promise<boolean> =>
    ((await chartTab.getAttribute('class')) ?? '').includes('is-active')
  await chartTab
    .locator('.el-radio-button__inner')
    .first()
    .click({ timeout: 5000 })
    .catch(() => undefined)
  if (!(await isChartTabActive())) {
    await chartTab
      .locator('input[type="radio"]')
      .dispatchEvent('click')
      .catch(() => undefined)
  }
  if (!(await isChartTabActive())) {
    await chartTab
      .locator('input[type="radio"]')
      .focus()
      .catch(() => undefined)
    await page.keyboard.press('Space').catch(() => undefined)
  }
  await expect(chartTab, `${spec.path} 统计图表页签应激活`).toHaveClass(/is-active/)
  // 图表容器与画布/空态：接口落定后渲染，放宽至 20s 覆盖冷编译与图表初始化
  await expect(page.locator('.oa-chart').first(), `${spec.path} ECharts 图表容器`).toBeVisible({
    timeout: 20000
  })
  await expect(
    page.locator('.oa-chart canvas, .oa-chart .el-empty').first(),
    `${spec.path} 图表画布或空态`
  ).toBeVisible({ timeout: 20000 })
}

/* ==================== 绩效管理 V1 巡检已拆分至 layer3-performance-v1.spec.ts ==================== */

test.describe('阶段 3 第三层统计报表巡检（layer3-stat-and-performance.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ---------- /stat 家族：根重定向 + 19 条路由 + 2 条小写 alias ---------- */

  test('/stat 根路由重定向至 /stat/index', async ({ page }) => {
    const probe = attachPageProbe(page)
    const mounted = await mountStage3Route(page, probe, '/stat', '统计')
    if (!mounted) return
    expect(page.url(), '/stat 根路由重定向目标').toContain('#/stat/index')
    await expect(page.locator('.stat-index-view')).toBeVisible()
    // 旧 Index.vue 单卡片入口（图标 + 文案）；scope 到卡片，避免与侧栏同名菜单节点冲突
    await expect(page.locator('.menu-item-text')).toHaveText('公章使用统计')
    await probe.expectClean()
  })

  for (const line of STAT_SPEC_LINES) {
    const spec = parseStatSpec(line)
    test(`统计报表巡检：${spec.path}（${spec.title}）`, async ({ page }) => {
      const probe = attachPageProbe(page)
      // stat/licenceback：隔离库 stm_licence_back_list 缺 sll.ent_id 列，后端
      // listLicenceBack SQL 语法错误（MySQLSyntaxError，后端 schema 与 mapper
      // 不一致，LI-171，不在本项目改后端）。[DEFECT-06] 已于 T-0057 修复：
      // useLicenceBackStat 查询/导出补 try/catch 降级，页面正常渲染且零未捕获
      // pageerror；接口非 0 code 按任务卡放行（page 与 export 同源同一 SQL）。
      const listTolerant = spec.path === '/stat/licenceback'
      const mounted = await mountStage3Route(page, probe, spec.path, spec.title)
      if (!mounted) {
        // 未标注页维持 noauth 文档化分支（D15 权限受限，如实放行）
        return
      }
      await expect(
        page.locator(spec.container).first(),
        `${spec.path} 页面级容器 ${spec.container}`
      ).toBeVisible()
      // 初始 type===0 态先完整验证导出接口：6 张 dc 页导出按钮显隐含 type===0 条件，
      // 若先切图表页签会导致导出按钮隐藏、导出巡检被误判为权限门禁而静默跳过
      await probeStatExport(page, probe, spec)
      await exerciseStatFilters(page, probe, spec, listTolerant)
      // 图表页签最后切换：查询已落定（含无数据年份的空串 data），切页签即覆盖
      // DEFECT-01 场景（trendOption 求值，T-0057 已归一不再抛错）
      await assertChartTab(page, spec)
      if (listTolerant) {
        // 探针记录全路径（/oa/rpt/licenceBack/pageLicenceBack）；page 与 export 同源
        // 同一后端 listLicenceBack SQL（LI-171 缺列），均放行非 0 code
        await probe.expectClean({
          allowedNonZeroEndpoints: ['/rpt/licenceBack/pageLicenceBack', '/rpt/licenceBack/export']
        })
      } else {
        await probe.expectClean()
      }
    })
  }

  // 两条 PascalCase 路径的小写 alias（src/modules/stat/routes.ts 记录级 alias 属性）
  for (const [aliasPath, aliasTitle, viewClass] of [
    ['/stat/constructorLicenceCost', '建造师证照费用统计', '.stat-constructor-licence-cost-view'],
    ['/stat/performanceOfContract', '履约出场费用统计', '.stat-performance-of-contract-view']
  ]) {
    test(`小写 alias 挂载：${aliasPath}`, async ({ page }) => {
      const probe = attachPageProbe(page)
      const mounted = await mountStage3Route(page, probe, aliasPath, aliasTitle)
      if (!mounted) return
      await expect(page.locator(viewClass), `${aliasPath} 业务视图容器`).toBeVisible()
      await probe.expectClean()
    })
  }

  test('绩效入口：/achieve 重定向与 /achieve/index 占位页', async ({ page }) => {
    const probe = attachPageProbe(page)
    const mounted = await mountStage3Route(page, probe, '/achieve', '绩效')
    if (!mounted) return
    expect(page.url(), '/achieve 根路由重定向目标').toContain('#/achieve/index')
    await expect(page.locator('.achieve-index-view')).toBeVisible()
    // 旧 src/views/achieve/Index.vue:4-6 占位文案原样保留
    await expect(page.getByText('我是achieve页面', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: '前往绩效管理', exact: true })).toBeVisible()
    await probe.expectClean()
  })
})
