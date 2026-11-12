/**
 * 考核人评分模型（T-0039 移植）——总览/进度/状态与必报集合解析
 *
 * 移植自旧 `src/views/performance/v2/evaluatorScore/evaluatorScoreModel.js`
 * （基准 76d3468578c79a71bf2c14c58f364049fc76109a，行为零改动）。
 * 服务端结构化拒收 details 解析（旧 model:544-568）：staffId 兼容十进制
 * 字符串，scoreCopyIds 永不展示、不进入任何用户可见面。
 */
import { UNRESOLVED_NAME_PLACEHOLDER, reasonOf } from '@/modules/performance-shared'
import type { ScoreAssignmentItem } from '@/api/performance-v2-eval'
import { COPY_STATES, assignmentStageKey, isEmployeeScoreVisible } from './evaluatorScoreModel'
import type { PerfTagType, ParsedAssignments, RowLabelView } from './evaluatorScoreModel'

/** 周期总览结果（旧 model:464-470） */
export interface AssignmentOverview {
  total: number
  stages: Record<string, number>
  stageKeys: string[]
  incomplete: boolean
  doneLabel: string
}

/** 详情顶部状态视图（旧 model:497-516） */
export function scoreViewStatus(options: {
  score?: { scoreCopy?: { status?: string } | null } | null
  scoreUnavailable?: boolean
  closedByServer?: boolean
  canSave?: boolean
}): RowLabelView {
  const score = options && options.score
  const status = score && score.scoreCopy && score.scoreCopy.status
  if (options && options.scoreUnavailable) {
    return { label: '等待员工自评', tagType: 'warning' }
  }
  if (status === COPY_STATES.SUBMITTED) {
    return { label: '已报送', tagType: 'success' }
  }
  if (options && options.closedByServer) {
    return { label: '本期评分已关闭或锁定', tagType: 'info' }
  }
  if (options && options.canSave === false) {
    return { label: '无评分保存权限', tagType: 'info' }
  }
  if (status) {
    return { label: copyStatusLabel(status), tagType: copyStatusTagType(status) }
  }
  return { label: '状态暂无法确认', tagType: 'info' }
}

/** 总览阶段的业务文案（旧 model:519-529） */
export function overviewStageLabel(stageKey: string): string {
  const labels: Record<string, string> = {
    waitingSelf: '等待员工自评',
    pendingSubmit: '待统一报送',
    draftOrWithdrawn: '评分草稿／撤回待重评',
    notScored: '尚未评分',
    submitted: '已报送',
    unknown: '状态暂无法确认'
  }
  return labels[stageKey] || '状态暂无法确认'
}

/**
 * 页面级周期总览：按 staffId 去重的完整 assignments 集（旧 model:425-471）。
 * 同人多行保留最阻塞阶段；互斥阶段计数恒等于总人数。
 */
export function assignmentOverview(assignments: ParsedAssignments | null): AssignmentOverview {
  const items = assignments && Array.isArray(assignments.items) ? assignments.items : []
  const byStaff: Record<number, ScoreAssignmentItem> = {}
  let total = 0
  const stages: Record<string, number> = {
    waitingSelf: 0,
    pendingSubmit: 0,
    draftOrWithdrawn: 0,
    notScored: 0,
    submitted: 0,
    unknown: 0
  }
  let doneLabel: string
  items.forEach(function (item) {
    if (!item || typeof item.staffId !== 'number') return
    if (!byStaff[item.staffId]) {
      byStaff[item.staffId] = item
      total += 1
      return
    }
    // 一名员工多行时保留最阻塞阶段
    if (
      assignmentStageKey(item) !== 'submitted' &&
      assignmentStageKey(byStaff[item.staffId]) === 'submitted'
    ) {
      byStaff[item.staffId] = item
    }
  })
  Object.keys(byStaff).forEach(function (staffId) {
    stages[assignmentStageKey(byStaff[Number(staffId)])] += 1
  })
  const incomplete =
    stages.waitingSelf +
      stages.pendingSubmit +
      stages.draftOrWithdrawn +
      stages.notScored +
      stages.unknown >
    0
  if (incomplete) {
    doneLabel = stages.pendingSubmit > 0 ? '有待统一报送的评分' : '暂无可报送评分，仍有待完成事项'
  } else {
    doneLabel = '本期评分任务已完成'
  }
  return {
    total: total,
    stages: stages,
    stageKeys: ['waitingSelf', 'pendingSubmit', 'draftOrWithdrawn', 'notScored', 'submitted'],
    incomplete: incomplete,
    doneLabel: doneLabel
  }
}

/** 任务列表单句进度（零计数阶段省略，旧 model:480-494） */
export function assignmentProgressLine(overview: AssignmentOverview | null): string {
  const parts: string[] = []
  if (!overview || typeof overview.total !== 'number') return ''
  const stages: Record<string, number> = overview.stages || {}
  parts.push('共 ' + overview.total + ' 人')
  ;(overview.stageKeys || []).forEach(function (stage) {
    if (stages[stage] > 0) parts.push(overviewStageLabel(stage) + ' ' + stages[stage])
  })
  if (stages.unknown > 0) parts.push(overviewStageLabel('unknown') + ' ' + stages.unknown)
  if (!overview.incomplete && overview.total > 0) {
    return parts.join('，') + '。本期评分任务已完成'
  }
  return parts.join('，')
}

/** requiredForCurrentSubmission 项（稳定服务端顺序，旧 model:571-576） */
export function requiredSubmissionItems(
  assignments: ParsedAssignments | null
): ScoreAssignmentItem[] {
  if (!assignments || !Array.isArray(assignments.items)) return []
  return assignments.items.filter(function (item) {
    return item.requiredForCurrentSubmission
  })
}

/**
 * 确认选择对权威目录的决算（旧 model:588-597）：仅仍在必报集合内的
 * staffId 产出条目，稳定服务端顺序、目录身份（staffId/scoreCopyId/
 * expectedVersion）原样不变；目录外/非数字/重复 staffId 绝不扩集。
 */
export function selectedSubmissionItems(
  assignments: ParsedAssignments | null,
  selectedStaffIds: number[]
): ScoreAssignmentItem[] {
  const selected: Record<number, boolean> = {}
  if (!Array.isArray(selectedStaffIds)) return []
  selectedStaffIds.forEach(function (staffId) {
    if (typeof staffId === 'number') selected[staffId] = true
  })
  return requiredSubmissionItems(assignments).filter(function (item) {
    return selected[item.staffId] === true
  })
}

/**
 * 可预测阻断整体报送的条目（旧 model:611-616）：仅「自评可见且 NOT_STARTED」
 * 的副本必然被冻结后端以 PERF_SCORE_INCOMPLETE 拒收；自评未提交的员工被
 * 顺延、绝不阻塞，也绝不出现在这里。
 */
export function predictablyIncompleteItems(
  assignments: ParsedAssignments | null
): ScoreAssignmentItem[] {
  if (!assignments || !Array.isArray(assignments.items)) return []
  return assignments.items.filter(function (item) {
    return isEmployeeScoreVisible(item) && item.status === COPY_STATES.NOT_STARTED
  })
}

/** 评分副本状态文案（旧 model:1001-1010） */
export function copyStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    NOT_STARTED: '尚未评分',
    DRAFT: '评分草稿',
    SUBMITTED: '已报送',
    WITHDRAWN: '已撤回，待重新评分',
    INVALIDATED: '已失效'
  }
  return labels[status] || '状态暂无法确认'
}

/** 评分副本状态标签类型（旧 model:1012-1021） */
export function copyStatusTagType(status: string): PerfTagType {
  const types: Record<string, PerfTagType> = {
    NOT_STARTED: 'info',
    DRAFT: 'warning',
    SUBMITTED: 'success',
    WITHDRAWN: 'danger',
    INVALIDATED: 'info'
  }
  return types[status] || 'info'
}

/** 结构化拒收条目（staffId 十进制字符串兼容，scoreCopyIds 永不外泄，旧 model:544-568） */
export function scoreIssueDetails(
  error: unknown,
  resolveName: (staffId: number) => string
): Array<{ staffId: number | null; name: string; reasonCode: string }> {
  const reason = reasonOf(error)
  const entries: Array<{ staffId: number | null; name: string; reasonCode: string }> = []
  if (reason !== 'PERF_SCORE_INCOMPLETE' && reason !== 'PERF_SCORE_EXPLANATION_REQUIRED') {
    return entries
  }
  const failed = error as { data?: { details?: unknown } } | null
  const details: unknown[] =
    failed && failed.data && Array.isArray(failed.data.details)
      ? (failed.data.details as unknown[])
      : []
  details.forEach(function (raw) {
    let staffId: number | null
    const detail = raw as { staffId?: unknown; code?: unknown } | null
    if (!detail || typeof detail !== 'object') return
    staffId = typeof detail.staffId === 'number' ? detail.staffId : null
    if (staffId === null && typeof detail.staffId === 'string' && /^\d+$/.test(detail.staffId)) {
      // 冻结后端在 details 中将 staffId 序列化为十进制字符串；安全整数
      // 解析保持展示与查找诚实。
      staffId = parseInt(detail.staffId, 10)
    }
    entries.push({
      staffId: staffId,
      name:
        (staffId !== null && resolveName ? resolveName(staffId) : '') ||
        UNRESOLVED_NAME_PLACEHOLDER,
      reasonCode: typeof detail.code === 'string' ? detail.code : ''
    })
  })
  return entries
}
