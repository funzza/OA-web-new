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
  departmentMutual: DepartmentMutualSection | null
  finalResult: FinalResultSection | null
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
export type { DepartmentMutualSection, FinalResultSection } from './progressGuards'
import {
  invalidEnvelope,
  isNonNegativeInteger,
  isNullableString,
  isPeriodIdentity,
  isPlainObject,
  isPositiveInteger,
  normalizeOptionalLegacySection,
  parseEvaluatorScoreObject,
  parseOptionalScoreObject,
  requireStringEnum,
  type DepartmentMutualSection,
  type EmployeeProgressListDataWire,
  type EmployeeProgressOptionsDataWire,
  type EmployeeProgressRowWire,
  type EvaluatorProgressItemWire,
  type FinalResultSection,
  type ProgressOptionDepartmentWire,
  type ProgressOptionEvaluatorWire
} from './progressGuards'

/**
 * 把一行 employee-progress.v1 归一为展示形态并严格校验全部必填字段/类型/枚举
 * （旧 :711-778）。未知值拒绝整行 → 页面 fail-closed；可空字段原样保持 null；
 * 内部身份仅用于选择，绝不渲染为用户姓名。
 */
export function employeeProgressRowDisplay(row: unknown): EmployeeProgressRow | null {
  if (!isPlainObject<EmployeeProgressRowWire>(row)) return null
  if (!isPositiveInteger(row.staffId)) throw invalidEnvelope('员工考核进度行缺少有效员工编号')
  if (!isNullableString(row.staffName)) throw invalidEnvelope('员工考核进度行的员工姓名无效')
  if (!(
    row.currentOrgId === null ||
    row.currentOrgId === '' ||
    isPositiveInteger(row.currentOrgId)
  )) {
    throw invalidEnvelope('员工考核进度行的当前部门编号无效')
  }
  if (!isNullableString(row.currentOrgName))
    throw invalidEnvelope('员工考核进度行的当前部门名称无效')
  if (!Array.isArray(row.evaluatorProgress))
    throw invalidEnvelope('员工考核进度行缺少考核人评分明细')
  const evaluatorProgress: EvaluatorProgressEntry[] = row.evaluatorProgress.map((item: unknown) => {
    if (!isPlainObject<EvaluatorProgressItemWire>(item)) {
      throw invalidEnvelope('员工考核进度行的考核人评分明细无效')
    }
    if (!(
      item.assignmentNo === null ||
      item.assignmentNo === '' ||
      isPositiveInteger(item.assignmentNo)
    )) {
      throw invalidEnvelope('员工考核进度行的评分任务编号无效')
    }
    if (!(
      item.evaluatorId === null ||
      item.evaluatorId === '' ||
      isPositiveInteger(item.evaluatorId)
    )) {
      throw invalidEnvelope('员工考核进度行的考核人编号无效')
    }
    if (!isNullableString(item.evaluatorName))
      throw invalidEnvelope('员工考核进度行的考核人姓名无效')
    return {
      assignmentNo: isPositiveInteger(item.assignmentNo) ? item.assignmentNo : null,
      evaluatorId: isPositiveInteger(item.evaluatorId) ? item.evaluatorId : null,
      evaluatorName:
        typeof item.evaluatorName === 'string' && item.evaluatorName !== ''
          ? item.evaluatorName
          : null,
      state: requireStringEnum(item.state, EMPLOYEE_EVALUATOR_STATES, '考核人评分状态'),
      score: parseEvaluatorScoreObject(item.score)
    }
  })
  if (!Array.isArray(row.pendingReasons)) throw invalidEnvelope('员工考核进度行的尚欠事项无效')
  row.pendingReasons.forEach((reason: unknown) => {
    if (typeof reason !== 'string') throw invalidEnvelope('员工考核进度行的尚欠事项文案无效')
  })
  if (
    row.configurationComplete !== true &&
    row.configurationComplete !== false &&
    row.configurationComplete !== null &&
    row.configurationComplete !== ''
  ) {
    throw invalidEnvelope('员工考核进度行的配置完成标记无效')
  }
  return {
    staffId: row.staffId,
    staffName: typeof row.staffName === 'string' && row.staffName !== '' ? row.staffName : null,
    currentOrgId: isPositiveInteger(row.currentOrgId) ? row.currentOrgId : null,
    currentOrgName:
      typeof row.currentOrgName === 'string' && row.currentOrgName !== ''
        ? row.currentOrgName
        : null,
    progressStatus: requireStringEnum(
      row.progressStatus,
      EMPLOYEE_PROGRESS_STATUSES,
      '员工考核进度'
    ),
    configurationComplete:
      typeof row.configurationComplete === 'boolean' ? row.configurationComplete : null,
    selfAssessmentState: requireStringEnum(
      row.selfAssessmentState,
      EMPLOYEE_SELF_ASSESSMENT_STATES,
      '自评状态'
    ),
    selfScore: parseOptionalScoreObject(row.selfScore, '自评分'),
    evaluatorProgress,
    pendingReasons: row.pendingReasons.slice() as string[],
    departmentMutual: normalizeOptionalLegacySection<DepartmentMutualSection>(row.departmentMutual),
    finalResult: normalizeOptionalLegacySection<FinalResultSection>(row.finalResult)
  }
}

/**
 * 解析 GET /progress/employees 分页信封（旧 :791-843）：schemaVersion 必须
 * 等于 employee-progress.v1、返回周期必须等于请求周期、分页自洽、每行严格
 * 校验；任一不符拒绝整包 → 页面 fail-closed。
 */
export function parseEmployeeProgressListEnvelope(
  envelope: ApiResult<unknown> | EmployeeProgressListDataWire | null | undefined,
  requestedPeriod: { periodType: string | null; periodKey: string | null },
  requestedPage: number
): ParsedEmployeeProgressList {
  const rawData =
    envelope && typeof envelope === 'object' && 'data' in envelope
      ? (envelope as ApiResult<unknown>).data
      : envelope
  if (!isPlainObject<EmployeeProgressListDataWire>(rawData)) {
    throw invalidEnvelope('员工考核进度响应无效，请稍后重试')
  }
  const data = rawData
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
  envelope: ApiResult<unknown> | EmployeeProgressOptionsDataWire | null | undefined,
  requestedPeriod: { periodType: string | null; periodKey: string | null }
): ParsedProgressOptions {
  const rawData =
    envelope && typeof envelope === 'object' && 'data' in envelope
      ? (envelope as ApiResult<unknown>).data
      : envelope
  if (!isPlainObject<EmployeeProgressOptionsDataWire>(rawData)) {
    throw invalidEnvelope('员工考核进度筛选选项响应无效，请稍后重试')
  }
  const data = rawData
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
    if (
      !isPlainObject<ProgressOptionDepartmentWire>(item) ||
      !isPositiveInteger(item.orgId) ||
      !isNullableString(item.orgName)
    ) {
      throw invalidEnvelope('员工考核进度筛选选项的部门项无效')
    }
    return {
      orgId: item.orgId,
      orgName: typeof item.orgName === 'string' && item.orgName !== '' ? item.orgName : null
    }
  })
  const evaluators: ProgressOptionEvaluator[] = data.evaluators.map((item: unknown) => {
    if (
      !isPlainObject<ProgressOptionEvaluatorWire>(item) ||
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
    const rawExpected = item.expectedTaskCount === '' ? null : item.expectedTaskCount
    const rawSubmitted = item.submittedTaskCount === '' ? null : item.submittedTaskCount
    if (!(rawExpected === null || isNonNegativeInteger(rawExpected))) {
      throw invalidEnvelope('员工考核进度筛选选项的应评任务计数无效')
    }
    if (!(rawSubmitted === null || isNonNegativeInteger(rawSubmitted))) {
      throw invalidEnvelope('员工考核进度筛选选项的已提交任务计数无效')
    }
    if (rawExpected !== null && rawSubmitted !== null && rawSubmitted > rawExpected) {
      throw invalidEnvelope('员工考核进度筛选选项的提交计数超出应评任务计数')
    }
    if (item.reason !== null && item.reason !== undefined && typeof item.reason !== 'string') {
      throw invalidEnvelope('员工考核进度筛选选项的完成说明无效')
    }
    if (completion !== 'COMPLETED' && (typeof item.reason !== 'string' || !item.reason)) {
      throw invalidEnvelope('员工考核进度筛选选项缺少完成说明')
    }
    requireCompletionCounts(completion, rawExpected ?? null, rawSubmitted ?? null)
    return {
      evaluatorId: item.evaluatorId,
      evaluatorName:
        typeof item.evaluatorName === 'string' && item.evaluatorName !== ''
          ? item.evaluatorName
          : null,
      completion,
      expectedTaskCount: rawExpected ?? null,
      submittedTaskCount: rawSubmitted ?? null,
      reason: typeof item.reason === 'string' && item.reason !== '' ? item.reason : null
    }
  })
  return {
    schemaVersion: data.schemaVersion as string,
    period: { periodType: period.periodType, periodKey: period.periodKey },
    departments,
    evaluators
  }
}
