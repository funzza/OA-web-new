/**
 * 中标结果反馈表单状态与流程动作编排（/flow/result）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidResult.vue:494-651（表单字段与校验声明）
 * - :858-884（init：depositType 字典 / 新建默认值）、:886-941（getBidResult 详情回填）
 * - :837-856（getLowerRate 下浮率试算 / ownBidChange 回填中标单位）
 * - :689-709（bidPrice/controlPrice watch：联动试算与万元提示）
 * - :1017-1046（开标人员与中标项目选单回填）、:1048-1064（getUploadData）
 * - :1078-1168（onSubmit 校验）、:1170-1246（onSave 免校验直存）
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
export interface BidResultFormModel {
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
  [key: string]: unknown
}

export function useBidResultFlowForm() {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()

  const switchType = ref(1)
  const opinion = ref('')
  const attachs = ref<UploadedFileItem[]>([])
  const depositTypeList = ref<ProjectBidDictItem[]>([])
  /** 选中的中标项目名称（旧 data.projectName，独立于 form） */
  const projectName = ref('')
  /** 开标人员弹窗与中标项目选单弹窗显隐 */
  const showStaffModal = ref(false)
  const showProModal = ref(false)
  const branch = ref<string | number>('')

  /** 万元金额五位数提示（旧 :690-703 bidPrice watch） */
  const wanAmount = useWanAmountPrompt()

  const form = reactive<BidResultFormModel>({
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
  })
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

  /** 创建人可管理附件（旧 isSave：userId == applyMan，未归档） */
  const canManageAttach = computed(
    () => !flowState.value.isH && String(authStore.userInfo?.userId) === String(form.applyMan)
  )

  const defWfTitle = computed(() =>
    buildDefaultWfTitle(form.applyManName, projectName.value, BID_RESULT_WF_TITLE_SUFFIX)
  )

  /** 是否为本公司中标（旧 form.isBided.value == 1 宽松相等） */
  const isOwnBid = computed(() => Number(form.isBided) === 1)

  /* ---------------- 数据加载 ---------------- */

  async function loadDepositTypes() {
    try {
      depositTypeList.value = (await getDictValuesApi('depositType')) || []
    } catch {
      depositTypeList.value = []
    }
  }

  /** 下浮率试算（旧 getLowerRate :837-846，参数 bidPrice/controlPrice） */
  async function callLowerRate() {
    try {
      const rate = await getLowerRateApi({
        bidPrice: form.bidPrice,
        controlPrice: form.controlPrice
      })
      form.LowerRate = rate as string
    } catch {
      // 旧代码未捕获（由全局 http 拦截器处理），此处静默保持原值
    }
  }

  /* ---------------- 详情回填 ---------------- */

  async function loadDetail() {
    const res = await getBidResultApi({ wfInstId: form.wfInstId as string })
    attachs.value = withAttachFileType((res.attachs || []) as UploadedFileItem[])
    backfillBidResultDetail(
      res as unknown as Record<string, unknown>,
      form as unknown as Record<string, unknown>,
      wfBaseMsg as unknown as Record<string, unknown>,
      projectName
    )
    // 最终开标时间与返还日期：编辑态转 Date，只读态格式化（旧 :918-939）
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
    branch.value = (route.query.branch as string) ?? ''
    await loadDepositTypes()
    const wfInstId = route.query.wfInstId
    if (wfInstId && Number(wfInstId) > 0) {
      form.wfInstId = String(wfInstId)
      await loadDetail()
    } else {
      wfBaseMsg.wfId = route.query.wfId as string
      form.applyDate = todayDateText()
      form.applyManName = authStore.userInfo?.userName ?? ''
      form.applyMan = authStore.userInfo?.userId ?? ''
    }
  }

  /* ---------------- 选单回填 ---------------- */

  /** 中标项目选单确认（旧 onProjectOk :1037-1043） */
  function handleProjectConfirm(project: BidProjectSelectItem) {
    showProModal.value = false
    form.projectCode = String(project.projectCode ?? '')
    form.controlPrice = project.projectCost as string
    form.bidId = String(project.bidId ?? '')
    projectName.value = String(project.projectName ?? '')
  }

  /** 开标人员选人确认（旧 onStaffOk :1023-1027） */
  function handleStaffConfirm(staff: BidOpenManItem) {
    showStaffModal.value = false
    form.bidOpenMan = staff.staffId as string
    form.bidOpenManName = staff.staffName ?? ''
  }

  /** 是否为本公司中标切换（旧 ownBidChange :848-856：选中“是”回填本单位名称） */
  function handleIsBidedChange(value: string | number | null) {
    const val = value === null ? '' : String(value)
    form.isBided = val
    form.bidedOrg = Number(val) === 1 ? ((authStore.userInfo?.entName as string) ?? '') : ''
  }

  /** FlowFieldGrid 内置控件回写 */
  function handleFormUpdate(next: Record<string, unknown>) {
    Object.assign(form, next)
  }

  /* ---------------- 保存 / 提交 ---------------- */

  function buildPayload(): ProjectBidFlowPayload {
    return buildBidResultPayload(
      form as unknown as Record<string, unknown>,
      wfBaseMsg as unknown as Record<string, unknown>,
      defWfTitle.value,
      calcCompanyLowerRate(form.companyBidPrice, form.controlPrice),
      // 附件列表（旧 getUploadData 的 params.attachs = form.attachs.value，:1053-1055）
      attachs.value as Array<Record<string, unknown>>
    ) as ProjectBidFlowPayload
  }

  /** 提交前完整校验（旧 onSubmit :1078-1148） */
  function checkSubmit(): boolean {
    if (!projectName.value) {
      ElMessage.warning('请选择项目！')
      return false
    }
    const formCheck = validateLegacyForm(
      BID_RESULT_FIELD_RULES,
      form as unknown as Record<string, unknown>
    )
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
      // 旧 onSave 校验全部注释仅直存（:1170-1246）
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
      wfInstId: form.wfInstId as string,
      note: opinion.value,
      taskId: route.query.taskId as string
    })
  const handlePrint = () => printWithFallback()

  // 中标价格 / 控制价联动（旧 :689-709：两者齐备即试算下浮率；中标价格过万提示）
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
