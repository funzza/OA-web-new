/**
 * 流程模板管理业务逻辑 composable 与表单校验纯函数
 * 对照旧前端：
 * - src/views/flow/manage/mod/Index.vue:195-300（查询、批量、删除、启停交互）
 * - src/views/flow/manage/mod/ProcModEdit.vue:34-71, 195-234（表单定义、校验与提交）
 * - src/common/js/utils/util.js:594-627（checkBatchOption 批量选择校验）
 * 接口契约（已核实，任务卡字面有误处以此为准）：
 * - 分页参数 modName（后端 ProcessModController 读取 modName，非 procModName）；
 * - 单行删除/启停参数 modId；批量请求体为 ID 数组；
 * - 模板保存体：modName / modDesc / modType(默认 1) / modListener('') / sort(默认 10) / state
 *   （FmProcessMod 实体无 isUseRuleGroup / memo 字段，严禁按任务卡字面提交）。
 */
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type OaTable from '@/components/table/OaTable.vue'
import {
  addProcModApi,
  deleteProcModApi,
  deleteProcModBatchApi,
  disableProcModApi,
  disableProcModBatchApi,
  enableProcModApi,
  enableProcModBatchApi,
  pageProcModApi,
  updateProcModApi,
  type ProcModItem,
  type ProcModSavePayload
} from '@/api/flow/engineManage'
import {
  checkEngineBatchOption,
  ENGINE_BATCH_META,
  normalizeEngineNumber,
  type EngineBatchType
} from './engineManagePure'
import { ENGINE_STATE_OPTIONS, type ProcModFormModel } from '../types'

/**
 * 流程模板编辑弹窗表单模型
 * 直接复用共享基座 types.ts 的 ProcModFormModel（字段对齐旧 ProcModEdit.vue formData
 * 与 FmProcessMod 实体：modName/modDesc/modType/modListener/sort/state，无 isUseRuleGroup/memo）。
 */
export type ProcModEditForm = ProcModFormModel

/** 表单初始默认值（对齐旧 formData：state=1、modType=1、modListener=''、sort=10） */
export function createProcModForm(overrides?: Partial<ProcModEditForm>): ProcModEditForm {
  return {
    modId: undefined,
    seqId: undefined,
    modName: '',
    modDesc: '',
    modType: 1,
    modListener: '',
    sort: 10,
    state: 1,
    ...overrides
  }
}
/** 表格行转编辑表单（编辑回显，防御空串 ""） */
export function toProcModForm(row: ProcModItem | null | undefined): ProcModEditForm {
  if (!row) return createProcModForm()
  return createProcModForm({
    modId: row.modId,
    seqId: row.seqId,
    modName: row.modName ?? '',
    modDesc: row.modDesc ?? '',
    modType: normalizeEngineNumber(row.modType, 1),
    modListener: row.modListener ?? '',
    sort:
      row.sort !== undefined && row.sort !== null && String(row.sort).trim() !== '' ? row.sort : 10,
    state: normalizeEngineNumber(row.state, 1)
  })
}

/**
 * 流程模板表单校验（对齐旧 ProcModEdit.vue:43-70 规则与 ruleTexts 文案）
 * - modName：required（“模板名称不能为空”），界面另以 maxlength=30 限制；
 * - sort：required | is_positive | max_length(10)，错误文案按旧 ruleTexts 位置映射。
 * @returns 校验信息，空字符串表示通过
 */
export function validateProcModForm(form: ProcModEditForm): string {
  const modName = String(form.modName ?? '').trim()
  if (!modName) return '模板名称不能为空'
  if (modName.length > 30) return '模板名称长度不能超过30个字符'

  const sortRaw = form.sort
  if (sortRaw === '' || sortRaw === undefined || sortRaw === null) return '无效的数字'
  const sortValue = Number(sortRaw)
  if (!Number.isFinite(sortValue)) return '无效的数字'
  if (sortValue < 0 || !Number.isInteger(sortValue)) return '大于等于0的数字'
  if (String(Math.trunc(sortValue)).length > 10) return '排序值超出范围'
  return ''
}

/** 构建模板保存入参（对齐旧 onOk 收集表单值后的提交字段） */
export function buildProcModPayload(form: ProcModEditForm): ProcModSavePayload {
  const payload: ProcModSavePayload = {
    modName: String(form.modName ?? '').trim(),
    modDesc: String(form.modDesc ?? ''),
    modType: Number(form.modType ?? 1),
    modListener: String(form.modListener ?? ''),
    sort: Number(form.sort),
    state: Number(form.state ?? 1)
  }
  if (form.modId !== undefined && form.modId !== null && form.modId !== '') {
    payload.modId = form.modId
  }
  return payload
}

/** 流程模板管理状态与操作 */
export function useProcModManage() {
  const initialQuery = {
    modName: '',
    state: null as number | string | null,
    entId: '',
    deleteMark: 0,
    pageNo: 1,
    pageSize: 10
  }

  const query = reactive({ ...initialQuery })
  const loading = ref(false)
  const modList = ref<ProcModItem[]>([])
  const total = ref(0)
  const selectedRows = ref<ProcModItem[]>([])
  const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
  const dialogVisible = ref(false)
  const editingMod = ref<ProcModItem | null>(null)

  /** 加载流程模板分页列表 */
  async function loadModList() {
    loading.value = true
    try {
      // 空选项统一归一化为 null（对齐旧 param.state 初值与后端入参口径）
      const params = { ...query, state: query.state === '' ? null : query.state }
      const res = await pageProcModApi(params)
      modList.value = res.list || []
      total.value = res.total || 0
    } finally {
      loading.value = false
    }
  }

  /** 查询 */
  function handleSearch() {
    query.pageNo = 1
    loadModList()
  }

  /** 重置 */
  function handleReset() {
    Object.assign(query, initialQuery)
    handleSearch()
  }

  /** 分页变更 */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadModList()
  }

  /** 多选变更 */
  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = rows as ProcModItem[]
  }

  /** 打开新增弹窗 */
  function handleAdd() {
    editingMod.value = null
    dialogVisible.value = true
  }

  /** 打开编辑弹窗 */
  function handleEdit(row: ProcModItem) {
    editingMod.value = row
    dialogVisible.value = true
  }

  /** 弹窗保存完成回调 */
  function handleSaved() {
    dialogVisible.value = false
    loadModList()
  }

  /** 批量删除/启用/停用（对齐旧 Index.vue:248-300 batchOption） */
  async function handleBatchOption(type: EngineBatchType) {
    const check = checkEngineBatchOption({
      lists: selectedRows.value,
      type,
      idName: 'modId'
    })
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }

    const meta = ENGINE_BATCH_META[type]
    try {
      await ElMessageBox.confirm(meta.confirmMsg, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    if (type === 1) {
      await deleteProcModBatchApi(check.ids)
    } else if (type === 2) {
      await enableProcModBatchApi(check.ids)
    } else {
      await disableProcModBatchApi(check.ids)
    }

    ElMessage.success(meta.successMsg)
    selectedRows.value = []
    tableRef.value?.clearSelection()
    // 对齐旧逻辑：删除回到第一页，启停保留当前页
    if (type === 1) {
      query.pageNo = 1
    }
    loadModList()
  }

  /** 单行删除（对齐旧 Index.vue:236-244） */
  async function handleDelete(row: ProcModItem) {
    try {
      await ElMessageBox.confirm(`您确认删除【${row.modName}】模板吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    await deleteProcModApi(row.modId as number | string)
    ElMessage.success('删除成功！')
    loadModList()
  }

  /** 单行启用/停用（对齐旧 Index.vue:340-356） */
  async function handleToggleEnable(row: ProcModItem) {
    const isEnabled = Number(row.state) === 1
    const actionText = isEnabled ? '停用' : '启用'
    try {
      await ElMessageBox.confirm(`您确定${actionText}【${row.modName}】模板吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    if (isEnabled) {
      await disableProcModApi(row.modId as number | string)
      ElMessage.success('已停用！')
    } else {
      await enableProcModApi(row.modId as number | string)
      ElMessage.success('已启用！')
    }
    loadModList()
  }

  return {
    query,
    stateOptions: ENGINE_STATE_OPTIONS,
    loading,
    modList,
    total,
    selectedRows,
    tableRef,
    dialogVisible,
    editingMod,
    loadModList,
    handleSearch,
    handleReset,
    handlePaginationChange,
    handleSelectionChange,
    handleAdd,
    handleEdit,
    handleSaved,
    handleBatchOption,
    handleDelete,
    handleToggleEnable
  }
}

/** 供弹窗复用：提交表单（有 modId 走修改，否则新增） */
export async function submitProcModForm(form: ProcModEditForm): Promise<void> {
  const payload = buildProcModPayload(form)
  if (payload.modId !== undefined) {
    await updateProcModApi(payload)
    ElMessage.success('修改成功！')
    return
  }
  await addProcModApi(payload)
  ElMessage.success('添加成功！')
}
