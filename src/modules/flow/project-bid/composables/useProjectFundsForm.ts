/**
 * 工程项目请款申请表单状态与流程动作编排
 * 对照旧前端 ProjectFundsApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:340-523
 * - 万元金额五位数提示 watch：:537-588（6 处）
 * - 六状态量：:621-646；init（含 attachType 字典）：:663-685
 * - getDetail（wfBaseMsg + projectFunds 双层回填、附件类型反选）：:761-798
 * - onProjectOk（bidDate/contractPeriod 回填）：:808-814
 * - initformInfo（projectFunds 嵌套 + attachs + wfBaseMsg 五键）：:840-864
 * - 保存（无校验）/ 提交（先查项目再 validateForm）：:866-933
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
  getProjectFundsInfoApi,
  saveProjectFundsApi,
  submitProjectFundsApi,
  type BuildProjectSelectItem,
  type ProjectBidFlowPayload,
  type ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import { getDictValuesApi } from '@/api/sys/dict'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import type { ProjectBidDictItem } from '../types'
import {
  buildDefaultWfTitle,
  formatDateText,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import { PROJECT_FUNDS_RULES, validateProjectBidForm } from '../utils/projectFundsPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 工程项目请款申请表单模型（旧 ProjectFundsApply.vue:340-523 data.form 扁平化） */
export interface ProjectFundsFormModel {
  wfInstId: string | number
  wfId: string | number
  wfTitle: string
  importance: string | number
  nextStaffId: string | number
  applyManName: string
  fundManName: string
  applyMan: string | number
  applyDate: string
  projectId: string | number
  projectName: string
  contractPeriod: string | number
  bidDate: string | number
  oldPrice: string | number
  newPrice: string | number
  fundName: string
  rate: string | number
  currPay: string | number
  lastTotalPay: string | number
  manFee: string | number
  totalManFee: string | number
  totalCurrPay: string | number
  feePayMethod: string
  accountName: string
  relaPhone: string
  bankAddr: string
  bankAccount: string
  useDesc: string
}

/** 旧 watch 万元提示字段（ProjectFundsApply.vue:537-588） */
const WAN_AMOUNT_KEYS = [
  'oldPrice',
  'newPrice',
  'currPay',
  'manFee',
  'totalManFee',
  'totalCurrPay'
] as const

const SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与请款人信息' },
  {
    id: 'section-project',
    number: '02',
    title: '项目信息',
    subtitle: '选择项目并填写中标与合同信息'
  },
  {
    id: 'section-payment',
    number: '03',
    title: '合同与本次款项',
    subtitle: '合同价格与本次业主支付款项'
  },
  {
    id: 'section-manfee',
    number: '04',
    title: '累计与管理费',
    subtitle: '累计支付额、公司费率与管理费'
  },
  {
    id: 'section-account',
    number: '05',
    title: '账户与说明',
    subtitle: '项目账户、缴纳方式与款项用途'
  },
  { id: 'section-attach', number: '06', title: '项目附件', subtitle: '按附件类型分组上传与查看' }
]

function createForm(): ProjectFundsFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyManName: '',
    fundManName: '',
    applyMan: '',
    applyDate: '',
    projectId: '',
    projectName: '',
    contractPeriod: '',
    bidDate: '',
    oldPrice: '',
    newPrice: '',
    fundName: '',
    rate: '',
    currPay: '',
    lastTotalPay: '',
    manFee: '',
    totalManFee: '',
    totalCurrPay: '',
    feePayMethod: '',
    accountName: '',
    relaPhone: '',
    bankAddr: '',
    bankAccount: '',
    useDesc: ''
  }
}

export function useProjectFundsForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const attachTypeList = ref<ProjectBidDictItem[]>([])
  const selAttaList = ref<ProjectBidDictItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<ProjectFundsFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()

  /** 旧 init:679 页面标题前缀企业名（userInfo.entName） */
  const entName = computed(() => authStore.userInfo?.entName || '')

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  // 旧 ProjectFundsApply.vue:16 打印按钮为注释状态，动作栏不展示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: false }))

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, form.projectName, '工程项目请款申请')
  )

  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  /** 旧 getDictValByKeyCode('attachType')：附件类型字典（:664-667） */
  async function loadAttachTypes() {
    try {
      const list = await getDictValuesApi('attachType')
      attachTypeList.value = (list || []) as ProjectBidDictItem[]
    } catch {
      attachTypeList.value = []
    }
  }

  /** 旧 getDetail:776-788 按已上传附件的 attachType 反选附件类型分组 */
  function rebuildSelectedAttachTypes() {
    const usedKeys = new Set(
      attachs.value.map((item) => String((item as { attachType?: unknown }).attachType))
    )
    selAttaList.value = attachTypeList.value.filter((type) => usedKeys.has(String(type.keyValue)))
  }

  async function initForm() {
    await loadAttachTypes()
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = String(instId)
      try {
        const detail = await getProjectFundsInfoApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data.wfBaseMsg)
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data.projectFunds)
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        rebuildSelectedAttachTypes()
        form.applyDate = formatDateText(form.applyDate)
      } catch {
        ElMessage.error('获取工程项目请款申请详情失败')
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

  /** 旧 onProjectOk：回填 projectId/projectName/bidDate/contractPeriod（:808-814） */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
    form.bidDate = project.bidDate ?? ''
    form.contractPeriod = project.contractPeriod ?? ''
  }

  /** 旧 initformInfo：projectFunds 嵌套体 + 顶层 attachs + wfBaseMsg 五键（:840-864） */
  function buildPayload(nextStaffId?: string | number | null): ProjectBidFlowPayload {
    const wfTitle = defaultWfTitle.value
    const resolvedNextStaffId = nextStaffId ?? form.nextStaffId ?? ''
    const wfBaseMsg: ProjectBidWfBaseMsg = {
      wfId: form.wfId,
      wfTitle,
      importance: form.importance,
      nextStaffId: resolvedNextStaffId,
      wfInstId: form.wfInstId
    }
    return {
      projectFunds: {
        wfInstId: form.wfInstId,
        wfId: form.wfId,
        wfTitle,
        importance: form.importance,
        nextStaffId: resolvedNextStaffId,
        applyManName: form.applyManName,
        fundManName: form.fundManName,
        projectId: form.projectId,
        projectName: form.projectName,
        contractPeriod: form.contractPeriod,
        bidDate: form.bidDate,
        oldPrice: form.oldPrice,
        newPrice: form.newPrice,
        fundName: form.fundName,
        rate: form.rate,
        currPay: form.currPay,
        lastTotalPay: form.lastTotalPay,
        manFee: form.manFee,
        totalManFee: form.totalManFee,
        totalCurrPay: form.totalCurrPay,
        feePayMethod: form.feePayMethod,
        accountName: form.accountName,
        relaPhone: form.relaPhone,
        bankAddr: form.bankAddr,
        bankAccount: form.bankAccount,
        useDesc: form.useDesc,
        attachs: attachs.value
      },
      attachs: attachs.value,
      wfBaseMsg
    }
  }

  /** 旧 onSubmit：先查项目再表单校验（:866-879）；保存不校验（:908-921 已注释） */
  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目')
      return false
    }
    const result = validateProjectBidForm(
      PROJECT_FUNDS_RULES,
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
        const newInstId = await saveProjectFundsApi(buildPayload())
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
      onSubmit: (staffId) => submitProjectFundsApi(buildPayload(staffId ?? null))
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
    attachTypeList,
    selAttaList,
    opinion,
    switchType,
    entName,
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
