/**
 * 个人考核结果展示词表与格式化纯函数（T-0039）
 *
 * 移植自旧 `personalResultModel.js`（只读参照 76d3468 基准）的展示面：
 * 结果根状态词表 11 种（personalResultModel.js:28-68）、异议主状态词表
 * 4 种（:78-90，与结果根词表分开维护，未知值一律「未知状态」）、总分/时间
 * 格式化（:437-461）。文案与枚举逐字承接，未知值不翻译、不派生。
 */

/** 结果视图三态枚举（旧 RESULT_VIEWS，personalResultModel.js:22-26） */
export const RESULT_VIEWS = {
  EMPTY: 'EMPTY',
  UNPUBLISHED: 'UNPUBLISHED',
  PUBLISHED: 'PUBLISHED'
} as const

export type ResultViewName = (typeof RESULT_VIEWS)[keyof typeof RESULT_VIEWS]

/** GET /results/me 解包后的 data 面（旧 envelope.data，personalResultModel.js:218-239） */
export interface PersonalResultDataPayload {
  staffId?: unknown
  period?: unknown
  currentResult?: unknown
}

/** 员工结果行内部只读子块（方案/系数/部门联动/综合参考） */
export interface PersonalResultSubProjection {
  linked?: unknown
  coefficient?: unknown
  finalGrade?: unknown
  calculationCoefficient?: unknown
  reason?: unknown
  schemeId?: unknown
  schemeName?: unknown
  displayValue?: unknown
  value?: unknown
  status?: unknown
}

/** 员工考核结果行结构（对应后端 currentResult） */
export interface PersonalResultRowRecord {
  resultId?: unknown
  status?: unknown
  published?: unknown
  resultVersion?: unknown
  resultRowVersion?: unknown
  evaluators?: unknown
  weightedRawScore?: unknown
  personalGrade?: unknown
  personalScheme?: unknown
  personalCoefficient?: unknown
  department?: unknown
  comprehensiveReference?: unknown
  publishedAt?: unknown
  confirmation?: unknown
  objections?: unknown
  actions?: unknown
}

/** 解析产出的员工结果响应载荷 */
export interface PersonalResultParsed {
  staffId: unknown
  period: { periodType: string; periodKey: string } | null
  currentResult: PersonalResultRowRecord | null
}

/** 未发布视图展示投影（旧 unpublishedDisplay，:254-263） */
export interface UnpublishedDisplay {
  resultId: unknown
  status: unknown
  published: false
  resultVersion: unknown
  resultRowVersion: unknown
}

/** 已发布视图展示投影（旧 publishedDisplay，:270-292，冻结 §18.3 员工可见字段） */
export interface PublishedDisplay {
  resultId: unknown
  status: unknown
  published: true
  resultVersion: unknown
  resultRowVersion: unknown
  evaluators: unknown[]
  weightedRawScore: unknown
  personalGrade: unknown
  personalScheme: PersonalResultSubProjection | null
  personalCoefficient: PersonalResultSubProjection | null
  department: PersonalResultSubProjection | null
  comprehensiveReference: PersonalResultSubProjection | null
  publishedAt: unknown
  confirmation: ConfirmationProjection | null
  objections: ObjectionRowProjection[] | null
  actions: ResultActionsProjection | null
}

/** 确认投影 10 字段（旧 CONFIRMATION_FIELDS，:139-150） */
export interface ConfirmationProjection {
  confirmationId: unknown
  roundNo: unknown
  status: unknown
  confirmationDeadlineAt: unknown
  interactionDeadlineAt: unknown
  applicableDeadline: unknown
  resultDataLocked: unknown
  hardLockAt: unknown
  confirmedAt: unknown
  confirmedByStaffId: unknown
}

/** 结果动作块投影（旧 parseResultActions，:388-406） */
export interface ResultActionsProjection {
  canConfirm: boolean
  canObject: boolean
  deadline: string | null
  closedReason: string | null
}

/** 结果根内嵌异议投影行 3 字段（旧 OBJECTION_ROW_FIELDS，:171-175） */
export interface ObjectionRowProjection {
  objectionId: unknown
  status: unknown
  submittedAt: unknown
}

/** 本人异议进度行 5 字段（旧 OWN_OBJECTION_MASTER_FIELDS，:178-184） */
export interface OwnObjectionRow {
  objectionId: unknown
  resultId: unknown
  status: unknown
  submittedAt: unknown
  finalizedAt: unknown
}

/** 确认/异议命令坐标：expectedVersion 唯一来源是该行 resultRowVersion */
export interface PersonalResultCommand {
  resultId: number
  expectedVersion: number
}

/** 结果根状态枚举（旧 RESULT_STATUS，personalResultModel.js:28-40） */
export const RESULT_STATUS = {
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

/** 结果根状态中文词表（旧 STATUS_LABELS，personalResultModel.js:42-54） */
const STATUS_LABELS: Record<string, string> = {
  PENDING_DEPARTMENT_RESULT: '待部门结果',
  CALCULATED_PENDING_PUBLICATION: '已计算待发布',
  INVALIDATED: '当前周期暂无个人考核结果',
  PUBLISHED: '已发布',
  PUBLISHED_PENDING_CONFIRMATION: '已发布待确认',
  CONFIRMED: '已确认',
  CONFIRMED_LOCKED: '已确认并锁定',
  OVERDUE_CONFIRMATION_LOCKED: '逾期未确认已锁定',
  OBJECTION_PROCESSING: '异议处理中',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: '异议逾期未决已锁定',
  OVERDUE_AFTER_OBJECTION_LOCKED: '异议后逾期已锁定'
}

/** el-tag 类型五值联合（Element Plus TagProps type 口径，复核修复 TS2322） */
export type ResultStatusTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'

/** 结果根状态 el-tag 类型映射（旧 STATUS_TAG_TYPES，personalResultModel.js:56-68） */
const STATUS_TAG_TYPES: Record<string, ResultStatusTagType> = {
  PENDING_DEPARTMENT_RESULT: 'warning',
  CALCULATED_PENDING_PUBLICATION: 'warning',
  INVALIDATED: 'info',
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
 * 本人异议进度主状态中文词表（旧 OBJECTION_MASTER_STATUS_LABELS，
 * personalResultModel.js:85-90）。这是异议主记录词表，不是结果根词表：
 * 两者仅在 OBJECTION_PROCESSING 与 OBJECTION_OVERDUE_UNRESOLVED_LOCKED 上
 * 重叠，绝不复用结果根映射改写标签。
 */
const OBJECTION_MASTER_STATUS_LABELS: Record<string, string> = {
  OBJECTION_PROCESSING: '异议处理中',
  OBJECTION_MAINTAINED: '全部维持',
  OBJECTION_CORRECTED: '包含更正',
  OBJECTION_OVERDUE_UNRESOLVED_LOCKED: '异议逾期未处理并锁定'
}

/**
 * 结果根状态中文标签（旧 resultStatusLabel，:305-308）：已知 11 词映射，
 * 未知值原样显示 enum 文本（不翻译、不兜底成「未知状态」——与异议主状态
 * 词表口径不同，各自承接旧实现）。
 */
export function resultStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return STATUS_LABELS[status as string] || String(status)
}

/** 结果根状态 el-tag 类型（旧 resultStatusTagType，:337-339），未知兜底 info */
export function resultStatusTagType(status: unknown): ResultStatusTagType {
  return STATUS_TAG_TYPES[status as string] || 'info'
}

/**
 * 本人异议进度主状态标签（旧 objectionMasterStatusLabel，:320-323）：
 * 仅 4 个已知异议主状态有中文，其余一律「未知状态」。
 */
export function objectionMasterStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return OBJECTION_MASTER_STATUS_LABELS[status as string] || '未知状态'
}

/**
 * 接口时间戳的业务年月日时分显示（旧 formatBusinessDateTime，:455-461）：
 * 正则截取 `YYYY-MM-DD HH:mm`，不按浏览器时区换算；不可解析 → 「暂无」。
 */
export function formatBusinessDateTime(value: unknown): string {
  if (typeof value !== 'string') return '暂无'
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})/.exec(value.trim())
  if (!match) return '暂无'
  return match[1] + ' ' + match[2] + ':' + match[3]
}

/**
 * 已发布总分的两位小数显示（旧 formatResultScore，:437-449）：
 * 数值/数字串两位小数；null/空串/非数字 → 「暂无」。绝不本地补默认分。
 */
export function formatResultScore(value: unknown): string {
  let number: number
  if (value == null || value === '') return '暂无'
  if (typeof value === 'number' && isFinite(value)) {
    number = value
  } else if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    number = Number(value.trim())
  } else {
    return '暂无'
  }
  if (!isFinite(number)) return '暂无'
  return number.toFixed(2)
}

/** null/空串 → 「暂无」的诚实缺省显示（旧页面 displayOrDash，PersonalResult.vue:647-650） */
export function displayOrDash(value: unknown): string {
  if (value == null || value === '') return '暂无'
  return String(value)
}

/**
 * 资源型事实的展示值（旧 absentDisplay，personalResultModel.js:295-303）：
 * displayValue 权威，其次 value，缺失显示 '/'；绝不本地替换 1。
 */
export function absentDisplay(resource: unknown): string {
  const record = resource as { displayValue?: unknown; value?: unknown } | null
  if (record && record.displayValue != null && record.displayValue !== '') {
    return String(record.displayValue)
  }
  if (record && record.value != null && record.value !== '') {
    return String(record.value)
  }
  return '/'
}
