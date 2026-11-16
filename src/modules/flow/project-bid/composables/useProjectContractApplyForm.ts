/**
 * 项目合同担保申请表单状态与流程动作编排
 * 对照旧前端 ProjectContractApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:399-639（注意 biddingFile/guaranteeFee/guaranteeType 文本域
 *   误挂 is_positive，旧 validator.js:84-86 语义下须为非负数字才能提交，原样保留）
 * - 万元金额五位数提示 watch：:655-696（5 处）
 * - 六状态量：:724-749；init（guaranteeWay/guaranteeType 字典 + branch 参数）：:768-793
 * - getDetail（扁平回填 + 5 个日期格式化）：:815-839
 * - onProjectOk（项目回填 8 个字段，:849-860）
 * - initformInfo（扁平表单 + wfBaseMsg 四键，剔除 applyMan/applyDate，4 个日期转时间戳）：:923-946
 * - 保存（无校验）/ 提交（先查项目再 validateForm）：:948-1008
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
export interface ProjectContractFormModel {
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

/** 旧 watch 万元提示字段（ProjectContractApply.vue:655-696） */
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

  // 旧 ProjectContractApply.vue:13 打印按钮常显（不在 !isH 模板内），动作栏展示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, form.projectName, '项目合同担保申请')
  )

  // 旧 guaranteeWayName/guaranteeTypeName 声明后从未赋值（只读态展示为空），
  // 新实现只读态改由字典回显标签，载荷仍原样发送空串（接口契约不变）
  const guaranteeWayLabel = computed(() => {
    const matched = guaranteeWayList.value.find(
      (item) => String(item.keyValue) === String(form.guaranteeWay)
    )
    return matched?.valueName ? String(matched.valueName) : ''
  })
  const guaranteeTypeLabel = computed(() => {
    const matched = guaranteeTypeList.value.find(
      (item) => String(item.keyValue) === String(form.guaranteeType)
    )
    return matched?.valueName ? String(matched.valueName) : ''
  })

  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  /** 旧 init:772-778 担保方式/担保类型静态字典值 */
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
    await loadDicts()
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = String(instId)
      try {
        const detail = await getGuarApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data.wfBaseMsg)
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data)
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
    }
  }

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /** 旧 onProjectOk：项目回填 8 个字段（:849-860） */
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

  /** 旧 initformInfo：扁平表单 + wfBaseMsg 四键，剔除 applyMan/applyDate，4 个日期转时间戳（:923-946） */
  function buildPayload(nextStaffId?: string | number | null): ProjectBidFlowPayload {
    const wfTitle = defaultWfTitle.value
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

  /** 旧 onSubmit：先查项目再表单校验（:948-963）；保存不校验（:994-1008） */
  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const result = validateProjectBidForm(
      PROJECT_CONTRACT_RULES,
      form as unknown as Record<string, unknown>
    )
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
