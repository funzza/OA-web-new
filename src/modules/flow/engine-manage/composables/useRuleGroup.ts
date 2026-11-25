/**
 * 流程规则组与虚拟部门人员配置 composable
 * 虚拟部门管理页签状态由 FlowRuleGroupView.vue 承载（D18 单文件 400 行门禁拆分），校验纯函数抽离至 ruleGroupPure.ts 并在此重导出。
 * 接口契约：src/api/flow/engineManage.ts 的 /flowGroup/* 系列（路径与字段零改动）
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  addFlowGroupApi,
  deleteFlowGroupApi,
  listWfInfoApi,
  pageFlowGroupApi,
  pageFlowGroupStaffApi,
  pageVirtualOrgApi,
  removeFlowGroupStaffApi,
  startFlowGroupApi,
  stopFlowGroupApi,
  updateFlowGroupApi,
  type FlowGroupItem,
  type FlowGroupSavePayload,
  type FlowGroupStaffItem
} from '@/api/flow/engineManage'
import type { FlowGroupFormModel } from '../types'
import { normalizeEngineNumber } from './engineManagePure'
import {
  confirmRuleGroupAction as confirmAction,
  validateFlowGroupForm,
  validateVirtualOrgForm,
  type RuleGroupHooks,
  type RuleGroupOption,
  type RuleGroupSource
} from './ruleGroupPure'

export {
  validateFlowGroupForm,
  validateVirtualOrgForm,
  type RuleGroupHooks,
  type RuleGroupOption,
  type RuleGroupSource
}

/**
 * 规则组工作台状态与接口编排
 * 独立页面（embedded=false）与 /flow/apply 内嵌面板（embedded=true）共用
 */
export function useRuleGroup(source: RuleGroupSource, hooks: RuleGroupHooks = {}) {
  // ---------- 规则组查询（旧 RuleGroupGrid paramData：pageNo/pageSize/wfId/groupName） ----------
  const groupQuery = reactive({
    pageNo: 1,
    pageSize: 10,
    groupName: '',
    wfId: null as number | string | null,
    targetOrgId: null as number | string | null
  })
  const groupLoading = ref(false)
  const groupList = ref<FlowGroupItem[]>([])
  const groupTotal = ref(0)
  const selectedGroup = ref<FlowGroupItem | null>(null)

  // ---------- 规则组员工查询（旧 RuleGroupStaffGrid paramData） ----------
  const staffQuery = reactive({ groupId: null as number | string | null, pageNo: 1, pageSize: 10 })
  const staffLoading = ref(false)
  const staffList = ref<FlowGroupStaffItem[]>([])
  const staffTotal = ref(0)
  const staffSelectedIds = ref<Array<number | string>>([])

  // ---------- 下拉选项 ----------
  const wfFilterOptions = ref<RuleGroupOption[]>([{ value: '', label: '全部流程类型' }])
  const virtualOrgOptions = ref<RuleGroupOption[]>([])

  // ---------- 规则组编辑弹窗 ----------
  const groupDialogVisible = ref(false)
  const groupForm = reactive<FlowGroupFormModel>({
    groupName: '',
    groupDesc: '',
    wfId: undefined,
    targetOrgId: undefined,
    targetOrgName: '',
    state: 1
  })

  // ---------- 添加员工弹窗 ----------
  const staffDialogVisible = ref(false)

  // ===================== 数据加载 =====================

  async function loadGroupData() {
    groupLoading.value = true
    try {
      const res = await pageFlowGroupApi({
        pageNo: groupQuery.pageNo,
        pageSize: groupQuery.pageSize,
        groupName: groupQuery.groupName.trim() || undefined,
        // 空值统一不传（el-option 不接受 null 值，空选项用空串承载）
        wfId: groupQuery.wfId || undefined,
        targetOrgId: groupQuery.targetOrgId || undefined
      })
      groupList.value = res.list || []
      groupTotal.value = res.total || 0
    } finally {
      groupLoading.value = false
    }
  }

  async function loadStaffData() {
    if (!staffQuery.groupId) {
      staffList.value = []
      staffTotal.value = 0
      return
    }
    staffLoading.value = true
    try {
      const res = await pageFlowGroupStaffApi({
        groupId: staffQuery.groupId,
        pageNo: staffQuery.pageNo,
        pageSize: staffQuery.pageSize
      })
      staffList.value = res.list || []
      staffTotal.value = res.total || 0
    } finally {
      staffLoading.value = false
    }
  }

  /** 流程类型下拉（旧 Index.vue loadWfTypeOptions：getWfList；空选项用空串，LI-080） */
  async function loadWfOptions() {
    const list = await listWfInfoApi()
    wfFilterOptions.value = [
      { value: '', label: '全部流程类型' },
      ...(list || []).map((item) => ({
        value: (item.wfId ?? '') as number | string,
        label: item.wfName || ''
      }))
    ]
  }

  /** 规则组编辑弹窗的虚拟部门下拉（旧 virtualOrg.listAll：pageSize 9999 + isVirtual 1） */
  async function loadVirtualOrgOptions() {
    const res = await pageVirtualOrgApi({ pageNo: 1, pageSize: 9999, isVirtual: 1 })
    virtualOrgOptions.value = (res.list || []).map((item) => ({
      value: (item.orgId ?? '') as number | string,
      label: item.fullName || item.orgName || ''
    }))
  }

  // ===================== 选中联动 =====================

  function setSelectedGroup(group: FlowGroupItem | null) {
    selectedGroup.value = group
    staffSelectedIds.value = []
    staffQuery.groupId = group?.groupId ?? null
    staffQuery.pageNo = 1
    loadStaffData()
    hooks.onGroupSelected?.(group)
  }

  function clearSelectedGroup() {
    if (selectedGroup.value) setSelectedGroup(null)
  }

  function onGroupRowClick(row: unknown) {
    setSelectedGroup(row as FlowGroupItem)
  }

  // ===================== 规则组筛选与分页 =====================

  function handleGroupSearch() {
    groupQuery.pageNo = 1
    loadGroupData()
  }

  function handleGroupReset() {
    groupQuery.groupName = ''
    groupQuery.wfId = null
    groupQuery.pageNo = 1
    clearSelectedGroup()
    loadGroupData()
  }

  function handleGroupFilterChange() {
    groupQuery.pageNo = 1
    clearSelectedGroup()
    loadGroupData()
  }

  function handleGroupPagination(params: { pageNo: number; pageSize: number }) {
    groupQuery.pageNo = params.pageNo
    groupQuery.pageSize = params.pageSize
    loadGroupData()
  }

  function handleStaffPagination(params: { pageNo: number; pageSize: number }) {
    staffQuery.pageNo = params.pageNo
    staffQuery.pageSize = params.pageSize
    loadStaffData()
  }

  // ===================== 规则组增删改停启 =====================

  function resetGroupForm() {
    groupForm.groupId = undefined
    groupForm.groupName = ''
    groupForm.groupDesc = ''
    // 旧 RuleGroupEdit.vue:126-129：新增模式用当前筛选 wfId 预填
    groupForm.wfId = groupQuery.wfId || undefined
    groupForm.targetOrgId = undefined
    groupForm.targetOrgName = ''
    groupForm.state = 1
  }

  function openGroupDialog(row: FlowGroupItem | null) {
    if (row) {
      groupForm.groupId = row.groupId ?? undefined
      groupForm.groupName = row.groupName || ''
      groupForm.groupDesc = row.groupDesc || ''
      groupForm.wfId = row.wfId ?? undefined
      groupForm.targetOrgId = row.targetOrgId ?? undefined
      groupForm.targetOrgName = row.targetOrgName || ''
      groupForm.state = normalizeEngineNumber(row.state, 1)
    } else {
      resetGroupForm()
    }
    groupDialogVisible.value = true
  }

  async function submitGroupForm() {
    const error = validateFlowGroupForm(groupForm)
    if (error) {
      ElMessage.warning(error)
      return
    }
    // 保存入参字段名与旧 RuleGroupEdit onOk 提交口径一致（说明为 groupDesc）
    const payload: FlowGroupSavePayload = {
      groupName: String(groupForm.groupName ?? '').trim(),
      groupDesc: String(groupForm.groupDesc ?? '').trim(),
      wfId: groupForm.wfId ?? undefined,
      targetOrgId: groupForm.targetOrgId ?? undefined,
      state: groupForm.state ?? 1
    }
    if (groupForm.groupId) payload.groupId = groupForm.groupId
    if (payload.groupId) {
      await updateFlowGroupApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addFlowGroupApi(payload)
      ElMessage.success('添加成功！')
    }
    groupDialogVisible.value = false
    loadGroupData()
  }

  async function deleteGroupRow(row: FlowGroupItem) {
    const ok = await confirmAction(
      '删除规则组【' + (row.groupName || '未知') + '】将同时移除组内所有员工，确认删除吗？'
    )
    if (!ok) return
    await deleteFlowGroupApi((row.groupId ?? '') as number | string)
    ElMessage.success('删除成功！')
    if (selectedGroup.value?.groupId === row.groupId) setSelectedGroup(null)
    loadGroupData()
  }

  async function stopGroupRow(row: FlowGroupItem) {
    const ok = await confirmAction('您确认停用规则组【' + (row.groupName || '未知') + '】吗？')
    if (!ok) return
    await stopFlowGroupApi((row.groupId ?? '') as number | string)
    ElMessage.success('已停用！')
    loadGroupData()
  }

  async function startGroupRow(row: FlowGroupItem) {
    const ok = await confirmAction('您确认启用规则组【' + (row.groupName || '未知') + '】吗？')
    if (!ok) return
    await startFlowGroupApi((row.groupId ?? '') as number | string)
    ElMessage.success('已启用！')
    loadGroupData()
  }

  // ===================== 规则组员工 =====================

  function handleStaffSelectionChange(rows: unknown[]) {
    staffSelectedIds.value = (rows as FlowGroupStaffItem[]).map((item) => item.staffId ?? '')
  }

  async function removeStaffRow(row: FlowGroupStaffItem) {
    const ok = await confirmAction('您确认移除员工【' + (row.staffName || '未知') + '】吗？')
    if (!ok) return
    await removeFlowGroupStaffApi({
      groupId: (staffQuery.groupId ?? '') as number | string,
      staffIds: [(row.staffId ?? '') as number | string]
    })
    ElMessage.success('移除成功！')
    staffSelectedIds.value = staffSelectedIds.value.filter((id) => id !== row.staffId)
    loadStaffData()
  }

  async function batchRemoveStaff() {
    if (!staffSelectedIds.value.length) {
      ElMessage.warning('请先选择要移除的员工。')
      return
    }
    const ok = await confirmAction(
      '您确认批量移除选中的' + staffSelectedIds.value.length + '名员工吗？'
    )
    if (!ok) return
    await removeFlowGroupStaffApi({
      groupId: (staffQuery.groupId ?? '') as number | string,
      staffIds: [...staffSelectedIds.value]
    })
    ElMessage.success('批量移除成功！')
    staffSelectedIds.value = []
    loadStaffData()
  }

  // ===================== 添加员工弹窗 =====================

  function openStaffDialog() {
    staffDialogVisible.value = true
  }

  function handleStaffAdded() {
    staffDialogVisible.value = false
    staffSelectedIds.value = []
    loadStaffData()
  }

  // ===================== 外部 props 同步与初始化 =====================

  watch(
    () => source.wfId,
    (val) => {
      groupQuery.wfId = val ?? null
      groupQuery.pageNo = 1
      clearSelectedGroup()
      loadGroupData()
    }
  )

  watch(
    () => source.targetOrgId,
    (val) => {
      groupQuery.targetOrgId = val ?? null
      groupQuery.pageNo = 1
      groupQuery.groupName = ''
      clearSelectedGroup()
      loadGroupData()
    }
  )

  watch(
    () => source.flowGroupId,
    (val) => {
      if (source.embedded && val) {
        staffQuery.groupId = val
        staffQuery.pageNo = 1
        loadStaffData()
      }
    }
  )

  function init() {
    // 初始 props 同步（watch 仅在 props 变化后触发，挂载时的初值需在此对齐）
    groupQuery.wfId = source.wfId ?? null
    groupQuery.targetOrgId = source.targetOrgId ?? null
    if (source.embedded) {
      if (source.flowGroupId) {
        staffQuery.groupId = source.flowGroupId
        loadStaffData()
      } else {
        loadGroupData()
      }
      return
    }
    loadGroupData()
    loadWfOptions()
    loadVirtualOrgOptions()
  }

  return {
    groupQuery,
    groupLoading,
    groupList,
    groupTotal,
    selectedGroup,
    staffQuery,
    staffLoading,
    staffList,
    staffTotal,
    staffSelectedIds,
    wfFilterOptions,
    virtualOrgOptions,
    groupDialogVisible,
    groupForm,
    staffDialogVisible,
    init,
    loadGroupData,
    onGroupRowClick,
    handleGroupSearch,
    handleGroupReset,
    handleGroupFilterChange,
    handleGroupPagination,
    handleStaffPagination,
    openGroupDialog,
    submitGroupForm,
    deleteGroupRow,
    stopGroupRow,
    startGroupRow,
    handleStaffSelectionChange,
    removeStaffRow,
    batchRemoveStaff,
    openStaffDialog,
    handleStaffAdded
  }
}
