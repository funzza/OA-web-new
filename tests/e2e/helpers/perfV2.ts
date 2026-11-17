/**
 * T-0056 绩效 V2 巡检共享基础设施（layer3-stat-and-performance-part2/part3.spec.ts 共用）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent C 分片）；自原 part2 单文件抽取
 * （单文件 ≤ 400 行自律规范）。
 */

import { expect, type Page } from '@playwright/test'
import {
  gotoStage3Route,
  fallbackHeading,
  type PageProbe,
  type ExpectCleanOptions
} from './pageProbe'

/* ==================== 通用辅助 ==================== */

/** 紧凑可见性断言（页面/作用域定位器 + 中文说明） */
export async function see(locator: ReturnType<Page['locator']>, message: string): Promise<void> {
  await expect(locator.first(), message).toBeVisible()
}

/** 列表表格或文档化空态（隔离库无数据时如实落空态，不伪造数据） */
export async function seeListOrEmpty(page: Page, c: string, message: string): Promise<void> {
  await expect(page.locator(`${c} .el-table, ${c} .el-empty`).first(), message).toBeVisible()
}

/** 探针放行选项：命中过权限拦截时放行 code=2（软拦截的接口侧信号） */
export function cleanOpts(noAuth: boolean): ExpectCleanOptions | undefined {
  return noAuth ? { allowCodes: [0, 2] } : undefined
}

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
export async function mountStage3Route(
  page: Page,
  probe: PageProbe,
  spec: V2Spec
): Promise<boolean> {
  const outcome = await gotoStage3Route(page, spec.path, { title: spec.title })
  if (outcome === 'noauth') {
    await assertNoAuthBranch(page, probe, spec.path)
    return false
  }
  expect(outcome, `${spec.path} 挂载结局（mounted=进入真实业务页）`).toBe('mounted')
  await expect(fallbackHeading(page), `${spec.path} 不得落入「功能模块建设中」兜底`).toHaveCount(0)
  return true
}

/* ==================== V2 路由规格表（settings 8 + eval 9 + HR 7） ==================== */

export interface V2Spec {
  path: string
  title: string
  /** 页面根容器（稳定 class） */
  container: string
  /** 进入页面即发起的入口接口（周期发现或自评任务列表） */
  entryApi: string
  /** 选中周期后加载的主列表接口（空=本页无列表，如撤回/替换查询表单页） */
  listApi: string
}

const SELF_FORM_ENTRIES_API = '/performance/appraisal/v2/forms/me/entries'
const DISCOVER_API = '/performance/appraisal/v2/periods/discover'

/**
 * 规格紧凑表字段序（| 分隔）：0 path | 1 title | 2 页面根容器 |
 * 3 入口接口标记（e=自评任务列表，缺省=周期发现）| 4 主列表接口后缀。
 * 表内 23 条 + employees/:staffId 参数路由（见专用双路断言）= 24 条，
 * 与三份 routes.ts 逐条一致；路径大小写按 routes.ts 原样。
 */
const V2_SPEC_LINES = [
  '/performance/settings/personal-schemes|个人考核系数设置|.personal-schemes-view||',
  '/performance/settings/department-schemes|部门考核系数设置|.department-schemes-page||',
  '/performance/settings/departments|部门考核设置|.department-config-page||',
  '/performance/settings/employees|员工考核设置|.employee-config-page||/performance/appraisal/v2/employee-configs',
  '/performance/settings/preflight|配置完整性检查|.preflight-page||',
  '/performance/settings/publication-groups|发布组设置|.publication-groups-page||',
  '/performance/settings/templates|考核表模板管理|.templates-page||/performance/appraisal/v2/templates',
  '/performance/my/report|工作内容及进度汇报|.self-form-page|e|',
  '/performance/evaluator/score|员工绩效评分|.evaluator-score-page|',
  '/performance/employee/objections|我的异议处理|.objection-handle-page|',
  '/performance/my/result|考核结果|.personal-result-page|',
  '/performance/department/mutual|部门互评|.mutual-evaluation-page|',
  '/performance/department/final|部门最终评定|.final-rating-page|',
  '/performance/department/official|部门正式结果|.official-result-page|',
  '/performance/department/history|部门正式结果历史|.department-history-page|',
  '/performance/department/mutual-withdraw|部门互评撤回|.mutual-withdraw-page|',
  '/performance/results|员工考核结果查询|.result-query-page||/performance/appraisal/v2/results',
  '/performance/summaries|当期考核结果汇总|.summary-page||/performance/appraisal/v2/summaries',
  '/performance/progress|考核进度|.progress-page||/performance/appraisal/v2/progress/employees',
  '/performance/scores/withdraw|评分撤回|.score-withdraw-page||',
  '/performance/assignment/employee-replace|员工考评人替换|.employee-replace-page||',
  '/performance/assignment/department-replace|部门考评人替换|.department-replace-page||/performance/appraisal/v2/departments/assignment-targets',
  '/performance/results/publication|结果待发布|.publication-page||/performance/appraisal/v2/publications/group-candidates'
]

function parseV2Spec(line: string): V2Spec {
  const [path, title, container = '', marks = '', listApi = ''] = line.split('|')
  return {
    path,
    title,
    container,
    entryApi: marks.includes('e') ? SELF_FORM_ENTRIES_API : DISCOVER_API,
    listApi
  }
}

const V2_SPECS: V2Spec[] = V2_SPEC_LINES.map(parseV2Spec)

/** 全量 V2 规格（逐条巡检循环复用） */
export const V2_SPECS_EXPORT = V2_SPECS

/** 按 path 取规格（深测用例复用） */
export function v2Spec(path: string): V2Spec {
  const found = V2_SPECS.find((spec) => spec.path === path)
  if (!found) throw new Error(`V2 规格表缺少路由：${path}`)
  return found
}

/**
 * 部门最终评定路由（T-0057 · DEFECT-03 消缺后显式断言用）：账号非任何部门最终
 * 评定人时入口业务错误（PERF_DATA_SCOPE）必须落为页面错误态（el-alert + 重试）
 * 或正常列表/空态，绝不泄漏未捕获 pageerror（修复前为未捕获 pageerror）。
 */
export const FINAL_RATING_PATH = '/performance/department/final'

/**
 * 数据前置受限路由（隔离库无开放考核周期/无对应任务数据）：入口或列表接口返回
 * code=-1 属后端业务拒绝，页面走文档化降级态（错误提示/空态），真机实测已见
 * （my/report「本人任务加载失败」、mutual 互评数据为空、department/final 账号
 * 非最终评定人的 PERF_DATA_SCOPE）。验收报告 §六 单列；对这些端点放行非零
 * code，不断言业务成功，也不伪造数据。
 */
export const V2_DATA_LIMITED_ENDPOINTS: Record<string, string[]> = {
  '/performance/my/report': ['/performance/appraisal/v2/forms/me/entries'],
  '/performance/department/mutual': ['/performance/appraisal/v2/mutual/evaluations'],
  // 部门最终评定：入口 discover 或目标列表 final-targets 任一承载账号数据范围
  // 拒绝（真机实测 PERF_DATA_SCOPE），均属文档化降级（T-0057/DEFECT-03 修复后
  // 页面渲染错误态 + 重试且零 pageerror）
  [FINAL_RATING_PATH]: [
    '/performance/appraisal/v2/departments/final-targets',
    '/performance/appraisal/v2/periods/discover'
  ]
}

/** V2 落定标记（任一可见即落定）：周期选择区/空态/权限块/错误提示/各页主内容容器 */
const V2_SETTLED_MARKERS =
  '.period-selector, .period-context, .el-empty, .el-result__title, .page-alert, .error-alert, .task-chooser, .assignments-panel, .section-card, .el-table, .el-tabs, .status-band, .cycle-band, .preflight-actions'

/** V2 页面落定态：上述标记必有其一可见（证明渲染出文档化的真实内容而非空白/挂起） */
async function expectV2Settled(page: Page, path: string): Promise<void> {
  await expect(
    page.locator(V2_SETTLED_MARKERS).first(),
    `${path} 周期发现/空态/权限态/主内容落定`
  ).toBeVisible()
}

export interface V2OpenState {
  mounted: boolean
  /** 周期选择区可见（发现到周期）；页内无访问权限块（接口未必发起） */
  hasPeriod: boolean
  noAuth: boolean
}

/**
 * V2 深测共用开场：导航 → 根容器 → 落定态 → 入口接口 → 周期默认选中值。
 * 调用方若需等待主列表接口，必须在调用本函数前注册 waitForApi（只监听未来响应）。
 */
export async function openV2Page(page: Page, probe: PageProbe, spec: V2Spec): Promise<V2OpenState> {
  const entryPending = probe.waitForApi('GET', spec.entryApi)
  const mounted = await mountStage3Route(page, probe, spec)
  if (!mounted) return { mounted: false, hasPeriod: false, noAuth: true }
  await see(page.locator(spec.container), `${spec.path} 页面级容器`)
  await expectV2Settled(page, spec.path)
  const noAuth = (await page.locator('.el-result__title', { hasText: '无访问权限' }).count()) > 0
  const hasPeriod = (await page.locator('.period-selector').count()) > 0
  if (!noAuth) {
    const entryRes = await entryPending
    expect(entryRes.status(), `${spec.path} 入口接口 HTTP 状态`).toBe(200)
    const entryBody = (await entryRes.json()) as { code?: number }
    if (entryBody.code === 0) {
      // 严格口径：入口接口业务成功
    } else {
      // 数据前置受限（无开放周期/无任务）：页面应走文档化降级态而非白屏
      await expect(
        page.locator('.el-alert, .el-empty, .error-alert, .el-result__title').first(),
        `${spec.path} 入口业务错误的文档化降级态（错误提示/空态）`
      ).toBeVisible()
    }
    if (hasPeriod) {
      const select = page.locator('.period-selector .el-select').first()
      if (await select.count()) {
        await see(select.locator('.el-select__selected-item'), `${spec.path} 考核周期默认选中值`)
      }
    }
  }
  return { mounted: true, hasPeriod, noAuth }
}
