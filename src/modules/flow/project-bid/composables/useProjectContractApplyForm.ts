/**
 * 项目合同担保申请表单状态与流程动作编排
 * 对照旧前端 ProjectContractApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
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
  type ProjectBidFlowPayload,
  type ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import { getDictValuesApi } from '@/api/sys/dict'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import type { ProjectBidDictItem } from '../types'
import { PROJECT_CONTRACT_RULES, validateProjectBidForm } from '../utils/projectFundsPure'
import {
  buildDefaultWfTitle,
  formatDateText,
  joinProvinceCity,
  mergeDeclaredValues,
  todayDateText,
  toLegacyTimestamp
} from '../utils/projectBidPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 项目合同担保申请表单模型（旧 ProjectContractApply.vue:399-639 data.form 扁平化） */
export type ProjectContractFormModel = {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  projectName: string
  projectAddress: string
  guaranteeWay: string | number
  guaranteeWayName: string
  projectId: string | number
  guaranteeTypeName: string
  guaranteeType: string | number
  openDate: string
  insuranceGuarantee: string
  tenderBondPaid: string | number
  tenderSecurityPayer: string
  successfulBiddert: string
  successfulDate: string
  transferDate: string
  paymentDate: string
  successfulPrice: string | number
  bidWinningPeriod: string | number
  biddingFile: string
  guaranteeMoney: string | number
  guaranteePeriod: string
  guaranteeFee: string
  guaranteePayer: string
  pidAmount: string | number
  inName: string
  inAccount: string
  inBank: string
  outName: string
  outAccount: string
  outBank: string
  outMoney: string | number
}

const WAN_AMOUNT_KEYS = [
  'guaranteeMoney',
  'successfulPrice',
  'pidAmount',
  'outMoney',
  'tenderBondPaid'
] as const

const SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与申请人信息' },
  {
    id: 'section-project',
    number: '02',
    title: '项目与中标信息',
    subtitle: '选择项目并填写开标与中标信息'
  },
  {
    id: 'section-guarantee',
    number: '03',
    title: '投保与担保信息',
    subtitle: '担保方式、金额、期限与费用明细'
  },
  {
    id: 'section-out-account',
    number: '04',
    title: '转出账户信息',
    subtitle: '转出账号与转款信息'
  },
  {
    id: 'section-in-account',
    number: '05',
    title: '转入账户信息',
    subtitle: '转入账号与开户行信息'
  },
  { id: 'section-attach', number: '06', title: '附件区域', subtitle: '相关担保材料上传与查看' }
]

function createForm(): ProjectContractFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    projectName: '',
    projectAddress: '',
    guaranteeWay: '',
    guaranteeWayName: '',
    projectId: '',
    guaranteeTypeName: '',
    guaranteeType: '',
    openDate: '',
    insuranceGuarantee: '',
    tenderBondPaid: '',
    tenderSecurityPayer: '',
    successfulBiddert: '',
    successfulDate: '',
    transferDate: '',
    paymentDate: '',
    successfulPrice: '',
    bidWinningPeriod: '',
    biddingFile: '',
    guaranteeMoney: '',
    guaranteePeriod: '',
    guaranteeFee: '',
    guaranteePayer: '',
    pidAmount: '',
    inName: '',
    inAccount: '',
    inBank: '',
    outName: '',
    outAccount: '',
    outBank: '',
    outMoney: ''
  }
}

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
  const form = reactive<ProjectContractFormModel>(createForm())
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
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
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
    Object.assign(form, createForm())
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
      projectName: form.projectName,
      projectAddress: form.projectAddress,
      guaranteeWay: form.guaranteeWay,
      guaranteeWayName: form.guaranteeWayName,
      projectId: form.projectId,
      guaranteeTypeName: form.guaranteeTypeName,
      guaranteeType: form.guaranteeType,
      openDate: toLegacyTimestamp(form.openDate),
      insuranceGuarantee: form.insuranceGuarantee,
      tenderBondPaid: form.tenderBondPaid,
      tenderSecurityPayer: form.tenderSecurityPayer,
      successfulBiddert: form.successfulBiddert,
      successfulDate: toLegacyTimestamp(form.successfulDate),
      transferDate: toLegacyTimestamp(form.transferDate),
      paymentDate: toLegacyTimestamp(form.paymentDate),
      successfulPrice: form.successfulPrice,
      bidWinningPeriod: form.bidWinningPeriod,
      biddingFile: form.biddingFile,
      guaranteeMoney: form.guaranteeMoney,
      guaranteePeriod: form.guaranteePeriod,
      guaranteeFee: form.guaranteeFee,
      guaranteePayer: form.guaranteePayer,
      pidAmount: form.pidAmount,
      inName: form.inName,
      inAccount: form.inAccount,
      inBank: form.inBank,
      outName: form.outName,
      outAccount: form.outAccount,
      outBank: form.outBank,
      outMoney: form.outMoney,
      attachs: attachs.value,
      wfBaseMsg
    }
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
