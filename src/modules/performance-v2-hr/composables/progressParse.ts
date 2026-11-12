/**
 * 员工考核进度严格解析（T-0040）
 *
 * 移植旧 progressModel.js 的 employee-progress.v1 与催办响应解析面（基准
 * 76d3468，:606-952 解析器 + :501-604 催办解析，行为零改动；仅做 TS 化）。
 *
 * 解析严格 fail-closed：schemaVersion 不符、周期不符、分页畸形、必填字段
 * 缺失/类型错误、未知枚举、不可能的考核人计数不变式，一律以
 * ProgressResponseError 拒绝整包，页面展示「进度信息暂无法确认」并重试，
 * 绝不推导完成度、绝不渲染原始英文枚举、绝不把错误当空数据。可空字段保持
 * null 并以显式占位渲染——内部编号绝不冒充用户姓名。
 */
import type { ApiResult } from '@/types/api'
import {
  EMPLOYEE_PROGRESS_STATUSES,
  type EmployeeProgressStatus,
  type ProgressPeriodIdentity
} from '@/api/performance-v2-hr/progress'

/** employee-progress.v1 两个端点的冻结 schemaVersion（旧 progressModel.js:125） */
export const EMPLOYEE_PROGRESS_SCHEMA_VERSION = 'employee-progress.v1'

/** 自评提交情况五枚举（shared SPEC §5，旧 :137-143） */
export const EMPLOYEE_SELF_ASSESSMENT_STATES = [
  'PENDING',
  'DRAFT',
  'RETURNED',
  'SUBMITTED',
  'UNKNOWN'
] as const
export type SelfAssessmentState = (typeof EMPLOYEE_SELF_ASSESSMENT_STATES)[number]

/** 考核人评分状态六枚举（shared SPEC §5，旧 :146-153） */
export const EMPLOYEE_EVALUATOR_STATES = [
  'WAITING_SELF',
  'NOT_STARTED',
  'DRAFT',
  'SUBMITTED',
  'WITHDRAWN',
  'UNKNOWN'
] as const
export type EvaluatorState = (typeof EMPLOYEE_EVALUATOR_STATES)[number]

/** 考核人完成摘要三枚举（shared SPEC §4，旧 :156-160） */
export const EMPLOYEE_EVALUATOR_COMPLETION = ['COMPLETED', 'INCOMPLETE', 'UNKNOWN'] as const
export type EvaluatorCompletion = (typeof EMPLOYEE_EVALUATOR_COMPLETION)[number]

/** 可空自评/考核人评分对象（employee-progress.v1 加性字段；分值一律整数或 null） */
export interface EmployeeScoreProjection {
  kpiScore: number | null
  bonus: number | null
  deduction: number | null
  totalScore: number | null
}

/** 考核人评分对象另带布尔 submitted：false=已保存未报送草稿（标注「未报送」） */
export interface EvaluatorScoreProjection extends EmployeeScoreProjection {
  submitted: boolean
}

/** 考核人评分明细行 */
export interface EvaluatorProgressEntry {
  assignmentNo: number | null
  evaluatorId: number | null
  evaluatorName: string | null
  state: EvaluatorState
  score: EvaluatorScoreProjection | null
}

/** 解析后的员工进度行（展示形态） */
export interface EmployeeProgressRow {
  staffId: number
  staffName: string | null
  currentOrgId: number | null
  currentOrgName: string | null
  progressStatus: EmployeeProgressStatus
  configurationComplete: boolean | null
  selfAssessmentState: SelfAssessmentState
  selfScore: EmployeeScoreProjection | null
  evaluatorProgress: EvaluatorProgressEntry[]
  pendingReasons: string[]
  departmentMutual: Record<string, unknown> | null
  finalResult: Record<string, unknown> | null
}

/** GET /progress/employees 严格解析结果 */
export interface ParsedEmployeeProgressList {
  schemaVersion: string
  period: ProgressPeriodIdentity
  items: EmployeeProgressRow[]
  page: number
  pageSize: number
  total: number
  hasNext: boolean
}

/** options 部门项 */
export interface ProgressOptionDepartment {
  orgId: number
  orgName: string | null
}

/** options 考核人完成摘要项 */
export interface ProgressOptionEvaluator {
  evaluatorId: number
  evaluatorName: string | null
  completion: EvaluatorCompletion
  expectedTaskCount: number | null
  submittedTaskCount: number | null
  reason: string | null
}

/** GET /progress/employees/options 严格解析结果 */
export interface ParsedProgressOptions {
  schemaVersion: string
  period: ProgressPeriodIdentity
  departments: ProgressOptionDepartment[]
  evaluators: ProgressOptionEvaluator[]
}

/** 严格解析失败错误与类型守卫统一由 progressGuards 提供（拆分以满足 400 行门禁） */
export { isProgressResponseError } from './progressGuards'
import {
  invalidEnvelope,
  isNonNegativeInteger,
  isNullableScoreInteger,
  isNullableString,
  isPeriodIdentity,
  isPlainObject,
  isPositiveInteger,
  requireStringEnum
} from './progressGuards'

/**
 * 解析加性评分对象（items[].selfScore 或 evaluatorProgress[].score，旧 :650-665）：
 * 缺字段（旧后端无加性字段）与显式 null 都降级为 null、绝不渲染分数；出现的
 * 对象必须携带冻结形状——每个分值是整数或 null，其他形状拒绝整行。
 */
function parseOptionalScoreObject(
  value: unknown,
  description: string
): EmployeeScoreProjection | null {
  if (value === null || value === undefined) return null
  if (!isPlainObject(value)) {
    throw invalidEnvelope('员工考核进度行的' + description + '无效')
  }
  if (
    !isNullableScoreInteger(value.kpiScore) ||
    !isNullableScoreInteger(value.bonus) ||
    !isNullableScoreInteger(value.deduction) ||
    !isNullableScoreInteger(value.totalScore)
  ) {
    throw invalidEnvelope('员工考核进度行的' + description + '无效')
  }
  return {
    kpiScore: value.kpiScore as number | null,
    bonus: value.bonus as number | null,
    deduction: value.deduction as number | null,
    totalScore: value.totalScore as number | null
  }
}

/** 考核人评分对象追加布尔 submitted 冻结标记（旧 :672-680） */
function parseEvaluatorScoreObject(value: unknown): EvaluatorScoreProjection | null {
  const parsed = parseOptionalScoreObject(value, '考核人评分')
  if (!parsed) return null
  if (typeof (value as { submitted?: unknown }).submitted !== 'boolean') {
    throw invalidEnvelope('员工考核进度行的考核人评分报送标记无效')
  }
  return { ...parsed, submitted: (value as { submitted: boolean }).submitted }
}

/**
 * departmentMutual/finalResult 可选旧版区段（shared SPEC §3）：按旧 /progress
 * 结构原样透传的参考上下文，绝不是员工最终结果（旧 :689-698）。
 */
function normalizeOptionalLegacySection(section: unknown): Record<string, unknown> | null {
  if (section === null || section === undefined) return null
  if (!isPlainObject(section)) {
    throw invalidEnvelope('员工考核进度关联部门参考区段格式无效')
  }
  return section
}

/**
 * 把一行 employee-progress.v1 归一为展示形态并严格校验全部必填字段/类型/枚举
 * （旧 :711-778）。未知值拒绝整行 → 页面 fail-closed；可空字段原样保持 null；
 * 内部身份仅用于选择，绝不渲染为用户姓名。
 */
export function employeeProgressRowDisplay(row: unknown): EmployeeProgressRow | null {
  if (!isPlainObject(row)) return null
  if (!isPositiveInteger(row.staffId)) {
    throw invalidEnvelope('员工考核进度行缺少有效员工编号')
  }
  if (!isNullableString(row.staffName)) {
    throw invalidEnvelope('员工考核进度行的员工姓名无效')
  }
  if (!(row.currentOrgId === null || isPositiveInteger(row.currentOrgId))) {
    throw invalidEnvelope('员工考核进度行的当前部门编号无效')
  }
  if (!isNullableString(row.currentOrgName)) {
    throw invalidEnvelope('员工考核进度行的当前部门名称无效')
  }
  if (!Array.isArray(row.evaluatorProgress)) {
    throw invalidEnvelope('员工考核进度行缺少考核人评分明细')
  }
  const evaluatorProgress: EvaluatorProgressEntry[] = row.evaluatorProgress.map((item: unknown) => {
    if (!isPlainObject(item)) {
      throw invalidEnvelope('员工考核进度行的考核人评分明细无效')
    }
    if (!(item.assignmentNo === null || isPositiveInteger(item.assignmentNo))) {
      throw invalidEnvelope('员工考核进度行的评分任务编号无效')
    }
    if (!(item.evaluatorId === null || isPositiveInteger(item.evaluatorId))) {
      throw invalidEnvelope('员工考核进度行的考核人编号无效')
    }
    if (!isNullableString(item.evaluatorName)) {
      throw invalidEnvelope('员工考核进度行的考核人姓名无效')
    }
    return {
      assignmentNo: (item.assignmentNo as number | null) ?? null,
      evaluatorId: (item.evaluatorId as number | null) ?? null,
      evaluatorName: (item.evaluatorName as string | null) ?? null,
      state: requireStringEnum(item.state, EMPLOYEE_EVALUATOR_STATES, '考核人评分状态'),
      score: parseEvaluatorScoreObject(item.score)
    }
  })
  if (!Array.isArray(row.pendingReasons)) {
    throw invalidEnvelope('员工考核进度行的尚欠事项无效')
  }
  row.pendingReasons.forEach((reason: unknown) => {
    if (typeof reason !== 'string') {
      throw invalidEnvelope('员工考核进度行的尚欠事项文案无效')
    }
  })
  if (
    row.configurationComplete !== true &&
    row.configurationComplete !== false &&
    row.configurationComplete !== null
  ) {
    throw invalidEnvelope('员工考核进度行的配置完成标记无效')
  }
  return {
    staffId: row.staffId,
    staffName: row.staffName ?? null,
    currentOrgId: (row.currentOrgId as number | null) ?? null,
    currentOrgName: (row.currentOrgName as string | null) ?? null,
    progressStatus: requireStringEnum(
      row.progressStatus,
      EMPLOYEE_PROGRESS_STATUSES,
      '员工考核进度'
    ),
    configurationComplete: row.configurationComplete as boolean | null,
    selfAssessmentState: requireStringEnum(
      row.selfAssessmentState,
      EMPLOYEE_SELF_ASSESSMENT_STATES,
      '自评状态'
    ),
    selfScore: parseOptionalScoreObject(row.selfScore, '自评分'),
    evaluatorProgress,
    pendingReasons: row.pendingReasons.slice() as string[],
    departmentMutual: normalizeOptionalLegacySection(row.departmentMutual),
    finalResult: normalizeOptionalLegacySection(row.finalResult)
  }
}

/**
 * 解析 GET /progress/employees 分页信封（旧 :791-843）：schemaVersion 必须
 * 等于 employee-progress.v1、返回周期必须等于请求周期、分页自洽、每行严格
 * 校验；任一不符拒绝整包 → 页面 fail-closed。
 */
export function parseEmployeeProgressListEnvelope(
  envelope: ApiResult<unknown> | null | undefined,
  requestedPeriod: { periodType: string | null; periodKey: string | null },
  requestedPage: number
): ParsedEmployeeProgressList {
  const data = envelope?.data as Record<string, unknown> | null | undefined
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('员工考核进度响应无效，请稍后重试')
  }
  if (data.schemaVersion !== EMPLOYEE_PROGRESS_SCHEMA_VERSION) {
    throw invalidEnvelope('员工考核进度接口版本与当前页面不一致，进度信息暂无法确认')
  }
  const period = data.period
  if (
    !isPeriodIdentity(period) ||
    period.periodType !== requestedPeriod.periodType ||
    period.periodKey !== requestedPeriod.periodKey
  ) {
    throw invalidEnvelope('员工考核进度响应周期与请求不一致，进度信息暂无法确认')
  }
  if (!Array.isArray(data.items)) {
    throw invalidEnvelope('员工考核进度响应缺少 items')
  }
  if (!isNonNegativeInteger(data.total)) {
    throw invalidEnvelope('员工考核进度总数无效')
  }
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidEnvelope('员工考核进度分页与请求不一致')
  }
  if (!isPositiveInteger(data.pageSize)) {
    throw invalidEnvelope('员工考核进度分页大小无效')
  }
  if (typeof data.hasNext !== 'boolean') {
    throw invalidEnvelope('员工考核进度分页标记无效')
  }
  if (data.hasNext && data.items.length === 0) {
    throw invalidEnvelope('员工考核进度分页不再推进')
  }
  const items = data.items.map((row: unknown) => {
    const display = employeeProgressRowDisplay(row)
    if (display === null) {
      // 空缺行对这份冻结契约即畸形：fail-closed，绝不进入页面 UI。
      throw invalidEnvelope('员工考核进度行缺失')
    }
    return display
  })
  return {
    schemaVersion: data.schemaVersion as string,
    period: { periodType: period.periodType, periodKey: period.periodKey },
    items,
    page: data.page,
    pageSize: data.pageSize,
    total: data.total,
    hasNext: data.hasNext
  }
}

/**
 * options 完成摘要计数不变式（shared SPEC §4，旧 :845-869）：COMPLETED 需
 * expected==submitted>0；INCOMPLETE 需 submitted<expected；UNKNOWN 不得携带
 * 计数。任何违反拒绝 options 信封。
 */
function requireCompletionCounts(
  completion: EvaluatorCompletion,
  expected: number | null,
  submitted: number | null
): void {
  if (completion === 'COMPLETED') {
    if (
      expected == null ||
      submitted == null ||
      !isPositiveInteger(expected) ||
      !isNonNegativeInteger(submitted) ||
      submitted !== expected
    ) {
      throw invalidEnvelope('考核人完成摘要计数与完成状态不一致')
    }
    return
  }
  if (completion === 'INCOMPLETE') {
    if (
      expected == null ||
      submitted == null ||
      !isPositiveInteger(expected) ||
      !isNonNegativeInteger(submitted) ||
      submitted >= expected
    ) {
      throw invalidEnvelope('考核人完成摘要计数与未完成状态不一致')
    }
    return
  }
  // UNKNOWN
  if (expected !== null || submitted !== null) {
    throw invalidEnvelope('考核人完成摘要无法判断状态不应携带计数')
  }
}

/**
 * 解析 GET /progress/employees/options 信封（shared SPEC §4，旧 :882-952）：
 * 周期级部门选项 + 全期考核人完成摘要。摘要绝不从当前员工页推导、绝不随任何
 * 筛选收缩；计数以服务端返回的评分任务项口径原样展示。非 COMPLETED 必须
 * 携带 reason 文案。
 */
export function parseEmployeeProgressOptionsEnvelope(
  envelope: ApiResult<unknown> | null | undefined,
  requestedPeriod: { periodType: string | null; periodKey: string | null }
): ParsedProgressOptions {
  const data = envelope?.data as Record<string, unknown> | null | undefined
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('员工考核进度筛选选项响应无效，请稍后重试')
  }
  if (data.schemaVersion !== EMPLOYEE_PROGRESS_SCHEMA_VERSION) {
    throw invalidEnvelope('员工考核进度接口版本与当前页面不一致，进度信息暂无法确认')
  }
  const period = data.period
  if (
    !isPeriodIdentity(period) ||
    period.periodType !== requestedPeriod.periodType ||
    period.periodKey !== requestedPeriod.periodKey
  ) {
    throw invalidEnvelope('员工考核进度筛选选项周期与请求不一致')
  }
  if (!Array.isArray(data.departments)) {
    throw invalidEnvelope('员工考核进度筛选选项缺少部门列表')
  }
  if (!Array.isArray(data.evaluators)) {
    throw invalidEnvelope('员工考核进度筛选选项缺少考核人列表')
  }
  const departments: ProgressOptionDepartment[] = data.departments.map((item: unknown) => {
    if (!isPlainObject(item) || !isPositiveInteger(item.orgId) || !isNullableString(item.orgName)) {
      throw invalidEnvelope('员工考核进度筛选选项的部门项无效')
    }
    return { orgId: item.orgId, orgName: (item.orgName as string | null) ?? null }
  })
  const evaluators: ProgressOptionEvaluator[] = data.evaluators.map((item: unknown) => {
    if (
      !isPlainObject(item) ||
      !isPositiveInteger(item.evaluatorId) ||
      !isNullableString(item.evaluatorName)
    ) {
      throw invalidEnvelope('员工考核进度筛选选项的考核人项无效')
    }
    const completion = requireStringEnum(
      item.completion,
      EMPLOYEE_EVALUATOR_COMPLETION,
      '考核人完成状态'
    )
    if (!(item.expectedTaskCount === null || isNonNegativeInteger(item.expectedTaskCount))) {
      throw invalidEnvelope('员工考核进度筛选选项的应评任务计数无效')
    }
    if (!(item.submittedTaskCount === null || isNonNegativeInteger(item.submittedTaskCount))) {
      throw invalidEnvelope('员工考核进度筛选选项的已提交任务计数无效')
    }
    if (
      item.expectedTaskCount !== null &&
      item.submittedTaskCount !== null &&
      (item.submittedTaskCount as number) > (item.expectedTaskCount as number)
    ) {
      throw invalidEnvelope('员工考核进度筛选选项的提交计数超出应评任务计数')
    }
    if (item.reason !== null && item.reason !== undefined && typeof item.reason !== 'string') {
      throw invalidEnvelope('员工考核进度筛选选项的完成说明无效')
    }
    if (completion !== 'COMPLETED' && (typeof item.reason !== 'string' || !item.reason)) {
      throw invalidEnvelope('员工考核进度筛选选项缺少完成说明')
    }
    requireCompletionCounts(
      completion,
      (item.expectedTaskCount as number | null) ?? null,
      (item.submittedTaskCount as number | null) ?? null
    )
    return {
      evaluatorId: item.evaluatorId,
      evaluatorName: (item.evaluatorName as string | null) ?? null,
      completion,
      expectedTaskCount: (item.expectedTaskCount as number | null) ?? null,
      submittedTaskCount: (item.submittedTaskCount as number | null) ?? null,
      reason: typeof item.reason === 'string' ? item.reason : null
    }
  })
  return {
    schemaVersion: data.schemaVersion as string,
    period: { periodType: period.periodType, periodKey: period.periodKey },
    departments,
    evaluators
  }
}
