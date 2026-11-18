/**
 * 员工考核进度标签与视觉映射（T-0040）
 *
 * 移植旧 progressModel.js 的标签面（基准 76d3468，:36-199 标签表、
 * :449-484 催办文案、:955-1257 视觉角色与展示助手，行为零改动）。
 *
 * 冻结规则：原始英文枚举绝不进可见 UI，未知值一律回落业务兜底文案；
 * 视觉角色表为 Owner 2026-09-05 冻结（旧 :982-990）——blocked=danger、
 * wait=warning、evaluator=默认蓝、draft=warning+页面紫色自定义类、
 * done=success、unknown=plain info；缺省/未识别永远落 quiet UNKNOWN，
 * 绝不可能落 success。
 */
import {
  EMPLOYEE_PROGRESS_STATUSES,
  REMINDER_EVENT_TYPES,
  isCanonicalReminderEventType
} from '@/api/performance-v2-hr/progress'
import type { EmployeeProgressStatus, ReminderEventType } from '@/api/performance-v2-hr/progress'
import type {
  EmployeeScoreProjection,
  EvaluatorCompletion,
  EvaluatorScoreProjection,
  EvaluatorState,
  ProgressOptionEvaluator,
  SelfAssessmentState
} from './progressParse'

/**
 * 人工催办事件类型站内文案（§4.4 边界：不带分数/等级/系数/评语，旧 :36-43）。
 * 选项列表恰为 backend#82 冻结的六种 PENDING_* 待办义务事件类型。
 */
export const REMINDER_EVENT_LABELS: Record<string, string> = {
  PENDING_PUBLICATION: '待发布',
  PENDING_CONFIRMATION: '待确认',
  PENDING_OBJECTION: '待异议处理',
  PENDING_SELF_SUBMISSION: '待自评提交',
  PENDING_SCORE_SUBMISSION: '待评分提交',
  PENDING_MUTUAL_SUBMISSION: '待互评提交'
}

/** 员工 progressStatus 业务文案（shared SPEC §5 冻结，旧 :167-173） */
export const EMPLOYEE_PROGRESS_STATUS_LABELS: Record<string, string> = {
  CONFIG_INCOMPLETE: '考核配置待完善',
  SELF_PENDING: '待员工提交自评',
  SCORE_PENDING: '待考核人完成评分',
  COMPLETED: '自评与评分已完成',
  UNKNOWN: '进度暂无法确认'
}

/** 自评提交情况文案（旧 :176-182） */
export const EMPLOYEE_SELF_ASSESSMENT_LABELS: Record<string, string> = {
  PENDING: '待填写自评',
  DRAFT: '自评已保存，未提交',
  RETURNED: '自评已退回，待重新提交',
  SUBMITTED: '自评已提交',
  UNKNOWN: '自评进度暂无法确认'
}

/** 考核人评分状态文案（旧 :185-192） */
export const EMPLOYEE_EVALUATOR_STATE_LABELS: Record<string, string> = {
  WAITING_SELF: '待员工提交自评',
  NOT_STARTED: '待考核人评分',
  DRAFT: '评分已保存，未提交',
  SUBMITTED: '评分已提交',
  WITHDRAWN: '评分已撤回，待重新处理',
  UNKNOWN: '评分进度暂无法确认'
}

/** 考核人完成摘要文案（旧 :195-199） */
export const EMPLOYEE_EVALUATOR_COMPLETION_LABELS: Record<string, string> = {
  COMPLETED: '已完成',
  INCOMPLETE: '未完成',
  UNKNOWN: '暂无法判断'
}

/**
 * 进度面线值中文文案表（旧 :92-106）：键是后端真实线值（最终结果状态线值是
 * UNRATED 而非常量名 FINAL_UNRATED；部门互评阶段发 NOT_STARTED/OPEN/CLOSED；
 * 自评表发 NOT_STARTED/REJECTED）。未知值回落「未知状态」。
 */
const PROGRESS_STATUS_WIRE_LABELS: Record<string, string> = {
  CONFIG_INCOMPLETE: '配置不完整',
  FORM_MISSING: '自评表缺失',
  NOT_STARTED: '未开始',
  DRAFT: '草稿',
  SUBMITTED: '已提交',
  PENDING_SCORE: '待评分',
  SCORED: '已评分',
  MUTUAL_OPEN: '互评中',
  OPEN: '已开放',
  CLOSED: '已关闭',
  UNRATED: '待最终评定',
  REJECTED: '已退回',
  EFFECTIVE: '已生效'
}

/** 页面本地草稿令牌类：唯一的自定义 tag 类（旧 :971）；Element 类型保持 warning，样式丢失时退化为橙绝不退化为绿 */
export const PROGRESS_TAG_DRAFT_CLASS = 'progress-tag--draft'

/** 冻结语义角色表（Owner 2026-09-05 视觉冻结，旧 :982-990）。
 * WAIT_EVALUATOR 旧 element-ui 写法为 type:''（默认蓝）；Element Plus 移除空
 * type（默认即 primary 蓝），等价映射为 'primary' 以消除 prop 校验告警。 */
const ROLE = {
  BLOCKED: { type: 'danger', extraClass: '', effect: 'light' },
  WAIT_EMPLOYEE: { type: 'warning', extraClass: '', effect: 'light' },
  WAIT_EVALUATOR: { type: 'primary', extraClass: '', effect: 'light' },
  DRAFT: { type: 'warning', extraClass: PROGRESS_TAG_DRAFT_CLASS, effect: 'light' },
  DONE: { type: 'success', extraClass: '', effect: 'light' },
  UNKNOWN: { type: 'info', extraClass: '', effect: 'plain' },
  INCOMPLETE_SUMMARY: { type: 'warning', extraClass: '', effect: 'light' }
} as const

/** Element Plus el-tag type 联合（收窄计算结果，避免模板绑定退化为 string） */
export type ProgressTagType = 'primary' | 'success' | 'warning' | 'info' | 'danger'

interface TagVisual {
  type: ProgressTagType
  extraClass: string
  effect: 'light' | 'plain'
}

/** fail-closed 视觉查表：缺失/空/未识别值永远落 quiet UNKNOWN，绝不落 success（旧 :998-1000） */
function visualOrUnknown(map: Record<string, TagVisual>, value: unknown): TagVisual {
  if (!value) return ROLE.UNKNOWN
  return map[value as string] || ROLE.UNKNOWN
}

/** 行 progressStatus 五枚举 → 五种 Element 外观（旧 :1011-1019） */
export function employeeProgressStatusTagVisual(status: unknown): TagVisual {
  return visualOrUnknown(
    {
      CONFIG_INCOMPLETE: ROLE.BLOCKED,
      SELF_PENDING: ROLE.WAIT_EMPLOYEE,
      SCORE_PENDING: ROLE.WAIT_EVALUATOR,
      COMPLETED: ROLE.DONE,
      UNKNOWN: ROLE.UNKNOWN
    },
    status
  )
}

export function employeeProgressStatusTagType(status: unknown): ProgressTagType {
  return employeeProgressStatusTagVisual(status).type
}

export function employeeProgressStatusTagClass(status: unknown): string {
  return employeeProgressStatusTagVisual(status).extraClass
}

export function employeeProgressStatusTagEffect(status: unknown): TagVisual['effect'] {
  return employeeProgressStatusTagVisual(status).effect
}

/** 自评状态视觉角色（旧 :1049-1057）：待填=等员工、退回=blocked、草稿=紫色、已提交=done */
export function selfAssessmentStateTagVisual(state: unknown): TagVisual {
  return visualOrUnknown(
    {
      PENDING: ROLE.WAIT_EMPLOYEE,
      DRAFT: ROLE.DRAFT,
      RETURNED: ROLE.BLOCKED,
      SUBMITTED: ROLE.DONE,
      UNKNOWN: ROLE.UNKNOWN
    },
    state
  )
}

export function selfAssessmentStateTagType(state: unknown): ProgressTagType {
  return selfAssessmentStateTagVisual(state).type
}

export function selfAssessmentStateTagClass(state: unknown): string {
  return selfAssessmentStateTagVisual(state).extraClass
}

export function selfAssessmentStateTagEffect(state: unknown): TagVisual['effect'] {
  return selfAssessmentStateTagVisual(state).effect
}

/** 考核人评分状态视觉角色（旧 :1082-1091） */
export function evaluatorStateTagVisual(state: unknown): TagVisual {
  return visualOrUnknown(
    {
      WAITING_SELF: ROLE.WAIT_EMPLOYEE,
      NOT_STARTED: ROLE.WAIT_EVALUATOR,
      DRAFT: ROLE.DRAFT,
      SUBMITTED: ROLE.DONE,
      WITHDRAWN: ROLE.BLOCKED,
      UNKNOWN: ROLE.UNKNOWN
    },
    state
  )
}

export function evaluatorStateTagType(state: unknown): ProgressTagType {
  return evaluatorStateTagVisual(state).type
}

export function evaluatorStateTagClass(state: unknown): string {
  return evaluatorStateTagVisual(state).extraClass
}

export function evaluatorStateTagEffect(state: unknown): TagVisual['effect'] {
  return evaluatorStateTagVisual(state).effect
}

/** 考核人完成摘要视觉角色（旧 :1121-1127）：INCOMPLETE 是摘要角色，绝不冒充“等员工” */
export function evaluatorCompletionTagVisual(completion: unknown): TagVisual {
  return visualOrUnknown(
    {
      COMPLETED: ROLE.DONE,
      INCOMPLETE: ROLE.INCOMPLETE_SUMMARY,
      UNKNOWN: ROLE.UNKNOWN
    },
    completion
  )
}

export function evaluatorCompletionTagType(completion: unknown): ProgressTagType {
  return evaluatorCompletionTagVisual(completion).type
}

export function evaluatorCompletionTagClass(completion: unknown): string {
  return evaluatorCompletionTagVisual(completion).extraClass
}

export function evaluatorCompletionTagEffect(completion: unknown): TagVisual['effect'] {
  return evaluatorCompletionTagVisual(completion).effect
}

/** 行 progressStatus 中文标签：未知值回落业务兜底，绝不渲染原始线值（旧 :1150-1153） */
export function employeeProgressStatusLabel(status: unknown): string {
  if (!status) return EMPLOYEE_PROGRESS_STATUS_LABELS.UNKNOWN
  return (
    EMPLOYEE_PROGRESS_STATUS_LABELS[status as string] || EMPLOYEE_PROGRESS_STATUS_LABELS.UNKNOWN
  )
}

/** 自评状态中文标签（旧 :1161-1164） */
export function selfAssessmentStateLabel(state: unknown): string {
  if (!state) return EMPLOYEE_SELF_ASSESSMENT_LABELS.UNKNOWN
  return EMPLOYEE_SELF_ASSESSMENT_LABELS[state as string] || EMPLOYEE_SELF_ASSESSMENT_LABELS.UNKNOWN
}

/** 考核人评分状态中文标签（旧 :1172-1175） */
export function evaluatorStateLabel(state: unknown): string {
  if (!state) return EMPLOYEE_EVALUATOR_STATE_LABELS.UNKNOWN
  return EMPLOYEE_EVALUATOR_STATE_LABELS[state as string] || EMPLOYEE_EVALUATOR_STATE_LABELS.UNKNOWN
}

/** 考核人完成摘要中文标签：空/未解析绝不点亮为已完成（旧 :1207-1210） */
export function evaluatorCompletionLabel(completion: unknown): string {
  if (!completion) return EMPLOYEE_EVALUATOR_COMPLETION_LABELS.UNKNOWN
  return (
    EMPLOYEE_EVALUATOR_COMPLETION_LABELS[completion as string] ||
    EMPLOYEE_EVALUATOR_COMPLETION_LABELS.UNKNOWN
  )
}

/** 五枚举筛选选项（与行 progressStatus 一一对应，shared SPEC §5，旧 :959-963） */
export function employeeProgressStatusOptions(): {
  value: EmployeeProgressStatus
  label: string
}[] {
  return EMPLOYEE_PROGRESS_STATUSES.map((status) => ({
    value: status,
    label: EMPLOYEE_PROGRESS_STATUS_LABELS[status]
  }))
}

/** 一个规范 PENDING_* 事件类型的站内文案（旧 :450-453） */
export function reminderEventLabel(eventType: unknown): string {
  if (!eventType) return '未知事件类型'
  return REMINDER_EVENT_LABELS[eventType as string] || (eventType as string)
}

/** 六枚举催办选项全集（旧 :460-464） */
export function reminderEventTypeOptions(): { value: ReminderEventType; label: string }[] {
  return REMINDER_EVENT_TYPES.map((eventType) => ({
    value: eventType,
    label: reminderEventLabel(eventType)
  }))
}

export { isCanonicalReminderEventType }

/**
 * 员工单元格业务标签（R01：员工名不带工号，旧 :388-392）：只展示维护姓名，
 * 姓名缺失/空白回落中性「暂无」；内部 staffId 绝不拼接/括注/顶替。
 */
export function progressStaffNameDisplay(row: { staffName?: unknown } | null | undefined): string {
  if (!row || typeof row !== 'object') return '暂无'
  if (typeof row.staffName !== 'string' || row.staffName.trim() === '') return '暂无'
  return row.staffName
}

/** 尚欠事项顿号拼接（旧 :394-397） */
export function formatMissingReasons(reasons: unknown): string {
  if (!Array.isArray(reasons) || reasons.length === 0) return '暂无'
  return (reasons as unknown[]).join('、')
}

/** 自评表/部门互评/最终结果阶段状态中文标签（共享线值表，旧 :429-431） */
export function progressStageLabel(state: unknown): string {
  return progressStatusLabel(state)
}

function progressStatusLabel(status: unknown): string {
  if (!status) return '未知状态'
  return PROGRESS_STATUS_WIRE_LABELS[status as string] || '未知状态'
}

/** 可空分值事实展示：缺值显示「—」（旧 :1178-1180） */
export function scoreValueDisplay(value: unknown): string {
  return value == null || value === '' ? '—' : String(value)
}

/** 「总分 X」注记：无评分对象时为空串（旧 :1183-1186） */
export function scoreTotalText(score: EmployeeScoreProjection | null): string {
  if (!score || typeof score !== 'object') return ''
  return '总分 ' + scoreValueDisplay(score.totalScore)
}

/** 考核人评分已报送/未报送注记（旧 :1189-1192） */
export function evaluatorSubmittedLabel(score: EvaluatorScoreProjection | null): string {
  if (!score || typeof score !== 'object') return ''
  return score.submitted === true ? '已报送' : '未报送'
}

/** 考核人评分单项事实展示（无评分对象显示「—」，旧 :1195-1198） */
export function evaluatorScoreValueDisplay(
  score: EvaluatorScoreProjection | null,
  field: keyof EmployeeScoreProjection
): string {
  if (!score || typeof score !== 'object') return '—'
  return scoreValueDisplay(score[field])
}

/**
 * 完成摘要计数注记（旧 :1219-1228）：按服务端返回的评分任务项口径原样展示，
 * 仅双计数齐备时显示；UNKNOWN 不携带计数、不展示。
 */
export function evaluatorCompletionCountsNote(evaluator: ProgressOptionEvaluator | null): string {
  if (!evaluator || typeof evaluator !== 'object') return ''
  if (evaluator.completion === 'UNKNOWN' || evaluator.completion == null) return ''
  const expected = evaluator.expectedTaskCount
  const submitted = evaluator.submittedTaskCount
  if (expected == null || submitted == null) return ''
  return '，已正式提交 ' + submitted + ' / ' + expected + ' 项'
}

/** 下拉考核人标签「姓名（已完成）」（缺名显示「姓名未维护」，旧 :1238-1245） */
export function evaluatorOptionLabel(evaluator: ProgressOptionEvaluator | null): string {
  if (!evaluator || typeof evaluator !== 'object') return '姓名未维护（暂无法判断）'
  const name =
    evaluator.evaluatorName != null && evaluator.evaluatorName !== ''
      ? evaluator.evaluatorName
      : '姓名未维护'
  return name + '（' + evaluatorCompletionLabel(evaluator.completion) + '）'
}

/** 完整选项文案（含计数注记，旧 :1255-1257）；完成度全期计算、不随筛选变化 */
export function evaluatorOptionFullLabel(evaluator: ProgressOptionEvaluator | null): string {
  return evaluatorOptionLabel(evaluator) + evaluatorCompletionCountsNote(evaluator)
}

/** 类型再导出，便于页面/组件统一取用 */
export type { EmployeeProgressStatus, EvaluatorCompletion, EvaluatorState, SelfAssessmentState }
