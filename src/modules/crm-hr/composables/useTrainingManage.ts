/**
 * 培训管理页状态与动作（T-0022：/crm/training，左栏培训安排 + 右栏培训记录联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue（分页/增改删/组织人下拉）
 * 落实 LI-094：① onRecordOk 变量先声明后使用（旧 :554-563 data TDZ 致保存崩溃）；
 *              ② 左栏行点击按 trainName 联动过滤右栏（旧两表无行点击、右栏全量）。
 * T-0064：组织人下拉空串守卫、左栏选中高亮同步、计划增删后按最新列表重对齐联动过滤
 * （严防旧快照反向覆盖：选中行改名/删除后不得沿用过期 trainName）。
 */

import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  deleteTrainPlanApi,
  deleteTrainRecordApi,
  pageStaffApi,
  pageTrainPlanApi,
  pageTrainRecordApi,
  saveTrainPlanApi,
  saveTrainRecordApi,
  updateTrainPlanApi,
  updateTrainRecordApi,
  type StaffItem,
  type TrainPlanItem,
  type TrainPlanSavePayload,
  type TrainRecordItem,
  type TrainRecordSavePayload
} from '@/api/crm/hr'
import type { TrainPlanQueryModel, TrainRecordQueryModel } from '../types'

/** 左栏查询默认值（旧 Training.vue:243-247） */
function createPlanQuery(): TrainPlanQueryModel {
  return { pageNo: 1, pageSize: 10 }
}

/** 右栏查询默认值（旧 Training.vue:261-265 + LI-094 联动过滤字段） */
function createRecordQuery(): TrainRecordQueryModel {
  return { pageNo: 1, pageSize: 10, trainNameFilter: '' }
}

/** 左/右栏分页参数（后端 BaseQuery.pageNo/pageSize） */
interface PaginationParams {
  pageNo: number
  pageSize: number
}

export function useTrainingManage() {
  /* ------------------------------ 左栏：培训安排 ------------------------------ */
  const planQuery = reactive<TrainPlanQueryModel>(createPlanQuery())
  const planList = ref<TrainPlanItem[]>([])
  const planTotal = ref(0)
  const planLoading = ref(false)
  const planTableRef = ref<{ setCurrentRow: (row?: unknown) => void } | null>(null)
  /** 左栏当前选中行（驱动右栏联动过滤） */
  const selectedPlan = ref<TrainPlanItem | null>(null)
  const planDialogVisible = ref(false)
  const editingPlanRow = ref<TrainPlanItem | null>(null)

  /* ------------------------------ 右栏：培训记录 ------------------------------ */
  const recordQuery = reactive<TrainRecordQueryModel>(createRecordQuery())
  const recordList = ref<TrainRecordItem[]>([])
  const recordTotal = ref(0)
  const recordLoading = ref(false)
  const recordDialogVisible = ref(false)
  const editingRecordRow = ref<TrainRecordItem | null>(null)

  /** 组织人下拉数据源（旧 Training.vue:338 pageStaff {pageNo:1,pageSize:100000}） */
  const organizerOptions = ref<Array<{ value: number | string; label: string }>>([])

  async function loadPlanData() {
    planLoading.value = true
    try {
      const res = await pageTrainPlanApi({ ...planQuery })
      planList.value = res.list || []
      planTotal.value = res.total || 0
    } catch {
      planList.value = []
      planTotal.value = 0
    } finally {
      planLoading.value = false
    }
  }

  async function loadRecordData() {
    recordLoading.value = true
    try {
      const params: { pageNo: number; pageSize: number; filter?: { trainName: string } } = {
        pageNo: recordQuery.pageNo,
        pageSize: recordQuery.pageSize
      }
      // LI-094：空串表示全量（不带 filter）；非空才按 trainName 精确过滤
      if (recordQuery.trainNameFilter) {
        params.filter = { trainName: recordQuery.trainNameFilter }
      }
      const res = await pageTrainRecordApi(params)
      recordList.value = res.list || []
      recordTotal.value = res.total || 0
    } catch {
      recordList.value = []
      recordTotal.value = 0
    } finally {
      recordLoading.value = false
    }
  }

  async function loadOrganizerOptions() {
    try {
      const res = await pageStaffApi({ pageNo: 1, pageSize: 100000 })
      // Jackson2Object null->"" 防御：staff_id 为空的脏行严禁进下拉（否则 option value 为空串）
      organizerOptions.value = (res.list || [])
        .filter((item: StaffItem) => item.staffId !== '' && item.staffId != null)
        .map((item: StaffItem) => ({
          value: item.staffId,
          label: item.staffName ?? ''
        }))
    } catch {
      organizerOptions.value = []
    }
  }

  function handlePlanPaginationChange(params: PaginationParams) {
    planQuery.pageNo = params.pageSize !== planQuery.pageSize ? 1 : params.pageNo
    planQuery.pageSize = params.pageSize
    loadPlanData()
  }

  function handleRecordPaginationChange(params: PaginationParams) {
    recordQuery.pageNo = params.pageSize !== recordQuery.pageSize ? 1 : params.pageNo
    recordQuery.pageSize = params.pageSize
    loadRecordData()
  }

  /**
   * 左栏行点击联动（LI-094）
   * 首次点击按该行 trainName 过滤右栏；再次点击同一行取消过滤恢复全量
   */
  function handlePlanRowClick(row: TrainPlanItem) {
    const isSame = selectedPlan.value && String(selectedPlan.value.seqId) === String(row.seqId)
    selectedPlan.value = isSame ? null : row
    // 同步 el-table 当前行：选中高亮、取消选中时清除高亮（配合左栏选中标记列）
    planTableRef.value?.setCurrentRow(isSame ? undefined : row)
    recordQuery.trainNameFilter = isSame ? '' : (row.trainName ?? '')
    recordQuery.pageNo = 1
    loadRecordData()
  }

  /** 清除右栏联动过滤 */
  function clearRecordFilter() {
    selectedPlan.value = null
    planTableRef.value?.setCurrentRow(undefined)
    recordQuery.trainNameFilter = ''
    recordQuery.pageNo = 1
    loadRecordData()
  }

  /**
   * 左栏增删改后重对齐联动过滤（T-0064：防旧快照反向覆盖）
   * 选中行以最新列表数据为准：行已改名则用新 trainName，行已删除则整体清除过滤；
   * 过滤条件确实变化才刷新右栏，未选中时右栏保持原状（与旧系统删除安排不动右栏一致）。
   */
  async function reloadPlanWithLinkage() {
    const previousFilter = recordQuery.trainNameFilter
    await loadPlanData()
    const selected = selectedPlan.value
    if (selected) {
      const fresh = planList.value.find((item) => String(item.seqId) === String(selected.seqId))
      if (fresh) {
        selectedPlan.value = fresh
        recordQuery.trainNameFilter = fresh.trainName ?? ''
      } else {
        selectedPlan.value = null
        recordQuery.trainNameFilter = ''
      }
    }
    if (recordQuery.trainNameFilter !== previousFilter) {
      recordQuery.pageNo = 1
      await loadRecordData()
    }
  }

  /* ------------------------------ 左栏动作 ------------------------------ */

  function handlePlanAdd() {
    editingPlanRow.value = null
    planDialogVisible.value = true
  }

  function handlePlanEdit(row: TrainPlanItem) {
    editingPlanRow.value = row
    planDialogVisible.value = true
  }

  async function handlePlanSubmit(payload: TrainPlanSavePayload) {
    // Jackson 空串防御：seqId 为 ''/null/undefined 走新增，否则走修改（旧 Training.vue:440 params.seqId == ''）
    if (payload.seqId === '' || payload.seqId === undefined || payload.seqId === null) {
      await saveTrainPlanApi(payload)
    } else {
      await updateTrainPlanApi(payload)
    }
    ElMessage.success('保存成功！')
    planDialogVisible.value = false
    await reloadPlanWithLinkage()
  }

  /** 删除培训安排（旧 deleteTrainPlan:476-485 无确认弹窗，原样保留；删后回第 1 页） */
  async function handlePlanDelete(row: TrainPlanItem) {
    await deleteTrainPlanApi(row.seqId)
    ElMessage.success('删除成功！')
    planQuery.pageNo = 1
    await reloadPlanWithLinkage()
  }

  /* ------------------------------ 右栏动作 ------------------------------ */

  function handleRecordAdd() {
    editingRecordRow.value = null
    recordDialogVisible.value = true
  }

  function handleRecordEdit(row: TrainRecordItem) {
    editingRecordRow.value = row
    recordDialogVisible.value = true
  }

  /**
   * 保存培训记录（LI-094 ①：旧 onRecordOk 在 let data 声明前使用致 ReferenceError）
   * 先取表单值再校验，校验失败阻断，seqId 空判定新增/修改
   */
  async function handleRecordSubmit(payload: TrainRecordSavePayload) {
    if (payload.seqId === '' || payload.seqId === undefined || payload.seqId === null) {
      await saveTrainRecordApi(payload)
    } else {
      await updateTrainRecordApi(payload)
    }
    ElMessage.success('保存成功！')
    recordDialogVisible.value = false
    loadRecordData()
  }

  /** 删除培训记录（旧 deleteRecords:539-548 无确认弹窗，原样保留；删后回第 1 页） */
  async function handleRecordDelete(row: TrainRecordItem) {
    await deleteTrainRecordApi(row.seqId)
    ElMessage.success('删除成功！')
    recordQuery.pageNo = 1
    loadRecordData()
  }

  function init() {
    loadOrganizerOptions()
    loadPlanData()
    loadRecordData()
  }

  return {
    planQuery,
    planList,
    planTotal,
    planLoading,
    planTableRef,
    selectedPlan,
    planDialogVisible,
    editingPlanRow,
    recordQuery,
    recordList,
    recordTotal,
    recordLoading,
    recordDialogVisible,
    editingRecordRow,
    organizerOptions,
    init,
    loadPlanData,
    loadRecordData,
    loadOrganizerOptions,
    handlePlanPaginationChange,
    handleRecordPaginationChange,
    handlePlanRowClick,
    clearRecordFilter,
    handlePlanAdd,
    handlePlanEdit,
    handlePlanSubmit,
    handlePlanDelete,
    handleRecordAdd,
    handleRecordEdit,
    handleRecordSubmit,
    handleRecordDelete
  }
}
