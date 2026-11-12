/**
 * 绩效 V2 部门互评页面状态编排 composable（任务卡 T-0039）
 *
 * 移植自旧 src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue
 * 的 script 面（只读参照，808 行；保存/报送命令流拆入 useMutualCommands）：
 * - created 同步三权限码 perf:mutual:read/save/submit；无 read 权限整页
 *   fail-closed 且不发任何请求（旧 :360-371）；
 * - HANDLING 办理页：usePeriodDiscovery 注入 api 层 discoverPeriods，服务端
 *   serverDefault 为唯一办理周期（fail-closed 到 authorityUnavailable）；
 * - 互评读取以 evaluationsRequestSeq + 周期快照丢弃过期响应（旧 :431-472）；
 * - 保存成功 preserveDirty 重载保留脏卡编辑，报送成功全量重载；
 * - 只读/保存/报送门与底部文案六分支由模型纯函数判定。
 */

import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  discoverPeriods,
  getMutualEvaluations,
  type DiscoverPeriodsQuery,
  type PerfV2Period
} from '@/api/performance-v2-eval'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  messageOf,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import { usePermission } from '@/core/permission'
import {
  canSaveCardNow,
  canSubmitBatchNow,
  isBatchComplete as modelIsBatchComplete,
  isBatchReadOnly,
  isBatchSubmitted,
  isCardInputComplete,
  parseMutualEvaluationsData,
  preservedResultOf,
  resolveBatchFooterKind,
  type MutualBatchFooterKind,
  type MutualEvaluationsParsedLike
} from './mutualEvaluationModel'
import { createMutualCommands } from './useMutualCommands'
import type {
  MutualBatchView,
  MutualCardEditMap,
  MutualCardView,
  MutualDirtyMap,
  MutualUnknownCommand
} from '../types/mutualEvaluation'

/** loadEvaluations 选项（旧 :422 options.preserveDirty） */
export interface MutualLoadOptions {
  preserveDirty?: boolean
}

export function useMutualEvaluation() {
  // created 同步三权限码（旧 :360-371；一次性同步，与旧行为一致）
  const permission = usePermission()
  const canRead = ref(permission.hasPermission('perf:mutual:read'))
  const canSave = ref(permission.hasPermission('perf:mutual:save'))
  const canSubmit = ref(permission.hasPermission('perf:mutual:submit'))

  const batches = ref<MutualBatchView[]>([])
  const cardEdits = ref<MutualCardEditMap>({})
  const dirtyMap = ref<MutualDirtyMap>({})
  const evaluationsLoading = ref(false)
  const evaluationsError = ref<string | null>(null)
  const evaluationsRequestSeq = ref(0)
  const savingOrgId = ref<number | null>(null)
  const savingCard = ref(false)
  const submitting = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = ref<MutualUnknownCommand | null>(null)
  const activeBatch = ref<MutualBatchView | null>(null)
  const submitModal = ref({ visible: false, confirmed: false })

  const discovery = usePeriodDiscovery({
    // api 层 discoverPeriods 注入（参数面包装对齐共享 DiscoverPeriodsFn 口径）
    discover: (params?: Record<string, unknown>) => discoverPeriods(params as DiscoverPeriodsQuery),
    // 当前路由注入：entryClass 冻结表解析本页为 HANDLING（旧 mixin 读 $route）
    route: useRoute(),
    unknownCommand: () => Boolean(unknownCommand.value),
    beforePeriodChange: function () {
      return beforePeriodChange()
    },
    onPeriodChanged: function () {
      onPeriodChanged()
    }
  })
  const selectedPeriod = discovery.selectedPeriod
  const hasValidPeriod = discovery.hasValidPeriod

  const periodAllowsSave = computed(() => canSave.value && hasValidPeriod.value)
  const periodAllowsSubmit = computed(() => canSubmit.value && hasValidPeriod.value)
  const hasDirtyCards = computed(() =>
    Object.keys(dirtyMap.value).some(function (key) {
      return dirtyMap.value[key] === true
    })
  )
  const reviewRefreshInFlight = computed(() => evaluationsLoading.value)
  const reviewRefreshFailed = computed(() => Boolean(evaluationsError.value))
  const reviewConfirmEnabled = computed(
    () => reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )
  /** 「刷新任务」按钮禁用（旧 :121） */
  const refreshDisabled = computed(() => evaluationsLoading.value || Boolean(unknownCommand.value))
  /** 冻结命令是否为 submit 重试态（弹窗文案与确认门，旧 :236,257,260） */
  const isUnknownSubmit = computed(() => {
    const frozen = unknownCommand.value
    return Boolean(frozen && frozen.action === 'submit')
  })

  /* ------------------------------------------------------------ 互评读取 */

  function applyServerEvaluations(serverBatches: MutualBatchView[], preserveDirty: boolean): void {
    const newEdits: MutualCardEditMap = {}
    const newDirties: MutualDirtyMap = {}

    if (Array.isArray(serverBatches)) {
      serverBatches.forEach(function (batch) {
        if (Array.isArray(batch.cards)) {
          batch.cards.forEach(function (card) {
            const orgId = card.evaluatedOrgId
            const isDirty = preserveDirty && Boolean(dirtyMap.value[orgId])
            if (isDirty && cardEdits.value[orgId]) {
              // 脏卡保留本地行内编辑（旧 :488-494）
              newEdits[orgId] = {
                levelCode: cardEdits.value[orgId].levelCode,
                comment: cardEdits.value[orgId].comment
              }
              newDirties[orgId] = true
            } else {
              // 非脏卡以服务端 currentDraft 覆盖，缺省空串（旧 :495-506）
              newEdits[orgId] = {
                levelCode: (card.currentDraft && card.currentDraft.levelCode) || '',
                comment: (card.currentDraft && card.currentDraft.comment) || ''
              }
              newDirties[orgId] = false
            }
          })
        }
      })
    }

    batches.value = serverBatches
    cardEdits.value = newEdits
    dirtyMap.value = newDirties
  }

  function loadEvaluations(
    options?: MutualLoadOptions
  ): Promise<MutualEvaluationsParsedLike | undefined> {
    const preserveDirty = Boolean(options && options.preserveDirty)
    if (!hasValidPeriod.value) return Promise.resolve(undefined)

    // 响应只能落在发起时的周期：类型切换（或任何更新的加载）会清空/替换
    // 选择，过期响应绝不回填页面（旧 :429-450）。
    const requestPeriod = {
      periodType: selectedPeriod.periodType,
      periodKey: selectedPeriod.periodKey
    }
    const seq = ++evaluationsRequestSeq.value
    evaluationsLoading.value = true
    evaluationsError.value = null

    // 门（!hasValidPeriod → return）保证周期双键非空，类型断言仅为过接口类型。
    // 链式 .then().catch()：成功回调内 parseMutualEvaluationsData 的结构校验
    // throw 也必须进入失败路径复位 loading 并落错误态（旧 :442-472 同为链式
    // .catch；两参 then 的失败回调接不到成功回调的 throw）。
    return getMutualEvaluations(requestPeriod as PerfV2Period)
      .then(function (envelope) {
        if (seq !== evaluationsRequestSeq.value) return undefined
        if (
          selectedPeriod.periodType !== requestPeriod.periodType ||
          selectedPeriod.periodKey !== requestPeriod.periodKey
        ) {
          return undefined
        }
        const parsed = parseMutualEvaluationsData(envelope)
        applyServerEvaluations(parsed.batches, preserveDirty)
        evaluationsLoading.value = false
        return parsed
      })
      .catch(function (error): Promise<MutualEvaluationsParsedLike | undefined> {
        if (seq !== evaluationsRequestSeq.value) return Promise.resolve(undefined)
        if (
          selectedPeriod.periodType !== requestPeriod.periodType ||
          selectedPeriod.periodKey !== requestPeriod.periodKey
        ) {
          // 该拒绝属于被放弃的周期；新周期自己的加载负责错误展示。
          return Promise.resolve(undefined)
        }
        evaluationsLoading.value = false
        // 解出保留失败 Result（BusinessError.code 恒为数值，旧谓词须消费 raw）；
        // messageOf 消费 raw 使无 message 的失败 Result 落旧兜底文案（旧 :121-130）
        const result = preservedResultOf(error)
        evaluationsError.value = isPermissionError(result)
          ? '无权限访问当前周期互评任务'
          : messageOf(result)
        return Promise.reject(error)
      })
  }

  /** 按钮（错误重试 / 刷新任务）入口：composable 内部已落错误态，仅抑制未处理 rejection */
  function retryEvaluations(): Promise<MutualEvaluationsParsedLike | undefined> {
    return loadEvaluations().catch(function () {
      return undefined
    })
  }

  /* ------------------------------------------------------------ 周期联动 */

  function beforePeriodChange(): boolean | Promise<boolean> {
    if (unknownCommand.value) {
      ElMessage.warning('存在结果未知的命令，请先重试原命令')
      return false
    }
    if (savingCard.value || submitting.value) {
      ElMessage.warning('互评操作处理中，请等待完成后再切换考核周期')
      return false
    }
    if (hasDirtyCards.value) {
      // 未保存的互评修改会随切换丢失：必须确认丢弃；取消则保持现状不发请求。
      return ElMessageBox.confirm(
        '存在未保存的互评修改，切换考核周期将丢弃这些修改，是否继续？',
        '切换考核周期',
        { confirmButtonText: '丢弃并切换', cancelButtonText: '取消', type: 'warning' }
      ).then(
        function () {
          return true
        },
        function () {
          return false
        }
      )
    }
    return true
  }

  function onPeriodChanged(): void {
    evaluationsRequestSeq.value += 1
    batches.value = []
    cardEdits.value = {}
    dirtyMap.value = {}
    evaluationsError.value = null
    reviewRequired.value = false
    if (hasValidPeriod.value) {
      // 错误状态已在本函数 loadEvaluations 内部落 UI，仅抑制未处理 rejection
      void loadEvaluations().catch(function () {
        return undefined
      })
    }
  }

  function retryDiscovery(): Promise<unknown> {
    // composable 内部已完整落 loading/error 状态；仅抑制回调未处理 rejection
    return discovery.loadDiscoveredPeriods().catch(function () {
      return undefined
    })
  }

  function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
    return discovery.switchHandlingPeriodType(periodType).catch(function (error) {
      if (isPermissionError(preservedResultOf(error))) {
        discovery.periodDiscovery.error = '无权限访问部门互评周期'
        return undefined
      }
      discovery.periodDiscovery.error = pageErrorText(
        preservedResultOf(error),
        null,
        '切换考核周期失败，请稍后重试'
      )
      return undefined
    })
  }

  /* ------------------------------------------------------------ 门与文案 */

  function isBatchSubmittedFor(batch: MutualBatchView): boolean {
    return isBatchSubmitted(batch)
  }

  function isBatchReadOnlyFor(batch: MutualBatchView): boolean {
    return isBatchReadOnly(batch, canSave.value)
  }

  /** 行内等级/评语输入禁用：批次只读 或 冻结 或 待重新核对（旧 :155,178） */
  function inputsDisabledFor(batch: MutualBatchView): boolean {
    return (
      isBatchReadOnly(batch, canSave.value) || Boolean(unknownCommand.value) || reviewRequired.value
    )
  }

  function isBatchCompleteFor(batch: MutualBatchView): boolean {
    return modelIsBatchComplete(batch, cardEdits.value)
  }

  function isBatchDirtyFor(batch: MutualBatchView): boolean {
    if (!batch || !Array.isArray(batch.cards)) return false
    return batch.cards.some(function (card) {
      return dirtyMap.value[card.evaluatedOrgId] === true
    })
  }

  function footerKindFor(batch: MutualBatchView): MutualBatchFooterKind {
    return resolveBatchFooterKind({
      submitted: isBatchSubmitted(batch),
      canSubmit: canSubmit.value,
      periodAllowsSubmit: periodAllowsSubmit.value,
      complete: isBatchCompleteFor(batch),
      dirty: isBatchDirtyFor(batch)
    })
  }

  function canSaveCardFor(batch: MutualBatchView, card: MutualCardView): boolean {
    if (!card) return false
    const edits = cardEdits.value[card.evaluatedOrgId]
    if (!edits) return false
    if (!isCardInputComplete(edits.levelCode, edits.comment)) return false
    if (unknownCommand.value || reviewRequired.value) return false
    return canSaveCardNow(
      batch,
      card,
      canSave.value,
      selectedPeriod,
      savingCard.value || submitting.value
    )
  }

  function canSubmitBatchFor(batch: MutualBatchView): boolean {
    if (unknownCommand.value || reviewRequired.value) return false
    const batchDirty = isBatchDirtyFor(batch)
    return canSubmitBatchNow(
      batch,
      canSubmit.value,
      selectedPeriod,
      batchDirty,
      savingCard.value || submitting.value,
      cardEdits.value
    )
  }

  /* ------------------------------------------------------------ 编辑联动 */

  function setCardLevel(evaluatedOrgId: number, levelCode: string): void {
    const edit = cardEdits.value[evaluatedOrgId]
    if (edit) {
      edit.levelCode = levelCode
    }
    dirtyMap.value[evaluatedOrgId] = true
  }

  function setCardComment(evaluatedOrgId: number, comment: string): void {
    const edit = cardEdits.value[evaluatedOrgId]
    if (edit) {
      edit.comment = comment
    }
    dirtyMap.value[evaluatedOrgId] = true
  }

  /* ------------------------------------------------------------ 命令装配 */

  const commands = createMutualCommands({
    batches,
    cardEdits,
    dirtyMap,
    savingOrgId,
    savingCard,
    submitting,
    reviewRequired,
    unknownCommand,
    activeBatch,
    submitModal,
    selectedPeriod,
    canSaveCardFor: function (batch, card) {
      return canSaveCardFor(batch, card)
    },
    loadEvaluations: function (options) {
      return loadEvaluations(options)
    }
  })

  // 与旧 created 一致：仅 canRead 时发起周期发现；无权限整页 fail-closed 且
  // 不发任何请求。composable 内部已完整落 loading/error/authority 状态，此处
  // 仅抑制 created 期的未处理 rejection（与旧行为一致，无额外副作用）。
  if (canRead.value) {
    void discovery.loadDiscoveredPeriods().catch(function () {
      return undefined
    })
  }

  return {
    canRead,
    canSave,
    canSubmit,
    ...discovery,
    batches,
    cardEdits,
    dirtyMap,
    evaluationsLoading,
    evaluationsError,
    savingOrgId,
    savingCard,
    submitting,
    reviewRequired,
    unknownCommand,
    activeBatch,
    submitModal,
    periodAllowsSave,
    periodAllowsSubmit,
    hasDirtyCards,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    refreshDisabled,
    isUnknownSubmit,
    formatPeriodLabel: formatHandlingPeriodLabel,
    retryDiscovery,
    onHandlingTypeSwitch,
    retryEvaluations,
    setCardLevel,
    setCardComment,
    isBatchSubmittedFor,
    isBatchReadOnlyFor,
    inputsDisabledFor,
    isBatchCompleteFor,
    isBatchDirtyFor,
    footerKindFor,
    canSaveCardFor,
    canSubmitBatchFor,
    ...commands
  }
}

export type UseMutualEvaluationReturn = ReturnType<typeof useMutualEvaluation>
