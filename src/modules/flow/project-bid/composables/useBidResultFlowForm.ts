/**
 * 中标结果反馈表单状态与流程动作编排（/flow/result）
 * 对照旧前端 BidResult.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 落实：LI-018（不引入 xlsx 死依赖，仅保留附件 accept 文案口径）、D15 六状态
 */

import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getBidResultApi,
  getLowerRateApi,
  saveBidResultApi,
  submitBidResultApi,
  type BidProjectSelectItem,
  type ProjectBidFlowPayload
} from '@/api/flow/project-bid'
import { getDictValuesApi } from '@/api/sys/dict'
import type { BidOpenManItem } from '@/api/system/auditBid'
import type { UploadedFileItem } from '@/api/file'
import { useFlowState } from '@/flow/composables/useFlowState'
import { resolveFlowActions } from '@/flow/composables/resolveFlowActions'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import { useWanAmountPrompt } from './useWanAmountPrompt'
import { printWithFallback } from '@/core/lodop'
import type { ProjectBidFormWfBaseMsg, ProjectBidDictItem } from '../types'
import {
  assignFormValues,
  withAttachFileType,
  formatDateText,
  buildDefaultWfTitle,
  todayDateText
} from '../utils/projectBidPure'
import {
  BID_RESULT_FIELD_RULES,
  BID_RESULT_WF_TITLE_SUFFIX,
  backfillBidResultDetail,
  buildBidResultPayload,
  calcCompanyLowerRate,
  hasAttachType,
  validateLegacyForm
} from '../utils/bidDetectionPure'

/** 中标结果反馈表单模型（字段与旧 data.form 逐字对齐） */
export type BidResultFormModel = {
  isBided: string
  isBidedName: string
  finishState: number | null
  projectCode: string
  bidOpenManName: string
  LowerRate: string
  companyLowerRate: string
  bidOpenMan: string
  depositType: string
  depositTypeName: string
  backAmount: string
  backDate: string | Date
  remark: string
  finalOpenDate: string | Date
  bidId: string
  wfInstId: string
  applyMan: string | number
  applyManName: string
  applyDate: string
  bidedOrg: string
  bidPrice: string
  controlPrice: string | number
  companyBidPrice: string
  noticeUrl: string
  joinOrg: string
  attachs: UploadedFileItem[]
}

function createDefaultForm(): BidResultFormModel {
  return {
    isBided: '',
    isBidedName: '',
    finishState: null,
    projectCode: '',
    bidOpenManName: '',
    LowerRate: '',
    companyLowerRate: '',
    bidOpenMan: '',
    depositType: '',
    depositTypeName: '',
    backAmount: '',
    backDate: '',
    remark: '',
    finalOpenDate: '',
    bidId: '',
    wfInstId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    bidedOrg: '',
    bidPrice: '',
    controlPrice: '',
    companyBidPrice: '',
    noticeUrl: '',
    joinOrg: '',
    attachs: []
  }
}

export function useBidResultFlowForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  const projectName = ref('')
  const showStaffModal = ref(false)
  const showProModal = ref(false)
  const branch = ref<string | number>('')

  const wanAmount = useWanAmountPrompt()
  const form = reactive<BidResultFormModel>(createDefaultForm())
  const wfBaseMsg = reactive<ProjectBidFormWfBaseMsg>({
    importance: '1',
    wfTitle: '',
    wfId: '',
    nextStaffId: ''
  })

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

  const canManageAttach = computed(
    () => !flowState.value.isH && String(authStore.userInfo?.userId) === String(form.applyMan)
  )

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, projectName.value, BID_RESULT_WF_TITLE_SUFFIX)
  )

  const isOwnBid = computed(() => Number(form.isBided) === 1)

  async function loadDepositTypes() {
    try {
      depositTypeList.value = (await getDictValuesApi('depositType')) || []
    } catch {
      depositTypeList.value = []
    }
  }

  async function callLowerRate() {
    try {
      const rate = await getLowerRateApi({
        bidPrice: form.bidPrice,
        controlPrice: form.controlPrice
      })
      form.LowerRate = String(rate ?? '')
    } catch {
      // 保持原值
    }
  }

  async function loadDetail() {
    const res = await getBidResultApi({ wfInstId: form.wfInstId })
    attachs.value = withAttachFileType((res.attachs || []) as UploadedFileItem[])
    backfillBidResultDetail(res, form, wfBaseMsg, projectName)
    if (form.finalOpenDate) {
      form.finalOpenDate = isFormEdit.value
        ? new Date(form.finalOpenDate as string)
        : formatDateText(form.finalOpenDate)
    }
    if (form.backDate) {
      form.backDate = isFormEdit.value
        ? new Date(form.backDate as string)
        : formatDateText(form.backDate)
    }
  }

  async function initForm() {
    Object.assign(form, createDefaultForm())
    Object.assign(wfBaseMsg, { importance: '1', wfTitle: '', wfId: '', nextStaffId: '' })
    attachs.value = []
    projectName.value = ''
    opinion.value = ''
    switchType.value = 1
    wanAmount.reset()

    branch.value = (route.query.branch as string) ?? ''
    await loadDepositTypes()
    const wfInstId = route.query.wfInstId
    if (wfInstId && Number(wfInstId) > 0) {
      form.wfInstId = String(wfInstId)
      await loadDetail()
    } else {
      wfBaseMsg.wfId = (route.query.wfId as string) || ''
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName ?? ''
      form.applyMan = authStore.userInfo?.userId ?? ''
    }
  }

  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProModal.value = false
    form.projectCode = String(project.projectCode ?? '')
    form.controlPrice = project.projectCost !== undefined ? String(project.projectCost) : ''
    form.bidId = String(project.bidId ?? '')
    projectName.value = String(project.projectName ?? '')
  }

  function handleStaffConfirm(staff: BidOpenManItem) {
    showStaffModal.value = false
    form.bidOpenMan = String(staff.staffId ?? '')
    form.bidOpenManName = staff.staffName ?? ''
  }

  /** 是否为本公司中标切换（旧 ownBidChange :848-856：选中“是”回填本单位名称并同步 isBidedName） */
  function handleIsBidedChange(value: string | number | null) {
    const val = value === null ? '' : String(value)
    form.isBided = val
    form.isBidedName = Number(val) === 1 ? '是' : val === '' ? '' : '否'
    form.bidedOrg = Number(val) === 1 ? ((authStore.userInfo?.entName as string) ?? '') : ''
  }

  function handleFormUpdate(next: object) {
    assignFormValues(form, next)
  }

  function buildPayload(): ProjectBidFlowPayload {
    return buildBidResultPayload(
      form,
      wfBaseMsg,
      defWfTitle.value,
      calcCompanyLowerRate(form.companyBidPrice, form.controlPrice),
      attachs.value
    )
  }

  function checkSubmit(): boolean {
    if (!projectName.value) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const formCheck = validateLegacyForm(BID_RESULT_FIELD_RULES, form)
    if (!formCheck.valid) {
      ElMessage.warning(formCheck.message)
      return false
    }
    if (!form.bidOpenManName) {
      ElMessage.warning('请选择开标人员！')
      return false
    }
    if (!hasAttachType(attachs.value, 1)) {
      ElMessage.warning('请上传中标公告！')
      return false
    }
    if (!hasAttachType(attachs.value, 6)) {
      ElMessage.warning('请上传投标参与单位！')
      return false
    }
    if (isOwnBid.value) {
      if (!hasAttachType(attachs.value, 2)) {
        ElMessage.warning('请上传招标文件！')
        return false
      }
      if (!hasAttachType(attachs.value, 3)) {
        ElMessage.warning('请上传投标文件！')
        return false
      }
      if (!hasAttachType(attachs.value, 4)) {
        ElMessage.warning('请上传清单文件！')
        return false
      }
      if (!hasAttachType(attachs.value, 5)) {
        ElMessage.warning('请上传资格预审文件！')
        return false
      }
    }
    return true
  }

  const handleSave = () =>
    actionController.saveProcess({
      onSave: async () => {
        const params = buildPayload()
        const newInstId = await saveBidResultApi(params)
        if (newInstId) form.wfInstId = String(newInstId)
        await loadDetail()
      }
    })

  const handleSubmit = () =>
    actionController.submitProcess({
      taskId: route.query.taskId as string,
      wfId: wfBaseMsg.wfId,
      validate: checkSubmit,
      onSubmit: async (staffId) => {
        if (staffId !== undefined && staffId !== null) wfBaseMsg.nextStaffId = staffId
        await submitBidResultApi(buildPayload())
      }
    })

  const handleFinishProc = () =>
    actionController.finishProcess({
      taskId: route.query.taskId as string,
      wfId: wfBaseMsg.wfId,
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
    () => form.bidPrice,
    (val) => {
      if (val) {
        if (form.controlPrice) callLowerRate()
        wanAmount.checkAmount('bidPrice', val, isFormEdit.value)
      }
    }
  )
  watch(
    () => form.controlPrice,
    () => {
      if (form.bidPrice && form.controlPrice) callLowerRate()
    }
  )

  // 本公司投标报价与控制价实时联动计算本公司下浮率（旧 compCompanyLate :815-821）
  watch(
    () => [form.companyBidPrice, form.controlPrice] as const,
    ([compPrice, ctrlPrice]) => {
      if (compPrice !== '' && ctrlPrice !== '' && Number(compPrice) > 0 && Number(ctrlPrice) > 0) {
        form.companyLowerRate = calcCompanyLowerRate(compPrice, ctrlPrice)
      }
    }
  )

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.isH,
      route.query.taskId,
      route.query.branch
    ],
    () => {
      initForm()
    }
  )

  onMounted(() => {
    initForm()
  })

  return {
    form,
    wfBaseMsg,
    attachs,
    depositTypeList,
    projectName,
    showStaffModal,
    showProModal,
    branch,
    defWfTitle,
    wanAmount,
    isOwnBid,
    canManageAttach,
    opinion,
    switchType,
    flowState,
    isFormEdit,
    flowActions,
    actionController,
    handleFormUpdate,
    handleProjectConfirm,
    handleStaffConfirm,
    handleIsBidedChange,
    handleSave,
    handleSubmit,
    handleFinishProc,
    handleBackDirect,
    handleRecall,
    handleCancel,
    handlePrint
  }
}
