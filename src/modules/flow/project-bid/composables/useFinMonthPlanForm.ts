/**
 * 自营项目月底资金使用计划申请表单状态与流程动作编排
 * 对照旧前端 FinMonthPlan.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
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
  getFinMonthApi,
  saveFinMonthApi,
  submitFinMonthApi,
  type BuildProjectSelectItem,
  type ProjectBidFlowPayload,
  type ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import {
  FIN_MONTH_RULES,
  formatMonthText,
  buildFinMonthWfTitle,
  validateProjectBidForm
} from '../utils/projectFundsPure'
import { mergeDeclaredValues, toLegacyTimestamp } from '../utils/projectBidPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 自营项目月底资金使用计划申请表模型（旧 FinMonthPlan.vue:246-370 data.form 扁平化） */
export type FinMonthPlanFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyMonth: string
  projectName: string
  projectId: string | number
  proContractPrice: string | number
  proRealPrice: string | number
  meaOutput: string | number
  receivedMoney: string | number
  monthPreValue: string | number
  monthPlanPay: string | number
  deductMoney: string
  overContractPay: string
  lowContractPay: string
  otherReason: string
}

const WAN_AMOUNT_KEYS = [
  'proContractPrice',
  'proRealPrice',
  'meaOutput',
  'receivedMoney',
  'monthPreValue',
  'monthPlanPay'
] as const

const SECTIONS: FlowSectionItem[] = [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请人与申请月度'
  },
  {
    id: 'section-project',
    number: '02',
    title: '项目信息',
    subtitle: '选择项目并填写合同与产值信息'
  },
  {
    id: 'section-funds',
    number: '03',
    title: '资金与产值',
    subtitle: '已收拔款、本月预计产值与计划支出'
  },
  {
    id: 'section-reason',
    number: '04',
    title: '扣款与比例说明',
    subtitle: '扣款金额与超低合同比例付款说明'
  },
  {
    id: 'section-attach',
    number: '05',
    title: '附件区域',
    subtitle: '应包含以前月度已报的资金计划表（工作表）'
  }
]

function createForm(): FinMonthPlanFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyMonth: '',
    projectName: '',
    projectId: '',
    proContractPrice: '',
    proRealPrice: '',
    meaOutput: '',
    receivedMoney: '',
    monthPreValue: '',
    monthPlanPay: '',
    deductMoney: '',
    overContractPay: '',
    lowContractPay: '',
    otherReason: ''
  }
}

export function useFinMonthPlanForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<FinMonthPlanFormModel>(createForm())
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
    buildFinMonthWfTitle(form.applyManName || authStore.userInfo?.userName, form.projectName)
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

  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  async function initForm() {
    Object.assign(form, createForm())
    attachs.value = []
    opinion.value = ''
    switchType.value = 1
    wanPrompt.reset()

    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = String(instId)
      try {
        const detail = await getFinMonthApi({ wfInstId: String(instId) })
        const data = detail || {}
        mergeDeclaredValues(form, data.wfBaseMsg)
        mergeDeclaredValues(form, data)
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        form.applyMonth = formatMonthText(form.applyMonth)
      } catch {
        ElMessage.error('获取月底资金计划详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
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
  }

  function buildPayload(nextStaffId?: string | number | null): ProjectBidFlowPayload {
    const wfTitle = isFormEdit.value ? defaultWfTitle.value : form.wfTitle || defaultWfTitle.value
    const resolvedNextStaffId = nextStaffId ?? form.nextStaffId ?? ''
    const wfBaseMsg: ProjectBidWfBaseMsg = {
      wfId: form.wfId,
      wfTitle,
      importance: form.importance,
      nextStaffId: resolvedNextStaffId
    }
    return {
      wfInstId: form.wfInstId,
      wfId: form.wfId,
      wfTitle,
      importance: form.importance,
      nextStaffId: resolvedNextStaffId,
      applyManName: form.applyManName,
      applyMonth: toLegacyTimestamp(form.applyMonth),
      projectName: form.projectName,
      projectId: form.projectId,
      proContractPrice: form.proContractPrice,
      proRealPrice: form.proRealPrice,
      meaOutput: form.meaOutput,
      receivedMoney: form.receivedMoney,
      monthPreValue: form.monthPreValue,
      monthPlanPay: form.monthPlanPay,
      deductMoney: form.deductMoney,
      overContractPay: form.overContractPay,
      lowContractPay: form.lowContractPay,
      otherReason: form.otherReason,
      attachs: attachs.value,
      wfBaseMsg
    }
  }

  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const result = validateProjectBidForm(FIN_MONTH_RULES, form)
    if (!result.valid) {
      ElMessage.warning(result.message || '信息有误，请检查。')
      return false
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveFinMonthApi(buildPayload())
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
      onSubmit: (staffId) => submitFinMonthApi(buildPayload(staffId ?? null))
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
    opinion,
    switchType,
    sections: SECTIONS,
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
