/**
 * 合同变更流程表单状态与流程动作编排（任务卡 T-0099）
 * 对照旧前端：AlterationOfContract.vue（1,013 行）
 * 后端对照：ProjectContractChangeController.java、ProjectContractChangeServiceImpl.java、
 * PccRecordController.java（getAllContract / getContractFile / getSignedFile）与 BackupServiceImpl.java
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getContractChangeInfoApi,
  getContractOriginalFilesApi,
  getContractSignedFilesApi,
  getEsignEnableStatusApi
} from '@/api/flow/contract-manage'
import type { BuildProjectItem } from '@/api/project/build'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import type { FlowSectionPendingMap, FlowSectionStatusMap } from '@/flow/types'
import type {
  ContractAttachFileItem,
  ContractChangeOptionItem,
  ContractSignAttachItem
} from '../types'
import { resolveEffectiveContractFlowQuery } from '../utils/contractFlowStatePure'
import {
  buildContractChangeTitle,
  deserializeContractSignAttachList,
  getChangeCategoryLabel,
  hasNonEmptyValue,
  parseSafeNumber,
  stripAllWhitespace
} from '../utils/contractManagePure'
import {
  applyContractChangeDetail,
  createInitialAlterationForm,
  createInitialPersistedAmountFlags,
  markPersistedAmountFlagsFromDetail,
  normalizeAlterationNumeric,
  type AlterationOfContractFormData,
  type PersistedAmountFlags
} from '../components/contract-alteration/alterationFormHelpers'
import {
  CONTRACT_ALTERATION_SECTIONS,
  countAlterationBasePending,
  countAlterationDetailPending,
  countAlterationDetailTotal
} from '../components/contract-alteration/alterationFieldSchema'
import {
  readAlterationQueryString,
  useAlterationFlowActions
} from '../components/contract-alteration/useAlterationFlowActions'

export {
  PERSISTED_AMOUNT_CLEAR_BLOCK_MESSAGE,
  applyContractChangeDetail,
  buildContractAlterationPayload,
  createInitialAlterationForm,
  createInitialPersistedAmountFlags,
  markPersistedAmountFlagsFromDetail,
  markPersistedAmountFlagsFromPayload,
  validateContractAlterationForSave,
  validateContractAlterationForSubmit,
  type AlterationOfContractFormData,
  type PersistedAmountFlags
} from '../components/contract-alteration/alterationFormHelpers'
export {
  CONTRACT_ALTERATION_INSTRUCTIONS,
  STAFF_CONTRACT_SIGN_APPLY_WF_ID,
  buildAlterationBaseFields,
  buildAlterationDetailFields,
  resolveRelatedSignFlowPath
} from '../components/contract-alteration/alterationFieldSchema'

export function useAlterationOfContractForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const settingEnableStatus = ref(false)
  const showProjectModal = ref(false)
  const showContractModal = ref(false)
  const flowFinishState = ref<number | string>('')
  const attachs = ref<ContractSignAttachItem[]>([])
  const originalContractFileList = ref<ContractAttachFileItem[]>([])
  const signedFileList = ref<ContractAttachFileItem[]>([])

  const form = reactive<AlterationOfContractFormData>(
    createInitialAlterationForm(
      readAlterationQueryString(route.query.wfInstId),
      readAlterationQueryString(route.query.wfId)
    )
  )
  const persistedAmountFlags = reactive<PersistedAmountFlags>(createInitialPersistedAmountFlags())

  let initSeq = 0
  let contractFilesSeq = 0
  const isHydratingDetail = ref(false)

  // 合并归档裸链接与后端 finishState 终态判定，强制锁定只读态（不误伤正常草稿与待办审批）
  const effectiveFlowQuery = computed(() =>
    resolveEffectiveContractFlowQuery(route.query, flowFinishState.value)
  )

  const flowState = useFlowState({
    query: effectiveFlowQuery,
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const canShowSignFlow = computed(
    () =>
      flowState.value.isH &&
      (flowState.value.isAdmin ||
        (hasNonEmptyValue(authStore.userInfo?.userId) &&
          String(authStore.userInfo?.userId) === String(form.applyMan)))
  )

  const defaultWfTitle = computed(() =>
    buildContractChangeTitle({
      applyManName: form.applyManName,
      projectName: form.projectName,
      changeCategory: form.changeCategory
    })
  )

  const {
    actionController,
    formSessionKey,
    resetActionSession,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleAcknowledge,
    handleBackDirect,
    handleBackDirectSuccess,
    handleConfirmDealMan,
    handleCancelDealMan,
    handleSelDealManVisibleChange,
    handleBackDialogVisibleChange,
    handleRelaProcDialogVisibleChange,
    handleRecall,
    handleCancel,
    handlePrint,
    handleOpenRelatedFlow
  } = useAlterationFlowActions({
    route,
    router,
    form,
    persistedAmountFlags,
    attachs,
    opinion,
    settingEnableStatus,
    defaultWfTitle,
    showProjectModal,
    showContractModal
  })

  const sections = CONTRACT_ALTERATION_SECTIONS
  const basePendingCount = computed(() => countAlterationBasePending(form))
  const detailPendingCount = computed(() => countAlterationDetailPending(form))
  const totalRequired = computed(() => 3 + countAlterationDetailTotal(form.changeCategory))
  const filledRequired = computed(() =>
    Math.max(0, totalRequired.value - basePendingCount.value - detailPendingCount.value)
  )
  const sectionPendingCounts = computed<FlowSectionPendingMap>(() => ({
    'section-base': basePendingCount.value,
    'section-detail': detailPendingCount.value,
    'section-original-files': 0,
    'section-attach': 0
  }))

  const sectionStatus = computed<FlowSectionStatusMap>(() => ({
    'section-base': basePendingCount.value === 0 ? 'done' : 'todo',
    'section-detail': detailPendingCount.value === 0 ? 'done' : 'todo',
    'section-original-files': 'optional',
    'section-attach': 'optional'
  }))

  const saveHint = computed(() => {
    if (!isFormEdit.value) return '当前处于审批或只读查看状态。'
    const totalPending = basePendingCount.value + detailPendingCount.value
    return totalPending > 0
      ? `还有 ${totalPending} 项必填内容待补充，完善后即可提交审批。`
      : '必填项已全部就绪，可保存草稿或正式提交。'
  })

  async function loadContractFiles(contractId: number | string): Promise<void> {
    const seq = ++contractFilesSeq
    if (!hasNonEmptyValue(contractId)) {
      originalContractFileList.value = []
      signedFileList.value = []
      return
    }
    const [origRes, signedRes] = await Promise.allSettled([
      getContractOriginalFilesApi(contractId),
      getContractSignedFilesApi(contractId)
    ])
    if (seq !== contractFilesSeq) return
    originalContractFileList.value =
      origRes.status === 'fulfilled' && Array.isArray(origRes.value) ? origRes.value : []
    signedFileList.value =
      signedRes.status === 'fulfilled' && Array.isArray(signedRes.value) ? signedRes.value : []
  }

  async function loadSignEnableStatus(): Promise<void> {
    try {
      const enabled = await getEsignEnableStatusApi()
      settingEnableStatus.value = Boolean(enabled)
    } catch {
      settingEnableStatus.value = false
    }
  }

  async function initForm(): Promise<void> {
    const seq = ++initSeq
    contractFilesSeq += 1
    flowFinishState.value = ''
    Object.assign(persistedAmountFlags, createInitialPersistedAmountFlags())
    resetActionSession()
    isHydratingDetail.value = true
    try {
      const instId = readAlterationQueryString(route.query.wfInstId)
      const wfId = readAlterationQueryString(route.query.wfId)

      Object.assign(form, createInitialAlterationForm(instId, wfId))
      attachs.value = []
      originalContractFileList.value = []
      signedFileList.value = []
      opinion.value = ''
      switchType.value = 1

      void loadSignEnableStatus()

      const numericInstId = parseSafeNumber(instId)
      if (numericInstId !== null && numericInstId > 0) {
        const detail = await getContractChangeInfoApi(instId)
        if (seq !== initSeq) return
        flowFinishState.value = detail.contractChangeExtend?.finishState ?? ''
        applyContractChangeDetail(form, detail)
        markPersistedAmountFlagsFromDetail(persistedAmountFlags, detail)
        attachs.value = deserializeContractSignAttachList(detail.attaches)
        if (hasNonEmptyValue(form.contractId)) {
          await loadContractFiles(form.contractId)
        }
      } else {
        form.wfId = wfId
        form.applyMan = authStore.userInfo?.userId ?? ''
        form.applyManName = authStore.userInfo?.userName ?? ''
      }
    } finally {
      await nextTick()
      if (seq === initSeq) {
        isHydratingDetail.value = false
      }
    }
  }

  function openProjectModal(): void {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectSelected(project: BuildProjectItem): void {
    showProjectModal.value = false
    const changedProject = String(form.projectId) !== String(project.projectId)
    form.projectId = project.projectId
    form.projectName = project.projectName
    if (changedProject) {
      // 切换项目后同步递增附件请求序号，确保上一项目合同在途附件响应被丢弃
      contractFilesSeq += 1
      form.contractId = ''
      form.contractName = ''
      form.originalContractAmount = ''
      originalContractFileList.value = []
      signedFileList.value = []
    }
  }

  function openContractModal(): void {
    if (!isFormEdit.value) return
    if (!hasNonEmptyValue(form.projectId)) {
      ElMessage.warning('请先选择相关项目')
      return
    }
    showContractModal.value = true
  }

  function handleContractSelected(contract: ContractChangeOptionItem): void {
    showContractModal.value = false
    contractFilesSeq += 1
    form.contractId = contract.contractId
    form.contractName = contract.contractName
    form.originalContractAmount = normalizeAlterationNumeric(contract.contractPrice)
    originalContractFileList.value = []
    signedFileList.value = []
    void loadContractFiles(contract.contractId)
  }

  function resetAttachCorporateSeals(): void {
    if (attachs.value.some((item) => item.corporateSeal === true)) {
      attachs.value = attachs.value.map((item) =>
        item.corporateSeal ? { ...item, corporateSeal: false } : item
      )
    }
  }

  function handleSignatoryBlurOrInput(val: string): void {
    const cleaned = stripAllWhitespace(val)
    form.signatory = cleaned
    if (!cleaned) {
      resetAttachCorporateSeals()
    }
  }

  // 编辑态切换变更类别时清空非当前类别专属金额字段，防止残留金额污染原合同 change_price
  watch(
    () => form.changeCategory,
    (val, oldVal) => {
      if (isHydratingDetail.value || !isFormEdit.value || String(val) === String(oldVal)) return
      const next = String(val ?? '').trim()
      form.changeCategoryName = getChangeCategoryLabel(next)
      if (next !== '1') {
        form.revisedContractAmount = ''
      }
      if (next !== '3') {
        form.paidAmount = ''
        form.receivedInvoiceAmount = ''
        form.settlementAmount = ''
      }
    }
  )

  // 编辑态清空签约方（个人签约）时同步复位附件对方法人章标记
  watch(
    () => form.signatory,
    (val) => {
      if (isHydratingDetail.value || !isFormEdit.value) return
      if (!stripAllWhitespace(val)) {
        resetAttachCorporateSeals()
      }
    }
  )

  watch(
    () => [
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

  return {
    form,
    persistedAmountFlags,
    attachs,
    originalContractFileList,
    signedFileList,
    opinion,
    switchType,
    settingEnableStatus,
    showProjectModal,
    showContractModal,
    formSessionKey,
    flowFinishState,
    sections,
    sectionStatus,
    sectionPendingCounts,
    filledRequired,
    totalRequired,
    basePendingCount,
    detailPendingCount,
    saveHint,
    defaultWfTitle,
    flowState,
    isFormEdit,
    flowActions,
    canShowSignFlow,
    actionController,
    initForm,
    openProjectModal,
    handleProjectSelected,
    openContractModal,
    handleContractSelected,
    handleSignatoryBlurOrInput,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleAcknowledge,
    handleBackDirect,
    handleBackDirectSuccess,
    handleConfirmDealMan,
    handleCancelDealMan,
    handleSelDealManVisibleChange,
    handleBackDialogVisibleChange,
    handleRelaProcDialogVisibleChange,
    handleRecall,
    handleCancel,
    handlePrint,
    handleOpenRelatedFlow
  }
}
