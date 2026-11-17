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
import {
  discoverPeriods,
  executeMutualWithdraw,
  generateIdempotencyKey,
  previewMutualWithdraw
} from '@/api/performance-v2-eval'
import type { WithdrawExecuteBody } from '@/api/performance-v2-eval'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  messageOf,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import {
  buildExecuteBody,
  buildPreviewBody,
  canExecuteNow,
  canPreviewNow,
  parsePreviewData
} from './mutualWithdrawModel'
import type { WithdrawalCandidateRow, WithdrawPreviewNormalized } from './mutualWithdrawModel'
import {
  buildPreviewRequestContext,
  findWithdrawalTarget,
  formatDeptCompletionState,
  isUnknownWithdrawResult,
  isWithdrawStaleError,
  preservedResultOf,
  previewRequestMatchesPage
} from './mutualWithdrawGuards'
import type { WithdrawPreviewRequestContext, WithdrawUnknownCommand } from './mutualWithdrawGuards'
import { useWithdrawCandidates } from './useWithdrawCandidates'

export function useMutualWithdrawPage() {
  const route = useRoute()
  const { hasPermission } = usePermission()

  /* ------------------------------------------------------------ 页面状态 */

  // 旧 :361-383 data 对应（候选族状态在 useWithdrawCandidates；序号为内部计数）
  const canWithdraw = ref(false)
  const openCandidateItem = ref<WithdrawalCandidateRow | null>(null)
  const formReason = ref('')
  const preview = ref<WithdrawPreviewNormalized | null>(null)
  const previewRequest = ref<WithdrawPreviewRequestContext | null>(null)
  const previewSeq = ref(0)
  const previewing = ref(false)
  const executing = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = ref<WithdrawUnknownCommand | null>(null)
  const drawerVisible = ref(false)
  const executeModal = reactive({ visible: false, confirmed: false })

  /* ---------------------------------------------------------- 周期发现装配 */

  // HANDLING 办理页：entryClass 由冻结表按路由解析；本页不调用
  // restorePeriodFromRoute（路由 query 绝不成为办理周期来源）
  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route,
    beforePeriodChange: () => beforePeriodChange(),
    onPeriodChanged: () => onPeriodChanged(),
    unknownCommand: () => Boolean(unknownCommand.value)
  })

  // 旧 :461-505 候选族（防乱序加载 + 权限文案覆盖）拆分装配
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

  /* ----------------------------------------------------- 预览授权生命周期 */

  // 旧 :506-509 discardPreviewAuthority
  function discardPreviewAuthority(): void {
    preview.value = null
    previewRequest.value = null
  }

  // 旧 :510-514 abandonPreviewRequest：序号自增即弃授权
  function abandonPreviewRequest(): void {
    previewSeq.value += 1
    previewing.value = false
    discardPreviewAuthority()
  }

  // 旧 :515-517 isActivePreviewSeq
  function isActivePreviewSeq(seq: number): boolean {
    return seq === previewSeq.value
  }

  // 旧 :518-529 resetWithdrawContext：候选上下文全量重置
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

  // 旧 :530-537 isPreviewRequestCurrent
  function isPreviewRequestCurrent(requestContext: WithdrawPreviewRequestContext | null): boolean {
    return previewRequestMatchesPage(
      requestContext,
      period.selectedPeriod,
      openCandidateItem.value,
      formReason.value
    )
  }

  // 旧 :538-551 openCandidate：目标标识齐全才开抽屉，否则静默返回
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

  // 旧 :552-570 refreshCandidatesAndReopen：同目标仍在列表则重开抽屉清原因，
  // 否则 resetWithdrawContext 关抽屉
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

  // 旧 :571-582 handleStaleWithdraw：清冻结、关弹窗、弃预览、置重核对态、
  // warning 后刷新候选并按 org+evaluator 重开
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
    // 失败已分类入状态（横幅/文案），吞掉刷新链的继续传播仅为消除页面层
    // 未处理 rejection（旧页面由 Vue 事件路径丢弃返回值，用户可见行为一致）
    return refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId).catch(() => undefined)
  }

  // 旧 :583-585 onReasonInputChanged：原因任意输入即弃预览授权
  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  /* ------------------------------------------------------------ 预览动作 */

  // 旧 :586-637 previewAction：预览绑定 seq + 页面重建比对防旧响应授权新命令
  function previewAction(): Promise<unknown> | undefined {
    const item = openCandidateItem.value
    if (!item || !canPreviewButton.value) return undefined
    if (unknownCommand.value) return undefined

    let body: ReturnType<typeof buildPreviewBody>
    try {
      body = buildPreviewBody(
        period.selectedPeriod,
        item.evaluatingOrgId,
        item.evaluatorId,
        formReason.value
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return undefined
    }

    const requestContext = buildPreviewRequestContext(
      period.selectedPeriod,
      item,
      body.commandDraft
    )
    if (!requestContext) return undefined
    previewSeq.value += 1
    const seq = previewSeq.value
    preview.value = null
    previewRequest.value = requestContext
    previewing.value = true
    return previewMutualWithdraw(body)
      .then((data) => {
        if (!isActivePreviewSeq(seq)) {
          return null
        }
        if (!isPreviewRequestCurrent(requestContext)) {
          previewing.value = false
          discardPreviewAuthority()
          return null
        }
        const parsed = parsePreviewData(data)
        preview.value = parsed
        previewRequest.value = requestContext
        previewing.value = false
        if (!parsed.executable) {
          ElMessage.warning('预览不可执行，不能提交互评撤回')
        }
        return parsed
      })
      .catch((error: unknown) => {
        if (!isActivePreviewSeq(seq)) {
          return null
        }
        previewing.value = false
        discardPreviewAuthority()
        if (isWithdrawStaleError(preservedResultOf(error))) {
          return handleStaleWithdraw(
            error,
            requestContext.evaluatingOrgId,
            requestContext.evaluatorId
          )
        }
        ElMessage.error(messageOf(error))
        return undefined
      })
  }

  /* ------------------------------------------------------------ 执行动作 */

  // 旧 :638-642 openExecuteModalAction：重置 confirmed 后开弹窗
  function openExecuteModalAction(): void {
    if (!canExecuteButton.value) return
    executeModal.confirmed = false
    executeModal.visible = true
  }

  // 旧 :643-709 confirmExecuteAction：新命令生成新幂等键；unknown 重放保留的
  // 同 body 同 key；成功链关弹窗清冻结弃预览并刷新重开
  function confirmExecuteAction(): Promise<unknown> | undefined {
    const item = openCandidateItem.value
    const cmd = unknownCommand.value
    let body: WithdrawExecuteBody
    let key: string
    let evaluatingOrgId: number
    let evaluatorId: number

    if (cmd && cmd.action !== 'execute') return undefined

    if (cmd && cmd.action === 'execute') {
      body = cmd.body
      key = cmd.key
      evaluatingOrgId = cmd.evaluatingOrgId
      evaluatorId = cmd.evaluatorId
    } else {
      if (!item || !canExecuteButton.value) return undefined
      try {
        body = buildExecuteBody(
          period.selectedPeriod,
          item.evaluatingOrgId,
          item.evaluatorId,
          formReason.value,
          preview.value
        )
      } catch (error) {
        ElMessage.error(messageOf(error))
        return undefined
      }
      key = generateIdempotencyKey()
      evaluatingOrgId = item.evaluatingOrgId
      evaluatorId = item.evaluatorId
    }

    if (evaluatingOrgId == null || evaluatorId == null) return undefined

    executing.value = true
    return executeMutualWithdraw(body, key)
      .then(() => {
        executing.value = false
        unknownCommand.value = null
        executeModal.visible = false
        discardPreviewAuthority()
        ElMessage.success('互评批次已撤回，考评人可重新编辑报送')
        // 刷新失败已入 candidatesError 展示，吞传播消除未处理 rejection
        return refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId).catch(() => undefined)
      })
      .catch((error: unknown) => {
        executing.value = false
        // 未知结果判定必须走解 raw 后的本页谓词：BusinessError.code 恒为
        // 数值，直接喂 shared isUnknownResultError 恒 false（漏冻结）
        if (isUnknownWithdrawResult(error)) {
          unknownCommand.value = {
            action: 'execute',
            method: 'POST',
            path: '/mutual/withdraw',
            evaluatingOrgId: evaluatingOrgId,
            evaluatorId: evaluatorId,
            body: body,
            key: key
          }
          return undefined
        }
        const result = preservedResultOf(error)
        if (isWithdrawStaleError(result)) {
          return handleStaleWithdraw(error, evaluatingOrgId, evaluatorId)
        }
        ElMessage.error(messageOf(error))
        return undefined
      })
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
