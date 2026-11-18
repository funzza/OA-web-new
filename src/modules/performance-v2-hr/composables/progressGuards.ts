/**
 * 员工考核进度解析公共守卫（T-0040）
 *
 * 从 progressParse.ts 拆出的纯类型守卫与错误工厂（满足单文件 400 行门禁；
 * 行为与旧 progressModel.js :201-219、:621-639 一致）。供行解析与信封解析
 * 两个文件共用，无循环依赖。
 */
import type { ProgressPeriodIdentity } from '@/api/performance-v2-hr/progress'

/** 严格解析失败错误（name 固定，页面据此走 fail-closed 文案，旧 :201-206） */
export function invalidEnvelope(message: string): Error {
  const error = new Error(message)
  error.name = 'ProgressResponseError'
  ;(error as { code?: unknown }).code = 'PERF_INTERNAL_ERROR'
  return error
}

/** 是否严格解析失败（ProgressResponseError） */
export function isProgressResponseError(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    (error as { name?: unknown }).name === 'ProgressResponseError'
  )
}

export function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value && value > 0
  )
}

export function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value && value >= 0
  )
}

export function isPeriodIdentity(value: unknown): value is ProgressPeriodIdentity {
  return Boolean(
    value &&
    typeof (value as ProgressPeriodIdentity).periodType === 'string' &&
    (value as ProgressPeriodIdentity).periodType &&
    typeof (value as ProgressPeriodIdentity).periodKey === 'string' &&
    (value as ProgressPeriodIdentity).periodKey
  )
}

/** 关联部门互评参考区段 */
export interface DepartmentMutualSection {
  stageState?: string | null
  submittedCount?: number | string | null
  pendingCount?: number | string | null
  expectedCount?: number | string | null
}

/** 关联部门最终考核结果参考区段 */
export interface FinalResultSection {
  status?: string | null
}

/** 评分对象线结构 */
export interface EmployeeScoreWire {
  kpiScore?: unknown
  bonus?: unknown
  deduction?: unknown
  totalScore?: unknown
  submitted?: unknown
}

/** 考核人评分明细行线结构 */
export interface EvaluatorProgressItemWire {
  assignmentNo?: unknown
  evaluatorId?: unknown
  evaluatorName?: unknown
  state?: unknown
  score?: unknown
}

/** 员工考核进度行线结构 */
export interface EmployeeProgressRowWire {
  staffId?: unknown
  staffName?: unknown
  currentOrgId?: unknown
  currentOrgName?: unknown
  progressStatus?: unknown
  configurationComplete?: unknown
  selfAssessmentState?: unknown
  selfScore?: unknown
  evaluatorProgress?: unknown
  pendingReasons?: unknown
  departmentMutual?: unknown
  finalResult?: unknown
}

/** GET /progress/employees 分页 data 线结构 */
export interface EmployeeProgressListDataWire {
  schemaVersion?: unknown
  period?: unknown
  items?: unknown
  page?: unknown
  pageSize?: unknown
  total?: unknown
  hasNext?: unknown
}

/** options 部门项线结构 */
export interface ProgressOptionDepartmentWire {
  orgId?: unknown
  orgName?: unknown
}

/** options 考核人项线结构 */
export interface ProgressOptionEvaluatorWire {
  evaluatorId?: unknown
  evaluatorName?: unknown
  completion?: unknown
  expectedTaskCount?: unknown
  submittedTaskCount?: unknown
  reason?: unknown
}

/** GET /progress/employees/options data 线结构 */
export interface EmployeeProgressOptionsDataWire {
  schemaVersion?: unknown
  period?: unknown
  departments?: unknown
  evaluators?: unknown
}

export function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

export function isPlainObject<T extends object = object>(value: unknown): value is T {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** 分值：整数、null 或 Jackson2Object 空串（旧 isNullableScoreInteger :637-639） */
export function isNullableScoreInteger(value: unknown): boolean {
  return (
    value === null ||
    value === '' ||
    (typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value)
  )
}

/** 归一可空整数分值（空串还原为 null） */
export function normalizeNullableScoreInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value) {
    return value
  }
  return null
}

/** 闭枚举字符串校验（旧 requireStringEnum :682-687） */
export function requireStringEnum<T extends string>(
  actual: unknown,
  allowed: readonly T[],
  fieldName: string
): T {
  if (typeof actual !== 'string' || allowed.indexOf(actual as T) === -1) {
    throw invalidEnvelope('员工考核进度 ' + fieldName + ' 值无效')
  }
  return actual as T
}

export interface ScoreProjectionShape {
  kpiScore: number | null
  bonus: number | null
  deduction: number | null
  totalScore: number | null
}

/** 解析加性评分对象（旧 :650-665） */
export function parseOptionalScoreObject(
  value: unknown,
  description: string
): ScoreProjectionShape | null {
  if (value === null || value === undefined || value === '') return null
  if (
    !isPlainObject<EmployeeScoreWire>(value) ||
    !isNullableScoreInteger(value.kpiScore) ||
    !isNullableScoreInteger(value.bonus) ||
    !isNullableScoreInteger(value.deduction) ||
    !isNullableScoreInteger(value.totalScore)
  ) {
    throw invalidEnvelope('员工考核进度行的' + description + '无效')
  }
  return {
    kpiScore: normalizeNullableScoreInteger(value.kpiScore),
    bonus: normalizeNullableScoreInteger(value.bonus),
    deduction: normalizeNullableScoreInteger(value.deduction),
    totalScore: normalizeNullableScoreInteger(value.totalScore)
  }
}

/** 考核人评分对象追加布尔 submitted 冻结标记（旧 :672-680） */
export function parseEvaluatorScoreObject(
  value: unknown
): (ScoreProjectionShape & { submitted: boolean }) | null {
  const parsed = parseOptionalScoreObject(value, '考核人评分')
  if (!parsed) return null
  if (typeof (value as { submitted?: unknown }).submitted !== 'boolean') {
    throw invalidEnvelope('员工考核进度行的考核人评分报送标记无效')
  }
  return { ...parsed, submitted: (value as { submitted: boolean }).submitted }
}

/** departmentMutual/finalResult 可选旧版区段（旧 :689-698） */
export function normalizeOptionalLegacySection<T extends object>(section: unknown): T | null {
  if (section === null || section === undefined || section === '') return null
  if (!isPlainObject<T>(section)) throw invalidEnvelope('员工考核进度关联部门参考区段格式无效')
  return section
}
