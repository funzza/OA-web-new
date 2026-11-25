/**
 * 物资入库页状态与动作组合式函数（自 GoodsBaseAddView.vue 按职责拆分）
 * 承接物资类别树下拉、入库人下拉、所在仓库 custom 字典（entrepot）、分页查询、
 * 新增/修改（单对象提交 @RequestBody GoodsbaseDto 且 entrepotDate 转毫秒时间戳）、
 * 删除（GET /drp/goodsbase/deleteGoodsbaseInfo）与入库（POST /drp/instore/save，storeType 固定 0）。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteGoodsbaseInfoApi,
  fetchGoodsTypeTreeApi,
  fetchInStoreOperatorApi,
  pageGoodsbaseInfoApi,
  saveGoodsbaseApi,
  saveInStoreApi,
  updateGoodsbaseApi,
  type GoodsbaseItem,
  type GoodsbaseSavePayload,
  type GoodsOperatorItem,
  type InStoreSavePayload
} from '@/api/drp-material'
import { buildGoodsTypeLeafOptions, formatGoodsTypeTree, resolvePageCount } from './drpMaterialPure'
import type { GoodsInStorePageParams, GoodsTypeSelectOption } from '../types'
import { formatDateYmd } from '@/core/utils/dateFormat'
import { useDict } from '@/components/dict/useDict'

function createInitialParams(): GoodsInStorePageParams {
  return {
    goodsName: '',
    selectedType: '',
    inStock: '',
    entrepot: '',
    operator: '',
    typeId: 0,
    pageNo: 1,
    pageSize: 10
  }
}

/**
 * 入库时间转毫秒时间戳（对齐 util.formatTimeStamp 提交契约）
 * 空值（含后端 Jackson null -> "" 序列化出的空串）返回空串，避免把 undefined 提交给后端。
 */
function toTimestamp(value: number | string | null | undefined): number | string {
  if (value === null || value === undefined || value === '') return ''
  const time = new Date(String(value)).getTime()
  return Number.isNaN(time) ? '' : time
}

export function useGoodsBaseAdd() {
  const loading = ref(false)
  const list = ref<GoodsbaseItem[]>([])
  const total = ref(0)

  const typeOptions = ref<GoodsTypeSelectOption[]>([])
  const operatorList = ref<GoodsOperatorItem[]>([])
  const { items: entrepotDict } = useDict('custom', 'entrepot')

  const param = ref<GoodsInStorePageParams>(createInitialParams())

  const dialogVisible = ref(false)
  const dialogMode = ref<'add' | 'edit'>('add')
  const currentRow = ref<GoodsbaseItem | null>(null)
  const inStoreVisible = ref(false)

  const entrepotOptions = computed<Array<{ keyValue: string | number; valueName: string }>>(() =>
    entrepotDict.value.map((item) => ({
      keyValue: item.keyValue ?? '',
      valueName: item.valueName ?? ''
    }))
  )

  async function loadTypeOptions() {
    try {
      const res = await fetchGoodsTypeTreeApi()
      const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
      typeOptions.value = buildGoodsTypeLeafOptions(formatGoodsTypeTree(subTypes, true))
    } catch {
      typeOptions.value = []
    }
  }

  async function loadOperators() {
    try {
      const res = await fetchInStoreOperatorApi()
      operatorList.value = Array.isArray(res) ? res : []
    } catch {
      operatorList.value = []
    }
  }

  async function loadData() {
    loading.value = true
    try {
      const res = await pageGoodsbaseInfoApi({ ...param.value })
      list.value = Array.isArray(res?.list) ? res.list : []
      total.value = resolvePageCount(res?.total, 0)
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function onSearch() {
    param.value.pageNo = 1
    void loadData()
  }

  function onReset() {
    param.value = createInitialParams()
    void loadTypeOptions()
    void loadData()
  }

  function onPageChange(page: number) {
    if (param.value.pageNo === page) return
    param.value.pageNo = page
    void loadData()
  }

  function onAdd() {
    dialogMode.value = 'add'
    currentRow.value = null
    dialogVisible.value = true
  }

  function onEdit(row: GoodsbaseItem) {
    dialogMode.value = 'edit'
    currentRow.value = row
    dialogVisible.value = true
  }

  async function onDialogConfirm(payload: GoodsbaseSavePayload) {
    // 提交前统一将 entrepotDate 转为毫秒时间戳
    const dataInfo: GoodsbaseSavePayload = {
      ...payload,
      entrepotDate: toTimestamp(payload.entrepotDate)
    }
    try {
      if (dataInfo.goodsId) {
        await updateGoodsbaseApi(dataInfo)
        ElMessage.success('修改物资基本信息成功！')
      } else {
        // 新增为单对象提交（后端 @RequestBody GoodsbaseDto）
        await saveGoodsbaseApi(dataInfo)
        ElMessage.success('添加物资基本信息成功！')
      }
      dialogVisible.value = false
      await loadData()
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onDelete(row: GoodsbaseItem) {
    if (row.goodsId === '' || row.goodsId == null) return
    try {
      await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
    try {
      await deleteGoodsbaseInfoApi(row.goodsId)
      ElMessage.success('删除成功！')
      await loadData()
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onInStoreConfirm(payload: InStoreSavePayload) {
    try {
      await saveInStoreApi(payload)
      ElMessage.success('入库成功')
      await loadData()
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  function formatDate(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === '') return ''
    return formatDateYmd(value, String(value))
  }

  function init() {
    void loadTypeOptions()
    void loadOperators()
    void loadData()
  }

  return {
    loading,
    list,
    total,
    typeOptions,
    operatorList,
    entrepotOptions,
    param,
    dialogVisible,
    dialogMode,
    currentRow,
    inStoreVisible,
    onSearch,
    onReset,
    onPageChange,
    onAdd,
    onEdit,
    onDialogConfirm,
    onDelete,
    onInStoreConfirm,
    formatDate,
    init
  }
}
