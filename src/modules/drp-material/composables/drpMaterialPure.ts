/**
 * 进销存物资与材料库管理模块纯函数（任务卡 T-0027；T-0066 契约收紧）
 * 全部为无副作用纯函数，供视图与组件复用，便于单测。
 *
 * T-0066 收紧说明：
 * - 业务校验/组装函数入参由 unknown 收敛为 `BackendScalar`（`number | string | null | undefined`，
 *   即后端字段经 Jackson null→"" 序列化后的真实线级形态）；
 * - `toNumber` / `formatDateYmd` 为底层解析守卫（合法例外），入参保持 unknown，
 *   函数体内逐类型收窄，供其余纯函数与视图复用；
 * - 新增 `resolvePrimaryId` / `isStockDanger` / `resolvePageCount` 三个空串陷阱防御助手，
 *   严禁裸写 `Number(val)`（"" 会变 0）或只用 `val ?? fallback`（"" 不触发 ??）。
 * - T-0066 返工：`resolvePageCount` 扩展为「标量 + 分页结果对象」向后兼容双形态；
 *   `buildUncheckedTableRows` 对 checked/notMaterial 做 `=== true` 归一化、
 *   对 standardMaterialName/standardUnit 做显式非空串回填。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/drp/GoodsTypeSetting.vue:42-55（formtTreeData）
 * - src/views/drp/GoodsMaintain.vue:86-99、GoodsSearch.vue:73-86、NewGoodsbaseAdd.vue:175-189、
 *   StoreRecord.vue:168-182、drpManage/GoodShopEdit.vue:82-96（同一 formtTreeData 的五处复制）
 * - src/views/material/MaterialCategory.vue:137-152（formatTreeData）
 * - src/views/drp/NewGoodsbaseAdd.vue:463-482（setGoodTypeList 叶子下拉展平）
 * - src/views/drp/GoodsMaintain.vue:200-202,226-233（isGoOk 与翻页）
 * - src/views/drp/GoodsMaintain.vue:329-337、GoodsSearch.vue:329-337（导出参数）
 * - src/views/drp/StoreRecord.vue:523-534（buildQueryParams 起止日期格式化）
 * - src/views/drp/StoreRecord.vue:601-603,619-621（退货数量上限提示）
 * - src/views/drp/StoreRecord.vue:663-699（入库/出库退货校验）
 * - src/views/drp/GoodsOutStore.vue:154-171（选物资去重合并）
 * - src/views/material/MaterialCatalog.vue:540-554,591-621（待批改行校验）
 * - src/views/material/MaterialDecompose.vue:154-204（分解表校验与 payload 组装）
 */

import type {
  BackendScalar,
  GoodsTypeNode,
  MaterialCatalogItem,
  MaterialCategoryNode,
  MaterialDecomposeChild,
  MaterialDecomposeSavePayload,
  OutStoreGoodsItem,
  StoreRecordPageParams
} from '@/api/drp-material'
import type {
  GoodsLedgerPageParams,
  GoodsTypeSelectOption,
  GoodsTypeTreeRootNode,
  MaterialCategoryTreeRootNode
} from '../types'

/** 通用校验结果 */
export interface CheckResult {
  valid: boolean
  message: string
}

/* ------------------------------------------------------------------ */
/* 一、类别树构建                                                       */
/* ------------------------------------------------------------------ */

/** 物资类别树根节点（旧 GoodsTypeSetting.vue:77-84） */
export const GOODS_TYPE_ROOT: GoodsTypeTreeRootNode = {
  title: '物资类别',
  typeName: '物资类别',
  typeId: '0',
  upTypeId: 0,
  expanded: true,
  children: []
}

/** 材料类别树根节点（旧 MaterialCategory.vue:112-119） */
export const MATERIAL_CATEGORY_ROOT: MaterialCategoryTreeRootNode = {
  title: '材料类别',
  categoryName: '材料类别',
  categoryId: '0',
  upCategoryId: 0,
  expanded: true,
  children: []
}

/**
 * 构建物资类别树节点（旧 formtTreeData，GoodsTypeSetting.vue:42-55）
 * 后端返回 subTypes 作为子级，统一映射为 el-tree 的 children，
 * 并补齐 title/checked/selected/expanded/halfcheck 展示字段。
 * 注意：旧实现为原地改写入参，此处返回新数组以避免副作用（纯函数约束）。
 */
export function formatGoodsTypeTree(
  list: GoodsTypeNode[] | undefined | null,
  expanded: boolean
): GoodsTypeNode[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => {
    const subTypes = Array.isArray(item.subTypes) ? item.subTypes : []
    const children = formatGoodsTypeTree(subTypes, expanded)
    return {
      ...item,
      title: item.title ?? item.typeName,
      subTypes: children,
      children,
      checked: item.checked ?? false,
      selected: item.checked ?? false,
      expanded: expanded === true,
      halfcheck: true
    }
  })
}

/**
 * 构建材料类别树节点（旧 formatTreeData，MaterialCategory.vue:137-152）
 * 后端返回 subCate 作为子级；有子节点的节点置 disabled，仅叶子节点可选中。
 */
export function formatMaterialCategoryTree(
  list: MaterialCategoryNode[] | undefined | null,
  expanded: boolean
): MaterialCategoryNode[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => {
    const subCate = Array.isArray(item.subCate) ? item.subCate : []
    const children = formatMaterialCategoryTree(subCate, expanded)
    return {
      ...item,
      title: item.categoryName,
      subCate: children,
      children,
      checked: false,
      selected: false,
      expanded: expanded === true,
      disabled: children.length > 0
    }
  })
}

/**
 * 展平物资类别树为叶子下拉选项（旧 setGoodTypeList，NewGoodsbaseAdd.vue:463-482）
 * 仅收录 isLeaf === 1 或无子级的节点，用于"物资类别"下拉框。
 */
export function buildGoodsTypeLeafOptions(
  nodes: GoodsTypeNode[] | undefined | null
): GoodsTypeSelectOption[] {
  const options: GoodsTypeSelectOption[] = []
  const walk = (list: GoodsTypeNode[]) => {
    list.forEach((item) => {
      const children = Array.isArray(item.children) ? item.children : []
      if (Number(item.isLeaf) === 1 || children.length === 0) {
        options.push({ value: item.typeId ?? '', text: String(item.typeName ?? '') })
      }
      if (children.length > 0) {
        walk(children)
      }
    })
  }
  if (Array.isArray(nodes)) walk(nodes)
  return options
}

/** 判断类别树节点是否可选中（typeId/categoryId > 0，旧 GoodsTypeSetting.vue:209） */
export function isSelectableTreeNode(node: GoodsTypeNode | MaterialCategoryNode): boolean {
  const id = (node as GoodsTypeNode).typeId ?? (node as MaterialCategoryNode).categoryId
  return Boolean(id) && Number(id) > 0
}

/* ------------------------------------------------------------------ */
/* 二、空串陷阱防御助手（T-0066 必查④）                                  */
/* ------------------------------------------------------------------ */

/**
 * 主键非空解析：后端 Jackson 将 null 序列化为 ""，空串与 null 均视为未赋值，
 * 统一归一为 fallback。用于上级类别/类别树主键回填，严防空串被当作有效主键。
 */
export function resolvePrimaryId(
  value: BackendScalar,
  fallback: number | string = 0
): number | string {
  return value === '' || value === null || value === undefined ? fallback : value
}

/**
 * 余量标红判定（旧 NewGoodsbaseAdd.vue:60-63 `allNum<=0` 隐式转换语义）
 * 空串/非数字按 0 计入（与旧版 ""<=0 为真一致），避免裸 Number("") 把空值误判为 0。
 */
export function isStockDanger(allNum: BackendScalar): boolean {
  const value = toNumber(allNum)
  return Number.isNaN(value) || value <= 0
}

/**
 * 分页计数安全解析（T-0066 返工项 4：向后兼容双形态，既有调用方零改动）
 * - 标量形态：resolvePageCount(res?.total, 0) / resolvePageCount(res?.pages, 1)，
 *   空串/null/非数字归为 fallback（后端 Jackson null 序列化为 ""，
 *   严禁裸 Number("") 把空值变 0）；
 * - 结果形态：resolvePageCount(res) 直接传分页结果对象，内部取 res.pages 归一，
 *   空值默认至少保留 1 页（PageHelper 空结果 pages 为 0/""，分页组件至少 1 页）。
 */
export function resolvePageCount(
  value: BackendScalar | { pages?: BackendScalar } | null | undefined,
  fallback?: number
): number {
  if (value !== null && typeof value === 'object') {
    return resolvePageCount(value.pages, fallback ?? 1)
  }
  const num = toNumber(value)
  return Number.isNaN(num) ? (fallback ?? 0) : num
}

/* ------------------------------------------------------------------ */
/* 三、金额汇总与出入库校验                                             */
/* ------------------------------------------------------------------ */

/**
 * 数值安全转换（底层解析守卫，合法 unknown 例外）
 * 空串/null/undefined 返回 NaN，由调用方校验拦截；非数字返回 NaN。
 */
export function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return NaN
  return Number(value)
}

/**
 * 出入库明细金额汇总（单价 × 数量）
 * 非数字行按 0 计入，与旧版隐式 Number 转换行为一致。
 */
export function sumGoodsAmount(
  items: Array<{ price?: BackendScalar; num?: BackendScalar }> | undefined | null
): number {
  if (!Array.isArray(items)) return 0
  return items.reduce((total, item) => {
    const price = toNumber(item?.price)
    const num = toNumber(item?.num)
    const line = Number.isNaN(price) || Number.isNaN(num) ? 0 : price * num
    return total + line
  }, 0)
}

/**
 * 出库数量校验：不得超过当前库存
 * 旧版仅在后端隐式扣减，前端无校验（GoodsOutStore.vue:199），
 * 此处按任务卡 §4.1.2「校验出库数量不超过当前库存」补齐前置校验。
 */
export function validateOutStockNum(neckNum: BackendScalar, allNum: BackendScalar): CheckResult {
  const num = toNumber(neckNum)
  const stock = toNumber(allNum)
  if (Number.isNaN(num) || num <= 0) {
    return { valid: false, message: '请填写有效的领用数量' }
  }
  if (Number.isNaN(stock)) {
    return { valid: false, message: '库存数量异常，无法出库' }
  }
  if (num > stock) {
    return { valid: false, message: `领用数量不得大于当前库存（${stock}）` }
  }
  return { valid: true, message: '' }
}

/**
 * 退货数量校验：1 ~ 原单据数量（含已退货量）
 * 对照旧 StoreRecord.vue:663-699（checkOutUpdate / checkInUpdate）
 */
export function validateReturnNum(num: BackendScalar, maxReturnValue: BackendScalar): CheckResult {
  const value = toNumber(num)
  const max = toNumber(maxReturnValue)
  if (Number.isNaN(value) || value < 1) {
    return { valid: false, message: '退货数量必须大于 0' }
  }
  if (Number.isNaN(max) || value > max) {
    return {
      valid: false,
      message: `原记录(减去退货)为${maxReturnValue},请检查你所填写的退货数量！`
    }
  }
  return { valid: true, message: '' }
}

/** 退货数量占位提示（旧 StoreRecord.vue:601-603,619-621） */
export function buildReturnNote(maxReturnValue: BackendScalar, unit?: BackendScalar): string {
  return `退货数量应为 1~${maxReturnValue}${unit ?? ''}`
}

/** 退货数量角标展示（旧 StoreRecord.vue:70-73,86-89：returnNum 非空时追加 (n)） */
export function formatReturnNumDisplay(num: BackendScalar, returnNum: BackendScalar): string {
  const base = num === null || num === undefined ? '' : String(num)
  if (returnNum === '' || returnNum === null || returnNum === undefined) return base
  return `${base}(${returnNum})`
}

/**
 * 出库选物资去重合并（旧 GoodsOutStore.vue:154-171 onEditOk）
 * 已存在于保存列表的物资不再重复入队。
 */
export function mergeSelectedGoods(
  selectGoodsList: OutStoreGoodsItem[] | undefined | null,
  saveGoodsList: OutStoreGoodsItem[] | undefined | null
): OutStoreGoodsItem[] {
  const selected = Array.isArray(selectGoodsList) ? selectGoodsList : []
  const saved = Array.isArray(saveGoodsList) ? [...saveGoodsList] : []
  selected.forEach((item) => {
    const exists = saved.some((it) => String(it.goodsId) === String(item.goodsId))
    if (!exists) {
      saved.push({ ...item, neckNum: 0, note: '' })
    }
  })
  return saved
}

/* ------------------------------------------------------------------ */
/* 四、查询参数与分页                                                   */
/* ------------------------------------------------------------------ */

/** 物资分页查询初始参数（旧 GoodsMaintain.vue:100-106） */
export function createGoodsbasePageParams(): GoodsLedgerPageParams {
  return {
    goodsName: '',
    allowance: '',
    typeId: 0,
    pageNo: 1,
    pageSize: 10
  }
}

/** 出入库记录查询初始参数（旧 StoreRecord.vue:184-194） */
export function createStoreRecordPageParams(): StoreRecordPageParams {
  return {
    goodsName: '',
    userName: '',
    typeId: 0,
    pageNo: 1,
    pageSize: 10,
    startTime: '',
    endTime: '',
    storeType: '',
    receiverDept: ''
  }
}

/**
 * 日期格式化为 yyyy-MM-dd（底层解析守卫，合法 unknown 例外）
 * 兼容三种入参：Date 对象、毫秒时间戳（number，后端 Date 字段经 Jackson 序列化前的形态）、
 * 日期字符串；空值返回空串，非法值原样返回。
 */
export function formatDateYmd(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  const date =
    value instanceof Date
      ? value
      : typeof value === 'number'
        ? new Date(value)
        : new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 构建出入库记录查询参数（旧 StoreRecord.vue:523-534 buildQueryParams）
 * 起止时间格式化为 yyyy-MM-dd，其余字段原样保留（契约零改动）。
 */
export function buildStoreRecordQueryParams(param: StoreRecordPageParams): StoreRecordPageParams {
  const next: StoreRecordPageParams = { ...param }
  if (next.startTime) next.startTime = formatDateYmd(next.startTime)
  if (next.endTime) next.endTime = formatDateYmd(next.endTime)
  return next
}

/** 导出参数：与查询参数同键（旧 obj2String(this.param) 语义，含看似冗余的 pageNo/pageSize） */
export function buildExportParams(param: StoreRecordPageParams): StoreRecordPageParams {
  return buildStoreRecordQueryParams(param)
}

/** 页码跳转合法性（旧 GoodsMaintain.vue:200-202 isGoOk） */
export function isPageJumpOk(toPage: BackendScalar, pages: BackendScalar): boolean {
  const page = toNumber(toPage)
  const total = toNumber(pages)
  if (Number.isNaN(page) || Number.isNaN(total)) return false
  return page <= total && page >= 1
}

/** 起止时间配对校验（旧 StoreRecord.vue:462-479 watch 语义） */
export function validateDateRange(startTime: BackendScalar, endTime: BackendScalar): CheckResult {
  if (startTime && endTime && String(startTime) > String(endTime)) {
    return { valid: false, message: '开始时间不能晚于结束时间' }
  }
  if (endTime && startTime && String(endTime) < String(startTime)) {
    return { valid: false, message: '结束时间不能早于开始时间' }
  }
  return { valid: true, message: '' }
}

/** 余量查询选项是否命中（供视图展示用，保持旧 goodsAllList 语义） */
export function resolveAllowanceText(
  value: BackendScalar,
  options: Array<{ text: string; value: string }>
) {
  return options.find((item) => item.value === String(value ?? ''))?.text ?? ''
}

/* ------------------------------------------------------------------ */
/* 五、材料字典待批改校验                                               */
/* ------------------------------------------------------------------ */

/**
 * 待批改行校验（旧 MaterialCatalog.vue:591-621 setChecked 前三项校验）
 * 依次校验修正材料名称、修正材料单位、所属类别。
 */
export function validateUncheckedMaterialRow(
  row: MaterialCatalogItem | null | undefined
): CheckResult {
  if (!row) return { valid: false, message: '请填写修正后的材料名称' }
  if (
    row.standardMaterialName === '' ||
    row.standardMaterialName === null ||
    row.standardMaterialName === undefined
  ) {
    return { valid: false, message: '请填写修正后的材料名称' }
  }
  if (row.standardUnit === '' || row.standardUnit === null || row.standardUnit === undefined) {
    return { valid: false, message: '请填写修正后的材料单位' }
  }
  if (
    !row.categoryId ||
    row.categoryName === '' ||
    row.categoryName === null ||
    row.categoryName === undefined
  ) {
    return { valid: false, message: '请选择材料所属类型' }
  }
  return { valid: true, message: '' }
}

/**
 * 定位首个未完成批改的行（旧 MaterialCatalog.vue:675-683 submitCheckedMaterials）
 * 未勾选且未标记为非材料的行视为未完成。
 */
export function findFirstUnfinishedUncheckedRow(
  list: MaterialCatalogItem[] | undefined | null
): MaterialCatalogItem | null {
  if (!Array.isArray(list)) return null
  return list.find((item) => !item.checked && !item.notMaterial) ?? null
}

/**
 * 回填待批改行默认值（旧 MaterialCatalog.vue:559-562；T-0066 返工项 3）
 * standardMaterialName/standardUnit 初始取材料名称与单位——必须显式非空串
 * 回填（`val !== '' && val != null`），后端 Jackson null->"" 不触发 `??`；
 * checked/notMaterial 归一化为严格布尔值（`=== true`）：后端
 * MaterialCatalogRaw.java:30,49 为包装类 Boolean，`not_material IS NULL`
 * 真实存在（MaterialCatalogRawMapper.xml:27），空串原样提交会在
 * MaterialDictionaryController.java:130 `if (materialRaw.getChecked())`
 * 反序列化为 null 后触发自动拆箱 NPE。
 */
export function buildUncheckedTableRows(
  list: MaterialCatalogItem[] | undefined | null
): MaterialCatalogItem[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    ...item,
    checked: item.checked === true,
    notMaterial: item.notMaterial === true,
    standardMaterialName:
      item.standardMaterialName !== '' && item.standardMaterialName != null
        ? item.standardMaterialName
        : item.materialName,
    standardUnit:
      item.standardUnit !== '' && item.standardUnit != null ? item.standardUnit : item.unit
  }))
}

/** 待批改行状态文案（旧 MaterialCatalog.vue:204-210） */
export function resolveUncheckedStatusText(row: MaterialCatalogItem | null | undefined): string {
  if (!row) return ''
  if (row.notMaterial) return '非材料'
  if (row.checked) return '已批改'
  return '未批改'
}

/* ------------------------------------------------------------------ */
/* 六、材料分解表校验与组装                                             */
/* ------------------------------------------------------------------ */

/**
 * 分解表校验（旧 MaterialDecompose.vue:154-181 finishEditing）
 * 至少 2 个材料、每个子项必须已选材料、材料不得重复、数量必须填写。
 */
export function validateDecomposeTable(
  list: MaterialDecomposeChild[] | undefined | null
): CheckResult {
  const rows = Array.isArray(list) ? list : []
  if (rows.length < 2) {
    return { valid: false, message: '请至少添加2个材料' }
  }
  const seen = new Set<string>()
  for (const item of rows) {
    if (!item.childMaterialId) {
      return { valid: false, message: '请选择配比材料' }
    }
    const key = String(item.childMaterialId)
    if (seen.has(key)) {
      return { valid: false, message: '所选材料不能重复' }
    }
    seen.add(key)
    if (
      item.ratioQuantity === '' ||
      item.ratioQuantity === null ||
      item.ratioQuantity === undefined
    ) {
      return { valid: false, message: '所有材料的数量都必须填写' }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 组装分解表保存载荷（旧 MaterialDecompose.vue:184-193）
 * ratioQuantity 统一 parseFloat 后提交；父材料主键/名称空值归一为空串。
 */
export function buildDecomposePayload(
  parentMaterialId: BackendScalar,
  parentMaterialName: string | null | undefined,
  list: MaterialDecomposeChild[]
): MaterialDecomposeSavePayload {
  return {
    parentMaterialId: parentMaterialId ?? '',
    parentMaterialName: parentMaterialName ?? '',
    childMaterials: list.map((item) => ({
      childMaterialId: item.childMaterialId,
      childMaterialName: item.childMaterialName,
      unit: item.unit,
      ratioQuantity: parseFloat(String(item.ratioQuantity ?? ''))
    }))
  }
}
