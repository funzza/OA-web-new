/**
 * 考核人评分模型（T-0039 移植）——任务目录解析与列表只读投影
 *
 * 移植自旧 `src/views/performance/v2/evaluatorScore/evaluatorScoreModel.js`
 * （只读参照基准 76d3468578c79a71bf2c14c58f364049fc76109a，行为零改动）。
 *
 * 附加展示列口径（旧 model:20-27,130-165,261-266,337-377）：员工自评分 /
 * 我的评分 / 个人系数 / 等级全部来自 assignments 单响应的只读投影，缺值
 * 显示 '—'、形状不可用显示「状态暂无法确认」，浏览器绝不重算/重分类，
 * 也绝不逐行发详情请求取名字或状态。
 *
 * 版本来源冻结约定见 evaluatorScoreDocument.ts 头注释；本文件不构建任何写体。
 */
import type { ScoreAssignmentItem, ScoreAssignmentsData } from '@/api/performance-v2-eval'

/** el-tag 合法类型（Element Plus 2.14 含 primary；列表/详情状态标签专用） */
export type PerfTagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

/** 评分副本状态机 5 态（旧 model:38-44） */
export const COPY_STATES = {
  NOT_STARTED: 'NOT_STARTED',
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  WITHDRAWN: 'WITHDRAWN',
  INVALIDATED: 'INVALIDATED'
} as const

/** 员工自评可见（可评分）的服务端权威状态集（旧 model:53-57） */
const SELF_SCORE_VISIBLE_STATES: Record<string, boolean> = {
  SUBMITTED: true,
  WAITING_EVALUATORS: true,
  COMPLETED: true
}

/** 服务端权威个人结果状态（旧 model:66-69）：其余值一律 fail-closed */
export const PERSONAL_RESULT_STATES = {
  PENDING: 'PENDING',
  FINAL: 'FINAL'
} as const

/** 服务端未供出的展示事实（null/缺失）的诚实显示（旧 model:72） */
const FACT_UNAVAILABLE_TEXT = '—'

/** 服务端供出但形状不可用的事实的 fail-closed 显示（旧 model:77） */
const FACT_UNCONFIRMED_TEXT = '状态暂无法确认'

/** 权威个人结果尚未存在时的等级单元格（冻结 PENDING 语义，旧 model:81） */
const PENDING_GRADE_TEXT = '待测算'

/** 已持久化权威结果的最终态角标（旧 model:84） */
const FINAL_GRADE_MARKER = '最终结果'

/** 解析后的 assignments 目录（与旧 model:268-272 返回形状一致） */
export interface ParsedAssignments {
  assignmentSetVersion: string
  assignmentSetHash: string
  items: ScoreAssignmentItem[]
}

/** 行级只读视图：标签 + el-tag 类型（+可选提交时间/角标） */
export interface RowLabelView {
  label: string
  tagType: PerfTagType
  submittedAt?: string | null
}

/** 数值型附加列视图：值文本 + 展示类别 */
export interface FactView {
  text: string
  kind: 'value' | 'unavailable' | 'pending' | 'unknown' | 'final'
}

/** 旧 model:118-122 目录响应无效错误（页面 catch 后展示 message） */
function invalidAssignmentsResponse(message: string): Error {
  const error = new Error(message)
  error.name = 'AssignmentsResponseError'
  return error
}

/** 规范的无符号 64 位十进制文本 token（旧 model:125-128，绝不接受数字） */
export function isAssignmentSetVersionToken(value: unknown): value is string {
  if (typeof value !== 'string' || value === '') return false
  return /^[0-9]+$/.test(value)
}

/** 可选附加展示事实：缺键或 Jackson2Object 空串 "" 统一折叠为 null（旧 model:133-135） */
function optionalFact(value: unknown): unknown {
  return value === undefined || value === '' ? null : value
}

/** 附加等级投影的冻结 PENDING/FINAL 判定，其余归空（旧 model:140-145） */
function personalResultStateOf(value: unknown): string {
  if (value === PERSONAL_RESULT_STATES.PENDING || value === PERSONAL_RESULT_STATES.FINAL) {
    return value
  }
  return ''
}

/** 服务端事实是可用的非负整数合计（旧 model:148-151） */
function isScoreTotalFact(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

/** 单个附加分数事实视图：原样数字 / 诚实横线 / fail-closed 不可确认（旧 model:157-165） */
function scoreFactView(raw: unknown): FactView {
  if (raw === null || raw === undefined || raw === '') {
    return { text: FACT_UNAVAILABLE_TEXT, kind: 'unavailable' }
  }
  if (isScoreTotalFact(raw)) {
    return { text: String(raw), kind: 'value' }
  }
  return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown' }
}

/** FINAL 事实的逐字文本：非空字符串才算最终事实，否则 fail-closed（旧 model:170-175） */
function exactFinalFactText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text === '' ? null : text
}

/** 仅展示的两位四舍五入文本，不重写存储的系数（旧 model:178-205） */
function formatCoefficientTwoDecimals(text: string): string | null {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text)
  let whole: string
  let hundredths: number
  let carry = 0
  let index: number
  if (!match) return null
  whole = match[2]
  const padded = ((match[3] || '') + '000').slice(0, 3)
  hundredths = parseInt(padded.slice(0, 2), 10)
  if (padded.charAt(2) >= '5') hundredths += 1
  if (hundredths >= 100) {
    hundredths -= 100
    carry = 1
    index = whole.length - 1
    const chars = whole.split('')
    while (carry && index >= 0) {
      carry = parseInt(chars[index], 10) + carry
      chars[index] = String(carry % 10)
      carry = carry >= 10 ? 1 : 0
      index -= 1
    }
    whole = (carry ? '1' : '') + chars.join('')
  }
  return match[1] + String(parseInt(whole, 10)) + '.' + (hundredths < 10 ? '0' : '') + hundredths
}

/**
 * 解析权威 GET /scores/assignments 响应（旧 model:230-273）。
 * 完整必报集合与可选员工只来自本响应；畸形响应 fail-closed。
 * staffId/scoreCopyId/expectedVersion 须为 number、status 为 string、
 * requiredForCurrentSubmission 为 boolean，任一不符即抛错。
 */
export function parseAssignmentsEnvelope(envelope: {
  data?: ScoreAssignmentsData | null
}): ParsedAssignments {
  const data = envelope && envelope.data
  if (!data || !isAssignmentSetVersionToken(data.assignmentSetVersion)) {
    throw invalidAssignmentsResponse('评分任务集合版本无效，请刷新后重试')
  }
  if (typeof data.assignmentSetHash !== 'string' || !data.assignmentSetHash) {
    throw invalidAssignmentsResponse('评分任务集合摘要无效，请刷新后重试')
  }
  if (!Array.isArray(data.items)) {
    throw invalidAssignmentsResponse('评分任务列表无效，请刷新后重试')
  }
  const items = data.items.map(function (item) {
    if (
      !item ||
      typeof item.staffId !== 'number' ||
      typeof item.scoreCopyId !== 'number' ||
      typeof item.expectedVersion !== 'number' ||
      typeof item.status !== 'string' ||
      typeof item.requiredForCurrentSubmission !== 'boolean'
    ) {
      throw invalidAssignmentsResponse('评分任务列表项无效，请刷新后重试')
    }
    return {
      staffId: item.staffId,
      staffName: typeof item.staffName === 'string' ? item.staffName : '',
      employeeFormState: typeof item.employeeFormState === 'string' ? item.employeeFormState : '',
      employeeSubmittedAt:
        typeof item.employeeSubmittedAt === 'string' ? item.employeeSubmittedAt : null,
      scoreCopyId: item.scoreCopyId,
      status: item.status,
      expectedVersion: item.expectedVersion,
      requiredForCurrentSubmission: item.requiredForCurrentSubmission === true,
      employeeSelfScoreTotal: optionalFact(item.employeeSelfScoreTotal),
      myScoreTotal: optionalFact(item.myScoreTotal),
      personalResultState: personalResultStateOf(item.personalResultState),
      personalCoefficient: optionalFact(item.personalCoefficient),
      personalGrade: optionalFact(item.personalGrade)
    }
  })
  return {
    assignmentSetVersion: data.assignmentSetVersion,
    assignmentSetHash: data.assignmentSetHash,
    items: items
  }
}

/** 员工自评已提交且评分副本可见（冻结后端资格规则，旧 model:277-279） */
export function isEmployeeScoreVisible(item: ScoreAssignmentItem | null): boolean {
  return Boolean(item) && SELF_SCORE_VISIBLE_STATES[item?.employeeFormState || ''] === true
}

/** 员工自评状态列：未知状态绝不渲染为已提交或裸枚举（旧 model:283-292） */
export function employeeSelfReportLabel(item: ScoreAssignmentItem | null): RowLabelView {
  const state = item && item.employeeFormState
  if (isEmployeeScoreVisible(item)) {
    return {
      label: '已提交自评',
      tagType: 'success',
      submittedAt: item?.employeeSubmittedAt || null
    }
  }
  if (state === 'NOT_STARTED' || state === 'DRAFT' || state === 'REJECTED') {
    return { label: '待员工提交自评', tagType: 'warning', submittedAt: null }
  }
  return { label: '状态暂无法确认', tagType: 'info', submittedAt: null }
}

/** 我的评分状态列：未开始永不上屏（旧 model:300-308） */
export function myScoreStageLabel(item: ScoreAssignmentItem | null): RowLabelView {
  const status = item && item.status
  if (!isEmployeeScoreVisible(item)) return { label: '等待员工自评', tagType: 'warning' }
  if (status === COPY_STATES.NOT_STARTED) return { label: '可开始评分', tagType: 'primary' }
  if (status === COPY_STATES.DRAFT) return { label: '评分草稿', tagType: 'warning' }
  if (status === COPY_STATES.WITHDRAWN) return { label: '已撤回，待重新评分', tagType: 'danger' }
  if (status === COPY_STATES.SUBMITTED) return { label: '已报送', tagType: 'success' }
  return { label: '状态暂无法确认', tagType: 'info' }
}

/** 员工自评分列（employeeSelfScoreTotal，只读参考，旧 model:316-318） */
export function employeeSelfScoreView(item: ScoreAssignmentItem | null): FactView {
  return scoreFactView(item ? item.employeeSelfScoreTotal : null)
}

/** 我的评分列（myScoreTotal，本人副本，旧 model:326-328） */
export function myScoreTotalView(item: ScoreAssignmentItem | null): FactView {
  return scoreFactView(item ? item.myScoreTotal : null)
}

/** 个人系数列：仅 FINAL 按存储文本两位显示，绝不本地推导（旧 model:337-355） */
export function personalCoefficientView(item: ScoreAssignmentItem | null): FactView {
  const state = item && item.personalResultState
  let coefficient: string | null
  if (state === PERSONAL_RESULT_STATES.FINAL) {
    coefficient = exactFinalFactText(item ? item.personalCoefficient : null)
    if (coefficient === null) {
      return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown' }
    }
    coefficient = formatCoefficientTwoDecimals(coefficient)
    if (coefficient === null) {
      return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown' }
    }
    return { text: coefficient, kind: 'final' }
  }
  if (state === PERSONAL_RESULT_STATES.PENDING) {
    return { text: FACT_UNAVAILABLE_TEXT, kind: 'pending' }
  }
  return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown' }
}

/** 等级列：PENDING 显示待测算、FINAL 显示存储等级并附最终结果角标（旧 model:363-377） */
export function personalGradeView(item: ScoreAssignmentItem | null): FactView & {
  tagType: PerfTagType
  finalMarker: string
} {
  const state = item && item.personalResultState
  let grade: string | null
  if (state === PERSONAL_RESULT_STATES.FINAL) {
    grade = exactFinalFactText(item ? item.personalGrade : null)
    if (grade === null) {
      return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown', tagType: 'info', finalMarker: '' }
    }
    return { text: grade, kind: 'final', tagType: 'success', finalMarker: FINAL_GRADE_MARKER }
  }
  if (state === PERSONAL_RESULT_STATES.PENDING) {
    return { text: PENDING_GRADE_TEXT, kind: 'pending', tagType: 'info', finalMarker: '' }
  }
  return { text: FACT_UNCONFIRMED_TEXT, kind: 'unknown', tagType: 'info', finalMarker: '' }
}

/** 报送状态列（旧 model:385-394） */
export function reportStatusLabel(item: ScoreAssignmentItem | null): RowLabelView {
  const status = item && item.status
  if (!isEmployeeScoreVisible(item)) return { label: '等待员工自评', tagType: 'warning' }
  if (status === COPY_STATES.SUBMITTED) return { label: '已报送', tagType: 'success' }
  if (item?.requiredForCurrentSubmission) return { label: '待统一报送', tagType: 'danger' }
  if (status === COPY_STATES.NOT_STARTED) return { label: '尚未评分', tagType: 'info' }
  if (status === COPY_STATES.WITHDRAWN) return { label: '已撤回，待重新报送', tagType: 'danger' }
  if (status === COPY_STATES.INVALIDATED) return { label: '已失效', tagType: 'info' }
  return { label: '状态暂无法确认', tagType: 'info' }
}

/** 行稳定主阶段键：互斥优先级（旧 model:398-409） */
export function assignmentStageKey(item: ScoreAssignmentItem | null): string {
  if (!isEmployeeScoreVisible(item)) return 'waitingSelf'
  if (item?.requiredForCurrentSubmission && item.status !== COPY_STATES.SUBMITTED) {
    return 'pendingSubmit'
  }
  if (item?.status === COPY_STATES.SUBMITTED) return 'submitted'
  if (item?.status === COPY_STATES.NOT_STARTED) return 'notScored'
  if (item?.status === COPY_STATES.DRAFT || item?.status === COPY_STATES.WITHDRAWN) {
    return 'draftOrWithdrawn'
  }
  return 'unknown'
}
