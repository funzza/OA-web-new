/**
 * 绩效 V2 部门考评人替换页面状态机（T-0040 移植）
 *
 * 自旧 DepartmentReplace.vue 的 data/computed/watch/methods（只读参照
 * 76d3468 基准，旧 :380-814，行为零改动）。关键语义：
 * - 候选跨页聚合与竞态复核在 departmentReplaceCandidates.ts；
 * - 幂等键执行前生成一次；unknownCommand（结果未知传输失败）保留
 *   {orgId,fromEvaluatorId,toEvaluatorId,body,key} 原样同键重试（旧 :729-807）；
 * - stale（6 reason，含本页特有 PERF_FINAL_STAGE_REQUIRED）→ 冻结
 *   reviewRequired + 刷新候选并按 orgId+evaluatorId 重开（旧 :654-665）；
 * - 冻结期（unknownCommand/executing）beforePeriodChange 拒绝切周期（旧 :492-496）。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  executeDepartmentReplace,
  generateDepartmentReplaceIdempotencyKey,
  previewDepartmentReplace
} from '@/api/performance-v2-hr/department-replace'
import type {
  DepartmentReplaceCommandDraft,
  DepartmentReplaceExecuteBody
} from '@/api/performance-v2-hr/department-replace'
import { isUnknownResultError, messageOf } from '@/modules/performance-shared'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  canExecuteNow,
  canPreviewNow,
  isReplaceStaleError,
  parsePreviewEnvelope,
  previewRequestMatchesPage
} from './departmentReplaceModel'
import type {
  DepartmentPreviewRequestContext,
  DepartmentReplacePreview,
  DepartmentReplaceTarget
} from './departmentReplaceModel'
import {
  buildDepartmentReplacePreviewView,
  missingDepartmentImpactSummary
} from './departmentReplacePreview'
import { createDepartmentCandidatesLoader } from './departmentReplaceCandidates'
import { fetchToSuggestions } from './departmentReplaceStaffSuggest'

export type { DeptStaffSuggestItem } from './departmentReplaceStaffSuggest'
export { fetchToSuggestions } from './departmentReplaceStaffSuggest'
export type { CandidatesResult } from './departmentReplaceCandidates'

/** 结果未知冻结的命令存档（旧 :781-792）：body+key 原样重试 */
export interface DeptUnknownCommand {
  action: 'execute'
  method: 'POST'
  path: string
  orgId: number
  fromEvaluatorId: number
  toEvaluatorId: number
  body: DepartmentReplaceExecuteBody
  key: string
}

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
  const preview = ref<DepartmentReplacePreview | null>(null)
  const previewRequest = ref<DepartmentPreviewRequestContext | null>(null)
  const previewing = ref(false)
  const executing = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = ref<DeptUnknownCommand | null>(null)
  const drawerVisible = ref(false)
  const executeModal = reactive({ visible: false, confirmed: false })
  // 非响应式预览竞态序号（旧 previewSeq）
  let previewSeq = 0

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
  /** 输入冻结（unknownCommand/reviewRequired，旧模板各 :disabled 口径） */
  const inputFrozen = computed(() => Boolean(unknownCommand.value) || reviewRequired.value)

  function discardPreviewAuthority(): void {
    preview.value = null
    previewRequest.value = null
  }

  function abandonPreviewRequest(): void {
    previewSeq += 1
    previewing.value = false
    discardPreviewAuthority()
  }

  /** 旧 :591-605：整页替换上下文重置（候选在途请求同时作废） */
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

  /** 周期切换否决（旧 beforePeriodChange :492-496） */
  function beforePeriodChange(): boolean {
    if (unknownCommand.value || executing.value) return false
    resetReplaceContext()
    return true
  }

  /** 周期切换完成（旧 onPeriodChanged :497-502）：重置上下文并重载候选 */
  function onPeriodChanged(): void {
    resetReplaceContext()
    if (options.hasValidPeriod()) {
      void loadCandidates().catch(() => null)
    }
  }

  // 旧 :456-466 toQuery watch：改名清已选新考评人；清空仅清选择态，均弃预览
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

  function isPreviewRequestCurrent(requestContext: unknown): boolean {
    return previewRequestMatchesPage(
      requestContext as DepartmentPreviewRequestContext | null,
      options.selectedPeriod(),
      openCandidateItem.value,
      openCandidateItem.value ? openCandidateItem.value.evaluatorId : null,
      toEvaluatorId.value,
      formReason.value
    )
  }

  /** 打开替换抽屉（旧 :616-631） */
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

  /** stale 冻结（旧 :654-665）：弃未知命令与预览 → 刷新候选重开 */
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
    return refreshCandidatesAndReopen(evaluatingOrgId, evaluatorId)
  }

  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  /** 预览替换（旧 :669-722）：seq + 页面输入绑定双守卫 */
  function previewAction(): Promise<unknown> {
    const item = openCandidateItem.value
    if (!item || !canPreviewButton.value) return Promise.resolve()
    if (unknownCommand.value) return Promise.resolve()

    let body: { commandDraft: DepartmentReplaceCommandDraft }
    try {
      body = buildPreviewBody(
        options.selectedPeriod(),
        item.evaluatorId,
        toEvaluatorId.value,
        formReason.value
      )
    } catch (error) {
      ElMessage.error(messageOf(error))
      return Promise.resolve()
    }

    const requestContext = buildPreviewRequestContext(
      options.selectedPeriod(),
      item,
      item.evaluatorId,
      toEvaluatorId.value,
      body.commandDraft
    )
    previewSeq += 1
    const seq = previewSeq
    preview.value = null
    previewRequest.value = requestContext
    previewing.value = true
    return previewDepartmentReplace(item.evaluatingOrgId, body.commandDraft)
      .then((envelope) => {
        if (seq !== previewSeq) return null
        if (!isPreviewRequestCurrent(requestContext)) {
          previewing.value = false
          discardPreviewAuthority()
          return null
        }
        const parsed = parsePreviewEnvelope(envelope)
        preview.value = parsed
        previewRequest.value = requestContext
        previewing.value = false
        if (!parsed.executable) {
          ElMessage.warning('预览不可执行，不能提交替换')
        }
        return parsed
      })
      .catch((error: unknown) => {
        if (seq !== previewSeq) return null
        previewing.value = false
        discardPreviewAuthority()
        if (isReplaceStaleError(error) && requestContext) {
          return handleStaleReplace(error, requestContext.orgId, requestContext.fromEvaluatorId)
        }
        ElMessage.error(messageOf(error))
        return null
      })
  }

  function openExecuteModalAction(): void {
    if (!canExecuteButton.value) return
    executeModal.confirmed = false
    executeModal.visible = true
  }

  /** 确认执行（旧 :729-800）：幂等键执行前生成；未知结果冻结原样重试 */
  function confirmExecuteAction(): Promise<unknown> {
    const item = openCandidateItem.value
    let body: DepartmentReplaceExecuteBody
    let key: string
    let evaluatingOrgId: number
    let fromEvaluatorId: number
    let toEvaluatorIdValue: number

    // LI-142 #21（T-0044 按 D17 清理）：旧 :738「unknownCommand.action !==
    // 'execute' 即返回」为不可达死条件——DeptUnknownCommand.action 是字面量
    // 'execute' 且唯一构造点（:384-393）恒写 'execute'，非空冻结必为 execute，
    // 该分支永不触发，故不承接；冻结分支只保留等价的 action === 'execute' 面。
    if (unknownCommand.value) {
      body = unknownCommand.value.body
      key = unknownCommand.value.key
      evaluatingOrgId = unknownCommand.value.orgId
      fromEvaluatorId = unknownCommand.value.fromEvaluatorId
      toEvaluatorIdValue = unknownCommand.value.toEvaluatorId
    } else {
      if (!item || !canExecuteButton.value) return Promise.resolve()
      try {
        body = buildExecuteBody(
          options.selectedPeriod(),
          item.evaluatorId,
          toEvaluatorId.value,
          formReason.value,
          preview.value
        )
      } catch (error) {
        ElMessage.error(messageOf(error))
        return Promise.resolve()
      }
      key = generateDepartmentReplaceIdempotencyKey()
      evaluatingOrgId = item.evaluatingOrgId
      fromEvaluatorId = item.evaluatorId
      toEvaluatorIdValue = toEvaluatorId.value as number
    }

    if (evaluatingOrgId == null || fromEvaluatorId == null) return Promise.resolve()

    executing.value = true
    return executeDepartmentReplace(evaluatingOrgId, body, key)
      .then(() => {
        executing.value = false
        unknownCommand.value = null
        executeModal.visible = false
        discardPreviewAuthority()
        ElMessage.success('部门考评人已替换，新待办已生成')
        return refreshCandidatesAndReopen(evaluatingOrgId, fromEvaluatorId).catch(() => null)
      })
      .catch((error: unknown) => {
        executing.value = false
        if (isUnknownResultError(error)) {
          unknownCommand.value = {
            action: 'execute',
            method: 'POST',
            path: '/departments/' + evaluatingOrgId + '/evaluators/replace',
            orgId: evaluatingOrgId,
            fromEvaluatorId,
            toEvaluatorId: toEvaluatorIdValue,
            body,
            key
          }
          return null
        }
        if (isReplaceStaleError(error)) {
          return handleStaleReplace(error, evaluatingOrgId, fromEvaluatorId)
        }
        ElMessage.error(messageOf(error))
        return null
      })
  }

  /** 冻结重试（旧 :802-807）：弹确认框并复用原 body+key */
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
