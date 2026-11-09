/**
 * 岗位管理页状态与动作（T-0022：/crm/post）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/post_manage/Post.vue（分页/职务下拉源/增改删/启停/批量）
 */

import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addStationApi,
  deleteStationApi,
  deleteStationBatchApi,
  disableStationApi,
  disableStationBatchApi,
  enableStationApi,
  enableStationBatchApi,
  pagePostApi,
  pageStationApi,
  updateStationApi,
  type PostItem,
  type StationItem,
  type StationSavePayload
} from '@/api/crm/hr'
import type { StationQueryModel } from '../types'
import { checkBatchSelection, extractBatchIds } from './crmHrPure'

/** 岗位查询默认值（旧 Post.vue:265-268） */
function createQuery(): StationQueryModel {
  return { pageNo: 1, pageSize: 10, deleteMark: 0 }
}

export function useStationManage() {
  const query = reactive<StationQueryModel>(createQuery())
  const list = ref<StationItem[]>([])
  const total = ref(0)
  const loading = ref(false)
  const selectedRows = ref<StationItem[]>([])
  const tableRef = ref<{ clearSelection: () => void } | null>(null)

  /** 职务下拉数据源（旧 listPost:281-299：全量拉取，text=shortName、value=postId） */
  const dutyList = ref<Array<{ value: number | string; label: string }>>([])

  /** 弹窗状态 */
  const dialogVisible = ref(false)
  const editingRow = ref<StationItem | null>(null)

  async function loadData() {
    loading.value = true
    try {
      const res = await pageStationApi({ ...query })
      list.value = res.list || []
      total.value = res.total || 0
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  /** 加载职务下拉（旧 Post.vue:281-299，pageSize 100000） */
  async function loadDutyList() {
    try {
      const res = await pagePostApi({ pageNo: 1, pageSize: 100000, deleteMark: 0 })
      dutyList.value = (res.list || []).map((item: PostItem) => ({
        value: item.postId,
        label: item.shortName ?? ''
      }))
    } catch {
      dutyList.value = []
    }
  }

  function clearSelection() {
    selectedRows.value = []
    tableRef.value?.clearSelection()
  }

  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = rows as StationItem[]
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

  function handleEdit(row: StationItem) {
    editingRow.value = row
    dialogVisible.value = true
  }

  async function handleSubmit(payload: StationSavePayload) {
    if (payload.stationId === '' || payload.stationId === undefined || payload.stationId === null) {
      await addStationApi(payload)
    } else {
      await updateStationApi(payload)
    }
    ElMessage.success('保存成功！')
    dialogVisible.value = false
    loadData()
  }

  /** 单条删除（确认「您确认要删除该岗位?」→ 回第 1 页） */
  async function handleDelete(row: StationItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该岗位?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteStationApi(row.stationId)
    ElMessage.success('删除成功！')
    query.pageNo = 1
    loadData()
  }

  /** 单条启用（旧 startPost:426-433 无确认弹窗，直接调用，原样保留） */
  async function handleEnable(row: StationItem) {
    await enableStationApi(row.stationId)
    ElMessage.success('启用成功！')
    loadData()
  }

  /** 单条停用（确认「您确认停用该岗位?」） */
  async function handleDisable(row: StationItem) {
    try {
      await ElMessageBox.confirm('您确认停用该岗位?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await disableStationApi(row.stationId)
    ElMessage.success('停用成功！')
    loadData()
  }

  /** 批量操作（删除后保持当前页，旧 Post.vue:357-361 不重置 pageNo） */
  async function handleBatch(op: 'delete' | 'enable' | 'disable') {
    const check = checkBatchSelection(
      selectedRows.value as unknown as Array<Record<string, unknown>>,
      op,
      'stationId'
    )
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
    const ids = extractBatchIds(
      selectedRows.value as unknown as Array<Record<string, unknown>>,
      'stationId'
    )
    if (op === 'delete') {
      await deleteStationBatchApi(ids)
      ElMessage.success('删除成功！')
    } else if (op === 'enable') {
      await enableStationBatchApi(ids)
      ElMessage.success('启用成功！')
    } else {
      await disableStationBatchApi(ids)
      ElMessage.success('停用成功！')
    }
    clearSelection()
    loadData()
  }

  function init() {
    loadDutyList()
    loadData()
  }

  return {
    query,
    list,
    total,
    loading,
    selectedRows,
    tableRef,
    dutyList,
    dialogVisible,
    editingRow,
    init,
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
