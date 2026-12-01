/**
 * 员工入职表单状态与流程动作编排
 * 流程 6 状态、动作栏与 wfBaseMsg 编排统一走 useHrStaffFlowBase。
 */

import { reactive, computed, ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  getStaffEntryInfoApi,
  saveStaffEntryApi,
  submitStaffEntryApi,
  pageStaffStateApi,
  pageStationApi,
  pagePostApi,
  type StaffEntrySavePayload,
  type StaffStateItem,
  type PostItem,
  type StationItem
} from '@/api/flow/hr-staff'
import type { StaffItem } from '@/api/staff'
import type { OrgTreeNode } from '@/api/sys/org'
import { useHrStaffFlowBase, extractSavedWfInstId } from './useHrStaffFlowBase'
import { useContractSignShared } from '../components/entry-contract-sign/useContractSignShared'
import {
  buildStaffEntrySavePayload,
  buildStaffEntryWfTitle,
  createEmptyContractRow,
  deriveBirthInfoFromIdCard,
  mapDetailContractRows,
  mergeDetailIntoForm,
  validateContractRows,
  validateStaffEntryFields
} from '../components/entry-contract-sign/entryContractSignPure'
import { computeStaffEntryProgress } from './hrStaffProgress'
import {
  createDefaultStaffEntryForm,
  normalizeStaffEntryDetail,
  type StaffEntryFormModel
} from './staffEntryHelpers'
import { formatDateText } from '../types'

export type { StaffEntryFormModel }

export function useStaffEntryForm() {
  const route = useRoute()
  const authStore = useAuthStore()

  const form = reactive<StaffEntryFormModel>(createDefaultStaffEntryForm())
  const contract = useContractSignShared()

  /** 员工状态下拉 */
  const stateList = ref<StaffStateItem[]>([])
  /** 职务下拉（来自 /staff/post/page） */
  const dutyList = ref<PostItem[]>([])
  /** 岗位下拉（来自 /staff/station/page） */
  const postList = ref<StationItem[]>([])

  const orgDialogVisible = ref(false)
  const staffPickerVisible = ref(false)

  const base = useHrStaffFlowBase(form)
  const isFormEdit = computed(() => base.flowState.value.isFormEdit)

  const defWfTitle = computed(() =>
    buildStaffEntryWfTitle({
      orgName: String(form.orgName ?? ''),
      stationName: resolveStationName(),
      staffName: String(form.staffName ?? ''),
      applyManName: String(form.applyManName ?? '')
    })
  )

  const progressState = computed(() =>
    computeStaffEntryProgress({
      form,
      contractInfos: contract.contractInfos.value,
      state: base.flowState.value
    })
  )
  const sectionStatus = computed(() => progressState.value.sectionStatus)
  const sectionPendingCounts = computed(() => progressState.value.sectionPendingCounts)
  const filledRequired = computed(() => progressState.value.filledRequired)
  const totalRequired = computed(() => progressState.value.totalRequired)
  const saveHint = computed(() => progressState.value.saveHint)

  function resolveStationName(): string {
    const station = postList.value.find((item) => String(item.stationId) === String(form.stationId))
    return station?.shortName ?? ''
  }

  /** 员工状态分页（entId/state/deleteMark/stateName/pageNo/pageSize 六个参数恒传保持后端契约） */
  async function loadStaffState() {
    try {
      const res = await pageStaffStateApi({
        entId: '',
        state: 1,
        deleteMark: 0,
        stateName: '',
        pageNo: 1,
        pageSize: 10000
      })
      stateList.value = res.list || []
    } catch {
      stateList.value = []
    }
  }

  async function loadStationList() {
    try {
      const res = await pageStationApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      postList.value = res.list || []
    } catch {
      postList.value = []
    }
  }

  async function loadPostList() {
    try {
      const res = await pagePostApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      dutyList.value = res.list || []
    } catch {
      dutyList.value = []
    }
  }

  /**
   * 职务变更后按 postId 重拉岗位列表
   * 保持原业务行为：不清空已选岗位（stationId 原样保留）
   */
  async function postChange(postId: number | string) {
    form.postId = postId
    try {
      const res = await pageStationApi({ pageNo: 1, pageSize: 100000, deleteMark: 0, postId })
      postList.value = res.list || []
    } catch {
      postList.value = []
    }
  }

  function onOrgConfirmed(node: OrgTreeNode) {
    form.orgId = node.orgId
    form.orgName = node.fullName || node.shortName || ''
    orgDialogVisible.value = false
  }

  function onSuperiorConfirmed(staff: StaffItem | StaffItem[]) {
    const picked = Array.isArray(staff) ? staff[0] : staff
    if (!picked) return
    form.superior = picked.staffName
    form.superiorId = picked.staffId
    staffPickerVisible.value = false
  }

  let isInitializing = false

  function resetFormState() {
    isInitializing = true
    Object.assign(form, createDefaultStaffEntryForm())
    contract.contractInfos.value = [createEmptyContractRow()]
    contract.signedAttachs.value = []
    orgDialogVisible.value = false
    staffPickerVisible.value = false
    base.resetBaseState()
    isInitializing = false
  }

  async function loadDetail(wfInstId: string) {
    const detail = await getStaffEntryInfoApi(wfInstId)
    isInitializing = true
    try {
      mergeDetailIntoForm(
        form,
        detail.wfBaseMsg,
        detail.staffBaseExtend,
        detail.staffEntryApplyExtend
      )
      normalizeStaffEntryDetail(form)
      contract.contractInfos.value = mapDetailContractRows(detail.staffContractList)
      contract.signedAttachs.value = detail.onlineSealAttachInfos || []
    } finally {
      isInitializing = false
    }
  }

  /** 新建态默认值（员工机构 orgName 不预填，须经选机构弹窗） */
  function fillNewFormDefaults() {
    form.applyDate = formatDateText(new Date())
    form.applyMan = String(authStore.userInfo?.userId ?? '')
    form.applyManName = authStore.userInfo?.userName ?? ''
    form.createOrgName = authStore.userInfo?.orgName ?? ''
    form.wfId = (route.query.wfId as string) ?? ''
  }

  async function init() {
    resetFormState()
    const instId = route.query.wfInstId
    const loadOptions = () =>
      Promise.all([
        loadStaffState(),
        loadStationList(),
        loadPostList(),
        contract.loadSignEnableStatus()
      ])
    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      await loadOptions()
      await loadDetail(instId as string)
    } else {
      fillNewFormDefaults()
      await loadOptions()
    }
  }

  /** 18 位身份证号自动反推出生日期/月份/年龄 */
  watch(
    () => form.idCard,
    (newVal) => {
      if (isInitializing) return
      const info = deriveBirthInfoFromIdCard(String(newVal ?? ''))
      form.birthday = info.birthday
      form.birthdayMonth = info.birthdayMonth
      form.age = info.age
    },
    { flush: 'sync' }
  )

  function checkForm(): boolean {
    const fieldResult = validateStaffEntryFields(form)
    if (!fieldResult.valid) {
      ElMessage.warning(fieldResult.message)
      return false
    }
    const rowResult = validateContractRows(contract.contractInfos.value, {
      requireNonEmptyRows: true
    })
    if (!rowResult.valid) {
      ElMessage.warning(rowResult.message)
      return false
    }
    return true
  }

  function buildPayload(): StaffEntrySavePayload {
    return buildStaffEntrySavePayload({
      form,
      rows: contract.contractInfos.value,
      settingEnableStatus: contract.settingEnableStatus.value,
      wfTitle: defWfTitle.value
    })
  }

  const handleSave = () =>
    base.handleSave({
      validate: checkForm,
      onSave: async () => {
        const res = await saveStaffEntryApi(buildPayload())
        base.applySavedWfInstId(extractSavedWfInstId(res))
      }
    })

  /** onSubmit / doSubmit（选人回调回写 nextStaffId，旧 selDealManOk 语义） */
  const handleSubmit = () =>
    base.handleSubmit({
      taskId: base.routeTaskId.value,
      validate: checkForm,
      onSubmit: async (nextStaffId) => {
        if (nextStaffId !== undefined && nextStaffId !== null) {
          form.nextStaffId = nextStaffId
        }
        await submitStaffEntryApi(buildPayload())
      }
    })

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
    sectionPendingCounts,
    filledRequired,
    totalRequired,
    saveHint,
    flowState: base.flowState,
    shellActions: base.shellActions,
    actionController: base.actionController,
    opinion: base.opinion,
    switchType: base.switchType,
    stateList,
    dutyList,
    postList,
    orgDialogVisible,
    staffPickerVisible,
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
    postChange,
    onOrgConfirmed,
    onSuperiorConfirmed,
    handleSave,
    handleSubmit,
    handleFinishProc: base.handleFinishProc,
    handleBackDirect: base.handleBackDirect,
    handleRecall: base.handleRecall,
    handleCancel: base.handleCancel,
    handlePrint: base.handlePrint
  }
}
