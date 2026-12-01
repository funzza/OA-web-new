/**
 * 进销存物资与材料库管理模块内部类型（任务卡 T-0027）
 * 仅承载视图/组件/纯函数共用的本地模型；线级接口契约类型统一在
 * src/api/drp-material/types.ts 定义。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/drp/GoodsMaintain.vue:184-190（余量查询下拉）
 * - src/views/drp/NewGoodsbaseAdd.vue:192-201,19-23,37（查询参数与库存/仓库选项）
 * - src/views/drp/GoodsTypeSetting.vue:77-84（类别树根节点）
 * - src/views/material/MaterialCategory.vue:112-119（材料类别树根节点）
 * - src/views/material/MaterialCatalog.vue:392-417（双模式表格状态）
 */

import type {
  GoodsTypeNode,
  InStoreRecordItem,
  MaterialCategoryNode,
  OutStoreRecordItem
} from '@/api/drp-material'

/** 物资类别树根节点（旧 GoodsTypeSetting.vue:77-84 的 cateList[0]） */
export interface GoodsTypeTreeRootNode extends GoodsTypeNode {
  typeId: string
  typeName: string
  children: GoodsTypeNode[]
}

/** 材料类别树根节点（旧 MaterialCategory.vue:112-119 的 cateList[0]） */
export interface MaterialCategoryTreeRootNode extends MaterialCategoryNode {
  categoryId: string
  categoryName: string
  children: MaterialCategoryNode[]
}

/** 余量查询下拉选项（旧 GoodsMaintain.vue:184-190，value 与后端约定一致） */
export interface AllowanceOption {
  text: string
  value: string
}

/** 余量查询下拉选项集合（旧 goodsAllList 原样保留） */
export const ALLOWANCE_OPTIONS: AllowanceOption[] = [
  { text: '全部', value: '' },
  { text: '50-100', value: '1' },
  { text: '20-50', value: '2' },
  { text: '10-20', value: '3' },
  { text: '小于等于0', value: '4' }
]

/** 库存量下拉选项（旧 NewGoodsbaseAdd.vue:19-23，value '0' 时后端转换为 '2'） */
export const IN_STOCK_OPTIONS: AllowanceOption[] = [
  { text: '有库存', value: '1' },
  { text: '无库存', value: '0' }
]

/** 物资类别下拉选项（旧 setGoodTypeList 产出的 { value, text }） */
export interface GoodsTypeSelectOption {
  value: number | string
  text: string
}

/** 出入库记录模式：1 入库记录 / 2 出库记录（旧 StoreRecord.vue:286） */
export type StoreRecordMode = 1 | 2

/** 物资台账 / 盘点查询参数（旧 GoodsMaintain.vue:100-106 与 GoodsSearch.vue:87-92 合并） */
export interface GoodsLedgerPageParams {
  goodsName: string
  /** 余量查询：'' 全部 / '1' 50-100 / '2' 20-50 / '3' 10-20 / '4' 小于等于0 */
  allowance: string
  typeId: number | string
  /** 树点击时附带（后端未使用，按契约零改动保留） */
  cateName?: string
  pageNo: number
  pageSize: number
}

/** 物资入库页查询参数（旧 NewGoodsbaseAdd.vue:192-201） */
export interface GoodsInStorePageParams {
  goodsName: string
  /** 物资类别下拉（叶子类别 typeId） */
  selectedType: string
  /** 库存量：'1' 有库存 / '0' 无库存 */
  inStock: string
  /** 所在仓库（字典 entrepot 的 keyValue） */
  entrepot: string
  /** 入库人（经办人 keyValue） */
  operator: string
  typeId: number
  pageNo: number
  pageSize: number
}

/** 材料字典模式：1 标准材料目录 / 2 待批改信息（旧 MaterialCatalog.vue:398） */
export type MaterialCatalogMode = 1 | 2

/** 退货编辑弹窗模式（旧 StoreRecord 两个退货弹窗） */
export type ReturnEditMode = 'in' | 'out'

/** 物资新增/编辑/盘点弹窗模式 */
export type GoodsEditDialogMode = 'add' | 'edit' | 'check'

/** 表格列定义（对齐旧 b-table fields 的 key/label/sortable，D28 补分级 minWidth） */
export interface TableColumnDef {
  key: string
  label: string
  sortable?: boolean
  width?: number
  minWidth?: number
  align?: 'left' | 'center' | 'right'
  fixed?: 'left' | 'right'
}

/** 物资台账表列定义（旧 GoodsMaintain.vue:161-178） */
export const GOODS_LEDGER_COLUMNS: TableColumnDef[] = [
  { key: 'goodsName', label: '物资名称' },
  { key: 'typeName', label: '商品类别' },
  { key: 'price', label: '单价', sortable: true },
  { key: 'unit', label: '单位' },
  { key: 'num', label: '首次录入数量' },
  { key: 'storeInNum', label: '入库总数量' },
  { key: 'storeOutNum', label: '出库总数量' },
  { key: 'allNum', label: '余量' },
  { key: 'physical', label: '盘点数量' },
  { key: 'entrepotName', label: '仓库名称' },
  { key: 'imgId', label: '二维码' },
  { key: 'operate', label: '操作' }
]

/** 物资盘点查询表列定义（旧 GoodsSearch.vue:145-156） */
export const GOODS_SEARCH_COLUMNS: TableColumnDef[] = [
  { key: 'goodsName', label: '商品名称' },
  { key: 'typeName', label: '商品类别' },
  { key: 'price', label: '单价', sortable: true },
  { key: 'unit', label: '单位' },
  { key: 'num', label: '数量' },
  { key: 'entrepotName', label: '仓库名称' },
  { key: 'entrepotDate', label: '入库时间' },
  { key: 'userName', label: '入库人' },
  { key: 'imgId', label: '二维码' },
  { key: 'remark', label: '备注' }
]

/** 入库记录表列定义（旧 StoreRecord.vue:231-244；D28 分级 minWidth 消除竖缝与孤字折行） */
export const IN_STORE_RECORD_COLUMNS: TableColumnDef[] = [
  { key: 'goodsName', label: '商品名称', minWidth: 180 },
  { key: 'price', label: '单价', sortable: true, minWidth: 96, align: 'right' },
  { key: 'unit', label: '单位', minWidth: 80, align: 'center' },
  { key: 'num', label: '入库数量', minWidth: 110, align: 'right' },
  { key: 'allNum', label: '余量', minWidth: 88, align: 'right' },
  { key: 'entrepotName', label: '仓库名称', minWidth: 132 },
  { key: 'entrepotDate', label: '入库时间', minWidth: 172, align: 'center' },
  { key: 'userName', label: '入库人', minWidth: 96 },
  { key: 'remark', label: '备注', minWidth: 180 },
  { key: 'opertor', label: '操作', width: 168, align: 'center', fixed: 'right' }
]

/** 出库记录表列定义（旧 StoreRecord.vue:246-259；D28 分级 minWidth 消除竖缝与孤字折行） */
export const OUT_STORE_RECORD_COLUMNS: TableColumnDef[] = [
  { key: 'goodsName', label: '商品名称', minWidth: 180 },
  { key: 'price', label: '单价', sortable: true, minWidth: 96, align: 'right' },
  { key: 'unit', label: '单位', minWidth: 80, align: 'center' },
  { key: 'neckNum', label: '领用数量', minWidth: 110, align: 'right' },
  { key: 'allNum', label: '余量', minWidth: 88, align: 'right' },
  { key: 'outStoreTime', label: '出库时间', minWidth: 172, align: 'center' },
  { key: 'entrepotName', label: '仓库名称', minWidth: 132 },
  { key: 'receiverDept', label: '领用部门', minWidth: 148 },
  { key: 'opertor', label: '操作', width: 168, align: 'center', fixed: 'right' }
]

/** 退货信息详情表列定义（旧 StoreRecord.vue:261-267） */
export const RETURN_INFO_COLUMNS: TableColumnDef[] = [
  { key: 'returnNum', label: '数量' },
  { key: 'note', label: '备注' },
  { key: 'returnTime', label: '退货时间' },
  { key: 'returnMan', label: '退货人' },
  { key: 'operation', label: '操作' }
]

/** 物资选择器表列定义（旧 GoodsInfoGrid.vue:114-121） */
export const GOODS_SELECTOR_COLUMNS: TableColumnDef[] = [
  { key: 'goodsId', label: '勾选' },
  { key: 'goodsName', label: '物资名称' },
  { key: 'price', label: '单价' },
  { key: 'unit', label: '单位' },
  { key: 'entrepotName', label: '仓库名称' },
  { key: 'allNum', label: '库存数量' }
]

/** 出入库记录联合行类型（双 Tab 共用表格数据源） */
export type StoreRecordRow = InStoreRecordItem & OutStoreRecordItem

/** 重新导出常用行类型，便于视图统一从模块 types 引入 */
export type {
  GoodsTypeNode,
  GoodsbaseItem,
  InStoreRecordItem,
  MaterialCatalogItem,
  MaterialCategoryNode,
  MaterialSupplierItem,
  OutStoreRecordItem,
  OutStoreGoodsItem,
  ReturnInfoItem,
  StoreRecordPageParams
} from '@/api/drp-material'
