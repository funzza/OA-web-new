/**
 * 员工入职表单状态与流程动作编排
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 B
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 表单字段：StaffEntryApply.vue:442-633（data.form 逐字段）
 * - 状态下拉/岗位/职务分页与职务联动：StaffEntryApply.vue:941-982
 * - 选机构/选上级：StaffEntryApply.vue:985-1003
 * - 身份证反推生日年龄：StaffEntryApply.vue:745-772
 * - 详情回填：StaffEntryApply.vue:852-924
 * - 校验链：StaffEntryApply.vue:1237-1294；保存/提交：:1222-1235,1297-1332
 * - 载荷组装：:1334-1397；动态标题：:820-829
 * 流程 6 状态、动作栏与 wfBaseMsg 编排统一走 useHrStaffFlowBase（共享地基，只读使用）。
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
import { useHrStaffFlowBase, extractSavedWfInstId } from '../composables/useHrStaffFlowBase'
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
import { computeStaffEntryProgress, normalizeImportanceValue } from './hrStaffProgress'
import { formatDateText } from '../types'

/** 员工入职表单模型（旧 StaffEntryApply.vue:442-633 逐字段，键名与提交载荷零改动） */
export type StaffEntryFormModel = {
  staffId: number | string
  importance: number | string
  nextStaffId: number | string | null
  wfTitle: string
  wfId: number | string | null
  wfInstId: number | string | null
  applyManName: string
  applyMan: number | string | null
  createOrgName: string
  applyDate: string
  /** 员工状态（/staff/state/page 下拉） */
  staffState: number | string
  staffName: string
  sex: number | string
  /** 员工机构 */
  orgId: number | string
  orgName: string
  /** 员工上级 */
  superior: string
  superiorId: number | string
  /** 职务（/staff/post/page） */
  postId: number | string
  /** 岗位（/staff/station/page） */
  stationId: number | string
  company: string
  project: string
  jobLevel: number | string
  officeDate: string
  birthday: string
  birthdayMonth: number | string
  age: number | string
  mobile: string
  email: string
  emergency: string
  emergencyPhone: string
  province: string
  county: string
  idCard: string
  address: string
  isHide?: number | string
}

/** 新建态默认值（旧 StaffEntryApply.vue:864-868 的 else 分支） */
function createDefaultForm(): StaffEntryFormModel {
  return {
    staffId: '',
    importance: '1',
    nextStaffId: '',
    wfTitle: '',
    wfId: '',
    wfInstId: '',
    applyManName: '',
    applyMan: '',
    createOrgName: '',
    applyDate: '',
    staffState: '',
    staffName: '',
    sex: '',
    orgId: '',
    orgName: '',
    superior: '',
    superiorId: '',
    postId: '',
    stationId: '',
    company: '',
    project: '',
    jobLevel: '',
    officeDate: '',
    birthday: '',
    birthdayMonth: '',
    age: '',
    mobile: '',
    email: '',
    emergency: '',
    emergencyPhone: '',
    province: '',
    county: '',
    idCard: '',
    address: ''
  }
}

export function useStaffEntryForm() {
  const route = useRoute()
  const authStore = useAuthStore()

  const form = reactive<StaffEntryFormModel>(createDefaultForm())
  const contract = useContractSignShared()

  /** 员工状态下拉（旧 stateList） */
  const stateList = ref<StaffStateItem[]>([])
  /** 职务下拉（旧 dutyList，来自 /staff/post/page） */
  const dutyList = ref<PostItem[]>([])
  /** 岗位下拉（旧 postList，来自 /staff/station/page） */
  const postList = ref<StationItem[]>([])

  const orgDialogVisible = ref(false)
  const staffPickerVisible = ref(false)

  const base = useHrStaffFlowBase(form)
  const isFormEdit = computed(() => base.flowState.value.isFormEdit)

  /** 动态流程标题（旧 :820-829 defWfTitle） */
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
  const saveHint = computed(() => progressState.value.saveHint)

  function resolveStationName(): string {
    const station = postList.value.find((item) => String(item.stationId) === String(form.stationId))
    return station?.shortName ?? ''
  }

  /** 旧 :941-952：员工状态分页（entId/state/deleteMark/stateName/pageNo/pageSize 六个参数恒传） */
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

  /** 旧 :953-961：岗位分页初始（listDuty 实际拉的是 /staff/station/page） */
  async function loadStationList() {
    try {
      const res = await pageStationApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      postList.value = res.list || []
    } catch {
      postList.value = []
    }
  }

  /** 旧 :962-970：职务分页初始（listPost 实际拉的是 /staff/post/page） */
  async function loadPostList() {
    try {
      const res = await pagePostApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      dutyList.value = res.list || []
    } catch {
      dutyList.value = []
    }
  }

  /**
   * 旧 :972-982 postChange：职务变更后按 postId 重拉岗位列表
   * 注意：旧代码不清空已选岗位（stationId 保留），此处保持原行为不做"优化"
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

  /** 旧 :985-997 onOrgInputSelect / orgDoNodeClickHandler */
  function onOrgConfirmed(node: OrgTreeNode) {
    form.orgId = node.orgId
    form.orgName = node.fullName || node.shortName || ''
    orgDialogVisible.value = false
  }

  /** 旧 :989-1003 onStaffInputSelect / staffDoRowClickHandler */
  function onSuperiorConfirmed(staff: StaffItem | StaffItem[]) {
    // OaStaffPickerDialog 的 confirm 载荷为 StaffItem | StaffItem[]；本弹窗为单选，取首个
    const picked = Array.isArray(staff) ? staff[0] : staff
    if (!picked) return
    form.superior = picked.staffName
    form.superiorId = picked.staffId
    staffPickerVisible.value = false
  }

  /** 旧 :875-924 getDetail：三段详情合入 + 合同行映射 + 已签章附件 */
  let isInitializing = false

  function resetFormState() {
    isInitializing = true
    Object.assign(form, createDefaultForm())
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
      form.importance = normalizeImportanceValue(form.importance)
      if (form.sex !== '' && form.sex !== null && form.sex !== undefined) {
        form.sex = Number(form.sex)
      }
      if (form.jobLevel !== '' && form.jobLevel !== null && form.jobLevel !== undefined) {
        form.jobLevel = Number(form.jobLevel)
      }
      // 旧代码把后端时间戳原值赋给日期字段（只读态显示裸时间戳），此处统一规范化为 YYYY-MM-DD
      form.applyDate = formatDateText(form.applyDate as string)
      form.officeDate = formatDateText(form.officeDate as string)
      form.birthday = formatDateText(form.birthday as string)
      if (String(form.idCard ?? '').length === 18) {
        const derived = deriveBirthInfoFromIdCard(String(form.idCard))
        if (!form.birthday) form.birthday = derived.birthday
        if (
          form.birthdayMonth === '' ||
          form.birthdayMonth === null ||
          form.birthdayMonth === undefined
        ) {
          form.birthdayMonth = derived.birthdayMonth
        }
        if (form.age === '' || form.age === null || form.age === undefined) {
          form.age = derived.age
        }
      }
      contract.contractInfos.value = mapDetailContractRows(detail.staffContractList)
      contract.signedAttachs.value = detail.onlineSealAttachInfos || []
    } finally {
      isInitializing = false
    }
  }

  /** 旧 :864-868 新建态默认值（注意：员工机构 orgName 不预填，须经选机构弹窗） */
  function fillNewFormDefaults() {
    form.applyDate = formatDateText(new Date())
    form.applyMan = String(authStore.userInfo?.userId ?? '')
    form.applyManName = authStore.userInfo?.userName ?? ''
    form.createOrgName = authStore.userInfo?.orgName ?? ''
    form.wfId = (route.query.wfId as string) ?? ''
  }

  /** 旧 :852-873 init */
  async function init() {
    resetFormState()
    const instId = route.query.wfInstId
    if (instId && Number(instId) > 0) {
      form.wfInstId = instId as string
      await Promise.all([
        loadStaffState(),
        loadStationList(),
        loadPostList(),
        contract.loadSignEnableStatus()
      ])
      await loadDetail(instId as string)
    } else {
      fillNewFormDefaults()
      await Promise.all([
        loadStaffState(),
        loadStationList(),
        loadPostList(),
        contract.loadSignEnableStatus()
      ])
    }
  }

  /** 旧 :745-772 watch idCard：18 位身份证反推出生日期/月份/年龄 */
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

  /** 旧 :1237-1294 onCheckForm：先表单必填/格式，再合同行校验链 */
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

  /** 旧 :1334-1397 initformInfo */
  function buildPayload(): StaffEntrySavePayload {
    return buildStaffEntrySavePayload({
      form,
      rows: contract.contractInfos.value,
      settingEnableStatus: contract.settingEnableStatus.value,
      wfTitle: defWfTitle.value
    })
  }

  /** 旧 :1222-1235 onSave */
  const handleSave = () =>
    base.handleSave({
      validate: checkForm,
      onSave: async () => {
        const res = await saveStaffEntryApi(buildPayload())
        // 旧 StaffEntryApply.vue:1233 直接取 res.data 作为 wfInstId（响应体即 ID 本身）
        base.applySavedWfInstId(extractSavedWfInstId(res))
      }
    })

  /** 旧 :1297-1332 onSubmit / doSubmit（选人回调回写 nextStaffId，旧 selDealManOk:1156-1160） */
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
