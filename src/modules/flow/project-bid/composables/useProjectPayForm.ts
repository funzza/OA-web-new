/**
 * 工程款支付申请表单状态与流程动作编排
 * 对照旧前端 ProjectPayApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - data.form 字段与校验规则：:306-463（oldPrice/newPrice/currRec/currPay 等 required|is_positive）
 * - 万元金额五位数提示 watch：:476-541（8 处，isFormEdit 且未提示过时弹一次）
 * - 六状态量：:568-593；init/getDetail/选项目回填：:610-682
 * - initformInfo 载荷（扁平表单 + wfBaseMsg 四键，剔除 applyMan/applyDate）：:739-756
 * - 保存（无校验，:801-827）/ 提交（先查项目再 validateForm，:758-789）/ 调度与撤销撤回：:829-923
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
  getBidPayApi,
  saveBidPayApi,
  submitBidPayApi,
  type BuildProjectSelectItem,
  type ProjectBidFlowPayload,
  type ProjectBidWfBaseMsg
} from '@/api/flow/project-bid'
import type { UploadedFileItem } from '@/api/file'
import type { FlowSectionItem } from '@/flow/types'
import {
  buildDefaultWfTitle,
  formatDateText,
  mergeDeclaredValues,
  todayDateText
} from '../utils/projectBidPure'
import { PROJECT_PAY_RULES, validateProjectBidForm } from '../utils/projectFundsPure'
import { useWanAmountPrompt } from './useWanAmountPrompt'

/** 工程款支付申请表单模型（旧 ProjectPayApply.vue:306-463 data.form 扁平化） */
export interface ProjectPayFormModel {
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
  projectCode: string | number
  oldPrice: string | number
  newPrice: string | number
  nature: string
  currRec: string | number
  currPay: string | number
  totalPreRec: string | number
  totalPrePay: string | number
  totalCurrRec: string | number
  totalCurrPay: string | number
  useDesc: string
  accountName: string
  relaPhone: string
  bankAddr: string
  bankAccount: string
}

/** 旧 watch 万元提示字段（ProjectPayApply.vue:476-541） */
const WAN_AMOUNT_KEYS = [
  'oldPrice',
  'newPrice',
  'currRec',
  'currPay',
  'totalPreRec',
  'totalPrePay',
  'totalCurrRec',
  'totalCurrPay'
] as const

const SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与请款人信息' },
  {
    id: 'section-project',
    number: '02',
    title: '项目与本期款项',
    subtitle: '选择项目并填写本期到款与支付金额'
  },
  {
    id: 'section-summary',
    number: '03',
    title: '累计与用途',
    subtitle: '上期末与本期末累计额、来款用途明细'
  },
  {
    id: 'section-account',
    number: '04',
    title: '收款账户',
    subtitle: '项目账户名称与银行账号信息'
  },
  { id: 'section-attach', number: '05', title: '附件区域', subtitle: '相关证明材料上传与查看' }
]

function createForm(): ProjectPayFormModel {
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
    projectCode: '',
    oldPrice: '',
    newPrice: '',
    nature: '',
    currRec: '',
    currPay: '',
    totalPreRec: '',
    totalPrePay: '',
    totalCurrRec: '',
    totalCurrPay: '',
    useDesc: '',
    accountName: '',
    relaPhone: '',
    bankAddr: '',
    bankAccount: ''
  }
}

export function useProjectPayForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const showProjectModal = ref(false)
  const form = reactive<ProjectPayFormModel>(createForm())
  const wanPrompt = useWanAmountPrompt()

  const flowState = useFlowState({
    query: computed(() => route.query),
    currentUser: computed(() => authStore.userInfo),
    creatorUserId: computed(() => form.applyMan),
    formWfInstId: computed(() => form.wfInstId),
    switchType
  })
  const isFormEdit = computed(() => flowState.value.isFormEdit)

  // 旧 ProjectPayApply.vue:16 打印按钮为注释状态，动作栏不展示打印
  const flowActions = computed(() => resolveFlowActions(flowState.value, { canPrint: false }))

  const actionController = useFlowActionController({ onNavigateBack: () => router.back() })

  const defaultWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, form.projectName, '工程款支付申请')
  )

  // 旧 watch 语义：任一万元字段变更且处于编辑态时提示一次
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
        const detail = await getBidPayApi({ wfInstId: String(instId) })
        const data = (detail || {}) as Record<string, unknown>
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data.wfBaseMsg)
        mergeDeclaredValues(form as unknown as Record<string, unknown>, data)
        attachs.value = (data.attachs as UploadedFileItem[]) || []
        form.applyDate = formatDateText(form.applyDate)
      } catch {
        ElMessage.error('获取工程款支付申请详情失败')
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

  /** 旧 onProjectOk：回填 projectId/projectName/projectCode（:677-682） */
  function handleProjectConfirm(project: BuildProjectSelectItem) {
    showProjectModal.value = false
    form.projectId = project.projectId ?? ''
    form.projectName = project.projectName ?? ''
    form.projectCode = (project as { projectCode?: string | number }).projectCode ?? ''
  }

  /** 旧 initformInfo：扁平表单 + wfBaseMsg 四键，剔除 applyMan/applyDate（:739-756） */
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
      projectId: form.projectId,
      projectName: form.projectName,
      projectCode: form.projectCode,
      oldPrice: form.oldPrice,
      newPrice: form.newPrice,
      nature: form.nature,
      currRec: form.currRec,
      currPay: form.currPay,
      totalPreRec: form.totalPreRec,
      totalPrePay: form.totalPrePay,
      totalCurrRec: form.totalCurrRec,
      totalCurrPay: form.totalCurrPay,
      useDesc: form.useDesc,
      accountName: form.accountName,
      relaPhone: form.relaPhone,
      bankAddr: form.bankAddr,
      bankAccount: form.bankAccount,
      attachs: attachs.value,
      wfBaseMsg
    }
  }

  /** 旧 onSubmit：先查项目再表单校验（:758-771）；保存不校验（:801-814 已注释） */
  function checkBeforeSubmit(): boolean {
    if (!form.projectName) {
      ElMessage.warning('请选择项目')
      return false
    }
    const result = validateProjectBidForm(
      PROJECT_PAY_RULES,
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
        const newInstId = await saveBidPayApi(buildPayload())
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
      onSubmit: (staffId) => submitBidPayApi(buildPayload(staffId ?? null))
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
