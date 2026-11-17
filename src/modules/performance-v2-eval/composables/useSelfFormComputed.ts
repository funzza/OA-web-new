/**
 * 员工自评页计算属性（T-0039）
 *
 * 对照旧 `SelfForm.vue` computed 段（:394-522）逐项承接；旧页面从未引用的
 * 死代码 authoritativeTotalDisplay / liveSubtotalDisplay 不移植（登记于
 * 核对表「疑似旧问题」节）。
 */
import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import {
  computeLiveScoreTotal,
  classifyScoreForm,
  reconcileScorePreview
} from '@/modules/performance-shared'
import {
  canInvokeSelfSubmit,
  canSubmitSelfForm,
  collectSelfScoreKeys,
  isSelfFormReadOnly
} from './selfFormModel'
import { markEntry, taskPeriodOf } from './selfFormEntries'
import type { PerfV2Period } from '@/api/performance-v2-eval'
import type { SelfFormState } from './selfFormState'

/** 页面计算属性束 */
export interface SelfFormComputeds {
  activeTaskPeriod: ComputedRef<PerfV2Period | null>
  pendingCount: ComputedRef<number>
  showBlockingEntriesState: ComputedRef<boolean>
  showTaskChooser: ComputedRef<boolean>
  showBackToTasks: ComputedRef<boolean>
  historyMode: ComputedRef<boolean>
  readOnly: ComputedRef<boolean>
  readOnlyReason: ComputedRef<string>
  liveScore: ComputedRef<{
    status: 'INCOMPLETE' | 'INVALID' | 'OK'
    total: number | null
    message: string | null
    kpiTotal?: number
    adjustment?: number
  }>
  liveScoreDisplay: ComputedRef<number | string>
  liveScoreMessage: ComputedRef<string | null>
  liveScoreIssues: ComputedRef<Array<{ binding: string | null; label: string; message: string }>>
  scoreReconcileNote: ComputedRef<string>
  submitFlowWillSaveFirst: ComputedRef<boolean>
  canSaveNow: ComputedRef<boolean>
  canInvokeSubmit: ComputedRef<boolean>
  canSubmitNow: ComputedRef<boolean>
}

/** 装配全部计算属性（依赖仅 state，故可先行创建供各动作 composable 使用） */
export function useSelfFormComputed(state: SelfFormState): SelfFormComputeds {
  const activeTaskPeriod = computed(() => taskPeriodOf(state.activeEntry.value))
  const pendingCount = computed(() => state.entries.pending.length)
  const showBlockingEntriesState = computed(() =>
    Boolean(state.entries.error && !state.entries.loaded && !state.activeEntry.value)
  )
  const showTaskChooser = computed(() => {
    if (!state.entries.loaded || showBlockingEntriesState.value) return false
    return !state.activeEntry.value
  })
  const historyMode = computed(() =>
    Boolean(state.activeEntry.value && state.activeEntry.value.listKind === 'history')
  )
  const readOnly = computed(() => {
    return (
      historyMode.value ||
      state.postSubmitRefreshPending.value ||
      state.closedByServer.value ||
      isSelfFormReadOnly(state.form.value, activeTaskPeriod.value, state.canReport.value)
    )
  })
  const readOnlyReason = computed(() => {
    if (state.postSubmitRefreshPending.value && !historyMode.value) {
      return '提交已完成，正在读取最新任务'
    }
    if (historyMode.value) {
      if (state.activeEntry.value && state.activeEntry.value.readOnlyReason) {
        return state.activeEntry.value.readOnlyReason
      }
      if (state.form.value && state.form.value.state === 'SUBMITTED') return '已提交，不可再改'
      return '当前记录只可查看'
    }
    if (state.form.value && state.form.value.state === 'SUBMITTED') return '已提交，不可再改'
    if (state.closedByServer.value) return '本期填报已关闭或锁定'
    if (!state.canReport.value) return '无填报权限'
    if (!activeTaskPeriod.value) return '当前任务不可办理'
    return ''
  })
  const liveScore = computed(() => {
    if (!state.snapshotDocument.value) {
      return { status: 'INCOMPLETE' as const, total: null, message: null }
    }
    return computeLiveScoreTotal({
      scoreKeys: collectSelfScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'self_',
      formData: state.formData.value
    })
  })
  const liveScoreDisplay = computed(function (): number | string {
    // 冻结预览 OK 态 total 恒为非空数字（performance-shared scorePreview 保证），仅类型面收窄
    return liveScore.value.status === 'OK' ? (liveScore.value.total as number) : '—'
  })
  const liveScoreMessage = computed(() =>
    liveScore.value.status === 'INVALID' ? liveScore.value.message : null
  )
  const liveScoreIssues = computed(() => {
    if (!state.snapshotDocument.value) return []
    return classifyScoreForm({
      scoreKeys: collectSelfScoreKeys(state.snapshotDocument.value),
      keyPrefix: 'self_',
      formData: state.formData.value
    }).items
  })
  const scoreReconcileNote = computed(() => {
    if (state.dirty.value) return ''
    const rawTotal = state.computedScore.value && state.computedScore.value.totalScore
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
  const submitFlowWillSaveFirst = computed(() => {
    // REJECTED 表单即使无修改也必须先保存：服务端只接受对 DRAFT 的提交，
    // 而保存正是把已驳回表单转回 DRAFT 的动作。
    return (
      Boolean(state.dirty.value) ||
      Boolean(state.form.value && state.form.value.state === 'REJECTED')
    )
  })
  const canSaveNow = computed(() => {
    return (
      state.canReport.value &&
      !readOnly.value &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.submitting.value &&
      Boolean(state.form.value) &&
      Boolean(state.snapshotDocument.value) &&
      Boolean(activeTaskPeriod.value) &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'save')
    )
  })
  const canInvokeSubmit = computed(() => {
    return (
      state.canReport.value &&
      !readOnly.value &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.submitting.value &&
      Boolean(state.form.value) &&
      Boolean(state.snapshotDocument.value) &&
      canInvokeSelfSubmit(state.form.value, readOnly.value) &&
      Boolean(activeTaskPeriod.value) &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'submit')
    )
  })
  const canSubmitNow = computed(() => {
    return (
      canSubmitSelfForm(
        state.form.value,
        state.formData.value,
        state.snapshotDocument.value,
        readOnly.value
      ) &&
      state.canReport.value &&
      !state.reviewRequired.value &&
      !state.saving.value &&
      !state.submitting.value &&
      Boolean(activeTaskPeriod.value) &&
      (!state.unknownCommand.value || state.unknownCommand.value.action === 'submit')
    )
  })
  const showBackToTasks = computed(() =>
    Boolean(state.activeEntry.value && !historyMode.value && pendingCount.value > 1)
  )
  return {
    activeTaskPeriod,
    pendingCount,
    showBlockingEntriesState,
    showTaskChooser,
    showBackToTasks,
    historyMode,
    readOnly,
    readOnlyReason,
    liveScore,
    liveScoreDisplay,
    liveScoreMessage,
    liveScoreIssues,
    scoreReconcileNote,
    submitFlowWillSaveFirst,
    canSaveNow,
    canInvokeSubmit,
    canSubmitNow
  }
}

// chooserEntries 涉及列表映射，供视图直接使用（与旧 computed :405-409 同口径）
export function chooserEntriesOf(state: SelfFormState) {
  return state.entries.pending.map((item) => markEntry(item, 'pending'))
}
