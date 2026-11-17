/**
 * 项目保函开具申请表单状态与流程动作编排
 * 对照旧前端 LetterOfGuaranteeApply.vue（1382 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 落实：D15 六状态承接、D18 单文件 ≤400 行、接口契约零改动
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getProjectGuaranteeInfoApi,
  saveProjectGuaranteeApi,
  submitProjectGuaranteeApi,
  type BuildProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { printWithFallback } from '@/core/lodop'
import {
  assignFormValues,
  buildDefaultWfTitle,
  formatDateText,
  joinProvinceCity,
  mergeDeclaredValues,
  setFormField,
  todayDateText
} from '../utils/projectBidPure'
import {
  GUARANTEE_PROJECT_GUARD_KEYS,
  buildGuaranteePayload,
  resolveGuaranteeFieldEffects,
  shouldPromptYiAmount,
  validateGuaranteeForm
} from '../utils/bailGuaranteePure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 项目保函开具申请表单模型（旧 LetterOfGuaranteeApply.vue:676-813 data.form 扁平化） */
export type LetterOfGuaranteeFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  projectId: string | number
  projectName: string
  projectAddress: string
  bidDate: string | number
  bidPrice: string | number
  period: string | number
  winningBidder: string
  guaranteeAmountYuan: string | number
  guaranteeType: string
  beneficiaryName: string
  beneficiaryAddress: string
  validityType: string | null
  guaranteeDurationDays: string
  depositRatioPercent: string | number
  handlingFeeRate: string | number
  additionalFeesYuan: string | number
  desiredProcessingDays: string | number
  transferringBankName: string
  amountToBidRatioPercent: string | number
  issuerEntity: string
  validityEndDate: string
  depositAmountYuan: string | number
  handlingFeeYuan: string | number
  totalCostYuan: string | number
  desiredIssuanceDate: string
  requiresTransferIssuance: boolean | ''
  remark: string
}

function createForm(): LetterOfGuaranteeFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    projectId: '',
    projectName: '',
    projectAddress: '',
    bidDate: '',
    bidPrice: '',
    period: '',
    winningBidder: '',
    guaranteeAmountYuan: '',
    guaranteeType: '',
    beneficiaryName: '',
    beneficiaryAddress: '',
    validityType: null,
    guaranteeDurationDays: '',
    depositRatioPercent: '',
    handlingFeeRate: '',
    additionalFeesYuan: '',
    desiredProcessingDays: '',
    transferringBankName: '',
    amountToBidRatioPercent: '',
    issuerEntity: '',
    validityEndDate: '',
    depositAmountYuan: '',
    handlingFeeYuan: '',
    totalCostYuan: '',
    desiredIssuanceDate: '',
    requiresTransferIssuance: false,
    remark: ''
  }
}

const SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与申请人信息' },
  { id: 'section-project', number: '02', title: '项目信息', subtitle: '选择保函开具的相关项目' },
  {
    id: 'section-elements',
    number: '03',
    title: '保函开具要素',
    subtitle: '保函金额、类型、受益人与有效期'
  },
  { id: 'section-fee', number: '04', title: '保函费用', subtitle: '押金、手续费与其他费用' },
  {
    id: 'section-issue',
    number: '05',
    title: '开具要求与备注',
    subtitle: '期望出函日期、工作日与转开要求'
  },
  {
    id: 'section-attach',
    number: '06',
    title: '附件区域',
    subtitle: '招标文件等保函开具资料上传与查看'
  }
]

export function useLetterOfGuaranteeForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<LetterOfGuaranteeFormModel>(createForm())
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

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(
      form.applyManName || authStore.userInfo?.userName,
      form.projectName,
      '项目保函开具申请'
    )
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  watch(
    () => form.guaranteeAmountYuan,
    (val) => {
      if (shouldPromptYiAmount(val)) {
        wanPrompt.checkAmount('guaranteeAmountYuan', val, isFormEdit.value)
      }
    }
  )

  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    Object.assign(form, createForm())
    attachs.value = []
    opinion.value = ''
    switchType.value = 1
    wanPrompt.reset()

    const instId = route.query.wfInstId
    if (instId) {
      form.wfInstId = String(instId)
      try {
        const detail = await getProjectGuaranteeInfoApi({ wfInstId: String(instId) })
        const data = detail || {}
        mergeDeclaredValues(form, data.wfBaseMsg)
        mergeDeclaredValues(form, data.projectGuaranteeApplicationExtend)
        attachs.value = (data.attachList as UploadedFileItem[]) || []
        // 兼容后端 Jackson2Object null -> "" 空串回填
        form.requiresTransferIssuance = Boolean(form.requiresTransferIssuance)
        if (form.validityType === '') form.validityType = null
        form.applyDate = formatDateText(form.applyDate)
        form.validityEndDate = formatDateText(form.validityEndDate)
        form.desiredIssuanceDate = formatDateText(form.desiredIssuanceDate)
      } catch {
        ElMessage.error('获取项目保函开具申请详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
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
    form.projectAddress = joinProvinceCity(project.provinceName, project.cityName)
    form.bidDate = project.bidDate ?? ''
    form.bidPrice = project.bidPrice ?? ''
    form.period = project.period ?? ''
  }

  function buildPayload(): ProjectBidFlowPayload {
    return buildGuaranteePayload(form, attachs.value, resolvedWfTitle.value)
  }

  function mergeFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  function handleFieldChange(key: string, value: unknown) {
    let nextValue = value
    if (GUARANTEE_PROJECT_GUARD_KEYS.includes(key) && !form.projectId) {
      ElMessage.warning('请先选择保函开具的相关项目')
      nextValue = key === 'requiresTransferIssuance' ? false : ''
    }
    setFormField(form, key, nextValue)
    const effect = resolveGuaranteeFieldEffects(key, form)
    if (effect.warning) {
      ElMessage.warning(effect.warning)
    }
    assignFormValues(form, effect.patch)
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveProjectGuaranteeApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: form.wfId,
      validate: () => {
        const result = validateGuaranteeForm(form)
        if (!result.valid) {
          ElMessage.warning(result.message)
          return false
        }
        return true
      },
      onSubmit: (staffId) => {
        if (staffId !== undefined && staffId !== null) {
          form.nextStaffId = staffId
        }
        return submitProjectGuaranteeApi(buildPayload())
      }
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
    defWfTitle,
    resolvedWfTitle,
    showProjectModal,
    openProjectModal,
    handleProjectConfirm,
    mergeFormUpdate,
    handleFieldChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
