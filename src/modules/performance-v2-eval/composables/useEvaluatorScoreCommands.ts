/**
 * 考核人评分页面命令层（T-0039）——保存/驳回与写失败恢复
 *
 * 对应旧 `EvaluatorScore.vue` methods（基准 76d3468578c79a71bf2c14c58f364049fc76109a：
 * handleSave/confirmReject/executeCommand/handleWriteError/acknowledgeReview/
 * applyServerScoreIssues/定位辅助等，语义零改动）；报送总流程在
 * useEvaluatorScoreSubmission.ts。
 *
 * 幂等键随命令冻结：一次逻辑命令一个 key，传输层失败（isUnknownResultError，
 * 非数字 code）保留原命令 + 同键冻结重试；其余失败丢弃命令并按 reason 走
 * 刷新恢复（stale→reviewRequired 复核冻结；frozen/closed 族→closedByServer
 * 只读）。
 */
import { nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import {
  generateIdempotencyKey,
  rejectScore,
  saveScoreDraft,
  submitScores
} from '@/api/performance-v2-eval'
import type { PerfFormValueMap, PerfV2CommandData } from '@/api/performance-v2-eval'
import {
  actionableValidationDetails,
  isFrozenError,
  isInUseError,
  isStaleVersionError,
  isUnknownResultError,
  locateScoreField,
  pageErrorText,
  pinnedHandlingPeriod,
  reasonOf
} from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import {
  buildRejectBody,
  buildSaveBody,
  collectEvaluatorScoreKeys,
  remarkKeyOf
} from './evaluatorScoreDocument'
import { scoreIssueDetails } from './evaluatorScoreOverview'
import { EVALUATOR_SCORE_ERROR_TEXTS, scoreIssueText } from './evaluatorScoreTexts'
import type {
  EvaluatorScoreState,
  SaveScoreCommand,
  ScoreCommand,
  SubmitBlocker
} from './evaluatorScoreState'
import type { EvaluatorScoreComputeds } from './useEvaluatorScoreComputed'
import type { RendererLike } from './useEvaluatorScoreData'

/** 写命令层入参 */
export interface EvaluatorScoreCommandsOptions {
  state: EvaluatorScoreState
  computeds: EvaluatorScoreComputeds
  periodDiscovery: PeriodDiscoveryState
  /** 任务目录刷新（写成功后的重开语义由其 reopen 参数承载） */
  loadAssignments: (reopen?: boolean) => Promise<unknown>
  /** 打开一名员工（服务端拒收条目定位跳转） */
  openAssignment: (item: { staffId?: unknown } | null) => Promise<unknown>
  /** 渲染器同步取值（保存体唯一数据源，优先 getFormData(false)） */
  collectWorkingFormData: () => PerfFormValueMap
  getRenderer: () => RendererLike | null
  /** 员工姓名解析（assignments staffName 权威） */
  staffNameOf: (staffId: number | null) => string
  /** 页面备注输入取值器（定位回退焦点） */
  getRemarkInput: () => { focus?: () => void } | null
  /** 定位高亮根元素取值器（页面根） */
  getHighlightRoot: () => ParentNode | null
}

/** 写命令层返回面 */
export interface EvaluatorScoreCommandsApi {
  handleSave(): Promise<unknown>
  openRejectModal(): void
  confirmReject(): Promise<unknown>
  retryUnknownCommand(): Promise<boolean | unknown>
  acknowledgeReview(): void
  openBlocker(blocker: SubmitBlocker): void
  openLiveIssue(issue: { binding?: string | null; message: string }): void
  openServerIssue(entry: { staffId: number | null }): Promise<unknown> | undefined
  showScoreIssues(actionLabel?: string): void
  /** 冻结命令发送（报送总流程与弹窗确认复用，旧同名单方法） */
  executeCommand(command: ScoreCommand | null): Promise<unknown>
  /** 写失败恢复（报送总流程 save 步失败分流复用） */
  handleWriteError(error: unknown, command?: ScoreCommand | null): Promise<unknown>
  /** 单条冻结保存命令构造（报送总流程 dirty 步复用） */
  buildScoreSaveCommand(): SaveScoreCommand | null
  /** 保存响应采纳（报送总流程 save 步复用） */
  applyScoreSaveResponse(envelope: unknown): void
}

export function useEvaluatorScoreCommands(
  options: EvaluatorScoreCommandsOptions
): EvaluatorScoreCommandsApi {
  const state = options.state
  const computeds = options.computeds
  const periodDiscovery = options.periodDiscovery

  /** 单条冻结保存命令绑定当前评分版本（旧 buildScoreSaveCommand :1424-1441） */
  function buildScoreSaveCommand(): SaveScoreCommand | null {
    if (
      !state.score.value ||
      typeof state.score.value.scoreVersion !== 'number' ||
      state.selectedStaffId.value == null
    ) {
      return null
    }
    const period = pinnedHandlingPeriod(periodDiscovery)
    if (!period) return null
    return {
      action: 'save',
      staffId: state.selectedStaffId.value,
      body: buildSaveBody(
        period,
        state.score.value.scoreVersion,
        state.snapshotDocument.value,
        options.collectWorkingFormData(),
        state.remark.value
      ),
      key: generateIdempotencyKey()
    }
  }

  /** 采纳保存响应的权威版本/总分（旧 applyScoreSaveResponse :1443-1460） */
  function applyScoreSaveResponse(envelope: unknown): void {
    const data = (envelope as PerfV2CommandData | null) || {}
    let next = state.score.value
    if (!next) return
    if (typeof data.version === 'number') {
      next = Object.assign({}, next, { scoreVersion: data.version })
    }
    if (data.totalScore != null && data.totalScore !== '' && next.currentDraft) {
      next = Object.assign({}, next, {
        currentDraft: Object.assign({}, next.currentDraft, {
          computedScore: Object.assign({}, next.currentDraft.computedScore, {
            totalScore: data.totalScore
          })
        })
      })
    }
    state.score.value = next
  }

  /** 独立保存（旧 handleSave :1461-1477）：unknown-result 同键重放或新命令 */
  function handleSave(): Promise<unknown> {
    if (state.unknownCommand.value && state.unknownCommand.value.action !== 'save') {
      return Promise.resolve(false)
    }
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'save') {
      return executeCommand(state.unknownCommand.value)
    }
    if (!computeds.canInvokeSave.value) return Promise.resolve(false)
    // 不完整/无效的当前评分逐行说明，零请求离页（冻结后端本就拒收）。
    if (!computeds.canSaveNow.value || computeds.liveScoreIssues.value.length > 0) {
      showScoreIssues('保存')
      return Promise.resolve(false)
    }
    const command = buildScoreSaveCommand()
    if (!command) return Promise.resolve(false)
    return executeCommand(command)
  }

  /** 打开驳回弹窗（旧 openRejectModal :1479-1488）：重放时回显冻结原因 */
  function openRejectModal(): void {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'reject') {
      state.rejectModal.visible = true
      const body = state.unknownCommand.value.body as { reason?: string } | null
      state.rejectModal.reason = (body && body.reason) || ''
      return
    }
    if (!computeds.canRejectNowVisible.value) return
    state.rejectModal.visible = true
    state.rejectModal.reason = ''
  }

  /** 确认驳回（旧 confirmReject :1489-1516）：reason trim 必填，空则警告不发请求 */
  function confirmReject(): Promise<unknown> {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'reject') {
      return executeCommand(state.unknownCommand.value)
    }
    const reason = String(state.rejectModal.reason || '').trim()
    if (!reason) {
      ElMessage.warning('请填写驳回原因')
      return Promise.resolve(false)
    }
    if (!computeds.canRejectNowVisible.value) return Promise.resolve(false)
    const period = pinnedHandlingPeriod(periodDiscovery)
    if (!period) return Promise.resolve(false)
    const form = state.evaluatorForm.value?.form as { version?: unknown } | undefined
    return executeCommand({
      action: 'reject',
      staffId: state.selectedStaffId.value,
      body: buildRejectBody(
        period,
        state.selectedStaffId.value as number,
        form?.version as number,
        reason
      ),
      key: generateIdempotencyKey()
    })
  }

  /** 重试未知命令（旧 retryUnknownCommand :2012-2024）：save 直接重放 */
  function retryUnknownCommand(): Promise<boolean | unknown> {
    if (!state.unknownCommand.value) return Promise.resolve(false)
    if (state.unknownCommand.value.action === 'submit') {
      state.submitModal.visible = true
      state.submitModal.confirmed = true
      return Promise.resolve(true)
    }
    if (state.unknownCommand.value.action === 'reject') {
      state.rejectModal.visible = true
      return Promise.resolve(true)
    }
    return executeCommand(state.unknownCommand.value)
  }

  /**
   * 复核冻结解除（旧 acknowledgeReview :1398-1406）：任务与详情两路刷新均
   * 成功落定后才可解除；在途或失败一律不放行，下一次写继续等待新权威数据。
   */
  function acknowledgeReview(): void {
    if (state.assignmentsLoading.value || state.detailLoading.value) return
    if (state.assignmentsError.value || state.detailError.value) return
    state.reviewRequired.value = false
  }

  /** 打开阻断条点名的员工（旧 openBlocker :1732-1736） */
  function openBlocker(blocker: SubmitBlocker): void {
    if (!blocker || blocker.staffId == null) return
    if (blocker.staffId === state.selectedStaffId.value) return
    void options.openAssignment({ staffId: blocker.staffId })
  }

  /** 定位当前员工的行级问题字段（旧 openLiveIssue :1743-1754） */
  function openLiveIssue(issue: { binding?: string | null; message: string }): void {
    if (!issue || !issue.binding) return
    const located = locateScoreField({
      renderer: options.getRenderer(),
      binding: issue.binding,
      highlightRoot: options.getHighlightRoot()
    })
    if (!located.located && !located.focused) {
      ElMessage.warning('未能自动定位到该位置，请在表单中查找：' + issue.message)
    }
  }

  /**
   * 按考核项评分说明→加分原因→减分原因→整体备注找第一个空说明（旧
   * emptyExplanationBinding :1762-1779）：任一处填写即满足系数说明规则。
   */
  function emptyExplanationBinding(): string | null {
    const data = state.formData.value || {}
    const bindings: string[] = []
    let index: number
    if (!state.snapshotDocument.value) return null
    collectEvaluatorScoreKeys(state.snapshotDocument.value).forEach(function (scoreKey) {
      const remarkKey = remarkKeyOf(scoreKey)
      if (remarkKey) bindings.push(remarkKey)
    })
    bindings.push('evaluator_bonus_reason')
    bindings.push('evaluator_deduction_reason')
    for (index = 0; index < bindings.length; index++) {
      if (data[bindings[index]] == null || String(data[bindings[index]]).trim() === '') {
        return bindings[index]
      }
    }
    return null
  }

  /** 打开被拒收条目并定位第一个空说明（旧 openServerIssue :1785-1798） */
  function openServerIssue(entry: { staffId: number | null }): Promise<unknown> | undefined {
    const staffId = entry && entry.staffId
    if (staffId == null) return undefined
    if (staffId === state.selectedStaffId.value && state.score.value) {
      locateExplanationField()
      return undefined
    }
    return options.openAssignment({ staffId: staffId }).then(function () {
      void nextTick(function () {
        locateExplanationField()
      })
    })
  }

  /** 定位当前员工评分的说明字段（旧 locateExplanationField :1800-1814） */
  function locateExplanationField(): void {
    const binding = emptyExplanationBinding()
    if (binding) {
      const located = locateScoreField({
        renderer: options.getRenderer(),
        binding: binding,
        highlightRoot: options.getHighlightRoot()
      })
      if (located.located) return
    }
    const remarkInput = options.getRemarkInput()
    if (remarkInput && typeof remarkInput.focus === 'function') {
      remarkInput.focus()
    }
  }

  /** 行级提示（旧 showScoreIssues :1815-1818） */
  function showScoreIssues(actionLabel?: string): void {
    const count = computeds.liveScoreIssues.value.length
    ElMessage.warning(
      '存在 ' + count + ' 个未填写或无效的分数项，请先处理后再' + (actionLabel || '操作')
    )
  }

  /** 发送一条冻结命令并统一恢复（旧 executeCommand :2025-2072） */
  function executeCommand(command: ScoreCommand | null): Promise<unknown> {
    if (!command) return Promise.resolve(false)
    if (command.action === 'save') state.saving.value = true
    if (command.action === 'reject') state.rejecting.value = true
    if (command.action === 'submit') state.submitting.value = true
    let promise: Promise<unknown>
    if (command.action === 'save') {
      promise = saveScoreDraft(command.staffId, command.body, command.key)
    } else if (command.action === 'reject') {
      promise = rejectScore(command.body, command.key)
    } else {
      promise = submitScores(command.body, command.key)
    }
    return promise
      .then(function () {
        state.saving.value = false
        state.rejecting.value = false
        state.submitting.value = false
        state.unknownCommand.value = null
        state.rejectModal.visible = false
        state.rejectModal.reason = ''
        state.submitModal.visible = false
        state.submitModal.confirmed = false
        state.reviewRequired.value = false
        state.serverScoreIssues.value = []
        ElMessage.success(
          command.action === 'save'
            ? '草稿已保存'
            : command.action === 'reject'
              ? '员工表单已驳回'
              : '报送成功'
        )
        // 保存/驳回是用户对已打开员工草稿的自主处置：消费报送域的脏草稿
        // 保护并保持正常写后重开。排除当前员工的报送保持该员工未保存编辑
        // 不动：刷新更新任务列表而不重开（重置）工作表单。
        if (command.action === 'save' || command.action === 'reject') {
          state.preserveDirtyTarget.value = false
        }
        return options.loadAssignments(
          command.action === 'submit' ? !state.preserveDirtyTarget.value : true
        )
      })
      .catch(function (error: unknown) {
        state.saving.value = false
        state.rejecting.value = false
        state.submitting.value = false
        return handleWriteError(error, command)
      })
  }

  /** 写失败恢复（旧 handleWriteError :2073-2110） */
  function handleWriteError(error: unknown, command?: ScoreCommand | null): Promise<unknown> {
    // 已打开员工的保存/驳回失败是用户自己的写：任何恢复刷新（版本过期、
    // 服务端关闭等）必须重开并重同步权威面，报送域脏草稿保护到此结束。
    if (command && (command.action === 'save' || command.action === 'reject')) {
      state.preserveDirtyTarget.value = false
    }
    state.serverValidationDetails.value = actionableValidationDetails(error)
    applyServerScoreIssues(error)
    if (isUnknownResultError(error)) {
      state.unknownCommand.value = command || null
      ElMessage.warning('操作结果未知，请重试这一次操作')
      return Promise.resolve(false)
    }
    state.unknownCommand.value = null
    if (isStaleVersionError(error)) {
      state.reviewRequired.value = true
      ElMessage.warning(
        pageErrorText(error, EVALUATOR_SCORE_ERROR_TEXTS, '任务已被更新，请核对后重试')
      )
      return refreshAfterDrift()
    }
    ElMessage.error(pageErrorText(error, EVALUATOR_SCORE_ERROR_TEXTS, '操作未完成，请稍后重试'))
    if (
      isFrozenError(error) ||
      isInUseError(error) ||
      reasonOf(error) === 'PERF_PERIOD_CLOSED' ||
      reasonOf(error) === 'PERF_ALREADY_COMPLETED' ||
      reasonOf(error) === 'PERF_ALREADY_SUBMITTED' ||
      reasonOf(error) === 'PERF_SCORE_NOT_VISIBLE'
    ) {
      state.closedByServer.value = true
      return refreshAfterDrift()
    }
    if (reasonOf(error) === 'PERF_NOT_ASSIGNED_EVALUATOR') {
      return options.loadAssignments()
    }
    return Promise.resolve(false)
  }

  /** 结构化拒收渲染（旧 applyServerScoreIssues :2119-2142） */
  function applyServerScoreIssues(error: unknown): void {
    const reason = reasonOf(error)
    if (reason !== 'PERF_SCORE_INCOMPLETE' && reason !== 'PERF_SCORE_EXPLANATION_REQUIRED') {
      state.serverScoreIssues.value = []
      return
    }
    state.serverScoreIssues.value = scoreIssueDetails(error, function (staffId) {
      return options.staffNameOf(staffId)
    }).map(function (entry) {
      return {
        staffId: entry.staffId,
        name: entry.name,
        reasonCode: entry.reasonCode,
        text: scoreIssueText(entry.reasonCode || reason || '')
      }
    })
    // 有结构化员工条目时替换通用明细行；details 无员工对象时保留普通行。
    if (state.serverScoreIssues.value.length > 0) {
      state.serverValidationDetails.value = []
    }
  }

  /** 漂移恢复：重读任务并重开当前目标（旧 refreshAfterDrift :2149-2156） */
  function refreshAfterDrift(): Promise<unknown> {
    return options.loadAssignments()
  }

  return {
    handleSave: handleSave,
    openRejectModal: openRejectModal,
    confirmReject: confirmReject,
    retryUnknownCommand: retryUnknownCommand,
    acknowledgeReview: acknowledgeReview,
    openBlocker: openBlocker,
    openLiveIssue: openLiveIssue,
    openServerIssue: openServerIssue,
    showScoreIssues: showScoreIssues,
    executeCommand: executeCommand,
    handleWriteError: handleWriteError,
    buildScoreSaveCommand: buildScoreSaveCommand,
    applyScoreSaveResponse: applyScoreSaveResponse
  }
}
