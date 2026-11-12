/**
 * 结果待发布页面计算属性（T-0040，自旧 Publication.vue computed 提取）
 *
 * 移植自旧 `Publication.vue:456-598`（行为零改动）：能力三态文案、选择
 * 汇总、canPreview/canExecute（恰为「无 blocker」）、executeBlockerText
 * （可执行预览被拒必有可见原因，F-1）、核对刷新三态与确认门。
 */
import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import {
  PUBLICATION_CAPABILITY,
  PUBLICATION_MODES,
  isAbnormalSelected,
  publicationCapabilityOf,
  type PublicationCapabilityReason,
  type PublicationReadyItem
} from './publicationModel'
import { canExecuteNow, canPreviewNow, describeExecuteBlocker } from './publicationBlockers'
import { previewMatchesSimplePublication } from './publicationReceipts'
import { PUBLICATION_ERROR_TEXTS } from './publicationRefresh'
import type { PublicationPageStateReactive } from './publicationState'

/** 计算属性依赖 */
export interface PublicationComputedsDeps {
  state: PublicationPageStateReactive
  /** 共享周期选择的选中身份（{periodType, periodKey}） */
  selectedPeriod: { periodType: string | null; periodKey: string | null }
  /** 共享周期选择的 hasValidPeriod */
  hasValidPeriod: () => boolean
  /** 发布权限 perf:publication:publish（页面经 usePermission 注入） */
  canPublish: () => boolean
  /** 选中就绪条目（页面 selectedItems computed，命令/汇总共用） */
  selectedItems: ComputedRef<PublicationReadyItem[]>
}

export interface PublicationComputeds {
  publicationAvailable: ComputedRef<boolean>
  publicationCapabilityReason: ComputedRef<PublicationCapabilityReason | null>
  publicationUnavailableHint: ComputedRef<string>
  selectedGroup: ComputedRef<{ publisherGroupId: number; publisherGroupName: string } | null>
  selectedGroupName: ComputedRef<string>
  noGroupCandidates: ComputedRef<boolean>
  canLoadReadySet: ComputedRef<boolean>
  hasAbnormalSelected: ComputedRef<boolean>
  abnormalSelectionCount: ComputedRef<number>
  abnormalReasonPresent: ComputedRef<boolean>
  canPreviewButton: ComputedRef<boolean>
  canExecuteButton: ComputedRef<boolean>
  executeBlockerText: ComputedRef<string>
  previewMatchesContract: ComputedRef<boolean>
  previewCompositionText: ComputedRef<string>
  reviewRefreshInFlight: ComputedRef<boolean>
  reviewRefreshFailed: ComputedRef<boolean>
  reviewConfirmEnabled: ComputedRef<boolean>
}

/** 创建页面计算属性集合 */
export function createPublicationComputeds(deps: PublicationComputedsDeps): PublicationComputeds {
  const state = deps.state

  const publicationAvailable = computed(() =>
    Boolean(state.readySet && state.readySet.publicationAvailable === true)
  )
  const publicationCapabilityReason = computed(() =>
    state.readySet ? publicationCapabilityOf(state.readySet).reason : null
  )
  const publicationUnavailableHint = computed(() => {
    // 三态文案（旧 :462-473）：未开启 / 无法识别 / 无权限信息
    if (publicationCapabilityReason.value === PUBLICATION_CAPABILITY.DISABLED) {
      return '发布功能本轮暂未开启：您可以查看就绪结果，但不能发起发布。'
    }
    if (publicationCapabilityReason.value === PUBLICATION_CAPABILITY.UNKNOWN_CONTRACT_VERSION) {
      return '返回了无法识别的发布信息，暂不能发起发布。'
    }
    return '没有取得发布权限信息，暂不能发起发布。'
  })
  const selectedGroup = computed(
    () =>
      state.groupCandidates.find((item) => item.publisherGroupId === state.selectedGroupId) ?? null
  )
  const selectedGroupName = computed(() =>
    selectedGroup.value ? selectedGroup.value.publisherGroupName : ''
  )
  const noGroupCandidates = computed(
    () => state.groupCandidatesLoaded && state.groupCandidates.length === 0
  )
  const canLoadReadySet = computed(() => deps.hasValidPeriod() && selectedGroup.value != null)
  const hasAbnormalSelected = computed(() => isAbnormalSelected(deps.selectedItems.value))
  const abnormalSelectionCount = computed(
    () => deps.selectedItems.value.filter((item) => item.publicationMode === 'ABNORMAL').length
  )
  const abnormalReasonPresent = computed(() => state.abnormalReason.trim().length > 0)
  const busy = computed(() => state.previewing || state.executing)
  const canPublish = computed(() => deps.canPublish())

  const canPreviewButton = computed(() =>
    canPreviewNow(
      state.readySet,
      canPublish.value,
      deps.selectedPeriod,
      busy.value,
      state.mode,
      deps.selectedItems.value,
      state.abnormalReason
    )
  )
  const canExecuteButton = computed(() =>
    canExecuteNow(
      state.readySet,
      canPublish.value,
      deps.selectedPeriod,
      busy.value,
      state.mode,
      deps.selectedItems.value,
      state.abnormalReason,
      state.preview
    )
  )
  /**
   * 可执行预览在当前页面状态下不能执行的编码原因（旧 :554-583 注释承接）：
   * 在途命令不是拒绝（动作自带 loading，结算结果随后），此处只呈现真实
   * 拒绝；同一描述子驱动 canExecuteNow，拒绝必有解释，按钮态藏不住。
   */
  const executeBlocker = computed(() => {
    if (!state.preview || state.preview.executable !== true) return null
    if (state.unknownCommand) return null
    if (state.previewing || state.executing) return null
    return describeExecuteBlocker(
      state.readySet,
      canPublish.value,
      deps.selectedPeriod,
      false,
      state.mode,
      deps.selectedItems.value,
      state.abnormalReason,
      state.preview
    )
  })
  const executeBlockerText = computed(() => {
    const blocker = executeBlocker.value
    if (!blocker) return ''
    return (
      PUBLICATION_ERROR_TEXTS[blocker.code] ||
      blocker.message ||
      '当前预览不能直接发布，请重新预览并核对后再确认'
    )
  })
  /** 预览是否兑现激活版简单发布契约（旧 :474-476）：驱动确认框“发布后”说明 */
  const previewMatchesContract = computed(() => previewMatchesSimplePublication(state.preview))
  const previewCompositionText = computed(() => {
    if (!state.preview) return '-'
    const summary = state.preview.safePostStateSummary as {
      normalCount?: number | null
      abnormalCount?: number | null
    } | null
    if (
      !summary ||
      typeof summary !== 'object' ||
      (summary.normalCount == null && summary.abnormalCount == null)
    ) {
      return state.preview.affectedCount != null ? '共 ' + state.preview.affectedCount + ' 人' : '-'
    }
    return (
      '正常发布 ' +
      (summary.normalCount != null ? summary.normalCount : 0) +
      ' 人，异常发布 ' +
      (summary.abnormalCount != null ? summary.abnormalCount : 0) +
      ' 人'
    )
  })
  const reviewRefreshInFlight = computed(() => state.readySetLoading)
  const reviewRefreshFailed = computed(() => Boolean(state.readySetError))
  const reviewConfirmEnabled = computed(
    () => state.reviewRequired && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )

  return {
    publicationAvailable,
    publicationCapabilityReason,
    publicationUnavailableHint,
    selectedGroup,
    selectedGroupName,
    noGroupCandidates,
    canLoadReadySet,
    hasAbnormalSelected,
    abnormalSelectionCount,
    abnormalReasonPresent,
    canPreviewButton,
    canExecuteButton,
    executeBlockerText,
    previewMatchesContract,
    previewCompositionText,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled
  }
}

/** 选中就绪条目（旧 :512-519）：ALL_READY 全量，SELECTED 按勾选过滤 */
export function createSelectedItems(state: PublicationPageStateReactive) {
  return computed<PublicationReadyItem[]>(() => {
    if (!state.readySet || !Array.isArray(state.readySet.items)) return []
    if (state.mode === PUBLICATION_MODES.ALL_READY) return state.readySet.items.slice()
    return state.readySet.items.filter((item) => state.selectedResultIds.includes(item.resultId))
  })
}
