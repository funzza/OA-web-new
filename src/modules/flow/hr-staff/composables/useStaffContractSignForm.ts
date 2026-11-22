/**
 * 员工合同签署表单状态与流程动作编排
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 B
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 表单字段：StaffContractSignApply.vue:303-356（data.form 逐字段）
 * - 选签署对象回填：:772-779；初始即有一行合同：:372-388
 * - 详情回填：:566-608（wfBaseMsg + staffContractSignApply + staffContractDtoList）
 * - 校验链：:511-564（无「请填写员工入职所需签署合同/协议信息」一条）
 * - 保存/提交：:670-718；载荷组装：:611-667（键名 staffContractDtoList）
 * - 签章详情：:720-730（signFlowDetailByFileId）、:975-988（signFlowDetailByWfInstId）
 * - 签章入口门禁 canShowSignFlow：:428-432（已归档且当前用户为申请人）
 * 流程 6 状态、动作栏与 wfBaseMsg 编排统一走 useHrStaffFlowBase（共享地基，只读使用）。
 */
import { reactive, computed, ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getStaffContractSignInfoApi,
  saveStaffContractSignApi,
  submitStaffContractSignApi,
  getSignFlowDetailByFileIdApi,
  getSignFlowDetailByWfInstIdApi,
  type StaffContractSignSavePayload
} from '@/api/flow/hr-staff'
import type { SignFlowDetail } from '@/api/signature'
import type { StaffItem } from '@/api/staff'
import { useHrStaffFlowBase, extractSavedWfInstId } from '../composables/useHrStaffFlowBase'
import { useContractSignShared } from '../components/entry-contract-sign/useContractSignShared'
import {
  buildStaffContractSignSavePayload,
  buildStaffContractSignWfTitle,
  canShowSignFlowDetail,
  createEmptyContractRow,
  mapDetailContractRows,
  mergeDetailIntoForm,
  validateContractRows,
  validateSignByStaffId
} from '../components/entry-contract-sign/entryContractSignPure'
import { computeStaffContractSignProgress, normalizeImportanceValue } from './hrStaffProgress'
import { formatDateText } from '../types'

/** 员工合同签署表单模型（旧 StaffContractSignApply.vue:303-356 逐字段，键名与提交载荷零改动） */
export type StaffContractSignFormModel = {
  importance: number | string
  nextStaffId: number | string | null
  wfTitle: string
  wfId: number | string | null
  wfInstId: number | string | null
  applyManName: string
  applyMan: number | string | null
  createOrgName: string
  applyDate: string
  /** 待签署员工 */
  signByStaffName: string
  signByStaffId: number | string
  /** 签署对象所在部门 / 岗位（选人弹窗回填） */
  orgName: string
  stationName: string
  remark: string
  isHide?: number | string
}

/** 新建态默认值（旧 StaffContractSignApply.vue:304-355，importance 默认 '1'） */
function createDefaultForm(): StaffContractSignFormModel {
  return {
    importance: '1',
    nextStaffId: '',
    wfTitle: '',
    wfId: '',
    wfInstId: '',
    applyManName: '',
    applyMan: '',
    createOrgName: '',
    applyDate: '',
    signByStaffName: '',
    signByStaffId: '',
    orgName: '',
    stationName: '',
    remark: ''
  }
}

export function useStaffContractSignForm() {
  const route = useRoute()
  const authStore = useAuthStore()

  const form = reactive<StaffContractSignFormModel>(createDefaultForm())
  const contract = useContractSignShared()

  const staffPickerVisible = ref(false)
  const signFlowDetail = ref<SignFlowDetail | null>(null)
  const signFlowDialogVisible = ref(false)

  const base = useHrStaffFlowBase(form)
  const isFormEdit = computed(() => base.flowState.value.isFormEdit)

  /**
   * 签章详情入口门禁
   * 复刻旧 :428-432 canShowSignFlow：已归档且当前登录用户为表单创建人；
   * 表单级「查看签章详情」与附件行内「查看签章进度」均受此约束
   */
  const canShowSignFlow = computed(() =>
    canShowSignFlowDetail(base.flowState.value.isH, base.currentUserId.value, form.applyMan)
  )

  /** 动态流程标题（旧 :461-469 defWfTitle） */
  const defWfTitle = computed(() =>
    buildStaffContractSignWfTitle({
      orgName: String(form.orgName ?? ''),
      stationName: String(form.stationName ?? ''),
      signByStaffName: String(form.signByStaffName ?? ''),
      applyManName: String(form.applyManName ?? '')
    })
  )

  const progressState = computed(() =>
    computeStaffContractSignProgress({
      form,
      contractInfos: contract.contractInfos.value,
      state: base.flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const saveHint = computed(() => progressState.value.saveHint)

  /** 旧 :740-742 onStaffInputSelect */
  function onSignStaffConfirmed(staff: StaffItem | StaffItem[]) {
    // OaStaffPickerDialog 的 confirm 载荷为 StaffItem | StaffItem[]；本弹窗为单选，取首个
    const picked = Array.isArray(staff) ? staff[0] : staff
    if (!picked) return
    form.signByStaffName = picked.staffName
    form.signByStaffId = picked.staffId
    form.orgName = picked.orgName ?? ''
    form.stationName = picked.stationName ?? ''
    staffPickerVisible.value = false
  }

  function resetFormState() {
    Object.assign(form, createDefaultForm())
    contract.contractInfos.value = [createEmptyContractRow()]
    contract.signedAttachs.value = []
    signFlowDetail.value = null
    signFlowDialogVisible.value = false
    staffPickerVisible.value = false
    base.resetBaseState()
  }

  /** 旧 :566-608 getDetail */
  async function loadDetail(wfInstId: string) {
    const detail = await getStaffContractSignInfoApi(wfInstId)
    mergeDetailIntoForm(form, detail.wfBaseMsg, detail.staffContractSignApply)
    form.importance = normalizeImportanceValue(form.importance)
    // 旧代码把后端时间戳原值赋给申请时间（只读态显示裸时间戳），此处规范化为 YYYY-MM-DD
    form.applyDate = formatDateText(form.applyDate as string)
    contract.contractInfos.value = mapDetailContractRows(detail.staffContractDtoList)
    contract.signedAttachs.value = detail.onlineSealAttachInfos || []
  }

  /** 旧 :500-505 新建态默认值（签署对象部门 orgName 不预填，须经选人弹窗） */
  function fillNewFormDefaults() {
    form.applyDate = formatDateText(new Date())
    form.applyMan = String(authStore.userInfo?.userId ?? '')
    form.applyManName = authStore.userInfo?.userName ?? ''
    form.createOrgName = authStore.userInfo?.orgName ?? ''
    form.wfId = (route.query.wfId as string) ?? ''
  }

  /** 旧 :488-509 init（旧代码注释掉了员工状态/岗位/职务三个下拉的加载，保持原状） */
  async function init() {
    resetFormState()
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      await contract.loadSignEnableStatus()
      await loadDetail(instId as string)
    } else {
      fillNewFormDefaults()
      await contract.loadSignEnableStatus()
    }
  }

  /** 旧 :720-730 附件行内「查看签章进度」：按 fileId 查询签章流程详情 */
  async function showSignFlowDetailByFileId(fileId: number | string) {
    try {
      signFlowDetail.value = await getSignFlowDetailByFileIdApi(fileId)
      signFlowDialogVisible.value = true
    } catch {
      // 失败时保持弹窗关闭，错误提示由全局 http 拦截器统一处理
    }
  }

  /**
   * 表单级「查看签章详情」：按 wfInstId 查询签章流程详情
   * 复刻旧 :975-988 showSignFlowDetail（旧模板未接线该入口，新实现按任务卡要求补齐，
   * 门禁与附件级一致，统一受 canShowSignFlow 约束）
   */
  async function showSignFlowDetailByWfInstId() {
    try {
      signFlowDetail.value = await getSignFlowDetailByWfInstIdApi(form.wfInstId ?? '')
      signFlowDialogVisible.value = true
    } catch {
      // 同上
    }
  }

  /** 旧 :511-564 onCheckForm：待签署员工必填 + 合同行校验链（无合同行非空一条） */
  function checkForm(): boolean {
    const staffResult = validateSignByStaffId(form)
    if (!staffResult.valid) {
      ElMessage.warning(staffResult.message)
      return false
    }
    const rowResult = validateContractRows(contract.contractInfos.value)
    if (!rowResult.valid) {
      ElMessage.warning(rowResult.message)
      return false
    }
    return true
  }

  /** 旧 :611-667 initformInfo（param 三键，合同行键名为 staffContractDtoList） */
  function buildPayload(): StaffContractSignSavePayload {
    return buildStaffContractSignSavePayload({
      form,
      rows: contract.contractInfos.value,
      settingEnableStatus: contract.settingEnableStatus.value,
      wfTitle: defWfTitle.value
    })
  }

  /** 旧 :670-683 onSave */
  const handleSave = () =>
    base.handleSave({
      validate: checkForm,
      onSave: async () => {
        const res = await saveStaffContractSignApi(buildPayload())
        // 旧 StaffContractSignApply.vue:681 直接取 res.data 作为 wfInstId（响应体即 ID 本身）
        base.applySavedWfInstId(extractSavedWfInstId(res))
      }
    })

  /** 旧 :685-718 onSubmit / doSubmit */
  const handleSubmit = () =>
    base.handleSubmit({
      taskId: base.routeTaskId.value,
      validate: checkForm,
      onSubmit: async (nextStaffId) => {
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        await submitStaffContractSignApi(buildPayload())
      }
    })

  /* ---------- 合同行/用印事件接线（供视图模板直接调用） ---------- */

  function onSelectSeal(rowIndex: number, attachIndex: number) {
    const attach = contract.contractInfos.value[rowIndex]?.attachs?.[attachIndex]
    if (attach) contract.openSealDialog(rowIndex, attach)
  }

  function onToggleSign(rowIndex: number, attachIndex: number, status: boolean) {
    const attach = contract.contractInfos.value[rowIndex]?.attachs?.[attachIndex]
    if (attach) contract.toggleSignStatus(attach, status)
  }

  function onDeleteAttach(rowIndex: number, attachIndex: number) {
    contract.deleteContractAttach(rowIndex, attachIndex)
  }

  function onUploadAttach(files: File[], rowIndex: number) {
    void contract.uploadContractAttach(rowIndex, files)
  }

  watch(
    () => [
      route.query.wfInstId,
      route.query.wfId,
      route.query.taskId,
      route.query.procInstId,
      route.query.tacheCode,
      route.query.isH
    ],
    () => {
      void init().catch(() => {})
    }
  )

  onMounted(() => {
    // 兜底 catch：详情加载失败时保持表单可用，避免未处理的 Promise 拒绝
    void init().catch(() => {})
  })

  return {
    form,
    defWfTitle,
    isFormEdit,
    sectionStatus,
    saveHint,
    flowState: base.flowState,
    shellActions: base.shellActions,
    actionController: base.actionController,
    opinion: base.opinion,
    switchType: base.switchType,
    staffPickerVisible,
    signFlowDetail,
    signFlowDialogVisible,
    canShowSignFlow,
    contractInfos: contract.contractInfos,
    settingEnableStatus: contract.settingEnableStatus,
    signedAttachs: contract.signedAttachs,
    sealDialogVisible: contract.sealDialogVisible,
    addNewForm: contract.addNewForm,
    deleteContractInfo: contract.deleteContractInfo,
    onSelectSeal,
    onToggleSign,
    onDeleteAttach,
    onUploadAttach,
    confirmSealSelection: contract.confirmSealSelection,
    cancelSealSelection: contract.cancelSealSelection,
    previewFile: contract.previewFile,
    downloadFile: contract.downloadFile,
    onSignStaffConfirmed,
    showSignFlowDetailByFileId,
    showSignFlowDetailByWfInstId,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
