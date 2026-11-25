/**
 * 绩效 V2 部门考评人替换页面状态机
 *
 * - 候选跨页聚合与竞态复核在 departmentReplaceCandidates.ts；
 * - 两阶段预览/执行命令（含幂等键与 unknownCommand 冻结）在 departmentReplaceCommand.ts；
 * - stale 冲突家族 → 冻结 reviewRequired + 刷新候选并按 orgId+evaluatorId 重开；
 * - 冻结期（unknownCommand/executing）beforePeriodChange 拒绝切周期。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { messageOf } from '@/modules/performance-shared'
import {
  canExecuteNow,
  canPreviewNow,
  type DepartmentReplaceTarget
} from './departmentReplaceModel'
import {
  buildDepartmentReplacePreviewView,
  missingDepartmentImpactSummary
} from './departmentReplacePreview'
import { createDepartmentCandidatesLoader } from './departmentReplaceCandidates'
import { createDepartmentReplaceCommand, type DeptUnknownCommand } from './departmentReplaceCommand'
import { fetchToSuggestions } from './departmentReplaceStaffSuggest'

export type { DeptStaffSuggestItem } from './departmentReplaceStaffSuggest'
export { fetchToSuggestions } from './departmentReplaceStaffSuggest'
export type { CandidatesResult } from './departmentReplaceCandidates'
export type { DeptUnknownCommand }

/** 页面依赖注入（由视图装配 usePeriodDiscovery 后传入） */
export interface UseDepartmentReplaceOptions {
  canReplace: boolean
  hasValidPeriod: () => boolean
  selectedPeriod: () => { periodType: string | null; periodKey: string | null } | null
}

export function useDepartmentReplace(options: UseDepartmentReplaceOptions) {
  const candidates = ref<DepartmentReplaceTarget[]>([])
  const candidatesLoading = ref(false)
  const candidatesError = ref<string | null>(null)
  const candidatesErrorCode = ref<string | number | null>(null)
  const openCandidateItem = ref<DepartmentReplaceTarget | null>(null)
  const toQuery = ref('')
  const toEvaluatorId = ref<number | null>(null)
  const toEvaluatorName = ref('')
  const formReason = ref('')
  const reviewRequired = ref(false)
  const drawerVisible = ref(false)
  const executeModal = reactive({ visible: false, confirmed: false })

  const command = createDepartmentReplaceCommand({
    selectedPeriod: options.selectedPeriod,
    openCandidateItem,
    toEvaluatorId,
    formReason,
    canPreviewButton: () => canPreviewButton.value,
    canExecuteButton: () => canExecuteButton.value,
    executeModal,
    onStaleError: (error, orgId, fromId) => handleStaleReplace(error, orgId, fromId),
    onExecuteSuccess: (orgId, fromId) => refreshCandidatesAndReopen(orgId, fromId).catch(() => null)
  })
  const {
    preview,
    previewing,
    executing,
    unknownCommand,
    discardPreviewAuthority,
    abandonPreviewRequest,
    previewAction,
    confirmExecuteAction
  } = command

  const drawerTitle = computed(() =>
    openCandidateItem.value
      ? '部门考评人替换 - ' + openCandidateItem.value.evaluatingOrgName
      : '部门考评人替换'
  )

  const canPreviewButton = computed(() =>
    canPreviewNow(
      openCandidateItem.value,
      options.canReplace,
      options.selectedPeriod(),
      previewing.value || executing.value,
      openCandidateItem.value ? openCandidateItem.value.evaluatorId : null,
      toEvaluatorId.value,
      formReason.value
    )
  )

  const canExecuteButton = computed(() =>
    canExecuteNow(
      openCandidateItem.value,
      options.canReplace,
      options.selectedPeriod(),
      previewing.value || executing.value,
      openCandidateItem.value ? openCandidateItem.value.evaluatorId : null,
      toEvaluatorId.value,
      formReason.value,
      preview.value
    )
  )

  const reviewRefreshInFlight = computed(() => candidatesLoading.value)
  const reviewRefreshFailed = computed(() => Boolean(candidatesError.value))
  const reviewConfirmEnabled = computed(
    () => reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )

  const previewView = computed(() =>
    buildDepartmentReplacePreviewView(preview.value, {
      sourceName: openCandidateItem.value ? openCandidateItem.value.evaluatingOrgName : '',
      fromName: openCandidateItem.value ? openCandidateItem.value.evaluatorName : '',
      toName: toEvaluatorName.value
    })
  )

  const missingImpactSummary = computed(() => missingDepartmentImpactSummary())
  /** 输入冻结（unknownCommand/reviewRequired） */
  const inputFrozen = computed(() => Boolean(unknownCommand.value) || reviewRequired.value)

  /** 整页替换上下文重置（候选在途请求同时作废） */
  function resetReplaceContext(): void {
    candidatesLoader.invalidateCandidatesRequest()
    openCandidateItem.value = null
    toQuery.value = ''
    toEvaluatorId.value = null
    toEvaluatorName.value = ''
    formReason.value = ''
    abandonPreviewRequest()
    drawerVisible.value = false
    executeModal.visible = false
    executeModal.confirmed = false
    reviewRequired.value = false
  }

  const candidatesLoader = createDepartmentCandidatesLoader({
    candidates,
    candidatesLoading,
    candidatesError,
    candidatesErrorCode,
    openCandidateItem,
    toQuery,
    toEvaluatorId,
    toEvaluatorName,
    formReason,
    hasValidPeriod: options.hasValidPeriod,
    selectedPeriod: options.selectedPeriod,
    resetReplaceContext
  })
  const loadCandidates = candidatesLoader.loadCandidates
  const refreshCandidatesAndReopen = candidatesLoader.refreshCandidatesAndReopen

  function beforePeriodChange(): boolean {
    if (unknownCommand.value || executing.value) return false
    resetReplaceContext()
    return true
  }

  function onPeriodChanged(): void {
    resetReplaceContext()
    if (options.hasValidPeriod()) {
      void loadCandidates().catch(() => null)
    }
  }

  // 改名清已选新考评人；清空仅清选择态，均弃预览
  watch(toQuery, (value) => {
    if (toEvaluatorName.value && String(value) !== String(toEvaluatorName.value)) {
      toEvaluatorId.value = null
      toEvaluatorName.value = ''
      abandonPreviewRequest()
    } else if (
      !toEvaluatorName.value &&
      toEvaluatorId.value != null &&
      String(value).trim() === ''
    ) {
      toEvaluatorId.value = null
      abandonPreviewRequest()
    }
  })

  function handleToSelect(item: { staffId: number; staffName: string } | null): void {
    if (!item || item.staffId == null || (item.staffId as unknown) === '') return
    const nextId = Number(item.staffId)
    if (!Number.isFinite(nextId) || nextId <= 0) return
    toEvaluatorId.value = nextId
    toEvaluatorName.value = item.staffName || ''
    toQuery.value = toEvaluatorName.value
    abandonPreviewRequest()
  }

  function openCandidate(item: DepartmentReplaceTarget | null): void {
    if (!item || item.evaluatingOrgId == null || item.evaluatorId == null) return
    abandonPreviewRequest()
    openCandidateItem.value = item
    toQuery.value = ''
    toEvaluatorId.value = null
    toEvaluatorName.value = ''
    formReason.value = ''
    drawerVisible.value = true
  }

  function handleStaleReplace(
    error: unknown,
    evaluatingOrgId: number | null,
    evaluatorId: number | null
  ): Promise<unknown> {
    unknownCommand.value = null
    executeModal.visible = false
    executeModal.confirmed = false
    abandonPreviewRequest()
    reviewRequired.value = true
    ElMessage.warning(messageOf(error, '候选或预览已更新，请刷新后重新预览'))
    return refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId).catch(() => null)
  }

  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  function openExecuteModalAction(): void {
    if (!canExecuteButton.value) return
    executeModal.confirmed = false
    executeModal.visible = true
  }

  function retryUnknownCommand(): Promise<unknown> {
    const cmd = unknownCommand.value
    if (!cmd || cmd.action !== 'execute') return Promise.resolve()
    executeModal.visible = true
    return confirmExecuteAction()
  }

  function acknowledgeReview(): void {
    reviewRequired.value = false
    discardPreviewAuthority()
    ElMessage.info('核对完成，请重新预览后再执行替换')
  }

  return {
    candidates,
    candidatesLoading,
    candidatesError,
    candidatesErrorCode,
    openCandidateItem,
    toQuery,
    toEvaluatorId,
    toEvaluatorName,
    formReason,
    preview,
    previewing,
    executing,
    reviewRequired,
    unknownCommand,
    drawerVisible,
    executeModal,
    drawerTitle,
    canPreviewButton,
    canExecuteButton,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    previewView,
    missingImpactSummary,
    inputFrozen,
    fetchToSuggestions,
    beforePeriodChange,
    onPeriodChanged,
    loadCandidates,
    handleToSelect,
    openCandidate,
    onReasonInputChanged,
    previewAction,
    openExecuteModalAction,
    confirmExecuteAction,
    retryUnknownCommand,
    acknowledgeReview
  }
}

export type DepartmentReplaceContext = ReturnType<typeof useDepartmentReplace>
