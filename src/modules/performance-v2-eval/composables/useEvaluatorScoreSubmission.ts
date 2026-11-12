/**
 * 考核人评分页面报送总流程（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` methods（基准 76d3468578c79a71bf2c14c58f364049fc76109a：
 * openSubmitModal、openSingleSubmit、toggleSubmitStaff、confirmSubmit、
 * runOverallSubmitFlow、predictableSubmissionBlockers 等，语义零改动）。
 *
 * 报送总流程：确认名单冻结 → 已选且 dirty 的当前员工先校验（行级问题零请求
 * 阻断）再保存 → 权威重读 assignments → 可预测阻断 → 决算 missing 即停
 * （绝不静默缩集/重选/空报）→ 原子 POST /scores/submissions。
 */
import { ElMessage } from 'element-plus'
import { generateIdempotencyKey, saveScoreDraft } from '@/api/performance-v2-eval'
import { pinnedHandlingPeriod, UNRESOLVED_NAME_PLACEHOLDER } from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import { buildSubmitBody } from './evaluatorScoreDocument'
import {
  predictablyIncompleteItems,
  requiredSubmissionItems,
  selectedSubmissionItems
} from './evaluatorScoreOverview'
import type { ScoreCommand, EvaluatorScoreState, SubmitBlocker } from './evaluatorScoreState'
import type { EvaluatorScoreComputeds } from './useEvaluatorScoreComputed'
import type { EvaluatorScoreCommandsApi } from './useEvaluatorScoreCommands'

/** 报送流程入参 */
export interface EvaluatorScoreSubmissionOptions {
  state: EvaluatorScoreState
  computeds: EvaluatorScoreComputeds
  periodDiscovery: PeriodDiscoveryState
  /** 任务目录刷新（dirty 路径先保存后权威重读） */
  loadAssignments: (reopen?: boolean) => Promise<unknown>
  /** 冻结命令发送/写失败恢复/保存命令构造与响应采纳（写命令层提供） */
  commands: Pick<
    EvaluatorScoreCommandsApi,
    'executeCommand' | 'handleWriteError' | 'buildScoreSaveCommand' | 'applyScoreSaveResponse'
  >
  /** 员工姓名解析（assignments staffName 权威） */
  staffNameOf: (staffId: number | null) => string
}

/** 报送流程返回面 */
export interface EvaluatorScoreSubmissionApi {
  openSubmitModal(): void
  openSingleSubmit(): void
  toggleSubmitStaff(staffId: number, checked: unknown): void
  toggleAllSubmitStaff(checked: unknown): void
  confirmSubmit(): Promise<unknown>
}

export function useEvaluatorScoreSubmission(
  options: EvaluatorScoreSubmissionOptions
): EvaluatorScoreSubmissionApi {
  const state = options.state
  const computeds = options.computeds
  const periodDiscovery = options.periodDiscovery

  /** 批量报送弹窗（旧 openSubmitModal :1524-1543）：候选恒为完整必报集全选 */
  function openSubmitModal(): void {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      state.submitModal.visible = true
      state.submitModal.confirmed = true
      return
    }
    if (!computeds.canInvokeSubmit.value) return
    // 新弹窗从完整必报集出发：全选保持既有整集行为，考核人自行收窄；
    // 列表筛选绝不参与选种，上次流程的脏草稿保护在此重置。
    state.preserveDirtyTarget.value = false
    state.submitModal.mode = 'batch'
    state.submitModal.selectedStaffIds = requiredSubmissionItems(state.assignments.value).map(
      function (item) {
        return item.staffId
      }
    )
    state.submitModal.visible = true
    state.submitModal.confirmed = false
  }

  /** 单人报送弹窗（旧 openSingleSubmit :1544-1557） */
  function openSingleSubmit(): void {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      state.submitModal.mode = 'single'
      state.submitModal.visible = true
      state.submitModal.confirmed = true
      return
    }
    if (!computeds.canInvokeSingleSubmit.value) return
    state.preserveDirtyTarget.value = false
    state.submitModal.mode = 'single'
    state.submitModal.selectedStaffIds = [state.selectedStaffId.value as number]
    state.submitModal.visible = true
    state.submitModal.confirmed = false
  }

  /** 弹窗逐人勾选（旧 toggleSubmitStaff :1631-1639） */
  function toggleSubmitStaff(staffId: number, checked: unknown): void {
    const ids = state.submitModal.selectedStaffIds
    const index = ids.indexOf(staffId)
    if (checked === true && index === -1) {
      state.submitModal.selectedStaffIds = ids.concat([staffId])
    } else if (checked !== true && index !== -1) {
      state.submitModal.selectedStaffIds = ids.slice(0, index).concat(ids.slice(index + 1))
    }
  }

  /** 弹窗全选（旧 toggleAllSubmitStaff :1640-1648） */
  function toggleAllSubmitStaff(checked: unknown): void {
    if (checked === true) {
      state.submitModal.selectedStaffIds = requiredSubmissionItems(state.assignments.value).map(
        function (item) {
          return item.staffId
        }
      )
      return
    }
    state.submitModal.selectedStaffIds = []
  }

  /** 确认报送入口（旧 confirmSubmit :1649-1665） */
  function confirmSubmit(): Promise<unknown> {
    if (state.unknownCommand.value && state.unknownCommand.value.action === 'submit') {
      return options.commands.executeCommand(state.unknownCommand.value)
    }
    if (!state.submitModal.confirmed) {
      ElMessage.warning('请先确认本次报送的员工选择')
      return Promise.resolve(false)
    }
    if (computeds.submitItems.value.length === 0) {
      ElMessage.warning('请至少勾选一名员工后再报送')
      return Promise.resolve(false)
    }
    if (!computeds.canInvokeSubmit.value) return Promise.resolve(false)
    state.submitModal.visible = false
    state.submitModal.confirmed = false
    return runOverallSubmitFlow()
  }

  /** 当前员工行级阻断（旧 currentScoreBlockers :1667-1675） */
  function currentScoreBlockers(): SubmitBlocker[] {
    const name = options.staffNameOf(state.selectedStaffId.value) || UNRESOLVED_NAME_PLACEHOLDER
    return [
      {
        name: name,
        staffId: state.selectedStaffId.value,
        source: 'current',
        reasons: computeds.liveScoreIssues.value.map(function (issue) {
          return issue.message
        })
      }
    ]
  }

  /** staffId 是否在确认选择快照内（旧 staffIdInSelection :1857-1859） */
  function staffIdInSelection(staffId: number | null, selection: number[]): boolean {
    return staffId != null && (selection || []).indexOf(staffId) !== -1
  }

  /**
   * 确认选择对刷新后目录的决算（旧 resolveConfirmedSubmissionItems :1868-1886）：
   * 漂移的 staffId 以其自身顺序返回 missing，流程停下重核而绝不静默缩集。
   */
  function resolveConfirmedSubmissionItems(selection: number[]): {
    items: ReturnType<typeof selectedSubmissionItems>
    missing: number[]
  } {
    const confirmed = Array.isArray(selection) ? selection : []
    const pending: Record<number, boolean> = {}
    const missing: number[] = []
    const items = selectedSubmissionItems(state.assignments.value, confirmed)
    confirmed.forEach(function (staffId) {
      if (typeof staffId === 'number') pending[staffId] = true
    })
    items.forEach(function (item) {
      delete pending[item.staffId]
    })
    confirmed.forEach(function (staffId) {
      if (pending[staffId] === true) {
        missing.push(staffId)
        pending[staffId] = false
      }
    })
    return { items: items, missing: missing }
  }

  /** 可预测阻断（旧 predictableSubmissionBlockers :1681-1730） */
  function predictableSubmissionBlockers(selection?: number[]): SubmitBlocker[] {
    const blockers: SubmitBlocker[] = []
    let currentItem: { staffId: number; requiredForCurrentSubmission: boolean } | null = null
    let currentName: string
    const selectedIds: Record<number, boolean> = {}
    const confirmed = selection || state.submitModal.selectedStaffIds
    confirmed.forEach(function (staffId) {
      selectedIds[staffId] = true
    })
    if (state.assignments.value) {
      currentItem =
        state.assignments.value.items.find(function (item) {
          return item.staffId === state.selectedStaffId.value
        }) || null
    }
    // 仅「已选员工中自评可见且 NOT_STARTED」的副本必然阻塞本次报送（冻结
    // 后端以 PERF_SCORE_INCOMPLETE 拒收整单）；自评未提交者被顺延，绝不
    // 阻塞就绪的 DRAFT/WITHDRAWN 副本。
    predictablyIncompleteItems(state.assignments.value).forEach(function (item) {
      if (selectedIds[item.staffId] !== true) return
      blockers.push({
        name: options.staffNameOf(item.staffId) || UNRESOLVED_NAME_PLACEHOLDER,
        staffId: item.staffId,
        source: 'assignment',
        reasons: ['尚未评分']
      })
    })
    // 当前打开的已选必报副本（DRAFT/WITHDRAWN）本地内容为空时，必然没有
    // 可报送的保留草稿（后端 PERF_SCORE_INCOMPLETE）。dirty 的当前评分到
    // 不了这里（已在刷新前校验并保存）；SUBMITTED 无需内容检查；未选员工
    // 的表单绝不在此检查。
    if (
      currentItem &&
      currentItem.requiredForCurrentSubmission &&
      selectedIds[currentItem.staffId] === true &&
      state.score.value &&
      state.snapshotDocument.value &&
      !state.dirty.value &&
      computeds.liveScoreIssues.value.length > 0
    ) {
      currentName = options.staffNameOf(currentItem.staffId) || UNRESOLVED_NAME_PLACEHOLDER
      blockers.push({
        name: currentName,
        staffId: currentItem.staffId,
        source: 'current',
        reasons: computeds.liveScoreIssues.value.map(function (issue) {
          return issue.message
        })
      })
    }
    return blockers
  }

  /** dirty 路径：先保存（采纳响应、清 dirty）再权威重读；失败带 flow 标记上抛 */
  function saveThenRefresh(saveCommand: ScoreCommand): Promise<unknown> {
    const staffId = saveCommand.staffId as number
    return saveScoreDraft(staffId, saveCommand.body as never, saveCommand.key).then(
      function (envelope) {
        options.commands.applyScoreSaveResponse(envelope)
        state.dirty.value = false
        // 权威刷新重读整个必报集（并重开当前目标），使报送引用保存推进后
        // 的逐副本 expectedVersion。
        return options.loadAssignments()
      },
      function (error: unknown) {
        const message = (error as { message?: string } | null)?.message
        const rejection = new Error(message || 'save step failed')
        ;(rejection as { flowSource?: string }).flowSource = 'save'
        ;(rejection as { flowCommand?: ScoreCommand }).flowCommand = saveCommand
        ;(rejection as { flowError?: unknown }).flowError = error
        return Promise.reject(rejection)
      }
    )
  }

  /**
   * 一次确认动作内的报送总流程（旧 runOverallSubmitFlow :1903-2010）。确认
   * 名单在整个流程内冻结：save+refresh 路径必须以同一批 staffId 对新目录
   * 复检，绝不扩集或重选。
   */
  function runOverallSubmitFlow(): Promise<unknown> {
    let saveCommand: ScoreCommand | null
    let first: Promise<unknown>
    const confirmedSelection = state.submitModal.selectedStaffIds.slice()
    const capturedPeriod = pinnedHandlingPeriod(periodDiscovery)
    if (!capturedPeriod) {
      state.submitting.value = false
      return Promise.resolve(false)
    }
    // 当前员工不在确认选择内时，本流程内后的每次刷新（成功/失败/漂移恢复）
    // 都必须把未保存编辑留在屏上而非静默重开重置。
    state.preserveDirtyTarget.value =
      state.dirty.value === true &&
      !staffIdInSelection(state.selectedStaffId.value, confirmedSelection)
    state.submitting.value = true
    state.submitBlockers.value = []
    if (state.dirty.value && staffIdInSelection(state.selectedStaffId.value, confirmedSelection)) {
      // 已选当前评分先校验后写：无效/不完整的评分按姓名列出，零请求。
      if (computeds.liveScoreIssues.value.length > 0) {
        state.submitting.value = false
        state.submitBlockers.value = currentScoreBlockers()
        ElMessage.warning('当前员工评分存在未填写或无效的分数项，请先处理后再报送')
        return Promise.resolve(false)
      }
      saveCommand = options.commands.buildScoreSaveCommand()
      if (!saveCommand) {
        state.submitting.value = false
        return Promise.resolve(false)
      }
      first = saveThenRefresh(saveCommand)
    } else {
      first = Promise.resolve()
    }
    return first.then(
      function () {
        if (!state.submitting.value) return Promise.resolve(false)
        if (!state.assignments.value) {
          // 权威刷新（dirty 路径）失败：报送不得对缺失集合继续，刷新失败
          // 绝不误报「无可报送」。
          state.submitting.value = false
          ElMessage.warning('刷新评分任务失败，报送未完成；请刷新任务后重试')
          return Promise.resolve(false)
        }
        const blockers = predictableSubmissionBlockers(confirmedSelection)
        if (blockers.length > 0) {
          state.submitting.value = false
          state.submitBlockers.value = blockers
          ElMessage.warning('已勾选员工中存在未完成的评分任务，请先补齐后再报送')
          return Promise.resolve(false)
        }
        const resolved = resolveConfirmedSubmissionItems(confirmedSelection)
        if (resolved.missing.length > 0) {
          // 目录与确认选择漂移：一名所选员工已不可报送（已报送/失效/移除）。
          // 流程停下重核——绝不自动报送剩余子集。
          state.submitting.value = false
          state.submitBlockers.value = resolved.missing.map(function (staffId) {
            return {
              name: options.staffNameOf(staffId) || UNRESOLVED_NAME_PLACEHOLDER,
              staffId: staffId,
              source: 'drift' as const,
              reasons: ['已不在当前可报送集合中（可能已报送或已失效），请刷新任务后重新确认']
            }
          })
          ElMessage.warning('所选员工中有人已不在当前可报送集合，报送未执行；请刷新任务后重新确认')
          return Promise.resolve(false)
        }
        if (resolved.items.length === 0) {
          state.submitting.value = false
          ElMessage.warning('当前没有已勾选的待报送评分任务')
          return Promise.resolve(false)
        }
        return options.commands.executeCommand({
          action: 'submit',
          staffId: null,
          body: buildSubmitBody(
            capturedPeriod as { periodType: string; periodKey: string },
            state.assignments.value.assignmentSetVersion,
            resolved.items
          ),
          key: generateIdempotencyKey()
        })
      },
      function (rejection: { flowError?: unknown; flowCommand?: ScoreCommand }) {
        state.submitting.value = false
        return options.commands.handleWriteError(rejection.flowError, rejection.flowCommand)
      }
    )
  }

  return {
    openSubmitModal: openSubmitModal,
    openSingleSubmit: openSingleSubmit,
    toggleSubmitStaff: toggleSubmitStaff,
    toggleAllSubmitStaff: toggleAllSubmitStaff,
    confirmSubmit: confirmSubmit
  }
}
