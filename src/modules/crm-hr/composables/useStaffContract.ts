/**
 * 员工合同页状态与动作（T-0022：/crm/staffContract）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/StaffContract.vue（查询/分页/新增/修改/删除/附件）
 * 落实 LI-094（员工合同部分）：行内编辑/删除直接接收当前行 row
 *（旧 :338-340,489-497 依赖 @row-clicked 冒泡先填表单，编辑时表单可能为空）。
 */

import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteStaffContractApi,
  getStaffContractAttachApi,
  pageStaffContractApi,
  saveStaffContractApi,
  updateStaffContractApi,
  type StaffContractAttachItem,
  type StaffContractItem,
  type StaffContractSavePayload
} from '@/api/crm/hr'
import type { UploadedFileItem } from '@/api/file'
import type { StaffContractQueryModel } from '../types'
import { toDateInputValue, toTimestamp } from './crmHrPure'

/** 查询默认值（旧 paramData:157-165，含 remark/startTime/endTime 冗余参数） */
function createQuery(): StaffContractQueryModel {
  return {
    pageNo: 1,
    pageSize: 10,
    staffName: '',
    contractType: '',
    remark: '',
    startTime: '',
    endTime: ''
  }
}

export function useStaffContract() {
  const query = reactive<StaffContractQueryModel>(createQuery())
  const list = ref<StaffContractItem[]>([])
  const total = ref(0)
  const loading = ref(false)
  const tableRef = ref<{ clearSelection: () => void } | null>(null)

  /** 弹窗状态 */
  const dialogVisible = ref(false)
  const editingRow = ref<StaffContractItem | null>(null)

  async function loadData() {
    loading.value = true
    try {
      const res = await pageStaffContractApi({ ...query })
      list.value = res.list || []
      total.value = res.total || 0
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function handleSearch() {
    query.pageNo = 1
    loadData()
  }

  function handleReset() {
    Object.assign(query, createQuery())
    query.pageNo = 1
    loadData()
  }

  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
    query.pageSize = params.pageSize
    loadData()
  }

  function handleAdd() {
    editingRow.value = null
    dialogVisible.value = true
  }

  /** 行内编辑：直接使用当前行数据回填（LI-094） */
  function handleEdit(row: StaffContractItem) {
    editingRow.value = row
    dialogVisible.value = true
  }

  /** 保存（日期转毫秒、附件数组；staffContractId 空判定新增/修改） */
  async function handleSubmit(payload: StaffContractSavePayload) {
    if (
      payload.staffContractId === '' ||
      payload.staffContractId === undefined ||
      payload.staffContractId === null
    ) {
      await saveStaffContractApi(payload)
      ElMessage.success('添加员工信息成功！')
    } else {
      await updateStaffContractApi(payload)
      ElMessage.success('修改员工合同信息成功！')
    }
    dialogVisible.value = false
    loadData()
  }

  /** 行内删除：直接使用当前行 id（LI-094；后端入参名为 staffContactId，原样保留） */
  async function handleDelete(row: StaffContractItem) {
    try {
      await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteStaffContractApi(row.staffContractId)
    ElMessage.success('删除成功！')
    loadData()
  }

  /** 查询合同附件（旧 updateCarMessage:489-497 编辑时装载） */
  async function loadAttachments(
    staffContractId: number | string
  ): Promise<StaffContractAttachItem[]> {
    try {
      const res = await getStaffContractAttachApi({ staffContractId })
      return Array.isArray(res) ? res : []
    } catch {
      return []
    }
  }

  return {
    query,
    list,
    total,
    loading,
    tableRef,
    dialogVisible,
    editingRow,
    loadData,
    handleSearch,
    handleReset,
    handlePaginationChange,
    handleAdd,
    handleEdit,
    handleSubmit,
    handleDelete,
    loadAttachments,
    toDateInputValue,
    toTimestamp
  }
}

/** 附件项转换（上传/回填结果统一为保存载荷元素） */
export function toAttachPayload(items: UploadedFileItem[]): StaffContractAttachItem[] {
  return items.map((item) => ({
    fileId: item.fileId,
    fileName: item.fileName,
    filePath: item.filePath
  }))
}
