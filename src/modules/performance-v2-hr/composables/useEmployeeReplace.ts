/**
 * 员工考评人替换页面状态（T-0040 移植）
 * 对照旧 EmployeeReplace.vue:375-646 的 data/computed/watch 与输入联动
 * （400 行门禁拆分：快照查询/预览/执行命令流在 useEmployeeReplaceCommand.ts）。
 *
 * 输入联动（旧 :454-489 watch）：员工改名清快照与替换上下文、清空回退仅清
 * 选择态；新考评人改名/清空弃选择；任一输入变化弃预览授权（abandonPreviewRequest）。
 */

import { computed, reactive, ref, watch } from 'vue'
import { listStaffCandidates } from '@/api/performance-v2-hr/directory'
import { canExecuteNow, canPreviewNow } from './employeeReplaceModel'
import type {
  EmployeeEvaluatorSnapshot,
  PreviewRequestContext,
  ReplacePreview
} from './employeeReplaceModel'
import {
  buildEmployeeReplacePreviewView,
  evaluatorNameFromSnapshot,
  missingEmployeeImpactSummary
} from './employeeReplacePreviewView'
import { useEmployeeReplaceCommand } from './useEmployeeReplaceCommand'
import type { UnknownReplaceCommand } from './useEmployeeReplaceCommand'

/** 选人联想候选行（旧 :530-545 映射后的形状） */
export interface StaffSuggestItem {
  staffId: number
  staffName: string
}

/** 页面依赖注入（由视图装配 usePeriodDiscovery 后传入） */
export interface UseEmployeeReplaceOptions {
  canReplace: boolean
  hasValidPeriod: () => boolean
  selectedPeriod: () => { periodType: string | null; periodKey: string | null } | null
}

interface RawEmployeeStaffCandidate {
  staffId?: number | string | null
  id?: number | string | null
  staff_id?: number | string | null
  staffName?: string | null
  name?: string | null
  staff_name?: string | null
}

/** 旧 :530-545：候选字段宽容映射 + 过滤无效行 */
function mapStaffCandidate(item: RawEmployeeStaffCandidate): StaffSuggestItem {
  return {
    staffId: Number(item.staffId || item.id || item.staff_id),
    staffName: String(item.staffName || item.name || item.staff_name || '')
  }
}

/** 员工/新考评人两处联想共用处理器（旧 fetchStaffCandidates/fetchToCandidates） */
function createStaffSuggestHandler() {
  return function (queryString: string, cb: (list: StaffSuggestItem[]) => void): void {
    const kw = String(queryString || '').trim()
    if (!kw) {
      cb([])
      return
    }
    listStaffCandidates({ staffName: kw, pageSize: 20 })
      .then(function (data) {
        const list = data && data.list ? data.list : []
        const mapped = (list as RawEmployeeStaffCandidate[])
          .map(mapStaffCandidate)
          .filter(function (item) {
            return item.staffId && item.staffName
          })
        cb(mapped)
      })
      .catch(function () {
        cb([])
      })
  }
}

/** 状态与输入联动（命令流消费的内部状态面） */
function createEmployeeReplaceState(options: UseEmployeeReplaceOptions) {
  const staffQuery = ref('')
  const selectedStaffId = ref<number | null>(null)
  const selectedStaffName = ref('')
  const snapshotLoading = ref(false)
  const snapshotError = ref<string | null>(null)
  const snapshotErrorCode = ref<string | null>(null)
  const snapshot = ref<EmployeeEvaluatorSnapshot | null>(null)
  const fromEvaluatorId = ref<number | null>(null)
  const toQuery = ref('')
  const toEvaluatorId = ref<number | null>(null)
  const toEvaluatorName = ref('')
  const formReason = ref('')
  const preview = ref<ReplacePreview | null>(null)
  const previewRequest = ref<PreviewRequestContext | null>(null)
  const previewing = ref(false)
  const executing = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = ref<UnknownReplaceCommand | null>(null)
  const executeModal = reactive({ visible: false, confirmed: false })
  // 非响应式竞态序号（旧 snapshotSeq/previewSeq）
  let snapshotSeq = 0
  let previewSeq = 0

  function nextSnapshotSeq(): void {
    snapshotSeq += 1
  }

  function currentSnapshotSeq(): number {
    return snapshotSeq
  }

  function nextPreviewSeq(): number {
    previewSeq += 1
    return previewSeq
  }

  function isActivePreviewSeq(seq: number): boolean {
    return seq === previewSeq
  }

  const canLookupNow = computed(function () {
    if (!options.hasValidPeriod()) return false
    if (snapshotLoading.value || executing.value) return false
    if (selectedStaffId.value == null) return false
    return true
  })

  const canPreviewButton = computed(function () {
    return canPreviewNow(
      snapshot.value,
      options.canReplace,
      options.selectedPeriod(),
      previewing.value || executing.value,
      fromEvaluatorId.value,
      toEvaluatorId.value,
      formReason.value
    )
  })

  const canExecuteButton = computed(function () {
    return canExecuteNow(
      snapshot.value,
      options.canReplace,
      options.selectedPeriod(),
      previewing.value || executing.value,
      fromEvaluatorId.value,
      toEvaluatorId.value,
      formReason.value,
      preview.value
    )
  })

  const reviewRefreshInFlight = computed(function () {
    return snapshotLoading.value
  })

  const reviewRefreshFailed = computed(function () {
    return Boolean(snapshotError.value)
  })

  const reviewConfirmEnabled = computed(function () {
    return reviewRequired.value && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  })

  const previewView = computed(function () {
    return buildEmployeeReplacePreviewView(preview.value, {
      sourceName: selectedStaffName.value,
      fromName: evaluatorNameFromSnapshot(snapshot.value, fromEvaluatorId.value),
      toName: toEvaluatorName.value
    })
  })

  const missingImpactSummary = computed(function () {
    return missingEmployeeImpactSummary()
  })

  /** 输入冻结（unknownCommand/reviewRequired，旧模板各 :disabled 口径） */
  const inputFrozen = computed(function () {
    return Boolean(unknownCommand.value) || reviewRequired.value
  })

  // 旧 :454-479 staffQuery watch：改名清快照与替换上下文；清空回退仅清选择态
  watch(staffQuery, function (value) {
    if (selectedStaffName.value && String(value) !== String(selectedStaffName.value)) {
      nextSnapshotSeq()
      snapshotLoading.value = false
      selectedStaffId.value = null
      selectedStaffName.value = ''
      snapshot.value = null
      snapshotError.value = null
      snapshotErrorCode.value = null
      fromEvaluatorId.value = null
      toQuery.value = ''
      toEvaluatorId.value = null
      toEvaluatorName.value = ''
      formReason.value = ''
      abandonPreviewRequest()
    } else if (
      !selectedStaffName.value &&
      selectedStaffId.value != null &&
      String(value).trim() === ''
    ) {
      nextSnapshotSeq()
      snapshotLoading.value = false
      selectedStaffId.value = null
      snapshot.value = null
      snapshotError.value = null
      snapshotErrorCode.value = null
      abandonPreviewRequest()
    }
  })

  // 旧 :480-489 toQuery watch
  watch(toQuery, function (value) {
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

  const fetchStaffCandidates = createStaffSuggestHandler()
  const fetchToCandidates = createStaffSuggestHandler()

  function handleStaffSelect(item: StaffSuggestItem | null): void {
    if (!item || item.staffId == null || (item.staffId as unknown) === '') return
    const nextId = Number(item.staffId)
    if (!Number.isFinite(nextId) || nextId <= 0) return
    if (selectedStaffId.value !== nextId) {
      nextSnapshotSeq()
      snapshotLoading.value = false
      snapshot.value = null
      snapshotError.value = null
      snapshotErrorCode.value = null
      fromEvaluatorId.value = null
      toQuery.value = ''
      toEvaluatorId.value = null
      toEvaluatorName.value = ''
      formReason.value = ''
      abandonPreviewRequest()
    }
    selectedStaffId.value = nextId
    selectedStaffName.value = item.staffName || ''
    staffQuery.value = selectedStaffName.value
  }

  function handleToSelect(item: StaffSuggestItem | null): void {
    if (!item || item.staffId == null || (item.staffId as unknown) === '') return
    const nextId = Number(item.staffId)
    if (!Number.isFinite(nextId) || nextId <= 0) return
    toEvaluatorId.value = nextId
    toEvaluatorName.value = item.staffName || ''
    toQuery.value = toEvaluatorName.value
    abandonPreviewRequest()
  }

  function selectFromEvaluator(id: number): void {
    if (id == null || (id as unknown) === '') return
    const nextId = Number(id)
    if (!Number.isFinite(nextId) || nextId <= 0) return
    fromEvaluatorId.value = nextId
    abandonPreviewRequest()
  }

  function onFromChanged(): void {
    abandonPreviewRequest()
  }

  function onReasonInputChanged(): void {
    abandonPreviewRequest()
  }

  function discardPreviewAuthority(): void {
    preview.value = null
    previewRequest.value = null
  }

  function abandonPreviewRequest(): void {
    previewSeq += 1
    previewing.value = false
    discardPreviewAuthority()
  }

  function resetSnapshot(): void {
    nextSnapshotSeq()
    snapshotLoading.value = false
    staffQuery.value = ''
    selectedStaffId.value = null
    selectedStaffName.value = ''
    snapshot.value = null
    snapshotError.value = null
    snapshotErrorCode.value = null
    fromEvaluatorId.value = null
    toQuery.value = ''
    toEvaluatorId.value = null
    toEvaluatorName.value = ''
    formReason.value = ''
    abandonPreviewRequest()
  }

  function resetReplaceContext(): void {
    nextSnapshotSeq()
    snapshot.value = null
    snapshotError.value = null
    snapshotErrorCode.value = null
    fromEvaluatorId.value = null
    toQuery.value = ''
    toEvaluatorId.value = null
    toEvaluatorName.value = ''
    formReason.value = ''
    abandonPreviewRequest()
    executeModal.visible = false
    executeModal.confirmed = false
    reviewRequired.value = false
  }

  function resetSnapshotAndReplace(): void {
    nextSnapshotSeq()
    snapshotLoading.value = false
    resetReplaceContext()
  }

  /** 冻结期拒绝切周期（旧 beforePeriodChange :515-519） */
  function beforePeriodChangeGuard(): boolean {
    if (unknownCommand.value || executing.value) return false
    resetSnapshotAndReplace()
    return true
  }

  function onPeriodChangedReset(): void {
    resetSnapshotAndReplace()
  }

  return {
    staffQuery,
    selectedStaffId,
    selectedStaffName,
    snapshotLoading,
    snapshotError,
    snapshotErrorCode,
    snapshot,
    fromEvaluatorId,
    toQuery,
    toEvaluatorId,
    toEvaluatorName,
    formReason,
    preview,
    previewRequest,
    previewing,
    executing,
    reviewRequired,
    unknownCommand,
    executeModal,
    nextSnapshotSeq,
    currentSnapshotSeq,
    nextPreviewSeq,
    isActivePreviewSeq,
    canLookupNow,
    canPreviewButton,
    canExecuteButton,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    previewView,
    missingImpactSummary,
    inputFrozen,
    fetchStaffCandidates,
    fetchToCandidates,
    handleStaffSelect,
    handleToSelect,
    selectFromEvaluator,
    onFromChanged,
    onReasonInputChanged,
    discardPreviewAuthority,
    abandonPreviewRequest,
    resetSnapshot,
    resetReplaceContext,
    resetSnapshotAndReplace,
    beforePeriodChangeGuard,
    onPeriodChangedReset
  }
}

export type EmployeeReplaceState = ReturnType<typeof createEmployeeReplaceState>

export type EmployeeReplaceContext = ReturnType<typeof useEmployeeReplace>

/** 页面组合入口：状态 + 输入联动 + 命令流（旧组件 mixin 面的等价聚合） */
export function useEmployeeReplace(options: UseEmployeeReplaceOptions) {
  const state = createEmployeeReplaceState(options)
  const command = useEmployeeReplaceCommand(state, options)
  return { ...state, ...command }
}
