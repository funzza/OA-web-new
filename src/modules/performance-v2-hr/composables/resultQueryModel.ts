/**
 * HR 员工考核结果查询纯函数 model（T-0040 移植）
 *
 * 移植自旧 src/views/performance/v2/resultQuery/resultQueryModel.js（只读参照
 * 76d3468 基准，318 行，行为零改动）；旧页面 methods 中的两个纯显示函数
 * formatPeriodLabel/displayOrDash（ResultQuery.vue:493-503）一并收口于此。
 *
 * 分类冻结的 GET /results 列表与 GET /results/{resultId} 详情投影：未发布
 * 当期行保持诚实——仅身份、周期、状态、版本与已持久化计算分；具名考核人
 * 明细、评分单文本、publishedAt、确认与异议事实在未发布行上绝不展示、绝不
 * 虚构。resultVersion 是不可变内容版本仅展示；resultRowVersion 是员工结果
 * 根并发版本，从不作为写 expectedVersion。
 *
 * 信封解析适配：新仓统一 http 封装已解包 Result.data，本模块解析函数直接
 * 接收 data（校验规则与旧 parseResultQueryListEnvelope :134-160 /
 * parseResultQueryDetailEnvelope :166-175 逐条一致）。
 */
import type {
  ResultQueryComprehensiveReference,
  ResultQueryDepartment,
  ResultQueryEvaluatorScore,
  ResultQueryListData,
  ResultQueryRow,
  ResultQuerySort
} from '@/api/performance-v2-hr/result-query'

/** 行视图分类（旧 :14-17） */
export const ROW_VIEWS = {
  UNPUBLISHED: 'UNPUBLISHED',
  PUBLISHED: 'PUBLISHED'
} as const

export type ResultRowView = (typeof ROW_VIEWS)[keyof typeof ROW_VIEWS]

/** 结果状态 11 态闭枚举（旧 :19-31） */
export const RESULT_QUERY_STATUS = {
  PENDING_DEPARTMENT_RESULT: 'PENDING_DEPARTMENT_RESULT',
  CALCULATED_PENDING_PUBLICATION: 'CALCULATED_PENDING_PUBLICATION',
  INVALIDATED: 'INVALIDATED',
  PUBLISHED: 'PUBLISHED',
  PUBLISHED_PENDING_CONFIRMATION: 'PUBLISHED_PENDING_CONFIRMATION',
  CONFIRMED: 'CONFIRMED',
  CONFIRMED_LOCKED: 'CONFIRMED_LOCKED',
  OVERDUE_CONFIRMATION_LOCKED: 'OVERDUE_CONFIRMATION_LOCKED',
  OBJECTION_PROCESSING: 'OBJECTION_PROCESSING',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED',
  OVERDUE_AFTER_OBJECTION_LOCKED: 'OVERDUE_AFTER_OBJECTION_LOCKED'
} as const

export type ResultQueryStatus = (typeof RESULT_QUERY_STATUS)[keyof typeof RESULT_QUERY_STATUS]

/** 状态中文标签（旧 :33-44） */
const STATUS_LABELS: Record<string, string> = {
  PENDING_DEPARTMENT_RESULT: '待部门结果',
  CALCULATED_PENDING_PUBLICATION: '已计算待发布',
  PUBLISHED: '已发布',
  PUBLISHED_PENDING_CONFIRMATION: '已发布待确认',
  CONFIRMED: '已确认',
  CONFIRMED_LOCKED: '已确认并锁定',
  OVERDUE_CONFIRMATION_LOCKED: '逾期未确认已锁定',
  OBJECTION_PROCESSING: '异议处理中',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: '异议逾期未决已锁定',
  OVERDUE_AFTER_OBJECTION_LOCKED: '异议后逾期已锁定'
}

/** 状态标签视觉角色（旧 :46-57） */
/** Element Plus el-tag type 联合（收窄查表值，避免模板绑定退化为 string） */
type ResultQueryTagType = 'warning' | 'success' | 'info'

const STATUS_TAG_TYPES: Record<string, ResultQueryTagType> = {
  PENDING_DEPARTMENT_RESULT: 'warning',
  CALCULATED_PENDING_PUBLICATION: 'warning',
  PUBLISHED: 'success',
  PUBLISHED_PENDING_CONFIRMATION: 'success',
  CONFIRMED: 'success',
  CONFIRMED_LOCKED: 'info',
  OVERDUE_CONFIRMATION_LOCKED: 'info',
  OBJECTION_PROCESSING: 'warning',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: 'info',
  OVERDUE_AFTER_OBJECTION_LOCKED: 'info'
}

/**
 * 总分排序（后端 PR #178 契约，旧 :65-69）：DEFAULT 以省略 sort 参数表达，
 * 后端按部门+姓名排序；两个显式方向都在授权全集上按精确 weightedRawScore
 * 排序后才分页——绝不是客户端或当前页排序。
 */
export const RESULT_QUERY_SORT: Record<ResultQuerySort, ResultQuerySort> = {
  DEFAULT: 'DEFAULT',
  WEIGHTED_RAW_SCORE_ASC: 'WEIGHTED_RAW_SCORE_ASC',
  WEIGHTED_RAW_SCORE_DESC: 'WEIGHTED_RAW_SCORE_DESC'
}

/** 总分排序下拉选项（旧 :71-75） */
export const RESULT_QUERY_SORT_OPTIONS: Array<{ value: ResultQuerySort; label: string }> = [
  { value: RESULT_QUERY_SORT.DEFAULT, label: '默认排序（部门+姓名）' },
  { value: RESULT_QUERY_SORT.WEIGHTED_RAW_SCORE_ASC, label: '总分从低到高' },
  { value: RESULT_QUERY_SORT.WEIGHTED_RAW_SCORE_DESC, label: '总分从高到低' }
]

/**
 * 结果状态下拉选项（旧 :83-87）：与列表标签同一冻结标签表。INVALIDATED
 * 永不提供——失效当期链在授权集中缺席，按它筛选只会伪造后端绝不返回的
 * 空页状态。
 */
export const RESULT_QUERY_STATUS_FILTER_OPTIONS: Array<{ value: string; label: string }> =
  Object.keys(STATUS_LABELS)
    .filter((status) => status !== RESULT_QUERY_STATUS.INVALIDATED)
    .map((status) => ({ value: status, label: STATUS_LABELS[status] }))

/** 发布行需剥离的互评键（旧 :89-94） */
const MUTUAL_KEYS: Record<string, boolean> = {
  mutualComments: true,
  namedMutualComments: true,
  departmentMutualComments: true,
  mutualEvaluations: true
}

/** 行展示对象（视图分类 + 服务端行字段的诚实投影） */
export interface ResultRowDisplay {
  view: ResultRowView
  resultId?: number | null
  staffId?: number | null
  staffName?: string | null
  orgId?: number | string | null
  orgName?: string | null
  period: { periodType: string; periodKey: string } | null
  status?: string | null
  published: boolean
  resultVersion?: unknown
  resultRowVersion?: unknown
  weightedRawScore: unknown
  weightedKpiScore: unknown
  weightedAppliedAdjustment: unknown
  personalGrade: unknown
  personalCoefficient: unknown
  evaluators?: ResultQueryEvaluatorScore[]
  department?: ResultQueryDepartment | null
  comprehensiveReference?: ResultQueryComprehensiveReference | null
  publishedAt?: unknown
}

/** 解析失败错误（旧 invalidEnvelope：ResultQueryResponseError + PERF_INTERNAL_ERROR） */
export interface ResultQueryResponseError extends Error {
  code: string
}

function invalidEnvelope(message: string): ResultQueryResponseError {
  const error = new Error(message) as ResultQueryResponseError
  error.name = 'ResultQueryResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

function isPeriodIdentity(value: unknown): value is { periodType: string; periodKey: string } {
  return Boolean(
    value &&
    typeof value === 'object' &&
    typeof (value as { periodType?: unknown }).periodType === 'string' &&
    (value as { periodType: string }).periodType &&
    typeof (value as { periodKey?: unknown }).periodKey === 'string' &&
    (value as { periodKey: string }).periodKey
  )
}

function copyWithoutMutual(source: unknown): ResultQueryDepartment | null {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  const entries = Object.entries(source).filter(([key]) => MUTUAL_KEYS[key] !== true)
  return Object.fromEntries(entries) as ResultQueryDepartment
}

/**
 * 解析 GET /results 列表 data（旧 :134-160）：普通 page/pageSize 分页对
 * 请求页校验；畸形分页 fail closed。
 * @param data - 已解包的 Result.data（items/total/page/hasNext）或完整信封
 * @param requestedPage - 本次请求的页码
 */
export function parseResultQueryListEnvelope(
  data: unknown,
  requestedPage: number
): ResultQueryListData {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('员工考核结果列表响应无效，请稍后重试')
  }
  const candidate = data as { data?: unknown; items?: unknown }
  const rawPayload = !('items' in candidate) && 'data' in candidate ? candidate.data : candidate
  const record = rawPayload as ResultQueryListData | null
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw invalidEnvelope('员工考核结果列表响应无效，请稍后重试')
  }
  if (!Array.isArray(record.items)) {
    throw invalidEnvelope('员工考核结果列表缺少 items')
  }
  if (!isNonNegativeInteger(record.total)) {
    throw invalidEnvelope('员工考核结果列表总数无效')
  }
  if (!isPositiveInteger(record.page) || record.page !== requestedPage) {
    throw invalidEnvelope('员工考核结果列表分页与请求不一致')
  }
  if (typeof record.hasNext !== 'boolean') {
    throw invalidEnvelope('员工考核结果列表分页标记无效')
  }
  if (record.hasNext && record.items.length === 0) {
    throw invalidEnvelope('员工考核结果列表分页不再推进')
  }
  return record
}

/**
 * 解析 GET /results/{resultId} 详情 data（旧 :166-175）：服务端投影是权威；
 * 缺失或畸形行 fail closed。
 */
export function parseResultQueryDetailEnvelope(data: unknown): ResultQueryRow {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnvelope('员工考核结果详情响应无效，请稍后重试')
  }
  const candidate = data as { data?: unknown; resultId?: unknown }
  const rawPayload = !('resultId' in candidate) && 'data' in candidate ? candidate.data : candidate
  const record = rawPayload as ResultQueryRow | null
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw invalidEnvelope('员工考核结果详情响应无效，请稍后重试')
  }
  if (!isPositiveInteger(record.resultId)) {
    throw invalidEnvelope('员工考核结果详情缺少 resultId')
  }
  return record
}

/** INVALIDATED 当期链在授权集中缺席；携带该状态的行绝不渲染为存活当期结果（旧 :181-183） */
export function isAbsentResultRow(row: unknown): boolean {
  return (
    !row ||
    typeof row !== 'object' ||
    (row as { status?: unknown }).status === RESULT_QUERY_STATUS.INVALIDATED
  )
}

/** 仅服务端标记 published 才是 PUBLISHED，否则 UNPUBLISHED（旧 :186-189） */
export function classifyResultRow(row: unknown): ResultRowView {
  if (row && (row as { published?: unknown }).published === true) return ROW_VIEWS.PUBLISHED
  return ROW_VIEWS.UNPUBLISHED
}

function calculatedFact(value: unknown): unknown {
  if (value == null || value === '') return null
  return value
}

/**
 * 未发布当期行展示（旧 :206-226）：仅身份、周期、状态、版本与已持久化
 * 计算分。考核人明细、评分单文本、KPI 备注、加减分原因、自由备注、部门
 * 系数、publishedAt、确认与异议绝不展示也绝不替代。服务端 mappedScore
 * 兼容字段在此丢弃，绝不展示或作为输入。weightedKpiScore 与
 * weightedAppliedAdjustment 是后端 PR #178 附加列表事实，原样透传——浏览器
 * 绝不推导或修补。
 */
export function unpublishedRowDisplay(row: unknown): ResultRowDisplay | null {
  if (isAbsentResultRow(row)) return null
  const record = row as ResultQueryRow
  return {
    view: ROW_VIEWS.UNPUBLISHED,
    resultId: (record.resultId as unknown) === '' ? null : record.resultId,
    staffId: (record.staffId as unknown) === '' ? null : record.staffId,
    staffName: record.staffName === '' ? null : record.staffName,
    orgId: record.orgId === '' ? null : record.orgId,
    orgName: record.orgName === '' ? null : record.orgName,
    period: isPeriodIdentity(record.period)
      ? {
          periodType: (record.period as { periodType: string }).periodType,
          periodKey: (record.period as { periodKey: string }).periodKey
        }
      : null,
    status: record.status === '' ? null : record.status,
    published: false,
    resultVersion: record.resultVersion === '' ? null : record.resultVersion,
    resultRowVersion: record.resultRowVersion === '' ? null : record.resultRowVersion,
    weightedRawScore: calculatedFact(record.weightedRawScore),
    weightedKpiScore: calculatedFact(record.weightedKpiScore),
    weightedAppliedAdjustment: calculatedFact(record.weightedAppliedAdjustment),
    personalGrade: calculatedFact(record.personalGrade),
    personalCoefficient: calculatedFact(record.personalCoefficient)
  }
}

/**
 * 已发布族行展示（旧 :234-260）：来自服务端投影，含返回时的具名考核人
 * 权重/评分。缺失事实保持缺席，绝不虚构；mappedScore 兼容字段同样丢弃。
 */
export function publishedRowDisplay(row: unknown): ResultRowDisplay | null {
  if (isAbsentResultRow(row)) return null
  const record = row as ResultQueryRow
  return {
    view: ROW_VIEWS.PUBLISHED,
    resultId: (record.resultId as unknown) === '' ? null : record.resultId,
    staffId: (record.staffId as unknown) === '' ? null : record.staffId,
    staffName: record.staffName === '' ? null : record.staffName,
    orgId: record.orgId === '' ? null : record.orgId,
    orgName: record.orgName === '' ? null : record.orgName,
    period: isPeriodIdentity(record.period)
      ? {
          periodType: (record.period as { periodType: string }).periodType,
          periodKey: (record.period as { periodKey: string }).periodKey
        }
      : null,
    status: record.status === '' ? null : record.status,
    published: true,
    resultVersion: record.resultVersion === '' ? null : record.resultVersion,
    resultRowVersion: record.resultRowVersion === '' ? null : record.resultRowVersion,
    evaluators: Array.isArray(record.evaluators) ? record.evaluators.slice() : [],
    weightedRawScore: calculatedFact(record.weightedRawScore),
    weightedKpiScore: calculatedFact(record.weightedKpiScore),
    weightedAppliedAdjustment: calculatedFact(record.weightedAppliedAdjustment),
    personalGrade: calculatedFact(record.personalGrade),
    personalCoefficient: calculatedFact(record.personalCoefficient),
    department: copyWithoutMutual(record.department),
    comprehensiveReference:
      record.comprehensiveReference && typeof record.comprehensiveReference === 'object'
        ? record.comprehensiveReference
        : null,
    publishedAt: Object.prototype.hasOwnProperty.call(record, 'publishedAt')
      ? record.publishedAt === ''
        ? null
        : record.publishedAt
      : null
  }
}

/** 把一条服务端行分类为诚实展示对象；缺席行返回 null（旧 :263-268） */
export function resultRowDisplay(row: unknown): ResultRowDisplay | null {
  if (isAbsentResultRow(row)) return null
  return classifyResultRow(row) === ROW_VIEWS.PUBLISHED
    ? publishedRowDisplay(row)
    : unpublishedRowDisplay(row)
}

/** 服务端 displayValue 是权威；绝不在本地用 1 替代（旧 :271-279） */
export function absentDisplay(resource: unknown): unknown {
  const record = resource as { displayValue?: unknown; value?: unknown } | null
  if (record && record.displayValue != null && record.displayValue !== '') {
    return record.displayValue
  }
  if (record && record.value != null && record.value !== '') {
    return record.value
  }
  return '/'
}

/**
 * 员工单元格只是业务标签：服务端 staffName 原样、未解析时诚实的暂无，
 * 绝不用 staffId 拼接、加括号或兜底（旧 :286-289）。
 */
export function staffNameDisplay(row: unknown): string {
  const record = row as { staffName?: unknown } | null
  if (!record || record.staffName == null || record.staffName === '') return '暂无'
  return record.staffName as string
}

/**
 * 归一一次已提交的精确等级输入（旧 :301-304，后端 PR #178 精确匹配单个
 * 等级串）：提交值 trim，空白变成 '' 由调用方整体省略参数；线上无等级
 * 目录，这里绝不推导、默认或虚构。
 */
export function normalizeGradeInput(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

export function resultQueryStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return STATUS_LABELS[status as string] || (status as string)
}

export function resultQueryStatusTagType(status: unknown): ResultQueryTagType {
  return STATUS_TAG_TYPES[status as string] || 'info'
}

export function publishedAtDisplay(publishedAt: unknown): string {
  if (publishedAt == null || publishedAt === '') return '暂无'
  return String(publishedAt)
}

/** 周期下拉/详情的周期标签（旧页面 methods formatPeriodLabel，ResultQuery.vue:493-499） */
export function formatPeriodLabel(period: unknown): string {
  const record = period as
    { label?: unknown; periodType?: unknown; periodKey?: unknown } | null | undefined
  if (!record) return ''
  if (record.label) return String(record.label)
  if (record.periodType === 'MONTHLY') return String(record.periodKey) + ' (月度)'
  if (record.periodType === 'QUARTERLY') return String(record.periodKey) + ' (季度)'
  return String(record.periodKey)
}

/** 空值显示暂无（旧页面 methods displayOrDash，ResultQuery.vue:500-503） */
export function displayOrDash(value: unknown): unknown {
  if (value == null || value === '') return '暂无'
  return value
}
