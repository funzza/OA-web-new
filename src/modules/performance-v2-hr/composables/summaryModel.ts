/**
 * 当期考核结果汇总行模型（T-0040）
 *
 * 忠实移植旧 `src/views/performance/v2/summary/summaryModel.js`（只读参照
 * 76d3468 基准）的状态机 / 行分类 / 评语解析 / 信封校验部分（form-view 解析
 * 见 summaryFormViewModel.ts）。原则保持不变：只渲染服务端投影，绝不重算
 * 分数 / 等级 / 系数，绝不本地代换部门系数 1；INVALIDATED 当期链为缺席行
 * 永不渲染；mappedScore 兼容字段一律丢弃。
 *
 * Owner 2026-10-27 放宽（FE-V2-PROGRESS-SCORES-SUMMARY-COMMENTS）：评语与
 * 只读考核表对未发布行同样展示，放宽仅限本页模型。
 */
import type { ApiResult } from '@/types/api'

/** 行视图分类（旧 :29-32） */
export const SUMMARY_ROW_VIEWS = {
  UNPUBLISHED: 'UNPUBLISHED',
  PUBLISHED: 'PUBLISHED'
} as const

export type SummaryRowView = (typeof SUMMARY_ROW_VIEWS)[keyof typeof SUMMARY_ROW_VIEWS]

/** 结果状态 11 态（旧 :34-46） */
export const SUMMARY_STATUS = {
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

export type SummaryStatus = (typeof SUMMARY_STATUS)[keyof typeof SUMMARY_STATUS]

/** 状态标签（旧 :48-59，如 CALCULATED_PENDING_PUBLICATION→已计算待发布） */
export const SUMMARY_STATUS_LABELS: Record<string, string> = {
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

/** 状态 tag 类型（旧 :61-72） */
export const SUMMARY_STATUS_TAG_TYPES: Record<string, 'warning' | 'success' | 'info'> = {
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

/** 剥离的互评键（旧 :74-79） */
const MUTUAL_KEYS: Record<string, boolean> = {
  mutualComments: true,
  namedMutualComments: true,
  departmentMutualComments: true,
  mutualEvaluations: true
}

const EVALUATOR_COMMENT_ENTRY_TYPES = ['KPI', 'BONUS', 'DEDUCTION', 'REMARK']
const COMMENT_ENTRY_FALLBACK_LABEL = '考核意见'

/** 周期身份（仅展示用投影） */
export interface SummaryPeriodRef {
  periodType: string
  periodKey: string
}

/** 领导评语条目（旧 :114-130） */
export interface EvaluatorCommentEntry {
  type: string | null
  label: string
  text: string
}

export interface EvaluatorCommentGroup {
  evaluatorId: number | null
  evaluatorName: string | null
  submitted: boolean
  entries: EvaluatorCommentEntry[]
}

/** 服务端系数/综合参考资源（displayValue 为权威展示值，旧 :307-316） */
export interface SummaryDisplayResource {
  displayValue?: unknown
  value?: unknown
}

/** 部门联动事实（发布行） */
export interface SummaryDepartmentFact {
  orgId?: number | string | null
  orgName?: string | null
  linked?: unknown
  finalGrade?: unknown
  coefficient?: SummaryDisplayResource
  calculationCoefficient?: string | number | null
  reason?: string | null
  mutualComments?: unknown
  namedMutualComments?: unknown
  departmentMutualComments?: unknown
  mutualEvaluations?: unknown
}

/** 个人方案事实（发布行） */
export interface SummaryPersonalSchemeFact {
  schemeName?: string | null
  schemeVersion?: number | string | null
  rangeMin?: number | string | null
  rangeMax?: number | string | null
}

/** 考核人 KPI 单项评分与备注（发布行服务端投影） */
export interface SummaryEvaluatorKpiItem {
  key?: string | null
  score?: number | string | null
  remark?: string | null
}

/** 考核人评分行（发布行服务端投影原样） */
export interface SummaryEvaluatorFact {
  displayName?: unknown
  weight?: unknown
  totalScore?: unknown
  evaluatorId?: unknown
  status?: string | null
  kpiItems?: SummaryEvaluatorKpiItem[] | string | null
  bonus?: number | string | null
  bonusReason?: string | null
  deduction?: number | string | null
  deductionReason?: string | null
  remark?: string | null
}

/** 服务端汇总行原始输入结构 */
export interface SummaryRowWire {
  resultId?: unknown
  staffId?: unknown
  staffName?: unknown
  orgId?: unknown
  orgName?: unknown
  period?: unknown
  status?: unknown
  published?: unknown
  resultVersion?: unknown
  resultRowVersion?: unknown
  evaluators?: SummaryEvaluatorFact[] | unknown
  evaluatorComments?: unknown
  weightedRawScore?: unknown
  personalGrade?: unknown
  personalScheme?: SummaryPersonalSchemeFact | unknown
  personalCoefficient?: unknown
  department?: SummaryDepartmentFact | unknown
  comprehensiveReference?: SummaryDisplayResource | unknown
  calculationBasis?: unknown
  publishedAt?: unknown
  confirmation?: unknown
  objection?: unknown
  mappedScore?: unknown
}

/** 页面行展示对象（unpublished / published 两形态，旧 :246-297） */
export interface SummaryRowDisplay {
  view: SummaryRowView
  resultId: unknown
  staffId: unknown
  staffName: unknown
  period: SummaryPeriodRef | null
  status: unknown
  published: boolean
  resultVersion: unknown
  resultRowVersion: unknown
  evaluatorComments: EvaluatorCommentGroup[]
  weightedRawScore: unknown
  personalGrade: unknown
  personalCoefficient: unknown
  evaluators?: SummaryEvaluatorFact[]
  personalScheme?: SummaryPersonalSchemeFact | null
  department?: SummaryDepartmentFact | null
  comprehensiveReference?: SummaryDisplayResource | null
  calculationBasis?: unknown
  publishedAt?: unknown
}

/** GET /summaries 分页 data 形状 */
export interface SummaryListData {
  items: unknown[]
  total: number
  page: number
  hasNext: boolean
}

export type SummaryListEnvelope = ApiResult<SummaryListData>

function invalidEnvelope(message: string): Error {
  const error = new Error(message) as Error & { code: string }
  error.name = 'SummaryResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function isPositiveInteger(value: unknown): boolean {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isNonNegativeInteger(value: unknown): boolean {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

function isPeriodIdentity(value: unknown): value is SummaryPeriodRef {
  return Boolean(
    value &&
    typeof (value as SummaryPeriodRef).periodType === 'string' &&
    (value as SummaryPeriodRef).periodType &&
    typeof (value as SummaryPeriodRef).periodKey === 'string' &&
    (value as SummaryPeriodRef).periodKey
  )
}

function copyWithoutMutual<T extends object>(source: unknown): T | null {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  const entries = Object.entries(source).filter(([key]) => MUTUAL_KEYS[key] !== true)
  return Object.fromEntries(entries) as T
}

function parseCommentEntries(raw: unknown): EvaluatorCommentEntry[] {
  const entries: EvaluatorCommentEntry[] = []
  if (!Array.isArray(raw)) return []
  raw.forEach((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return
    if (typeof item.text !== 'string' || item.text === '') return
    entries.push({
      type: EVALUATOR_COMMENT_ENTRY_TYPES.indexOf(item.type) !== -1 ? item.type : null,
      label:
        typeof item.label === 'string' && item.label !== ''
          ? item.label
          : COMMENT_ENTRY_FALLBACK_LABEL,
      text: item.text
    })
  })
  return entries
}

/**
 * 评语块是否至少携带一条非空条目（旧 :139-149）。空态按条目判定而非分组数：
 * 条目全空的分组仍渲染（姓名+未报送 tag），无任何条目才显示全局空态。
 */
export function hasEvaluatorCommentEntries(comments: unknown): boolean {
  if (!Array.isArray(comments)) return false
  return comments.some(
    (group) => group && Array.isArray(group.entries) && (group.entries as unknown[]).length > 0
  )
}

/**
 * 解析行级 additive 评语（旧 :160-178，发布/未发布行同样返回）。容错降级、
 * 绝不抛出：缺失或畸形渲染为空态，畸形分组跳过，只保留服务端非空文本。
 */
export function parseEvaluatorComments(raw: unknown): EvaluatorCommentGroup[] {
  const comments: EvaluatorCommentGroup[] = []
  if (!Array.isArray(raw)) return comments
  raw.forEach((group) => {
    if (!group || typeof group !== 'object' || Array.isArray(group)) return
    comments.push({
      evaluatorId: typeof group.evaluatorId === 'number' ? group.evaluatorId : null,
      evaluatorName:
        typeof group.evaluatorName === 'string' && group.evaluatorName !== ''
          ? group.evaluatorName
          : null,
      submitted: group.submitted === true,
      entries: parseCommentEntries(group.entries)
    })
  })
  return comments
}

/**
 * 解析 GET /summaries 分页信封（旧 :188-214）。普通 page/pageSize 分页对照
 * 请求页校验；畸形页 fail closed（hasNext 不空转等）。
 */
export function parseSummaryListEnvelope(
  envelope: unknown,
  requestedPage: number
): SummaryListData {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw invalidEnvelope('当期结果汇总响应无效，请稍后重试')
  }
  const candidate = envelope as { data?: unknown; items?: unknown }
  const rawData =
    'data' in candidate ? candidate.data : 'items' in candidate ? candidate : undefined
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    throw invalidEnvelope('当期结果汇总响应无效，请稍后重试')
  }
  const data = rawData as SummaryListData
  if (!Array.isArray(data.items)) {
    throw invalidEnvelope('当期结果汇总响应缺少 items')
  }
  if (!isNonNegativeInteger(data.total)) {
    throw invalidEnvelope('当期结果汇总总数无效')
  }
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidEnvelope('当期结果汇总分页与请求不一致')
  }
  if (typeof data.hasNext !== 'boolean') {
    throw invalidEnvelope('当期结果汇总分页标记无效')
  }
  if (data.hasNext && data.items.length === 0) {
    throw invalidEnvelope('当期结果汇总分页不再推进')
  }
  return data
}

/** INVALIDATED 当期链为缺席行（旧 :220-222） */
export function isAbsentSummaryRow(row: unknown): boolean {
  if (!row || typeof row !== 'object') return true
  return (row as { status?: unknown }).status === SUMMARY_STATUS.INVALIDATED
}

/** 仅服务端标记 published 才归入发布行，否则未发布（旧 :225-228） */
export function classifySummaryRow(row: unknown): SummaryRowView {
  if (row && (row as { published?: unknown }).published === true) {
    return SUMMARY_ROW_VIEWS.PUBLISHED
  }
  return SUMMARY_ROW_VIEWS.UNPUBLISHED
}

function calculatedFact(value: unknown): unknown {
  if (value == null || value === '') return null
  return value
}

/**
 * 未发布行展示（旧 :246-263）：身份/周期/状态/版本与已持久化计算分；评语为
 * Owner 放宽项；命名考核人明细、部门联动、综合参考、计算依据等永不出现。
 */
export function unpublishedSummaryRowDisplay(row: SummaryRowWire): SummaryRowDisplay | null {
  if (isAbsentSummaryRow(row)) return null
  return {
    view: SUMMARY_ROW_VIEWS.UNPUBLISHED,
    resultId: row.resultId === '' ? null : row.resultId,
    staffId: row.staffId === '' ? null : row.staffId,
    staffName: row.staffName === '' ? null : row.staffName,
    period: isPeriodIdentity(row.period)
      ? { periodType: row.period.periodType, periodKey: row.period.periodKey }
      : null,
    status: row.status === '' ? null : row.status,
    published: false,
    resultVersion: row.resultVersion === '' ? null : row.resultVersion,
    resultRowVersion: row.resultRowVersion === '' ? null : row.resultRowVersion,
    evaluatorComments: parseEvaluatorComments(row.evaluatorComments),
    weightedRawScore: calculatedFact(row.weightedRawScore),
    personalGrade: calculatedFact(row.personalGrade),
    personalCoefficient: calculatedFact(row.personalCoefficient)
  }
}

/**
 * 发布行展示（旧 :272-297）：服务端投影原样（含命名考核人权重/评分）；缺失
 * 事实保持缺席，绝不发明；mappedScore 兼容字段在此丢弃。
 */
export function publishedSummaryRowDisplay(row: SummaryRowWire): SummaryRowDisplay | null {
  if (isAbsentSummaryRow(row)) return null
  return {
    view: SUMMARY_ROW_VIEWS.PUBLISHED,
    resultId: row.resultId === '' ? null : row.resultId,
    staffId: row.staffId === '' ? null : row.staffId,
    staffName: row.staffName === '' ? null : row.staffName,
    period: isPeriodIdentity(row.period)
      ? { periodType: row.period.periodType, periodKey: row.period.periodKey }
      : null,
    status: row.status === '' ? null : row.status,
    published: true,
    resultVersion: row.resultVersion === '' ? null : row.resultVersion,
    resultRowVersion: row.resultRowVersion === '' ? null : row.resultRowVersion,
    evaluators: Array.isArray(row.evaluators)
      ? (row.evaluators as SummaryEvaluatorFact[]).slice()
      : [],
    evaluatorComments: parseEvaluatorComments(row.evaluatorComments),
    weightedRawScore: calculatedFact(row.weightedRawScore),
    personalGrade: calculatedFact(row.personalGrade),
    personalScheme: copyWithoutMutual<SummaryPersonalSchemeFact>(row.personalScheme),
    personalCoefficient: calculatedFact(row.personalCoefficient),
    department: copyWithoutMutual<SummaryDepartmentFact>(row.department),
    comprehensiveReference:
      row.comprehensiveReference && typeof row.comprehensiveReference === 'object'
        ? (row.comprehensiveReference as SummaryDisplayResource)
        : null,
    calculationBasis: calculatedFact(row.calculationBasis),
    publishedAt:
      Object.prototype.hasOwnProperty.call(row, 'publishedAt') && row.publishedAt !== ''
        ? row.publishedAt
        : null
  }
}

/** 行分类入口：缺席行返回 null 由页面过滤（旧 :300-305） */
export function summaryRowDisplay(row: unknown): SummaryRowDisplay | null {
  if (isAbsentSummaryRow(row)) return null
  const record = row as SummaryRowWire
  return classifySummaryRow(row) === SUMMARY_ROW_VIEWS.PUBLISHED
    ? publishedSummaryRowDisplay(record)
    : unpublishedSummaryRowDisplay(record)
}

/** 服务端 displayValue 为权威，绝不本地代换 1（旧 :308-316） */
export function absentDisplay(resource: unknown): string {
  const fact = resource as SummaryDisplayResource | null | undefined
  if (fact && fact.displayValue != null && fact.displayValue !== '') {
    return String(fact.displayValue)
  }
  if (fact && fact.value != null && fact.value !== '') {
    return String(fact.value)
  }
  return '/'
}

/** 未知态兜底标签 / tag 类型（旧 :318-325） */
export function summaryStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return SUMMARY_STATUS_LABELS[status as string] || (status as string)
}

export function summaryStatusTagType(status: unknown): 'warning' | 'success' | 'info' {
  return SUMMARY_STATUS_TAG_TYPES[status as string] || 'info'
}

/** 发布时间展示（旧 :327-330） */
export function publishedAtDisplay(publishedAt: unknown): string {
  if (publishedAt == null || publishedAt === '') return '暂无'
  return String(publishedAt)
}
