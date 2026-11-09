/**
 * 员工状态管理页状态与动作（T-0022：/crm/staffstate）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/state/StaffState.vue（分页/增改删/启停/批量，无查询栏）
 */

import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addStaffStateApi,
  deleteStaffStateApi,
  deleteStaffStateBatchApi,
  disableStaffStateApi,
  disableStaffStateBatchApi,
  enableStaffStateApi,
  enableStaffStateBatchApi,
  pageStaffStateApi,
  updateStaffStateApi,
  type StaffStateItem,
  type StaffStateSavePayload
} from '@/api/crm/hr'
import type { StaffStateQueryModel } from '../types'
import { checkBatchSelection, extractBatchIds } from './crmHrPure'

/** 员工状态查询默认值（旧 StaffState.vue:172-177 filter + 分页） */
function createQuery(): StaffStateQueryModel {
  return {
    pageNo: 1,
    pageSize: 10,
    entId: '',
    state: '',
    deleteMark: '',
    stateName: ''
  }
}

export function useStaffState() {
  const query = reactive<StaffStateQueryModel>(createQuery())
  const list = ref<StaffStateItem[]>([])
  const total = ref(0)
  const loading = ref(false)
  const selectedRows = ref<StaffStateItem[]>([])
  const tableRef = ref<{ clearSelection: () => void } | null>(null)

  /** 弹窗状态 */
  const dialogVisible = ref(false)
  const editingRow = ref<StaffStateItem | null>(null)

  /** 分页查询（参数恒含四个空串过滤字段，接口契约零改动） */
  async function loadData() {
    loading.value = true
    try {
      const res = await pageStaffStateApi({ ...query })
      list.value = res.list || []
      total.value = res.total || 0
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function clearSelection() {
    selectedRows.value = []
    tableRef.value?.clearSelection()
  }

  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = rows as StaffStateItem[]
  }

  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadData()
  }

  function handleAdd() {
    editingRow.value = null
    dialogVisible.value = true
  }

  function handleEdit(row: StaffStateItem) {
    editingRow.value = row
    dialogVisible.value = true
  }

  /** 新增/修改保存（state/isDisable 由调用方把布尔转 1/0） */
  async function handleSubmit(payload: StaffStateSavePayload) {
    if (payload.stateId === '' || payload.stateId === undefined || payload.stateId === null) {
      await addStaffStateApi(payload)
      ElMessage.success('保存成功！')
    } else {
      await updateStaffStateApi(payload)
      ElMessage.success('保存成功！')
    }
    dialogVisible.value = false
    loadData()
  }

  /** 单条删除（确认「您确认要删除该员工状态?」→ 回第 1 页） */
  async function handleDelete(row: StaffStateItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该员工状态?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteStaffStateApi(row.stateId)
    ElMessage.success('删除成功！')
    query.pageNo = 1
    loadData()
  }

  /** 单条启用（确认「您确认启用该员工状态?」） */
  async function handleEnable(row: StaffStateItem) {
    try {
      await ElMessageBox.confirm('您确认启用该员工状态?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await enableStaffStateApi(row.stateId)
    ElMessage.success('启用成功！')
    loadData()
  }

  /** 单条停用（确认「您确认停用该员工状态?」） */
  async function handleDisable(row: StaffStateItem) {
    try {
      await ElMessageBox.confirm('您确认停用该员工状态?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await disableStaffStateApi(row.stateId)
    ElMessage.success('停用成功！')
    loadData()
  }

  /** 批量操作（复刻旧 checkBatchOption 前置校验；删除后回第 1 页，启停保持当前页） */
  async function handleBatch(op: 'delete' | 'enable' | 'disable') {
    const check = checkBatchSelection(
      selectedRows.value as unknown as Array<Record<string, unknown>>,
      op,
      'stateId'
    )
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    const ids = extractBatchIds(
      selectedRows.value as unknown as Array<Record<string, unknown>>,
      'stateId'
    )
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
    if (op === 'delete') {
      await deleteStaffStateBatchApi(ids)
      ElMessage.success('删除成功！')
      query.pageNo = 1
    } else if (op === 'enable') {
      await enableStaffStateBatchApi(ids)
      ElMessage.success('启用成功！')
    } else {
      await disableStaffStateBatchApi(ids)
      ElMessage.success('停用成功！')
    }
    clearSelection()
    loadData()
  }

  return {
    query,
    list,
    total,
    loading,
    selectedRows,
    tableRef,
    dialogVisible,
    editingRow,
    loadData,
    clearSelection,
    handleSelectionChange,
    handlePaginationChange,
    handleAdd,
    handleEdit,
    handleSubmit,
    handleDelete,
    handleEnable,
    handleDisable,
    handleBatch
  }
}
