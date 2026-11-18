/**
 * 物资出入库记录页状态编排（T-0066 自 StoreRecordView.vue 抽离，守 D18 单文件 400 行门禁）
 * 对照旧前端 src/views/drp/StoreRecord.vue：
 * - 双模式查询参数与模式切换：:184-194, 786-789
 * - 台账加载 / 分页 / 跳页：:701-717, 513-516, 578-585
 * - 左类别树联动（treeSel）：:769-785
 * - 起止日期联动校验 watch：:461-480
 * - 三处导出（LI-102③ 改 Blob 鉴权下载）：:535-571
 * - 删除 / 退货编辑 / 退货详情：:721-767, 592-661, 792-806
 *
 * 空串防御（必查④）：后端 Jackson 全局把 JSON null 序列化为 ""，
 * 数量与分页字段一律经 toCount 判空后再数值化，严禁裸 Number("") 变 0。
 */
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteInStoreApi,
  deleteInStoreReturnApi,
  deleteOutStoreApi,
  deleteOutStoreReturnApi,
  downloadInStoreRecordApi,
  downloadOutStoreByDepartmentApi,
  downloadOutStoreRecordApi,
  fetchGoodsTypeTreeApi,
  fetchInStoreReturnInfoApi,
  fetchOutStoreReturnInfoApi,
  pageInStoreRecordApi,
  pageOutStoreRecordApi,
  updateInStoreReturnApi,
  updateOutStoreReturnApi,
  type GoodsTypeNode,
  type InStoreRecordItem,
  type InStoreReturnPayload,
  type OutStoreRecordItem,
  type OutStoreReturnPayload,
  type ReturnInfoItem
} from '@/api/drp-material'
import {
  buildStoreRecordQueryParams,
  createStoreRecordPageParams,
  formatGoodsTypeTree,
  formatReturnNumDisplay,
  isPageJumpOk,
  resolvePrimaryId,
  validateDateRange
} from './drpMaterialPure'
import {
  IN_STORE_RECORD_COLUMNS,
  OUT_STORE_RECORD_COLUMNS,
  type StoreRecordMode,
  type StoreRecordPageParams
} from '../types'

/** 查询栏可回写的文本字段（旧 paramData 中的字符串键，接口契约零改动） */
export type StoreRecordFilterField =
  'goodsName' | 'userName' | 'receiverDept' | 'startTime' | 'endTime'

/**
 * 出入库记录表格行（双模式共用一张表）
 * 后端 GET /drp/instore/info 与 /drp/outstore/info 均返回 GoodsbaseDto，
 * 入库/出库字段并集且全部可空（DefInStoreMapper.xml:26-82 / DefOutStoreMapper.xml:26-91）。
 */
export type StoreRecordTableRow = Partial<InStoreRecordItem> & Partial<OutStoreRecordItem>

/** 数量角标单元（旧 :70-73 / :86-89） */
export interface NumCellInfo {
  text: string
  clickable: boolean
}

/** 行主键结构（入库/出库记录与退货信息详情行共用） */
interface RowPrimaryKey {
  inStoreId?: number | string
  outStoreId?: number | string
}

/**
 * 空串安全数值化（必查④）
 * 后端 Jackson 全局把 null 序列化为 ""：裸 Number("") 会得到 0，
 * 只能用 `val !== '' && val != null` 显式判空后再转换。
 */
export function toCount(value: number | string | null | undefined): number {
  if (value === '' || value === null || value === undefined) return 0
  const num = Number(value)
  return Number.isNaN(num) ? 0 : num
}

/** 是否已发生退货：0 / '' / null 均视为无退货（旧 `returnNum != ''` 语义） */
function hasReturnNum(returnNum: number | string | null | undefined): boolean {
  if (returnNum === '' || returnNum === null || returnNum === undefined) return false
  return toCount(returnNum) !== 0
}

/** 行主键读取：空串按缺失处理，避免把 "" 当主键提交 */
function rowPrimaryId(row: RowPrimaryKey, isIn: boolean): number | string {
  const id = isIn ? row.inStoreId : row.outStoreId
  return id === undefined || id === '' ? '' : id
}

/** 时间列格式化（旧 dateFormat('yyyy-MM-dd hh:mm:ss')） */
function formatDateTime(value: string | number | null | undefined): string {
  if (value === '' || value === null || value === undefined) return ''
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

export function useStoreRecord() {
  /* ------------------------------------------------ 查询与表格状态 */
  const loading = ref(false)
  const treeLoading = ref(false)
  const treeData = ref<GoodsTypeNode[]>([])
  const list = ref<StoreRecordTableRow[]>([])
  const total = ref(0)
  const pages = ref(1)
  const toPage = ref<string | number>('')

  const storeType = ref<StoreRecordMode>(1)
  const param = ref<StoreRecordPageParams>(createStoreRecordPageParams())

  /* ------------------------------------------------ 弹窗状态 */
  const returnDialogVisible = ref(false)
  const returnDialogRow = ref<StoreRecordTableRow | null>(null)
  const returnInfoVisible = ref(false)
  const returnInfoList = ref<ReturnInfoItem[]>([])

  const isInMode = computed(() => storeType.value === 1)
  const isGoOk = computed(() => isPageJumpOk(toPage.value, pages.value))
  const columns = computed(() =>
    isInMode.value ? IN_STORE_RECORD_COLUMNS : OUT_STORE_RECORD_COLUMNS
  )

  /* ------------------------------------------------ 数据加载 */
  async function loadTree() {
    treeLoading.value = true
    try {
      const res = await fetchGoodsTypeTreeApi()
      const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
      treeData.value = formatGoodsTypeTree(subTypes, true)
    } catch {
      treeData.value = []
    } finally {
      treeLoading.value = false
    }
  }

  async function loadData() {
    loading.value = true
    try {
      const query = buildStoreRecordQueryParams(param.value)
      const res = isInMode.value
        ? await pageInStoreRecordApi(query)
        : await pageOutStoreRecordApi(query)
      list.value = Array.isArray(res?.list) ? res.list : []
      total.value = toCount(res?.total)
      pages.value = toCount(res?.pages) || 1
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  /* ------------------------------------------------ 查询交互 */
  function onSearch() {
    param.value.pageNo = 1
    toPage.value = ''
    void loadData()
  }

  function onReset() {
    param.value = createStoreRecordPageParams()
    toPage.value = ''
    void loadData()
  }

  function onPageChange(page: number) {
    if (param.value.pageNo === page) return
    param.value.pageNo = page
    toPage.value = ''
    void loadData()
  }

  function goToCurrPage() {
    param.value.pageNo = toCount(toPage.value)
    void loadData()
  }

  function onFieldUpdate(key: StoreRecordFilterField, value: string) {
    param.value[key] = value
  }

  /**
   * 类别树节点点击（旧 treeSel:778-785）
   * 旧代码额外赋值 `param.cateName = item.cateName`，但物资类别树节点
   * （DefGoodsTypeDto）并无 cateName 字段、恒为 undefined，后端查询亦不使用该键，
   * 故不再赋值（序列化后查询串完全一致）。
   *
   * T-0066 返工：typeId 回填改走 resolvePrimaryId 判空助手，空串/null
   * （后端 Jackson null -> ""）一律归一为 0，`??` 不防空串。
   */
  function onNodeClick(node: GoodsTypeNode) {
    param.value.typeId = resolvePrimaryId(node.typeId, 0)
    param.value.pageNo = 1
    toPage.value = ''
    void loadData()
  }

  function onModeUpdate(mode: StoreRecordMode) {
    storeType.value = mode
    param.value = createStoreRecordPageParams()
    toPage.value = ''
    void loadData()
  }

  /* ------------------------------------------------ 起止日期联动（旧 watch:461-480） */
  function onStartTimeChange(value: string) {
    const check = validateDateRange(value, param.value.endTime)
    if (!check.valid) {
      param.value.startTime = ''
      ElMessage.warning(check.message)
    }
  }

  function onEndTimeChange(value: string) {
    const check = validateDateRange(param.value.startTime, value)
    if (!check.valid) {
      param.value.endTime = ''
      ElMessage.warning(check.message)
    }
  }

  /* ------------------------------------------------ 导出（LI-102③ Blob 鉴权下载） */
  async function onOutputAccount() {
    try {
      await downloadInStoreRecordApi(buildStoreRecordQueryParams(param.value))
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onOutOutputAccount() {
    try {
      await downloadOutStoreRecordApi(buildStoreRecordQueryParams(param.value))
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onOutputRecordByDepartment() {
    const startTime = param.value.startTime ?? ''
    const endTime = param.value.endTime ?? ''
    if (!startTime.length || !endTime.length) {
      ElMessage.warning('请先选择时间范围!')
      return
    }
    try {
      await downloadOutStoreByDepartmentApi({ startTime, endTime })
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /* ------------------------------------------------ 删除与退货 */
  function onDelete(row: StoreRecordTableRow) {
    ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
      .then(async () => {
        try {
          if (isInMode.value) {
            await deleteInStoreApi(rowPrimaryId(row, true))
          } else {
            await deleteOutStoreApi(rowPrimaryId(row, false))
          }
          ElMessage.success('删除成功！')
          await loadData()
        } catch {
          // 错误提示由 http 统一拦截器弹出
        }
      })
      .catch(() => {
        // 取消删除
      })
  }

  function onReturnEdit(row: StoreRecordTableRow) {
    returnDialogRow.value = row
    returnDialogVisible.value = true
  }

  async function onReturnConfirm(payload: InStoreReturnPayload | OutStoreReturnPayload) {
    try {
      if (isInMode.value) {
        await updateInStoreReturnApi(payload)
        ElMessage.success('修改入库记录成功!')
      } else {
        await updateOutStoreReturnApi(payload)
        ElMessage.success('修改出库记录成功!')
      }
      await loadData()
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onShowReturnInfo(row: StoreRecordTableRow) {
    const ids = Array.isArray(row.returnIds) ? row.returnIds : []
    try {
      const res = isInMode.value
        ? await fetchInStoreReturnInfoApi(ids)
        : await fetchOutStoreReturnInfoApi(ids)
      returnInfoList.value = Array.isArray(res) ? res : []
      returnInfoVisible.value = true
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  async function onDeleteReturn(row: ReturnInfoItem) {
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
      if (isInMode.value) {
        await deleteInStoreReturnApi(rowPrimaryId(row, true))
      } else {
        await deleteOutStoreReturnApi(rowPrimaryId(row, false))
      }
      ElMessage.success('删除成功！')
      returnInfoVisible.value = false
      await loadData()
    } catch {
      // 错误提示由 http 统一拦截器弹出
    }
  }

  /* ------------------------------------------------ 表格单元格 */
  /** 数量列文本与是否可点击查看退货详情（旧 :70-73 / :86-89） */
  function numCell(row: StoreRecordTableRow): NumCellInfo {
    const base = isInMode.value ? row.num : row.neckNum
    const clickable = hasReturnNum(row.returnNum)
    return { text: formatReturnNumDisplay(base, clickable ? row.returnNum : ''), clickable }
  }

  return {
    loading,
    treeLoading,
    treeData,
    list,
    total,
    pages,
    toPage,
    storeType,
    param,
    isInMode,
    isGoOk,
    columns,
    returnDialogVisible,
    returnDialogRow,
    returnInfoVisible,
    returnInfoList,
    loadTree,
    loadData,
    onSearch,
    onReset,
    onPageChange,
    goToCurrPage,
    onNodeClick,
    onModeUpdate,
    onFieldUpdate,
    onStartTimeChange,
    onEndTimeChange,
    onOutputAccount,
    onOutOutputAccount,
    onOutputRecordByDepartment,
    onDelete,
    onReturnEdit,
    onReturnConfirm,
    onShowReturnInfo,
    onDeleteReturn,
    numCell,
    formatDateTime
  }
}
