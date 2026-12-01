/**
 * 劳务分包合同流程（/flow/LaborSubcontract）主表单编排 Composable（任务卡 T-0100）
 * 对照旧前端：D:\hf-project\oa\frontend\src\views\flow\form\contract_generate\LaborSubcontract.vue
 * 对照后端：LaborSubcontractController.java、ContractLaborsubServiceImpl.java、ContractGenerateController.java
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getLaborSubcontractInfoApi } from '@/api/flow/contract-manage'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import type { BuildProjectItem } from '@/api/project/build'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowState } from '@/flow/composables/useFlowState'
import type { FlowSectionItem, FlowState } from '@/flow/types'
import { useAuthStore } from '@/stores/auth'
import {
  LABOR_SUBCONTRACT_SECTIONS,
  type LaborSubcontractFieldErrors
} from '../components/labor-subcontract'
import type { ContractAttachFileItem } from '../types'
import { resolveEffectiveContractFlowQuery } from '../utils/contractFlowStatePure'
import { hasNonEmptyValue } from '../utils/contractManagePure'
import {
  buildLaborSubcontractTitle,
  calculatePerformanceBondAmount,
  classifyRouteWfInstId,
  convertAmountToChinese,
  createInitialLaborSubcontractForm,
  isValidLaborSubcontractDetail,
  mapInfoToLaborSubcontractForm,
  type RouteWfInstIdState
} from '../utils/laborSubcontractPure'
import { readLaborQueryString, useLaborSubcontractActions } from './useLaborSubcontractActions'
import {
  applyLaborFormPatch,
  computeLaborSectionProgress,
  safeTrim
} from './useLaborSubcontractPatch'

export type LaborDetailLoadState = 'new' | 'loading' | 'ready' | 'error'

function getTodayYmd(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function hasNonEmptyRawQueryParam(raw: unknown): boolean {
  if (Array.isArray(raw)) {
    return raw.some((item) => typeof item === 'string' && item.trim() !== '')
  }
  return typeof raw === 'string' && raw.trim() !== ''
}

export function useLaborSubcontractForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const showProjectModal = ref(false)
  const selectedProjectId = ref('')
  const flowFinishState = ref<number | string>('')
  const fieldErrors = ref<LaborSubcontractFieldErrors>({})
  const isHydratingDetail = ref(false)
  const confirmedInstId = ref('')

  // 直接检查原始 route.query.wfInstId（严禁拍平），拦截显式空/无值/纯空白/重复及损坏待办入口
  function resolveRouteWfInstState(): RouteWfInstIdState {
    const query = route.query
    const rawInstId = query.wfInstId
    if (Object.prototype.hasOwnProperty.call(query, 'wfInstId')) {
      if (rawInstId === undefined) return { kind: 'invalid', normalizedId: '' }
      return classifyRouteWfInstId(rawInstId)
    }
    if (hasNonEmptyRawQueryParam(query.procInstId) || hasNonEmptyRawQueryParam(query.taskId)) {
      return { kind: 'invalid', normalizedId: '' }
    }
    return { kind: 'absent', normalizedId: '' }
  }

  const routeInstState = computed<RouteWfInstIdState>(() => resolveRouteWfInstState())
  const hasExplicitRouteInst = computed(() => routeInstState.value.kind !== 'absent')
  const detailLoadState = ref<LaborDetailLoadState>(
    routeInstState.value.kind === 'absent'
      ? 'new'
      : routeInstState.value.kind === 'valid'
        ? 'loading'
        : 'error'
  )
  const isDetailConfirmed = computed(
    () =>
      !hasExplicitRouteInst.value ||
      (routeInstState.value.kind === 'valid' &&
        detailLoadState.value === 'ready' &&
        confirmedInstId.value !== '' &&
        confirmedInstId.value === routeInstState.value.normalizedId)
  )

  const form = reactive<LaborSubcontractFormState>(createInitialLaborSubcontractForm())

  let initSeq = 0
  let isUnmounted = false

  // 裸 ?wfInstId= 归档链接或后端非 0 终态均强制锁定只读态（防御 finishState 为 "" / '0'）
  const effectiveFlowQuery = computed(() =>
    resolveEffectiveContractFlowQuery(route.query, flowFinishState.value)
  )

  const rawFlowState = useFlowState({
    query: effectiveFlowQuery,
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  // 已有单据详情未确认（loading/error）时覆写完整状态机，同步阻断管理员 cancelBranch4 撤销越权
  const flowState = computed<FlowState>(() => {
    if (!isDetailConfirmed.value) {
      return {
        isAdmin: rawFlowState.value.isAdmin,
        isH: true,
        isFormEdit: false,
        isRecall: false,
        isOprate: false,
        isCancel: false,
        statusBadgeText: detailLoadState.value === 'error' ? '加载失败' : '加载中',
        showOpinionBox: false
      }
    }
    return rawFlowState.value
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const flowActions = computed(() =>
    resolveFlowActions(flowState.value, { canPrint: detailLoadState.value !== 'error' })
  )

  const defaultWfTitle = computed(() => buildLaborSubcontractTitle(form))
  const zdhtzjCn = computed(() => convertAmountToChinese(form.zdhtzj))
  const lybzjAmount = computed(() => calculatePerformanceBondAmount(form.zdhtzj, form.lybzjzhtzjbl))

  const { resetActionSession, disposeActionSession, ...actionExports } = useLaborSubcontractActions(
    {
      route,
      router,
      form,
      opinion,
      fieldErrors,
      showProjectModal,
      isDetailConfirmed
    }
  )

  const sections: FlowSectionItem[] = [...LABOR_SUBCONTRACT_SECTIONS]
  const sectionProgress = computed(() => computeLaborSectionProgress(form))
  const sectionStatus = computed(() => sectionProgress.value.status)
  const sectionPendingCounts = computed(() => sectionProgress.value.pendingCounts)
  const filledRequired = computed(() => sectionProgress.value.filledRequired)
  const totalRequired = computed(() => sectionProgress.value.totalRequired)

  const saveHint = computed(() => {
    if (detailLoadState.value === 'loading') return '正在加载合同详情，请稍候...'
    if (detailLoadState.value === 'error') {
      return '合同详情加载失败，已锁定写入与审批操作，请刷新重试。'
    }
    if (!isFormEdit.value) return '当前处于审批或只读查看状态，可随时打印或导出合同 Word。'
    return sectionProgress.value.totalPending > 0
      ? `还有 ${sectionProgress.value.totalPending} 项必填合同条款待补充，可先保存草稿或完善后提交。`
      : '必填合同条款已全部就绪，可保存草稿、导出合同 Word 或正式提交。'
  })

  function clearFieldErrors(keys: ReadonlyArray<keyof LaborSubcontractFormState>): void {
    const current = fieldErrors.value
    if (Object.keys(current).length === 0) return
    let changed = false
    const next: LaborSubcontractFieldErrors = { ...current }
    for (const key of keys) {
      if (key in next) {
        delete next[key]
        changed = true
      }
    }
    if (changed) {
      fieldErrors.value = next
    }
  }

  async function initForm(): Promise<void> {
    if (isUnmounted) return
    const seq = ++initSeq
    const instState = resolveRouteWfInstState()
    const wfId = readLaborQueryString(route.query.wfId).trim()
    isHydratingDetail.value = true
    confirmedInstId.value = ''
    detailLoadState.value =
      instState.kind === 'absent' ? 'new' : instState.kind === 'valid' ? 'loading' : 'error'
    flowFinishState.value = ''
    fieldErrors.value = {}
    selectedProjectId.value = ''
    resetActionSession()

    try {
      Object.assign(form, createInitialLaborSubcontractForm())
      form.wfInstId = instState.kind === 'valid' ? instState.normalizedId : ''
      form.wfId = wfId
      opinion.value = ''
      switchType.value = 1

      if (instState.kind === 'invalid') {
        confirmedInstId.value = ''
        detailLoadState.value = 'error'
        return
      }

      if (instState.kind === 'valid') {
        const instId = instState.normalizedId
        const detail = await getLaborSubcontractInfoApi(instId)
        if (seq !== initSeq || isUnmounted) return
        if (!isValidLaborSubcontractDetail(detail, instId)) {
          confirmedInstId.value = ''
          detailLoadState.value = 'error'
          return
        }
        const hydrated = mapInfoToLaborSubcontractForm(detail, { routeWfInstId: instId })
        hydrated.wfInstId = instId
        if (!hasNonEmptyValue(hydrated.wfId)) hydrated.wfId = wfId
        Object.assign(form, hydrated)
        const ext = detail.laborSubcontractExtend
        flowFinishState.value = ext && typeof ext === 'object' ? (ext.finishState ?? '') : ''
        confirmedInstId.value = instId
        detailLoadState.value = 'ready'
      } else {
        form.wfId = wfId
        form.applyDate = getTodayYmd()
        form.applyMan = hasNonEmptyValue(authStore.userInfo?.userId)
          ? String(authStore.userInfo?.userId)
          : ''
        form.applyManName = authStore.userInfo?.userName ?? ''
        form.orgName = authStore.userInfo?.orgName ?? ''
        form.wfTitle = buildLaborSubcontractTitle(form)
        detailLoadState.value = 'new'
      }
    } catch {
      if (seq === initSeq && !isUnmounted && instState.kind === 'valid') {
        confirmedInstId.value = ''
        detailLoadState.value = 'error'
      }
    } finally {
      await nextTick()
      if (seq === initSeq && !isUnmounted) {
        isHydratingDetail.value = false
      }
    }
  }

  function handleFormUpdate(
    patch: Partial<LaborSubcontractFormState>,
    boundSession?: number
  ): void {
    if (boundSession !== undefined && boundSession !== actionExports.formSessionKey.value) return
    const changedKeys = applyLaborFormPatch(form, patch)
    if (changedKeys.length > 0) clearFieldErrors(changedKeys)
  }

  function handleAttachesUpdate(list: ContractAttachFileItem[], boundSession: number): void {
    if (boundSession !== actionExports.formSessionKey.value) return
    form.attaches = list
  }

  function openProjectModal(boundSession?: number): void {
    if (boundSession !== undefined && boundSession !== actionExports.formSessionKey.value) return
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectModalVisibleChange(val: boolean, boundSession: number): void {
    if (boundSession !== actionExports.formSessionKey.value) return
    showProjectModal.value = val && isFormEdit.value
  }

  function handleProjectModalCancel(boundSession: number): void {
    if (boundSession !== actionExports.formSessionKey.value) return
    showProjectModal.value = false
  }

  function handleProjectSelected(project: BuildProjectItem, boundSession: number): void {
    if (boundSession !== actionExports.formSessionKey.value || !isFormEdit.value) return
    showProjectModal.value = false
    selectedProjectId.value = hasNonEmptyValue(project.projectId) ? String(project.projectId) : ''
    const name = safeTrim(project.projectName)
    const location = [safeTrim(project.provinceName), safeTrim(project.cityName)]
      .filter(Boolean)
      .join('')
    const updatedKeys: Array<keyof LaborSubcontractFormState> = []
    const fillIfEmpty = (key: 'gcmc' | 'xmmc' | 'gcdd' | 'xmdd', val: string) => {
      if (!safeTrim(form[key])) {
        form[key] = val
        updatedKeys.push(key)
      }
    }
    if (name) {
      form.xmqc = name
      updatedKeys.push('xmqc')
      fillIfEmpty('gcmc', name)
      fillIfEmpty('xmmc', name)
    }
    if (location) {
      fillIfEmpty('gcdd', location)
      fillIfEmpty('xmdd', location)
    }
    clearFieldErrors(updatedKeys)
  }

  watch(
    () => [
      Object.prototype.hasOwnProperty.call(route.query, 'wfInstId'),
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.tacheCode,
      route.query.procInstId,
      route.query.userId
    ],
    () => {
      initForm().catch(() => {})
    }
  )

  onMounted(() => {
    initForm().catch(() => {})
  })

  onBeforeUnmount(() => {
    isUnmounted = true
    initSeq += 1
    disposeActionSession()
  })

  return {
    form,
    opinion,
    switchType,
    showProjectModal,
    selectedProjectId,
    flowFinishState,
    detailLoadState,
    isDetailConfirmed,
    fieldErrors,
    sections,
    sectionStatus,
    sectionPendingCounts,
    filledRequired,
    totalRequired,
    saveHint,
    defaultWfTitle,
    zdhtzjCn,
    lybzjAmount,
    flowState,
    isFormEdit,
    flowActions,
    initForm,
    handleFormUpdate,
    handleAttachesUpdate,
    openProjectModal,
    handleProjectModalVisibleChange,
    handleProjectModalCancel,
    handleProjectSelected,
    ...actionExports
  }
}
