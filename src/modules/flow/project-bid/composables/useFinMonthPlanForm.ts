/**
 * 自营项目月底资金使用计划申请表单状态与流程动作编排
 * 对照旧前端 FinMonthPlan.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:246-370（注意 overContractPay/lowContractPay/otherReason
 *   三个文本域误挂 is_positive，旧 validator.js:84-86 语义下须为非负数字才能提交，原样保留）
 * - 万元金额五位数提示 watch：:386-439（6 处）
 * - 六状态量：:467-492；init（branch 仅读取未使用）：:511-526
 * - getDetail（扁平回填 + applyMonth 格式化 yyyy-MM）：:548-568
 * - initformInfo（扁平表单 + wfBaseMsg 四键，剔除 applyMan，applyMonth 转时间戳）：:640-658
 * - 保存（无校验）/ 提交（先查项目再 validateForm）：:660-720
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
export interface FinMonthPlanFormModel {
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

/** 旧 watch 万元提示字段（FinMonthPlan.vue:386-439） */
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

  // 旧 FinMonthPlan.vue:13 打印按钮常显（不在 !isH 模板内），动作栏展示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: true }))

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defaultWfTitle = computed(() => buildFinMonthWfTitle(form.applyManName, form.projectName))

  watch(
    WAN_AMOUNT_KEYS.map((key) => () => form[key]),
    (values) => {
      values.forEach((val, idx) =>
        wanPrompt.checkAmount(WAN_AMOUNT_KEYS[idx], val, isFormEdit.value)
      )
    }
  )

  async function initForm() {
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = String(instId)
      try {
        const detail = await getFinMonthApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data.wfBaseMsg)
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data)
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        form.applyMonth = formatMonthText(form.applyMonth)
      } catch {
        ElMessage.error('获取月底资金计划详情失败')
      }
    } else {
      form.wfId = (route.query.wfId as string) || ''
      form.applyManName = authStore.userInfo?.userName || ''
      form.applyMan = (authStore.userInfo?.userId as string) || ''
    }
  }

  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /** 旧 onProjectOk：仅回填 projectId/projectName（:578-582） */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
  }

  /** 旧 initformInfo：扁平表单 + wfBaseMsg 四键，剔除 applyMan，applyMonth 转时间戳（:640-658） */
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

  /** 旧 onSubmit：先查项目再表单校验（:660-675）；保存不校验（:706-720） */
  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const result = validateProjectBidForm(
      FIN_MONTH_RULES,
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
