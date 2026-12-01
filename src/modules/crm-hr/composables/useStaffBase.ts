/**
 * 员工管理页基础状态与动作（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue（树点击/列表/工具栏/保存）、src/views/crm/staff/StaffGrid.vue（列表交互）、
 * src/views/crm/staff/StaffEdit.vue（弹窗表单）、src/views/crm/staff/StaffSelector.vue（选人）
 * 落实 LI-093：② 保存前四段校验全部阻断；③ 兼职选择目标显式区分主表/行索引。
 */

import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addStaffApi,
  deleteStaffApi,
  disableStaffApi,
  disableStaffBatchApi,
  enableStaffApi,
  enableStaffBatchApi,
  getStaffBaseInfoApi,
  pagePostApi,
  pageStaffApi,
  pageStaffStateApi,
  pageStationApi,
  updateStaffApi,
  type CrmStaffItem,
  type PostItem,
  type StaffSavePayload,
  type StationItem,
  type StaffStateItem
} from '@/api/crm/hr'
import { useAuthStore } from '@/stores/auth'
import type { OrgTreeNode } from '@/api/sys/org'
import type { PartTimeRowModel, StaffFormModel, StaffQueryModel } from '../types'
import { checkBatchSelection, extractBatchIds } from './crmHrPure'
import {
  buildStaffSavePayload,
  createStaffQuery,
  isCrmStaffRows,
  mergeStaffEditRow,
  validateStaffSubmit
} from './staffPure'

/** 左侧机构树选中节点信息 */
export interface SelectedOrgInfo {
  orgId: number | string
  entId: number | string
  orgName: string
}

export function useStaffBase() {
  const query = reactive<StaffQueryModel>(createStaffQuery())
  const list = ref<CrmStaffItem[]>([])
  const total = ref(0)
  const loading = ref(false)
  const loadError = ref<string | boolean>(false)
  const selectedRows = ref<CrmStaffItem[]>([])
  const tableRef = ref<{ clearSelection: () => void } | null>(null)

  /** 左侧机构树选中节点（旧 Staff.vue:1268-1285） */
  const selectedOrg = ref<SelectedOrgInfo>({ orgId: '', entId: '', orgName: '' })
  /** 当前选中员工（驱动详细信息页签，旧 staffId） */
  const selectedStaff = ref<CrmStaffItem | null>(null)

  /** 员工状态下拉（旧 getStaffState:1101-1113，pageSize 10000） */
  const stateList = ref<StaffStateItem[]>([])
  /** 职务下拉（旧 listPost:1123-1131 调 /staff/post/page 全量；命名与旧相反，此处按语义命名） */
  const dutyList = ref<PostItem[]>([])
  /** 岗位下拉（旧 listDuty:1114-1122 调 /staff/station/page 全量） */
  const stationList = ref<StationItem[]>([])
  /** 岗位下拉按职务过滤的缓存（兼职行各自维护，旧 partTimePostList） */
  const partTimeStationList = ref<Record<number, StationItem[]>>({})

  /** 编辑弹窗状态 */
  const dialogVisible = ref(false)
  const editingRow = ref<CrmStaffItem | null>(null)

  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离环境
  }

  /** 跨企业写保护（旧 StaffGrid.vue:194-196 isDisabled：选中机构 entId 与登录用户 entId 不同即禁用） */
  const crossEnterprise = computed(() => {
    const userEntId = authStore?.userInfo?.entId
    if (userEntId === undefined || userEntId === null || userEntId === '') {
      return true
    }
    return String(selectedOrg.value.entId ?? '') !== String(userEntId)
  })

  /** 分页查询员工（旧 StaffGrid.vue:211-242 loadData） */
  async function loadData() {
    loading.value = true
    loadError.value = false
    try {
      const res = await pageStaffApi({
        pageNo: query.pageNo,
        pageSize: query.pageSize,
        entId: query.entId,
        orgId: query.orgId,
        staffName: query.staffName,
        stationName: query.stationName,
        deleteMark: query.deleteMark,
        state: query.state
      })
      list.value = res.list || []
      total.value = res.total || 0
    } catch (error) {
      list.value = []
      total.value = 0
      loadError.value =
        error instanceof Error && error.message.trim()
          ? error.message.trim()
          : '员工列表加载失败，请稍后重试'
    } finally {
      loading.value = false
    }
  }

  /** 加载弹窗下拉数据源 */
  async function loadDictSources() {
    try {
      const stateRes = await pageStaffStateApi({
        entId: '',
        state: 1,
        deleteMark: 0,
        stateName: '',
        pageNo: 1,
        pageSize: 10000
      })
      stateList.value = stateRes.list || []
    } catch {
      stateList.value = []
    }
    try {
      const postRes = await pagePostApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      dutyList.value = postRes.list || []
    } catch {
      dutyList.value = []
    }
    try {
      const stationRes = await pageStationApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      stationList.value = stationRes.list || []
    } catch {
      stationList.value = []
    }
  }

  /** 按职务过滤岗位下拉（旧 StaffEdit.vue:578-588 postChange；兼职行走 :592-606） */
  async function loadStationsByPost(postId: number | string, partTimeIndex?: number) {
    if (!postId) {
      if (partTimeIndex !== undefined) {
        partTimeStationList.value[partTimeIndex] = []
      }
      return
    }
    try {
      // 旧 partTimePostChange 用 pageSize 10000，主表 postChange 用 100000，分别保留
      const res = await pageStationApi({
        pageNo: 1,
        pageSize: partTimeIndex === undefined ? 100000 : 10000,
        deleteMark: 0,
        postId
      })
      if (partTimeIndex === undefined) {
        stationList.value = res.list || []
      } else {
        partTimeStationList.value[partTimeIndex] = res.list || []
      }
    } catch {
      if (partTimeIndex === undefined) {
        stationList.value = []
      } else {
        partTimeStationList.value[partTimeIndex] = []
      }
    }
  }

  function clearSelection() {
    selectedRows.value = []
    tableRef.value?.clearSelection()
  }

  /** 表格勾选变化（OaTable 出参为 unknown[]，经契约守卫收窄为员工行，杜绝 as 强转） */
  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = isCrmStaffRows(rows) ? rows : []
  }

  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
    query.pageSize = params.pageSize
    loadData()
  }

  function handleSearch() {
    query.pageNo = 1
    loadData()
  }

  function handleReset() {
    const defaults = createStaffQuery()
    query.staffName = defaults.staffName
    query.stationName = defaults.stationName
    query.state = defaults.state
    query.pageNo = 1
    loadData()
  }

  /** 机构树节点点击（旧 Staff.vue:1268-1285：设 orgId/entId/orgName，清空选中员工并回第 1 页） */
  function handleOrgNodeClick(node: OrgTreeNode) {
    selectedOrg.value = {
      orgId: node.orgId ?? '',
      entId: node.entId ?? '',
      orgName: node.orgName ?? node.fullName ?? node.shortName ?? ''
    }
    query.orgId = selectedOrg.value.orgId
    query.entId = selectedOrg.value.entId
    selectedStaff.value = null
    query.pageNo = 1
    loadData()
  }

  /** 员工行点击（旧 Staff.vue:1255-1264：设 staffId 并加载详情/附件/经历） */
  function handleStaffRowClick(row: CrmStaffItem) {
    selectedStaff.value = row
  }

  /** 新增（旧 doStaffAdd:1288-1295：未选机构时提示） */
  function handleAdd() {
    if (!(selectedOrg.value.orgId && Number(selectedOrg.value.orgId) > 0)) {
      ElMessage.warning('请选择新增员工所属的机构！')
      return
    }
    editingRow.value = null
    dialogVisible.value = true
  }

  /**
   * 编辑员工：先以 /staff/base/info 拉取最新详情，再与列表行合并后打开弹窗
   * - 后端 GET /staff/base/info 不返回 partTimeInfoList（详情接口未查兼职表），
   *   故兼职列表保留列表行数据，避免保存时后端先软删再全量重插导致既有兼职丢失
   * - 详情拉取失败时回退为列表行（与旧前端「直接用行数据编辑」行为一致）
   */
  async function handleEdit(row: CrmStaffItem) {
    let merged: CrmStaffItem = row
    try {
      const info = await getStaffBaseInfoApi(row.staffId)
      merged = mergeStaffEditRow(row, info)
    } catch {
      merged = row
    }
    editingRow.value = merged
    dialogVisible.value = true
  }

  /** 删除（旧 doStaffDelete:1302-1312，确认「您确认删除员工吗？」，body 裸 id 数组） */
  async function handleDelete(row: CrmStaffItem) {
    try {
      await ElMessageBox.confirm('您确认删除员工吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteStaffApi([row.staffId])
    ElMessage.success('删除成功！')
    query.pageNo = 1
    loadData()
  }

  /** 停用（旧 doStaffStop:1313-1323） */
  async function handleDisable(row: CrmStaffItem) {
    try {
      await ElMessageBox.confirm(`您确认停用员工【${row.staffName}】吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await disableStaffApi(row.staffId)
    ElMessage.success('停用成功！')
    loadData()
  }

  /** 启用（旧 doStaffStart:1324-1334） */
  async function handleEnable(row: CrmStaffItem) {
    try {
      await ElMessageBox.confirm(`您确认启用员工【${row.staffName}】吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await enableStaffApi(row.staffId)
    ElMessage.success('启用成功！')
    loadData()
  }

  /** 批量操作（旧 StaffGrid.vue:261-305 batchOption） */
  async function handleBatch(op: 'delete' | 'enable' | 'disable') {
    const check = checkBatchSelection(selectedRows.value, op, 'staffId')
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    const confirmText =
      op === 'delete'
        ? '您确认删除选中的信息吗？'
        : op === 'enable'
          ? '您确认启用选中的信息吗？'
          : '您确认停用选中的信息吗？'
    try {
      await ElMessageBox.confirm(confirmText, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    const ids = extractBatchIds(selectedRows.value, 'staffId')
    if (op === 'delete') {
      await deleteStaffApi(ids)
      ElMessage.success('删除成功！')
      query.pageNo = 1
    } else if (op === 'enable') {
      await enableStaffBatchApi(ids)
      ElMessage.success('启用成功！')
    } else {
      await disableStaffBatchApi(ids)
      ElMessage.success('停用成功！')
    }
    clearSelection()
    loadData()
  }

  /**
   * 保存员工（LI-093 ②：四段校验全部阻断后才提交）
   * 旧 Staff.vue:1357-1376 三段校验 toast 后无 return 仍继续提交
   */
  async function handleSubmit(params: {
    form: StaffFormModel
    partTimeInfoList: PartTimeRowModel[]
  }) {
    const check = validateStaffSubmit(params.form, params.partTimeInfoList)
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return false
    }
    const payload: StaffSavePayload = buildStaffSavePayload({
      form: params.form,
      partTimeInfoList: params.partTimeInfoList,
      selectedOrgId: selectedOrg.value.orgId
    })
    if (payload.staffId) {
      await updateStaffApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addStaffApi(payload)
      ElMessage.success('添加成功！')
    }
    dialogVisible.value = false
    loadData()
    return true
  }

  function init() {
    loadDictSources()
    loadData()
  }

  return {
    query,
    list,
    total,
    loading,
    loadError,
    selectedRows,
    tableRef,
    selectedOrg,
    selectedStaff,
    stateList,
    dutyList,
    stationList,
    partTimeStationList,
    dialogVisible,
    editingRow,
    crossEnterprise,
    init,
    loadData,
    loadDictSources,
    loadStationsByPost,
    clearSelection,
    handleSelectionChange,
    handlePaginationChange,
    handleSearch,
    handleReset,
    handleOrgNodeClick,
    handleStaffRowClick,
    handleAdd,
    handleEdit,
    handleDelete,
    handleDisable,
    handleEnable,
    handleBatch,
    handleSubmit
  }
}
