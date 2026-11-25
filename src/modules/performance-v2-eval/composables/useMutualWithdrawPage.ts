/**
 * 部门互评撤回页面状态编排 composable（任务卡 T-0039）
 *
 * 自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue` script
 * （只读参照 76d3468 基准，:326-723）的等价改写：Vue3 无 mixin，周期发现经
 * performance-shared 的 usePeriodDiscovery 注入装配；权限走 usePermission()
 * （权限码 perf:mutual:withdraw 与旧 checkCurrActionAuthed 语义一致）；
 * 候选加载与守卫/分类纯函数分别拆至 useWithdrawCandidates.ts 与
 * mutualWithdrawGuards.ts / mutualWithdrawModel.ts（400 行门禁）。
 * 行为零改动；所有接口从 @/api/performance-v2-eval 导入。
 *
 * 红线：撤回候选只来自 GET /mutual/withdrawal-targets；预览体恒为
 * {commandDraft} 且禁带 Idempotency-Key；执行命令 expectedVersion 唯一来源
 * 为 preview.sourceVersions.batchVersion；失败先经 preservedResultOf 无条件
 * 解 raw 归一化再分类（未知结果走解 raw 后的 isUnknownWithdrawResult，
 * BusinessError.code 恒为数值不可直喂 shared 谓词），未知业务结果保留
 * body+key 冻结页面仅允许同 key 重放。
 */
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { usePermission } from '@/core/permission'
import { discoverPeriods } from '@/api/performance-v2-eval'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  messageOf,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import { canExecuteNow, canPreviewNow, type WithdrawalCandidateRow } from './mutualWithdrawModel'
import {
  findWithdrawalTarget,
  formatDeptCompletionState,
  preservedResultOf
} from './mutualWithdrawGuards'
import { createMutualWithdrawCommand } from './useMutualWithdrawCommand'
import { useWithdrawCandidates } from './useWithdrawCandidates'

export function useMutualWithdrawPage() {
  const route = useRoute()
  const { hasPermission } = usePermission()

  /* ------------------------------------------------------------ 页面状态 */

  const canWithdraw = ref(false)
  const openCandidateItem = ref<WithdrawalCandidateRow | null>(null)
  const formReason = ref('')
  const reviewRequired = ref(false)
  const drawerVisible = ref(false)
  const executeModal = reactive({ visible: false, confirmed: false })

  /* ---------------------------------------------------------- 周期发现装配 */

  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route,
    beforePeriodChange: () => beforePeriodChange(),
    onPeriodChanged: () => onPeriodChanged(),
    unknownCommand: () => Boolean(unknownCommand.value)
  })

  const command = createMutualWithdrawCommand({
    selectedPeriod: period.selectedPeriod,
    openCandidateItem,
    formReason,
    canPreviewButton: () => canPreviewButton.value,
    canExecuteButton: () => canExecuteButton.value,
    executeModal,
    onStaleError: (error, evaluatingOrgId, evaluatorId) =>
      handleStaleWithdraw(error, evaluatingOrgId, evaluatorId),
    onExecuteSuccess: (evaluatingOrgId, evaluatorId) =>
      refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId).catch(() => undefined)
  })
  const {
    preview,
    previewRequest,
    previewing,
    executing,
    unknownCommand,
    discardPreviewAuthority,
    abandonPreviewRequest,
    previewAction,
    confirmExecuteAction
  } = command

  const candidatesCtx = useWithdrawCandidates({
    selectedPeriod: period.selectedPeriod,
    hasValidPeriod: period.hasValidPeriod
  })

  /* ---------------------------------------------------------- 展示计算属性 */

  const drawerTitle = computed(() => {
    if (!openCandidateItem.value) return '部门互评撤回'
    return '互评撤回 - ' + openCandidateItem.value.evaluatingOrgName
  })

  const canPreviewButton = computed(() =>
    canPreviewNow(
      openCandidateItem.value,
      canWithdraw.value,
      period.selectedPeriod,
      previewing.value || executing.value,
      formReason.value
    )
  )

  const canExecuteButton = computed(() =>
    canExecuteNow(
      openCandidateItem.value,
      canWithdraw.value,
      period.selectedPeriod,
      previewing.value || executing.value,
      formReason.value,
      preview.value
    )
  )

  const reviewRefreshInFlight = computed(() => candidatesCtx.candidatesLoading.value)
  const reviewRefreshFailed = computed(() => Boolean(candidatesCtx.candidatesError.value))
  const reviewConfirmEnabled = computed(
    () => reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )

  const formatPeriodLabel = formatHandlingPeriodLabel

  /* ----------------------------------------------------- 候选与抽屉生命周期 */

  function resetWithdrawContext(): void {
    candidatesCtx.invalidateCandidatesRequests()
    openCandidateItem.value = null
    formReason.value = ''
    abandonPreviewRequest()
    drawerVisible.value = false
    executeModal.visible = false
    executeModal.confirmed = false
    reviewRequired.value = false
  }

  function openCandidate(item: unknown): Promise<unknown> {
    const row = item as WithdrawalCandidateRow | null
    if (!row || row.evaluatingOrgId == null || row.evaluatorId == null || row.batchId == null) {
      return Promise.resolve(null)
    }
    abandonPreviewRequest()
    openCandidateItem.value = row
    formReason.value = ''
    drawerVisible.value = true
    return Promise.resolve(row)
  }

  function refreshCandidatesAndReopen(
    evaluatingOrgId: number,
    evaluatorId: number
  ): Promise<unknown> {
    return candidatesCtx.loadCandidates().then((parsed) => {
      let opened = false
      const data = parsed as { items?: WithdrawalCandidateRow[] } | null
      if (evaluatingOrgId != null && evaluatorId != null && openCandidateItem.value) {
        const updated = findWithdrawalTarget(data && data.items, evaluatingOrgId, evaluatorId)
        if (updated) {
          opened = true
          openCandidateItem.value = updated
          formReason.value = ''
        }
      }
      if (!opened) {
        resetWithdrawContext()
      }
      return parsed
    })
  }

  function handleStaleWithdraw(
    error: unknown,
    evaluatingOrgId: number,
    evaluatorId: number
  ): Promise<unknown> {
    unknownCommand.value = null
    executeModal.visible = false
    executeModal.confirmed = false
    abandonPreviewRequest()
    reviewRequired.value = true
    ElMessage.warning(messageOf(error, '互评批次或预览已更新，请刷新后重新预览'))
    return refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId).catch(() => undefined)
  }

  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  function openExecuteModalAction(): void {
    if (!canExecuteButton.value) return
    executeModal.confirmed = false
    executeModal.visible = true
  }

  // 旧 :710-715 retryUnknownCommand：仅 execute 类未知命令可同 body 同 key 重放
  function retryUnknownCommand(): Promise<unknown> | undefined {
    const cmd = unknownCommand.value
    if (!cmd || cmd.action !== 'execute') return undefined
    executeModal.visible = true
    return confirmExecuteAction()
  }

  // 旧 :716-720 acknowledgeReview：解除重核对态并丢弃预览授权
  function acknowledgeReview(): void {
    reviewRequired.value = false
    discardPreviewAuthority()
    ElMessage.info('核对完成，请重新预览后再执行撤回')
  }

  /* ---------------------------------------------------------- 周期切换钩子 */

  // 旧 :450-454 beforePeriodChange：未知命令/执行在途拒绝切换，放行前先重置上下文
  function beforePeriodChange(): boolean {
    if (unknownCommand.value || executing.value) return false
    resetWithdrawContext()
    return true
  }

  // 旧 :455-460 onPeriodChanged：切换批准后重置上下文并重拉候选
  function onPeriodChanged(): void {
    resetWithdrawContext()
    if (period.hasValidPeriod.value) {
      // 错误已入 candidatesError 展示，此处吞传播消除未处理 rejection
      void candidatesCtx.loadCandidates().catch(() => undefined)
    }
  }

  // 旧 :437-439 retryDiscovery
  function retryDiscovery(): void {
    void period.loadDiscoveredPeriods().catch(() => undefined)
  }

  function retryLoadCandidates(): void {
    void candidatesCtx.loadCandidates().catch(() => undefined)
  }

  // 旧 :440-449 onHandlingTypeSwitch：权限失败覆盖文案，其余走 pageErrorText
  function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
    return period.switchHandlingPeriodType(periodType).catch((error: unknown) => {
      const result = preservedResultOf(error)
      if (isPermissionError(result)) {
        period.periodDiscovery.error = '无权限访问部门互评撤回周期'
        return undefined
      }
      period.periodDiscovery.error = pageErrorText(result, null, '切换考核周期失败，请稍后重试')
      return undefined
    })
  }

  /* ------------------------------------------------------------ 权限与启动 */

  // 旧 :419-428 created：无权限整页冻结且不发起周期发现与候选读取
  canWithdraw.value = hasPermission('perf:mutual:withdraw')
  if (canWithdraw.value) {
    // 错误已落入 periodDiscovery.error 展示，此处仅消除未处理 rejection
    void period.loadDiscoveredPeriods().catch(() => undefined)
  }

  return {
    // 周期发现面
    periodDiscovery: period.periodDiscovery,
    selectedPeriod: period.selectedPeriod,
    hasValidPeriod: period.hasValidPeriod,
    noPeriodsAvailable: period.noPeriodsAvailable,
    activeHandlingType: period.activeHandlingType,
    handlingTypeBusy: period.handlingTypeBusy,
    handlingTypeUnavailableText: period.handlingTypeUnavailableText,
    handlingTypeAvailable: period.handlingTypeAvailable,
    switchHandlingPeriod: period.switchHandlingPeriod,
    // 页面状态
    canWithdraw,
    candidates: candidatesCtx.candidates,
    candidatesLoading: candidatesCtx.candidatesLoading,
    candidatesError: candidatesCtx.candidatesError,
    openCandidateItem,
    formReason,
    preview,
    previewRequest,
    previewing,
    executing,
    reviewRequired,
    unknownCommand,
    drawerVisible,
    executeModal,
    // 展示计算属性
    drawerTitle,
    canPreviewButton,
    canExecuteButton,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    // 动作
    retryDiscovery,
    retryLoadCandidates,
    onHandlingTypeSwitch,
    loadCandidates: candidatesCtx.loadCandidates,
    openCandidate,
    previewAction,
    openExecuteModalAction,
    confirmExecuteAction,
    retryUnknownCommand,
    acknowledgeReview,
    onReasonInputChanged,
    // 格式化
    formatPeriodLabel,
    formatDeptCompletionState
  }
}

export type MutualWithdrawPageApi = ReturnType<typeof useMutualWithdrawPage>
