/**
 * 合同管理页状态与动作（T-0022：/crm/contract，左栏合同模板 + 右栏合同种类联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/Contract.vue（模板分页/增改删/启停/批量、种类列表/增改删/批量、行点击联动）
 * 落实 LI-094（合同模板部分）：编辑回填 null 安全、okTpl 基于真实值、种类新增前校验左栏选中模板。
 */

import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addContractCateApi,
  deleteContractCateApi,
  deleteContractCateBatchApi,
  deleteContractTplApi,
  deleteContractTplBatchApi,
  disableContractTplApi,
  disableContractTplBatchApi,
  enableContractTplApi,
  enableContractTplBatchApi,
  listContractCateApi,
  pageContractTplApi,
  saveContractTplApi,
  updateContractCateApi,
  updateContractTplApi,
  type ContractCateItem,
  type ContractCateSavePayload,
  type ContractTplItem,
  type ContractTplSavePayload
} from '@/api/crm/hr'
import { useDict } from '@/components/dict/useDict'
import type { ContractTplQueryModel } from '../types'
import { checkBatchSelection, extractBatchIds } from './crmHrPure'

/** 左栏查询默认值（旧 Contract.vue:264-268，tplName 恒传空串） */
function createTplQuery(): ContractTplQueryModel {
  return { pageNo: 1, pageSize: 10, tplName: '' }
}

export function useContractTemplate() {
  /* ------------------------------ 左栏：合同模板 ------------------------------ */
  const tplQuery = reactive<ContractTplQueryModel>(createTplQuery())
  const tplList = ref<ContractTplItem[]>([])
  const tplTotal = ref(0)
  const tplLoading = ref(false)
  const selectedTplRows = ref<ContractTplItem[]>([])
  const tplTableRef = ref<{ clearSelection: () => void } | null>(null)
  /** 左栏当前选中模板（驱动右栏种类查询与「添加」可用性） */
  const selectedTpl = ref<ContractTplItem | null>(null)
  const tplDialogVisible = ref(false)
  const editingTplRow = ref<ContractTplItem | null>(null)

  /* ------------------------------ 右栏：合同种类 ------------------------------ */
  const cateList = ref<ContractCateItem[]>([])
  const cateLoading = ref(false)
  const selectedCateRows = ref<ContractCateItem[]>([])
  const cateTableRef = ref<{ clearSelection: () => void } | null>(null)
  const cateDialogVisible = ref(false)
  const editingCateRow = ref<ContractCateItem | null>(null)

  /* ------------------------------ 模板类型字典 ------------------------------ */
  const { items: tplTypeItems } = useDict('custom', () => 'tplType')

  /** 模板类型下拉选项（旧 Contract.vue:95：keyValue/valueName） */
  const tplTypeOptions = computed(() =>
    tplTypeItems.value.map((item) => ({
      value: item.keyValue ?? '',
      label: item.valueName ?? ''
    }))
  )

  async function loadTplData() {
    tplLoading.value = true
    try {
      const res = await pageContractTplApi({ ...tplQuery })
      tplList.value = res.list || []
      tplTotal.value = res.total || 0
    } catch {
      tplList.value = []
      tplTotal.value = 0
    } finally {
      tplLoading.value = false
    }
  }

  async function loadCateData() {
    // 旧 listCate:510-519：tplId 为 0 时传空串，后端对 null/0 直接返回空
    cateLoading.value = true
    try {
      const res = await listContractCateApi({ tplId: selectedTpl.value?.tplId ?? '' })
      cateList.value = Array.isArray(res) ? res : []
    } catch {
      cateList.value = []
    } finally {
      cateLoading.value = false
    }
  }

  function clearTplSelection() {
    selectedTplRows.value = []
    tplTableRef.value?.clearSelection()
  }

  function clearCateSelection() {
    selectedCateRows.value = []
    cateTableRef.value?.clearSelection()
  }

  function handleTplSelectionChange(rows: unknown[]) {
    selectedTplRows.value = rows as ContractTplItem[]
  }

  function handleCateSelectionChange(rows: unknown[]) {
    selectedCateRows.value = rows as ContractCateItem[]
  }

  function handleTplPaginationChange(params: { pageNo: number; pageSize: number }) {
    tplQuery.pageNo = params.pageNo
    tplQuery.pageSize = params.pageSize
    loadTplData()
  }

  /** 左栏行点击：设选中模板并联动右栏种类（旧 Contract.vue:456-466） */
  function handleTplRowClick(row: ContractTplItem) {
    if (selectedTpl.value && String(selectedTpl.value.tplId) === String(row.tplId)) {
      return
    }
    selectedTpl.value = row
    clearCateSelection()
    loadCateData()
  }

  /* ------------------------------ 左栏动作 ------------------------------ */

  function handleTplAdd() {
    editingTplRow.value = null
    tplDialogVisible.value = true
  }

  function handleTplEdit(row: ContractTplItem) {
    editingTplRow.value = row
    tplDialogVisible.value = true
  }

  async function handleTplSubmit(payload: ContractTplSavePayload) {
    if (payload.tplId === '' || payload.tplId === undefined || payload.tplId === null) {
      await saveContractTplApi(payload)
    } else {
      await updateContractTplApi(payload)
    }
    ElMessage.success('保存成功！')
    tplDialogVisible.value = false
    loadTplData()
  }

  async function handleTplDelete(row: ContractTplItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该合同模板?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteContractTplApi(row.tplId)
    ElMessage.success('删除成功！')
    tplQuery.pageNo = 1
    loadTplData()
  }

  async function handleTplEnable(row: ContractTplItem) {
    try {
      await ElMessageBox.confirm('您确认启用该合同模板?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await enableContractTplApi(row.tplId)
    ElMessage.success('启用成功！')
    loadTplData()
  }

  async function handleTplDisable(row: ContractTplItem) {
    try {
      await ElMessageBox.confirm('您确认停用该合同模板?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await disableContractTplApi(row.tplId)
    ElMessage.success('停用成功！')
    loadTplData()
  }

  /** 左栏批量操作（删除后回第 1 页） */
  async function handleTplBatch(op: 'delete' | 'enable' | 'disable') {
    const check = checkBatchSelection(
      selectedTplRows.value as unknown as Array<Record<string, unknown>>,
      op,
      'tplId'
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
      selectedTplRows.value as unknown as Array<Record<string, unknown>>,
      'tplId'
    )
    if (op === 'delete') {
      await deleteContractTplBatchApi(ids)
      ElMessage.success('删除成功！')
      tplQuery.pageNo = 1
    } else if (op === 'enable') {
      await enableContractTplBatchApi(ids)
      ElMessage.success('启用成功！')
    } else {
      await disableContractTplBatchApi(ids)
      ElMessage.success('停用成功！')
    }
    clearTplSelection()
    loadTplData()
  }

  /* ------------------------------ 右栏动作 ------------------------------ */

  function handleCateAdd() {
    // 旧 addCate:559-567：未选模板时提示（按钮同时禁用，双重保护）
    if (!selectedTpl.value) {
      ElMessage.warning('请选择合同模板！')
      return
    }
    editingCateRow.value = null
    cateDialogVisible.value = true
  }

  function handleCateEdit(row: ContractCateItem) {
    editingCateRow.value = row
    cateDialogVisible.value = true
  }

  async function handleCateSubmit(payload: ContractCateSavePayload) {
    if (
      payload.contractCateId === '' ||
      payload.contractCateId === undefined ||
      payload.contractCateId === null
    ) {
      await addContractCateApi(payload)
    } else {
      await updateContractCateApi(payload)
    }
    ElMessage.success('保存成功！')
    cateDialogVisible.value = false
    loadCateData()
  }

  async function handleCateDelete(row: ContractCateItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该合同种类?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteContractCateApi(row.contractCateId)
    ElMessage.success('删除成功！')
    loadCateData()
  }

  async function handleCateBatchDelete() {
    const check = checkBatchSelection(
      selectedCateRows.value as unknown as Array<Record<string, unknown>>,
      'delete',
      'contractCateId'
    )
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    try {
      await ElMessageBox.confirm('您确认删除选中的信息吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deleteContractCateBatchApi(
      extractBatchIds(
        selectedCateRows.value as unknown as Array<Record<string, unknown>>,
        'contractCateId'
      )
    )
    ElMessage.success('删除成功！')
    clearCateSelection()
    loadCateData()
  }

  function init() {
    loadTplData()
    loadCateData()
  }

  return {
    tplQuery,
    tplList,
    tplTotal,
    tplLoading,
    selectedTplRows,
    tplTableRef,
    selectedTpl,
    tplDialogVisible,
    editingTplRow,
    cateList,
    cateLoading,
    selectedCateRows,
    cateTableRef,
    cateDialogVisible,
    editingCateRow,
    tplTypeOptions,
    init,
    handleTplSelectionChange,
    handleCateSelectionChange,
    handleTplPaginationChange,
    handleTplRowClick,
    handleTplAdd,
    handleTplEdit,
    handleTplSubmit,
    handleTplDelete,
    handleTplEnable,
    handleTplDisable,
    handleTplBatch,
    handleCateAdd,
    handleCateEdit,
    handleCateSubmit,
    handleCateDelete,
    handleCateBatchDelete
  }
}
