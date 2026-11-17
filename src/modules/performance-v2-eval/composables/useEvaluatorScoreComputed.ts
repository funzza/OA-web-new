/**
 * 考核人评分页面计算属性工厂（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` computed（基准 76d3468578c79a71bf2c14c58f364049fc76109a，
 * 旧 :679-935，语义逐项承接；旧页死代码 readOnlyReason/authoritativeTotalDisplay/
 * liveSubtotalDisplay/canSubmitNowVisible 不移植，见核对表疑似旧问题节）。
 */
import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import type { ScoreAssignmentItem } from '@/api/performance-v2-eval'
import {
  classifyScoreForm,
  computeLiveScoreTotal,
  pinnedHandlingPeriod,
  reconcileScorePreview
} from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import {
  canRejectNow,
  collectEvaluatorScoreKeys,
  isCopyEditableByStatus,
  isScoreFormComplete,
  isScoreReadOnly
} from './evaluatorScoreDocument'
import { assignmentStageKey } from './evaluatorScoreModel'
import type { PerfTagType } from './evaluatorScoreModel'
import {
  assignmentOverview,
  assignmentProgressLine,
  requiredSubmissionItems,
  scoreViewStatus,
  selectedSubmissionItems
} from './evaluatorScoreOverview'
import type { AssignmentOverview } from './evaluatorScoreOverview'
import type { EvaluatorScoreState } from './evaluatorScoreState'

/** 行级问题项（classifyScoreForm items 元素） */
export interface LiveScoreIssue {
  binding: string | null
  label: string
  kind: string
  message: string
}

/** 即时预览结果（scorePreview 形状） */
export interface LiveScoreResult {
  status: string
  total: number | null
  message: string | null
}

/** 计算属性工厂入参：页面状态 + 周期发现状态 + 员工名解析器 */
export interface EvaluatorScoreComputedOptions {
  state: EvaluatorScoreState
  periodDiscovery: PeriodDiscoveryState
  /** 员工姓名解析（旧 staffNameOf，由数据装配层提供） */
  staffNameOf: (staffId: number | null) => string
}

/** 页面全部计算属性（与旧 computed 一一对应） */
export interface EvaluatorScoreComputeds {
  readOnly: ComputedRef<boolean>
  selfContent: ComputedRef<unknown>
  selfReferenceScore: ComputedRef<unknown>
  selfRemarkText: ComputedRef<string>
  liveScore: ComputedRef<LiveScoreResult>
  liveScoreDisplay: ComputedRef<number | string>
  liveScoreMessage: ComputedRef<string | null>
  liveScoreIssues: ComputedRef<LiveScoreIssue[]>
  overview: ComputedRef<AssignmentOverview>
  progressLine: ComputedRef<string>
  scoreViewLocked: ComputedRef<boolean>
  scoreViewStaffName: ComputedRef<string>
  scoreViewDeadline: ComputedRef<string>
  scoreViewStatusView: ComputedRef<{ label: string; tagType: PerfTagType } | null>
  filteredAssignmentRows: ComputedRef<ScoreAssignmentItem[]>
  pendingSubmitCount: ComputedRef<number>
  scoreReconcileNote: ComputedRef<string>
  submitCandidates: ComputedRef<ScoreAssignmentItem[]>
  submitItems: ComputedRef<ScoreAssignmentItem[]>
  currentStaffSelected: ComputedRef<boolean>
  allSubmitCandidatesSelected: ComputedRef<boolean>
  periodAllowsSave: ComputedRef<boolean>
  periodAllowsReject: ComputedRef<boolean>
  periodAllowsSubmit: ComputedRef<boolean>
  reviewRefreshInFlight: ComputedRef<boolean>
  reviewRefreshFailed: ComputedRef<boolean>
  reviewConfirmEnabled: ComputedRef<boolean>
  canInvokeSave: ComputedRef<boolean>
  canSaveNow: ComputedRef<boolean>
  canRejectNowVisible: ComputedRef<boolean>
  canInvokeSubmit: ComputedRef<boolean>
  canInvokeSingleSubmit: ComputedRef<boolean>
  submitFlowWillSaveFirst: ComputedRef<boolean>
  frozenSubmitItems: ComputedRef<Array<{ staffId: number; scoreCopyId: number }>>
  isSubmitReplay: ComputedRef<boolean>
  canConfirmSubmit: ComputedRef<boolean>
  submitConfirmLabel: ComputedRef<string>
}

/** 旧 formatDateTime（:967-970） */
export function formatDateTime(time: unknown): string {
  if (!time) return ''
  return String(time).replace('T', ' ').substring(0, 16)
}

/** 展示型列表筛选：只改可见行与计数，绝不改总览或报送集合（旧 :784-795） */
export function createEvaluatorScoreComputeds(
  options: EvaluatorScoreComputedOptions
): EvaluatorScoreComputeds {
  const state = options.state
  const periodDiscovery = options.periodDiscovery
  const staffNameOf = options.staffNameOf

  const readOnly = computed(function () {
    return (
      state.closedByServer.value ||
      isScoreReadOnly(state.score.value, undefined, state.canSave.value)
    )
  })

  const selfContent = computed(function (): unknown {
    return state.evaluatorForm.value && state.evaluatorForm.value.selfContent
  })

  const selfReferenceScore = computed(function (): unknown {
    return state.evaluatorForm.value && state.evaluatorForm.value.selfReferenceScore
  })

  const selfRemarkText = computed(function (): string {
    const content = selfContent.value as { remark?: unknown } | null | undefined
    if (!content || content.remark == null) return ''
    const text = String(content.remark).trim()
    return text
  })

  const liveScore = computed(function (): LiveScoreResult {
    if (!state.snapshotDocument.value) {
      return { status: 'INCOMPLETE', total: null, message: null }
    }
    return computeLiveScoreTotal({
      scoreKeys: collectEvaluatorScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'evaluator_',
      formData: state.formData.value
    })
  })

  const liveScoreDisplay = computed(function (): number | string {
    // 冻结预览 OK 态 total 恒为非空数字（scorePreview 保证），仅类型面收窄
    return liveScore.value.status === 'OK' ? (liveScore.value.total as number) : '—'
  })

  const liveScoreMessage = computed(function (): string | null {
    return liveScore.value.status === 'INVALID' ? liveScore.value.message : null
  })

  const liveScoreIssues = computed(function (): LiveScoreIssue[] {
    if (!state.snapshotDocument.value) return []
    return classifyScoreForm({
      scoreKeys: collectEvaluatorScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'evaluator_',
      formData: state.formData.value
    }).items
  })

  /** 完整 assignments 集上的周期总览（按 staffId 去重，不受筛选影响） */
  const overview = computed(function () {
    return assignmentOverview(state.assignments.value)
  })

  const progressLine = computed(function () {
    return assignmentProgressLine(overview.value)
  })

  const scoreViewLocked = computed(function () {
    return (
      Boolean(state.unknownCommand.value) ||
      state.saving.value ||
      state.rejecting.value ||
      state.submitting.value
    )
  })

  const scoreViewStaffName = computed(function (): string {
    const form = state.evaluatorForm.value && state.evaluatorForm.value.form
    if (form && form.staffName) return String(form.staffName)
    const name = staffNameOf(state.selectedStaffId.value)
    return name || '未命名员工'
  })

  const scoreViewDeadline = computed(function (): string {
    const form = state.evaluatorForm.value && state.evaluatorForm.value.form
    if (!form || !form.evaluatorDeadlineAt) return ''
    return formatDateTime(form.evaluatorDeadlineAt)
  })

  const scoreViewStatusView = computed(function () {
    if (state.detailLoading.value || state.detailError.value || !state.evaluatorForm.value)
      return null
    return scoreViewStatus({
      score: state.score.value,
      scoreUnavailable: state.scoreUnavailable.value,
      closedByServer: state.closedByServer.value,
      canSave: state.canSave.value
    })
  })

  const filteredAssignmentRows = computed(function () {
    const items =
      state.assignments.value && Array.isArray(state.assignments.value.items)
        ? state.assignments.value.items
        : []
    if (state.listFilter.value === 'ALL') return items
    return items.filter(function (item) {
      return assignmentStageKey(item) === state.listFilter.value
    })
  })

  const pendingSubmitCount = computed(function () {
    return requiredSubmissionItems(state.assignments.value).length
  })

  const scoreReconcileNote = computed(function (): string {
    if (state.dirty.value) return ''
    const draftScore = state.score.value?.currentDraft
      ? (state.score.value.currentDraft.computedScore as { totalScore?: unknown } | undefined)
      : null
    const rawTotal = draftScore ? draftScore.totalScore : null
    const serverTotal =
      typeof rawTotal === 'number' && Number.isFinite(rawTotal)
        ? rawTotal
        : typeof rawTotal === 'string' &&
            rawTotal.trim() !== '' &&
            Number.isFinite(Number(rawTotal))
          ? Number(rawTotal)
          : null
    return reconcileScorePreview(liveScore.value.total, serverTotal)
  })

  /** 报送弹窗候选恒为完整必报集合（不受列表筛选影响） */
  const submitCandidates = computed(function () {
    return requiredSubmissionItems(state.assignments.value)
  })

  /** 确认选择对权威目录的决算（弹窗名单/计数与最终 POST 载荷一致） */
  const submitItems = computed(function () {
    return selectedSubmissionItems(state.assignments.value, state.submitModal.selectedStaffIds)
  })

  /** 当前已打开员工在确认选择内：仅此时流程才保存/校验其本地编辑 */
  const currentStaffSelected = computed(function () {
    return (
      state.selectedStaffId.value != null &&
      state.submitModal.selectedStaffIds.indexOf(state.selectedStaffId.value as number) !== -1
    )
  })

  const allSubmitCandidatesSelected = computed(function (): boolean {
    const candidates = submitCandidates.value
    if (candidates.length === 0) return false
    return candidates.every(function (item) {
      return state.submitModal.selectedStaffIds.indexOf(item.staffId) !== -1
    })
  })

  const periodAllowsSave = computed(function () {
    return state.canSave.value && Boolean(pinnedHandlingPeriod(periodDiscovery))
  })

  const periodAllowsReject = computed(function () {
    return state.canReject.value && Boolean(pinnedHandlingPeriod(periodDiscovery))
  })

  const periodAllowsSubmit = computed(function () {
    return state.canSubmit.value && Boolean(pinnedHandlingPeriod(periodDiscovery))
  })

  const reviewRefreshInFlight = computed(function () {
    return state.assignmentsLoading.value || state.detailLoading.value
  })

  const reviewRefreshFailed = computed(function () {
    return Boolean(state.assignmentsError.value || state.detailError.value)
  })

  const reviewConfirmEnabled = computed(function () {
    return state.reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  })

  /**
   * 保存控件保持可点：完整性/有效性判定发生在点击时，行级反馈零请求
   * （冻结后端本就以 PERF_SCORE_INVALID 拒收不完整草稿）。
   */
  const canInvokeSave = computed(function () {
    return (
      state.canSave.value &&
      periodAllowsSave.value &&
      !state.closedByServer.value &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.rejecting.value &&
      !state.submitting.value &&
      Boolean(state.score.value && state.score.value.scoreCopy) &&
      isCopyEditableByStatus(state.score.value?.scoreCopy?.status) &&
      Boolean(state.snapshotDocument.value) &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'save')
    )
  })

  const canSaveNow = computed(function () {
    return (
      canInvokeSave.value && isScoreFormComplete(state.formData.value, state.snapshotDocument.value)
    )
  })

  /** 驳回还要求 !dirty 且服务端 assignment.canRejectEmployeeForm===true */
  const canRejectNowVisible = computed(function () {
    return (
      canRejectNow(state.evaluatorForm.value, state.canReject.value) &&
      Boolean(pinnedHandlingPeriod(periodDiscovery)) &&
      !state.closedByServer.value &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.rejecting.value &&
      !state.submitting.value &&
      !state.dirty.value &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'reject')
    )
  })

  /** 报送总入口恒可点：弹窗必须能打开以便排除未完成员工后报送其余员工 */
  const canInvokeSubmit = computed(function () {
    return (
      state.canSubmit.value &&
      periodAllowsSubmit.value &&
      Boolean(state.assignments.value) &&
      requiredSubmissionItems(state.assignments.value).length > 0 &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.rejecting.value &&
      !state.submitting.value &&
      !state.closedByServer.value &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'submit')
    )
  })

  const canInvokeSingleSubmit = computed(function (): boolean {
    const staffId = state.selectedStaffId.value
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') return true
    if (!canInvokeSubmit.value || typeof staffId !== 'number') return false
    return requiredSubmissionItems(state.assignments.value).some(function (item) {
      return item.staffId === staffId
    })
  })

  /** 仅「已选中的当前员工存在 dirty 评分」才需要先保存再报送 */
  const submitFlowWillSaveFirst = computed(function () {
    return state.dirty.value === true && currentStaffSelected.value === true
  })

  /** 冻结重放行：未知命令体携带的确切口径（旧 :914-918） */
  const frozenSubmitItems = computed(function () {
    const command = state.unknownCommand.value
    const body =
      (command &&
        command.action === 'submit' &&
        (command.body as { items?: Array<{ staffId: number; scoreCopyId: number }> } | null)) ||
      null
    return body && Array.isArray(body.items) ? body.items : []
  })

  /** 弹窗展示冻结未知结果重放时，范围/计数/提示全部来自冻结命令体 */
  const isSubmitReplay = computed(function () {
    return Boolean(state.unknownCommand.value && state.unknownCommand.value.action === 'submit')
  })

  const canConfirmSubmit = computed(function (): boolean {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') return true
    return submitItems.value.length > 0
  })

  const submitConfirmLabel = computed(function (): string {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      return '我确认按刚才的范围重试报送（' + frozenSubmitItems.value.length + '人）'
    }
    if (state.submitModal.mode === 'single') return '我确认报送当前员工的评分'
    return '我确认报送已勾选的 ' + submitItems.value.length + ' 名员工评分'
  })

  return {
    readOnly: readOnly,
    selfContent: selfContent,
    selfReferenceScore: selfReferenceScore,
    selfRemarkText: selfRemarkText,
    liveScore: liveScore,
    liveScoreDisplay: liveScoreDisplay,
    liveScoreMessage: liveScoreMessage,
    liveScoreIssues: liveScoreIssues,
    overview: overview,
    progressLine: progressLine,
    scoreViewLocked: scoreViewLocked,
    scoreViewStaffName: scoreViewStaffName,
    scoreViewDeadline: scoreViewDeadline,
    scoreViewStatusView: scoreViewStatusView,
    filteredAssignmentRows: filteredAssignmentRows,
    pendingSubmitCount: pendingSubmitCount,
    scoreReconcileNote: scoreReconcileNote,
    submitCandidates: submitCandidates,
    submitItems: submitItems,
    currentStaffSelected: currentStaffSelected,
    allSubmitCandidatesSelected: allSubmitCandidatesSelected,
    periodAllowsSave: periodAllowsSave,
    periodAllowsReject: periodAllowsReject,
    periodAllowsSubmit: periodAllowsSubmit,
    reviewRefreshInFlight: reviewRefreshInFlight,
    reviewRefreshFailed: reviewRefreshFailed,
    reviewConfirmEnabled: reviewConfirmEnabled,
    canInvokeSave: canInvokeSave,
    canSaveNow: canSaveNow,
    canRejectNowVisible: canRejectNowVisible,
    canInvokeSubmit: canInvokeSubmit,
    canInvokeSingleSubmit: canInvokeSingleSubmit,
    submitFlowWillSaveFirst: submitFlowWillSaveFirst,
    frozenSubmitItems: frozenSubmitItems,
    isSubmitReplay: isSubmitReplay,
    canConfirmSubmit: canConfirmSubmit,
    submitConfirmLabel: submitConfirmLabel
  }
}
