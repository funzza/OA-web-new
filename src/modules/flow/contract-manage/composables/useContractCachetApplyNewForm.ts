/**
 * 合同用章申报审批备案新版（/flow/contractcachetapplynew）表单编排 Composable
 * 承接 8 类在用自营/合作合同审批流程，基于 src/flow/ 流程公共框架。
 *
 * 对照旧前端：ContractCachetApplyNew.vue（1,728 行）
 * 对照后端：PccRecordController.java、StmPccRecordServiceImpl.java、
 *          ProjectContractController.java:240-245、BillOfCostsExcelController.java:202-211
 */

import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import type { BuildProjectItem } from '@/api/project/build'
import { getContractCachetNewInfoApi } from '@/api/flow/contract-manage'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import type {
  ContractAttachFileItem,
  ContractDictOption,
  ContractSignAttachItem,
  ContractStatsSummaryView,
  ProjectBillMaterialRow
} from '../types'
import {
  buildContractCachetNewTitle,
  buildContractStatsSummary,
  deserializeContractSignAttachList,
  getContractStateLabel,
  getYesNoLabel,
  hasNonEmptyValue,
  resolveContractWorkflowMeta
} from '../utils/contractManagePure'
import { resolveEffectiveContractFlowQuery } from '../utils/contractFlowStatePure'
import {
  applyContractCachetNewDetail,
  createInitialContractCachetNewForm,
  getTodayYmd,
  type ContractCachetNewFormState
} from '../components/contract-cachet-new/contractCachetNewFormPure'
import { useContractCachetNewData } from '../components/contract-cachet-new/useContractCachetNewData'
import {
  bindContractCachetNewWatchers,
  useContractCachetNewProgress
} from '../components/contract-cachet-new/useContractCachetNewWatchers'
import { useContractCachetNewActions } from '../components/contract-cachet-new/useContractCachetNewActions'

function readQueryString(val: unknown): string {
  if (Array.isArray(val)) return hasNonEmptyValue(val[0]) ? String(val[0]) : ''
  return hasNonEmptyValue(val) ? String(val) : ''
}

function readOptionalProjectContents(project: BuildProjectItem): string {
  if ('projectContents' in project) {
    const val = Reflect.get(project, 'projectContents')
    return typeof val === 'string' ? val : ''
  }
  return ''
}

export function useContractCachetApplyNewForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const {
    settingEnableStatus,
    rawContractStats,
    showProjectContractStats,
    statsLoading,
    materielList,
    loadContractDicts,
    loadEsignEnableStatus,
    loadProjectContractStats,
    loadProjectMaterialsPreview,
    resetProjectData,
    getOptionsByBigCategory
  } = useContractCachetNewData()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<ContractSignAttachItem[]>([])
  const signedAttachs = ref<ContractAttachFileItem[]>([])
  const showProjectModal = ref(false)
  const showMaterialDialog = ref(false)
  const hasShowProjectPriceTip = ref(false)
  const flowIsFinish = ref<number | string>('')
  const isHydratingDetail = ref(false)

  const form = reactive<ContractCachetNewFormState>(
    createInitialContractCachetNewForm(
      readQueryString(route.query.wfInstId),
      readQueryString(route.query.wfId)
    )
  )

  const effectiveFlowQuery = computed(() =>
    resolveEffectiveContractFlowQuery(route.query, flowIsFinish.value)
  )

  const flowState = useFlowState({
    query: effectiveFlowQuery,
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.recMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })

  const isFormEdit = computed(() => flowState.value.isFormEdit)
  // 旧 ContractCachetApplyNew.vue:16 始终显示打印按钮
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const workflowMeta = computed(() =>
    resolveContractWorkflowMeta({
      wfId: form.wfId || readQueryString(route.query.wfId),
      type: readQueryString(route.query.type),
      isCooperation: readQueryString(route.query.isCooperation)
    })
  )

  const formEyebrow = computed(() =>
    form.entName ? `合同管理 · 合同用章申报 · ${form.entName}` : '合同管理 · 合同用章申报'
  )

  const formTitle = computed(() => {
    const prefix = workflowMeta.value.wfName
    return prefix ? `${prefix} · 合同用章申报审批备案表` : '合同用章申报审批备案表'
  })

  const defaultWfTitle = computed(() =>
    buildContractCachetNewTitle({
      userName: authStore.userInfo?.userName || '',
      isProject: form.isProject,
      projectName: form.projectName,
      typeLabel: workflowMeta.value.typeLabel,
      modeLabel: workflowMeta.value.modeLabel,
      signatory: form.signatory
    })
  )

  const contractTypeOptions = computed<ContractDictOption[]>(() =>
    getOptionsByBigCategory(form.contractBigCategory)
  )

  const showMaterialSelect = computed(
    () => String(form.contractBigCategory) === '2' && String(form.contractCategory) === '1'
  )

  const statsSummary = computed<ContractStatsSummaryView>(() =>
    buildContractStatsSummary(rawContractStats.value, form.projectPrice)
  )

  // 严格防 Jackson2Object null -> ""，仅 finishState == 1 时标记已完结可查签章详情
  const flowIsFinishState = computed(
    () => hasNonEmptyValue(flowIsFinish.value) && Number(flowIsFinish.value) === 1
  )

  // 旧 ContractCachetApplyNew.vue:1002-1004：已归档且当前用户为发起人可查看签章进度
  const canShowSignFlow = computed(() => {
    const currUserId = authStore.userInfo?.userId
    if (!flowState.value.isH || !hasNonEmptyValue(currUserId) || !hasNonEmptyValue(form.recMan)) {
      return false
    }
    return String(currUserId) === String(form.recMan)
  })

  const canShowFlowSignDetail = computed(
    () => canShowSignFlow.value && flowIsFinishState.value && hasNonEmptyValue(form.wfInstId)
  )

  const { resetActionSession, ...actionExports } = useContractCachetNewActions({
    form,
    attachs,
    settingEnableStatus,
    opinion,
    isFormEdit,
    defaultWfTitle,
    showProjectModal,
    showMaterialDialog,
    getTaskId: () => readQueryString(route.query.taskId)
  })

  const { sections, sectionStatus, sectionPendingCounts, filledRequired, totalRequired, saveHint } =
    useContractCachetNewProgress(form, flowState)

  bindContractCachetNewWatchers({
    form,
    attachs,
    isFormEdit,
    isHydratingDetail,
    hasShowProjectPriceTip,
    defaultWfTitle,
    contractTypeOptions,
    showMaterialSelect,
    workflowMeta,
    resetProjectData
  })

  let initSeq = 0
  async function initForm(): Promise<void> {
    const seq = ++initSeq
    isHydratingDetail.value = true
    resetActionSession()

    const instId = readQueryString(route.query.wfInstId)
    const wfId = readQueryString(route.query.wfId)
    Object.assign(form, createInitialContractCachetNewForm(instId, wfId))

    attachs.value = []
    signedAttachs.value = []
    resetProjectData()
    hasShowProjectPriceTip.value = false
    flowIsFinish.value = ''
    opinion.value = ''
    switchType.value = 1

    await Promise.all([loadContractDicts(), loadEsignEnableStatus()])
    if (seq !== initSeq) return

    if (hasNonEmptyValue(instId) && Number(instId) > 0) {
      try {
        const detail = await getContractCachetNewInfoApi(instId)
        if (seq !== initSeq) return
        applyContractCachetNewDetail(form, detail)
        if (
          !hasNonEmptyValue(form.contractCategoryName) &&
          hasNonEmptyValue(form.contractCategory)
        ) {
          const matched = contractTypeOptions.value.find(
            (o) => String(o.keyValue) === String(form.contractCategory)
          )
          if (matched) form.contractCategoryName = matched.valueName
        }
        flowIsFinish.value = detail?.pccRecord?.finishState ?? ''
        attachs.value = deserializeContractSignAttachList(detail?.fileInfos)
        signedAttachs.value = Array.isArray(detail?.onlineSealAttachInfos)
          ? detail.onlineSealAttachInfos
          : []
        if (String(form.isProject) === '1' && hasNonEmptyValue(form.projectId)) {
          void loadProjectContractStats(form.projectId)
          void loadProjectMaterialsPreview(form.projectId)
        }
      } finally {
        await nextTick()
        if (seq === initSeq) isHydratingDetail.value = false
      }
    } else {
      form.wfId = wfId
      form.recDate = getTodayYmd()
      form.recMan = hasNonEmptyValue(authStore.userInfo?.userId)
        ? String(authStore.userInfo?.userId)
        : ''
      form.applyMan = form.recMan
      form.entName = authStore.userInfo?.entName || ''
      form.wfTitle = defaultWfTitle.value
      await nextTick()
      if (seq === initSeq) isHydratingDetail.value = false
    }
  }

  function handleFormUpdate(next: Partial<ContractCachetNewFormState>) {
    Object.assign(form, next)
    if (next.isContractModel !== undefined) {
      form.isContractModelName = getYesNoLabel(next.isContractModel)
      if (String(next.isContractModel) !== '0') form.reason = ''
    }
    if (next.numTentative !== undefined) form.numTentativeName = getYesNoLabel(next.numTentative)
    if (next.contractState !== undefined) {
      form.contractStateName = getContractStateLabel(next.contractState)
    }
  }

  function openProjectModal() {
    if (isFormEdit.value) showProjectModal.value = true
  }

  function handleProjectSelected(project: BuildProjectItem) {
    showProjectModal.value = false
    resetProjectData()
    form.projectId = hasNonEmptyValue(project.projectId) ? String(project.projectId) : ''
    form.contractor = project.contractor ?? ''
    form.projectName = project.projectName ?? ''
    form.projectDesc = readOptionalProjectContents(project)
    form.projectPrice = hasNonEmptyValue(project.bidPrice) ? String(project.bidPrice) : ''
    form.projectPlace = project.provinceName ?? ''
    if (hasNonEmptyValue(project.projectId)) {
      void loadProjectContractStats(project.projectId)
      void loadProjectMaterialsPreview(project.projectId)
    }
  }

  function openMaterialDialog() {
    if (!hasNonEmptyValue(form.projectId)) {
      ElMessage.warning('请先选择关联项目')
      return
    }
    showMaterialDialog.value = true
  }

  function handleMaterialPicked(row: ProjectBillMaterialRow) {
    form.materielName = row.materialName ?? ''
    form.materielUnit = row.unitMaterial ?? ''
    if (hasNonEmptyValue(row.quantityMaterial) && !hasNonEmptyValue(form.materielNum)) {
      form.materielNum = String(row.quantityMaterial)
    }
    showMaterialDialog.value = false
  }

  function handleOpenRelatedFlow(payload: { wfId: number | string; wfInstId: number | string }) {
    void router.push({
      path: '/flow/contractcachetapplynew',
      query: { wfId: String(payload.wfId), wfInstId: String(payload.wfInstId), isH: '1' }
    })
  }

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.type,
      route.query.isCooperation,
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
    attachs,
    signedAttachs,
    settingEnableStatus,
    opinion,
    switchType,
    showProjectModal,
    showMaterialDialog,
    showProjectContractStats,
    statsLoading,
    statsSummary,
    materielList,
    contractTypeOptions,
    showMaterialSelect,
    workflowMeta,
    formEyebrow,
    formTitle,
    defaultWfTitle,
    flowState,
    isFormEdit,
    flowActions,
    flowIsFinishState,
    canShowSignFlow,
    canShowFlowSignDetail,
    sections,
    sectionStatus,
    sectionPendingCounts,
    filledRequired,
    totalRequired,
    saveHint,
    initForm,
    handleFormUpdate,
    openProjectModal,
    handleProjectSelected,
    openMaterialDialog,
    handleMaterialPicked,
    handleOpenRelatedFlow,
    ...actionExports
  }
}
