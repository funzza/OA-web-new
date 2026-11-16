/**
 * 项目保函开具申请表单状态与流程动作编排
 * 对照旧前端 LetterOfGuaranteeApply.vue（1382 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段：:676-813（保函要素、费用、开具要求三组；validityType 初始 null）
 * - 亿元金额提示 watch（单位为元）：:836-845；选单回填 onProjectOk：:1070-1078
 * - getDetail（projectGuaranteeApplicationExtend + attachList + 日期格式化）：:1027-1059
 * - initformInfo（空串转 null + 日期转毫秒 + extend/attachList/wfBaseMsg 五键）：:1126-1161
 * - onSubmit（先查项目；时长/截止日期二选一与转开银行拦截已被旧代码移除）：:1163-1197
 * - onSave 直接保存：:1212-1224；打印：:1012-1025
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
  buildDefaultWfTitle,
  formatDateText,
  joinProvinceCity,
  mergeDeclaredValues,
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
export interface LetterOfGuaranteeFormModel {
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
  [key: string]: unknown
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

  /** 旧 ok computed（:857-860）：申请人_项目名_项目保函开具申请，编辑态实时覆盖 wfTitle */
  const defWfTitle = computed(() =>
    buildDefaultWfTitle(authStore.userInfo?.userName, form.projectName, '项目保函开具申请')
  )
  const resolvedWfTitle = computed(() => (isFormEdit.value ? defWfTitle.value : form.wfTitle))

  // 旧 watch：保函开具金额单位为元，达 1 亿元（100000000）且编辑态时提示一次（:836-845）
  watch(
    () => form.guaranteeAmountYuan,
    (val) => {
      if (shouldPromptYiAmount(val)) {
        wanPrompt.checkAmount('guaranteeAmountYuan', val, isFormEdit.value)
      }
    }
  )

  // 旧 ok computed（:857-860）副作用：编辑态实时生成流程标题并写回表单；只读态保留后端标题
  watch(resolvedWfTitle, (title) => {
    if (isFormEdit.value) {
      form.wfTitle = title
    }
  })

  async function initForm() {
    const instId = route.query.wfInstId
    if (instId) {
      form.wfInstId = String(instId)
      try {
        const detail = await getProjectGuaranteeInfoApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        // 旧 getDetail：先回填 wfBaseMsg，再回填 projectGuaranteeApplicationExtend
        mergeDeclaredValues(form, data.wfBaseMsg as Record<string, unknown>)
        mergeDeclaredValues(form, data.projectGuaranteeApplicationExtend as Record<string, unknown>)
        attachs.value = (data.attachList as UploadedFileItem[]) || []
        // 旧 :1048-1054：日期字段统一格式化为 yyyy-MM-dd（validityStartDate 旧表单未声明，原样丢弃）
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

  /** 旧 doSelectProject（:1061-1066）：仅编辑态可打开选单 */
  function openProjectModal() {
    if (!isFormEdit.value) return
    showProjectModal.value = true
  }

  /**
   * 旧 onProjectOk（:1070-1078）：回填 projectId/projectName/projectAddress(省市拼接)/
   * bidDate/bidPrice/period（后三项为选单原始值，旧代码不做格式化，提交侧亦不转换）
   */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
    form.projectAddress = joinProvinceCity(project.provinceName, project.cityName)
    form.bidDate = project.bidDate ?? ''
    form.bidPrice = project.bidPrice ?? ''
    form.period = project.period ?? ''
  }

  /** 旧 initformInfo（:1126-1161） */
  function buildPayload(): ProjectBidFlowPayload {
    return buildGuaranteePayload(
      form,
      attachs.value,
      resolvedWfTitle.value
    ) as ProjectBidFlowPayload
  }

  /** FlowFieldGrid 编辑值合并（原地写入 reactive 表单，保持 composable 闭包内同一对象引用） */
  function mergeFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /**
   * 字段变更联动（旧各字段 @input/@change 处理器）
   * 顺序：先 checkProjectIdAndWarn 守卫（:943-952），再写入表单值，最后执行字段自身联动
   * 兼容两条入口：FlowFieldGrid 内建控件（update 事件已合并，此处重复赋值等价）与
   * 自定义插槽控件（插槽直接派发本事件完成赋值）
   */
  function handleFieldChange(key: string, value: unknown) {
    let nextValue = value
    if (GUARANTEE_PROJECT_GUARD_KEYS.includes(key) && !form.projectId) {
      ElMessage.warning('请先选择保函开具的相关项目')
      nextValue = ''
    }
    form[key] = nextValue
    const effect = resolveGuaranteeFieldEffects(key, form)
    if (effect.warning) {
      ElMessage.warning(effect.warning)
    }
    Object.assign(form, effect.patch)
  }

  /** 旧 onSave（:1212-1224）：直接保存，保存后回写 wfInstId */
  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const newInstId = await saveProjectGuaranteeApi(buildPayload())
        if (newInstId !== undefined && newInstId !== null && newInstId !== '') {
          form.wfInstId = String(newInstId)
        }
      }
    })

  /** 旧 onSubmit（:1163-1197）：先查项目，再选人/提交 */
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
