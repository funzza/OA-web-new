/**
 * 项目合同担保申请表单状态与流程动作编排
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  getGuarApi,
  saveGuarApi,
  submitGuarApi,
  type BuildProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import { getDictValuesApi } from '@/api/sys/dict'
import type { UploadedFileItem } from '@/api/file'
import type { ProjectBidDictItem } from '../types'
import { PROJECT_CONTRACT_RULES, validateProjectBidForm } from '../utils/projectFundsPure'
import {
  buildDefaultWfTitle,
  formatDateText,
  joinProvinceCity,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import {
  buildProjectContractPayload,
  createProjectContractForm,
  PROJECT_CONTRACT_SECTIONS,
  PROJECT_CONTRACT_WAN_KEYS,
  type ProjectContractFormModel
} from '../utils/projectContractPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

export type { ProjectContractFormModel }

export function useProjectContractApplyForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const guaranteeWayList = ref<ProjectBidDictItem[]>([])
  const guaranteeTypeList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<ProjectContractFormModel>(createProjectContractForm())
  const wanPrompt = useWanAmountPrompt()

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))
  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(
      form.applyManName || authStore.userInfo?.userName,
      form.projectName,
      '项目合同担保申请'
    )
  )

  watch(
    defaultWfTitle,
    (val) => {
      if (isFormEdit.value || !route.query.wfInstId || !form.wfTitle) {
        form.wfTitle = val
      }
    },
    { immediate: true }
  )

  const guaranteeWayLabel = computed(() => {
    const matched = guaranteeWayList.value.find(
      (item) => String(item.keyValue) === String(form.guaranteeWay)
    )
    return matched?.valueName ? String(matched.valueName) : String(form.guaranteeWayName || '')
  })
  const guaranteeTypeLabel = computed(() => {
    const matched = guaranteeTypeList.value.find(
      (item) => String(item.keyValue) === String(form.guaranteeType)
    )
    return matched?.valueName ? String(matched.valueName) : String(form.guaranteeTypeName || '')
  })

  watch(
    PROJECT_CONTRACT_WAN_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(PROJECT_CONTRACT_WAN_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  async function loadDicts() {
    try {
      const [ways, types] = await Promise.all([
        getDictValuesApi('guaranteeWay'),
        getDictValuesApi('guaranteeType')
      ])
      guaranteeWayList.value = (ways || []) as ProjectBidDictItem[]
      guaranteeTypeList.value = (types || []) as ProjectBidDictItem[]
    } catch {
      guaranteeWayList.value = []
      guaranteeTypeList.value = []
    }
  }

  async function initForm() {
    Object.assign(form, createProjectContractForm())
    attachs.value = []
    opinion.value = ''
    switchType.value = 1
    wanPrompt.reset()

    await loadDicts()
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = String(instId)
      try {
        const detail = await getGuarApi({ wfInstId: String(instId) })
        const data = detail || {}
        mergeDeclaredValues(form, data.wfBaseMsg)
        mergeDeclaredValues(form, data)
        form.guaranteeWay = form.guaranteeWay ? String(form.guaranteeWay) : ''
        form.guaranteeType = form.guaranteeType ? String(form.guaranteeType) : ''
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        form.applyDate = formatDateText(form.applyDate)
        form.openDate = formatDateText(form.openDate)
        form.successfulDate = formatDateText(form.successfulDate)
        form.paymentDate = formatDateText(form.paymentDate)
        form.transferDate = formatDateText(form.transferDate)
      } catch {
        ElMessage.error('获取项目合同担保申请详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
      form.wfTitle = defaultWfTitle.value
    }
  }

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  function handleProjectConfirm(project: BuildProjectSelectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
    form.successfulDate = formatDateText(project.bidDate)
    form.bidWinningPeriod = project.period ?? ''
    form.successfulPrice = project.bidPrice ?? ''
    form.projectAddress = joinProvinceCity(project.provinceName, project.cityName)
    form.openDate = formatDateText(project.bidOpenDate)
  }

  function buildPayload(nextStaffId?: string | number | null): ProjectBidFlowPayload {
    const wfTitle = isFormEdit.value ? defaultWfTitle.value : form.wfTitle || defaultWfTitle.value
    return buildProjectContractPayload(form, attachs.value, wfTitle, nextStaffId)
  }

  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const result = validateProjectBidForm(PROJECT_CONTRACT_RULES, form)
    if (!result.valid) {
      ElMessage.warning(result.message || '信息有误，请检查。')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveGuarApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: checkBeforeSubmit,
      onSubmit: (staffId) => submitGuarApi(buildPayload(staffId ?? null))
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      note: opinion.value
    })

  const handleBackDirect = () => actionController.openBackDirect()
  const handleRecall = () => actionController.recallProcess(route.query.taskId as string)
  const handleCancel = () =>
    actionController.cancelProcess({
      wfInstId: form.wfInstId,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  watch(
    () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    attachs,
    guaranteeWayList,
    guaranteeTypeList,
    guaranteeWayLabel,
    guaranteeTypeLabel,
    opinion,
    switchType,
    sections: PROJECT_CONTRACT_SECTIONS,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    wanPrompt,
    defaultWfTitle,
    showProjectModal,
    openProjectModal,
    handleProjectConfirm,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
