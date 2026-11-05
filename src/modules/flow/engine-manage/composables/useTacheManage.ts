/**
 * 环节配置（/flow/tache）状态与业务逻辑 composable
 * 对照旧前端：
 * - src/views/flow/manage/tache/Index.vue:93-100（初始查询参数 paramData）
 * - src/views/flow/manage/tache/Index.vue:192-219（查询/重置/分页）
 * - src/views/flow/manage/tache/Index.vue:235-244（单行删除）
 * - src/views/flow/manage/tache/Index.vue:246-298（批量删除/启用/停用）
 * - src/views/flow/manage/tache/Index.vue:336-354（单行启用/停用）
 * - src/store/modules/flow/manage/tache/index.js:14-54（接口动作）
 * 接口契约零改动：路径、请求参数名与旧页面一致；后端 TfmTache 实体无 memo/seqId 字段，
 * 保存入参按实体字段收集（tacheName/tacheCode/tacheDesc/tacheType/listenerList/listenerDesc/state）。
 */
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type OaTable from '@/components/table/OaTable.vue'
import {
  deleteTacheApi,
  deleteTacheBatchApi,
  disableTacheApi,
  disableTacheBatchApi,
  enableTacheApi,
  enableTacheBatchApi,
  pageTacheApi,
  type TacheItem,
  type TachePageParams
} from '@/api/flow/engineManage'
import { checkEngineBatchOption, ENGINE_BATCH_META, type EngineBatchType } from './engineManagePure'
import { ENGINE_STATE_OPTIONS, type TacheFormModel } from '../types'

/**
 * 环节编辑弹窗表单模型（旧 TacheEdit.vue:43-83 formData）
 * 说明：共享类型 TacheFormModel 含 memo/seqId 占位（后端 TfmTache 实体并无这两字段），
 * 此处仅继承以满足 validateTacheForm 签名，memo 不进入保存入参。
 */
export interface TacheEditFormModel extends TacheFormModel {
  tacheDesc: string
  listenerList: string
  listenerDesc: string
}

/** 初始查询参数（旧 Index.vue:93-100 paramData 原样承接） */
const initialQuery: TachePageParams = {
  tacheName: '',
  state: null,
  entId: '',
  deleteMark: 0,
  pageNo: 1,
  pageSize: 10
}

/** 确认弹窗统一配置（对齐旧 msg.confirm 警告样式） */
const confirmOptions = {
  type: 'warning' as const,
  confirmButtonText: '确定',
  cancelButtonText: '取消'
}

/**
 * 环节编辑表单校验（对齐旧 TacheEdit.vue:56-62：仅环节名称必填）
 * @param form 环节表单模型
 * @returns 校验信息，空字符串表示通过
 */
export function validateTacheForm(form: TacheFormModel): string {
  if (!form.tacheName || !String(form.tacheName).trim()) {
    return '环节名称不能为空'
  }
  return ''
}

export function useTacheManage() {
  /** 查询参数 */
  const query = reactive<TachePageParams>({ ...initialQuery })

  /** 启用状态下拉选项（空值 null，对齐旧 stateOptions） */
  const stateOptions = ENGINE_STATE_OPTIONS

  /** 表格状态与数据 */
  const loading = ref(false)
  const tacheList = ref<TacheItem[]>([])
  const total = ref(0)
  const selectedRows = ref<TacheItem[]>([])
  const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

  /** 编辑弹窗状态与当前编辑行（null 表示新增） */
  const dialogVisible = ref(false)
  const currentTache = ref<TacheItem | null>(null)

  /** 加载环节分页列表（对齐旧 Index.vue:198-209 loadData：每次加载清空选中行） */
  async function loadTacheData() {
    loading.value = true
    selectedRows.value = []
    tableRef.value?.clearSelection()
    try {
      // 空选项回落为空串，查询时归一化回 null（对齐 useSystemUser 范式，旧 paramData.state 为 null）
      const params: TachePageParams = {
        ...query,
        state: query.state === '' || query.state === undefined ? null : query.state
      }
      const res = await pageTacheApi(params)
      tacheList.value = res.list || []
      total.value = res.total || 0
    } finally {
      loading.value = false
    }
  }

  /** 查询（重置到第一页） */
  function handleSearch() {
    query.pageNo = 1
    loadTacheData()
  }

  /** 重置查询条件并重载（对齐旧 reloaData） */
  function handleReset() {
    Object.assign(query, initialQuery)
    handleSearch()
  }

  /** 分页事件 */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadTacheData()
  }

  /** 多选变更 */
  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = rows as TacheItem[]
  }

  /** 打开新增弹窗 */
  function handleAdd() {
    currentTache.value = null
    dialogVisible.value = true
  }

  /** 打开编辑弹窗并回填行数据 */
  function handleEdit(row: TacheItem | Record<string, unknown>) {
    currentTache.value = row as TacheItem
    dialogVisible.value = true
  }

  /** 弹窗保存完成回调：重载当前查询 */
  function handleSaved() {
    loadTacheData()
  }

  /**
   * 批量删除/启用/停用（对齐旧 Index.vue:246-298 batchOption）
   * 1 删除 / 2 启用 / 3 停用；删除成功后重置查询，启停后重载当前查询。
   */
  async function handleBatchOption(type: EngineBatchType) {
    const check = checkEngineBatchOption({
      lists: selectedRows.value,
      type,
      idName: 'tacheId'
    })
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }

    const meta = ENGINE_BATCH_META[type]
    try {
      await ElMessageBox.confirm(meta.confirmMsg, '提示', confirmOptions)
    } catch {
      return
    }

    if (type === 1) {
      await deleteTacheBatchApi(check.ids)
    } else if (type === 2) {
      await enableTacheBatchApi(check.ids)
    } else {
      await disableTacheBatchApi(check.ids)
    }

    ElMessage.success(meta.successMsg)
    if (type === 1) {
      handleReset()
    } else {
      loadTacheData()
    }
  }

  /** 单行删除（对齐旧 Index.vue:235-244 onDelete：成功后重置查询） */
  async function handleDelete(row: TacheItem | Record<string, unknown>) {
    const tache = row as TacheItem
    try {
      await ElMessageBox.confirm(`您确认删除【${tache.tacheName}】环节吗？`, '提示', confirmOptions)
    } catch {
      return
    }

    await deleteTacheApi(tache.tacheId as number | string)
    ElMessage.success('删除成功！')
    handleReset()
  }

  /** 单行启用/停用（对齐旧 Index.vue:336-354 stateOpeate：成功后重载当前查询） */
  async function handleToggleState(row: TacheItem | Record<string, unknown>) {
    const tache = row as TacheItem
    const isEnabled = Number(tache.state) === 1
    const actionText = isEnabled ? '停用' : '启用'
    try {
      await ElMessageBox.confirm(
        `您确定${actionText}【${tache.tacheName}】环节吗？`,
        '提示',
        confirmOptions
      )
    } catch {
      return
    }

    if (isEnabled) {
      await disableTacheApi(tache.tacheId as number | string)
      ElMessage.success('已停用！')
    } else {
      await enableTacheApi(tache.tacheId as number | string)
      ElMessage.success('已启用！')
    }
    loadTacheData()
  }

  return {
    query,
    stateOptions,
    loading,
    tacheList,
    total,
    selectedRows,
    tableRef,
    dialogVisible,
    currentTache,
    loadTacheData,
    handleSearch,
    handleReset,
    handlePaginationChange,
    handleSelectionChange,
    handleAdd,
    handleEdit,
    handleSaved,
    handleBatchOption,
    handleToggleState,
    handleDelete
  }
}
