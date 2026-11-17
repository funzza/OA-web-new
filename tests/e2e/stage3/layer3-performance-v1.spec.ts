/**
 * T-0056 阶段 3 第三层 · 绩效管理 V1 全域 E2E 巡检（layer3-performance-v1.spec.ts）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent C 分片）；路由清单与 meta.title 逐条对照
 * src/modules/performance-v1/routes.ts（自 layer3-stat-and-performance.spec.ts 拆分，
 * 单文件 ≤ 400 行自律规范）。
 * 断言策略（任务卡 §3）：每条路由 mounted + 无兜底 + 页面级稳定容器 + 探针零噪音；
 * V1 绩效页断言 D13 渲染层（.vfj-renderer）容器；账号无菜单权限被 D15 软拦截时
 * 如实走 noauth 分支并放行 code=2。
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

/* ==================== 绩效管理 V1（T-0037，根 + 20 条子记录） ==================== */

interface PerfV1Spec {
  path: string
  title: string
  /** 关键容器 CSS（逗号分隔=任一可见：启用态业务容器或未启用守卫态） */
  container: string
  /** D13 动态表单渲染层/四拦截态断言 */
  vformLayer: boolean
  /** T-0037 骨架占位文案 */
  stubText: string
}

/**
 * 绩效 V1 规格紧凑表，字段序（| 分隔）：
 *   0 path | 1 title | 2 关键容器 CSS | 3 标记（v=渲染层/拦截态断言 s=骨架占位文案）
 * 占位文案按 path 从 PERF_V1_STUBS 取（T-0037 骨架阶段保真的静态占位页）。
 */
const PERF_V1_SPEC_LINES = [
  '/performance/MyPerformanceResult|我的考核成绩|.my-performance-result|s',
  '/performance/MyPerformanceReport|绩效考核表填报|.my-performance-report|v',
  '/performance/SubordinatePerformanceScore|绩效考核打分|.perf-score-view|',
  '/performance/SubordinatePerformanceResult|下属绩效管理|.perf-result-view|',
  '/performance/EmployeeSetting|员工考核设置|.employee-setting-view, .guard-container|',
  '/performance/DepartmentSetting|部门考核设置|.department-setting-view, .guard-container|',
  '/performance/settings/general|考核总体设置|.general-settings|',
  '/performance/FormDesigner|考核表设计|.form-editor-shell|',
  '/performance/FormRender|考核表查看|.form-render-view|',
  '/performance/EmployeeConfigDetail|员工考核配置|.employee-config-detail|',
  '/performance/ResultManagement|员工考核结果|.result-view|',
  '/performance/progressManagement|报送进度管理|.progress-management-view|',
  '/performance/progressDetail|进度详情|.progress-detail-view|',
  '/performance/resultSummary|绩效考核成绩汇总|.summary-view|',
  '/performance/MutualEvaluation|部门互评|.summary-label, .guard-container|',
  '/performance/SelfEvaluation|部门自评|.state-container|',
  '/performance/DepartmentScoring|部门考核打分|.summary-label, .guard-container|',
  '/performance/EmployeeAssessmentResult|员工考核结果|.result-view|'
]

/** T-0037 骨架占位文案（旧静态占位页等价迁移，非缺陷） */
const PERF_V1_STUBS: Record<string, string> = {
  '/performance/MyPerformanceResult': '我的考核成绩功能正在建设中'
}

function parsePerfV1Spec(line: string): PerfV1Spec {
  const [path, title, container = '', marks = ''] = line.split('|')
  return {
    path,
    title,
    container,
    vformLayer: marks.includes('v'),
    stubText: PERF_V1_STUBS[path] ?? ''
  }
}

const PERF_V1_ROUTES: PerfV1Spec[] = PERF_V1_SPEC_LINES.map(parsePerfV1Spec)

test.describe('阶段 3 第三层绩效管理 V1 巡检（layer3-performance-v1.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  test('/performance 根路由重定向至 /performance/MyPerformanceReport', async ({ page }) => {
    const probe = attachPageProbe(page)
    const mounted = await mountStage3Route(page, probe, '/performance', '绩效考核表填报')
    if (!mounted) return
    expect(page.url(), '/performance 根路由重定向目标').toContain(
      '#/performance/MyPerformanceReport'
    )
    await probe.expectClean()
  })

  // 旧月度/季度页签仅剩重定向记录（src/modules/performance-v1/routes.ts:127-139，
  // redirect 至 /performance/EmployeeAssessmentResult），重定向后 URL 不再含原路径，
  // 故不走 gotoStage3Route（其目标串匹配会永远落空），直接断言重定向结局
  const LEGACY_TAB_PATHS = ['/performance/MonthlyEvaluation', '/performance/QuarterlyEvaluation']
  test('旧页签重定向：MonthlyEvaluation 与 QuarterlyEvaluation', async ({ page }) => {
    const probe = attachPageProbe(page)
    let sawNoAuth = false
    for (const legacyPath of LEGACY_TAB_PATHS) {
      await page.goto(`/#${legacyPath}`)
      await expect
        .poll(
          () =>
            page.url().includes('#/performance/EmployeeAssessmentResult') ||
            page.url().includes('#/auth/noauth'),
          { timeout: 25000, message: `${legacyPath} 应重定向至员工考核结果页或权限页` }
        )
        .toBe(true)
      if (page.url().includes('#/auth/noauth')) {
        sawNoAuth = true
        await expect(page.locator('h1.noauth-title')).toHaveText('抱歉，暂无访问权限')
      } else {
        await expect(fallbackHeading(page), `${legacyPath} 重定向后不得落入兜底`).toHaveCount(0)
        await expect(
          page.locator('.result-view'),
          `${legacyPath} 重定向后员工考核结果页`
        ).toBeVisible()
      }
    }
    // 命中过权限拦截时放行 code=2（软拦截的接口侧信号），否则严格零放行
    await probe.expectClean(sawNoAuth ? { allowCodes: [0, 2] } : undefined)
  })

  for (const spec of PERF_V1_ROUTES) {
    test(`绩效 V1 巡检：${spec.path}（${spec.title}）`, async ({ page }) => {
      const probe = attachPageProbe(page)
      const mounted = await mountStage3Route(page, probe, spec.path, spec.title)
      if (!mounted) return
      // 关键容器（逗号分隔=任一可见：启用态业务容器或未启用守卫态）
      await expect(
        page.locator(spec.container).first(),
        `${spec.path} 页面级容器 ${spec.container}`
      ).toBeVisible()
      if (spec.vformLayer) {
        // 初始化链落定后：填报主内容（含 D13 渲染层）与四拦截态必有其一可见
        await expect(
          page
            .locator('.my-performance-report .report-main .vfj-renderer, .report-intercept-state')
            .first(),
          `${spec.path} 动态表单渲染层容器或四拦截态`
        ).toBeVisible()
      }
      if (spec.stubText) {
        // T-0037 骨架占位页（旧静态占位等价迁移）：如实断言占位文案可见
        await expect(
          page.getByText(spec.stubText, { exact: true }),
          `${spec.path} 骨架占位文案`
        ).toBeVisible()
      }
      await probe.expectClean()
    })
  }

  test('考核表设计器三栏与结构树：/performance/FormDesigner 深测', async ({ page }) => {
    const probe = attachPageProbe(page)
    const mounted = await mountStage3Route(page, probe, '/performance/FormDesigner', '考核表设计')
    if (!mounted) return
    // 旧 UMD 在用能力收敛：标题 + 工具栏（加载模板/新增字段/新增行/保存表单）
    await expect(page.getByText('HF绩效考核表设计', { exact: true })).toBeVisible()
    for (const label of ['加载模板', '新增字段', '新增行', '保存表单']) {
      await expect(
        page.getByRole('button', { name: label, exact: true }),
        `设计器工具栏按钮「${label}」`
      ).toBeVisible()
    }
    // 三栏：结构树 + 预览画布（D13 渲染层）+ 属性面板
    await expect(page.locator('.structure-tree-panel')).toBeVisible()
    await expect(page.locator('.editor-preview .vfj-renderer')).toBeVisible()
    await expect(page.locator('.property-aside')).toBeVisible()
    // 左栏结构树：有文档渲染 el-tree，无文档渲染空态文案
    await expect(
      page.locator('.structure-tree-panel .el-tree, .structure-tree-panel .tree-empty').first(),
      '结构树或空态'
    ).toBeVisible()
    await probe.expectClean()
  })
})
