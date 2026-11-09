/**
 * 进销存物资与材料库管理模块接口类型（任务卡 T-0027）
 * 集中定义线级契约类型，规避 D18 单文件 400 行门禁；
 * 消费方仍从 '@/api/drp-material' 引入（index.ts 再导出）。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/drp/GoodsTypeSetting.vue:42-55,77-84（物资类别树）
 * - src/views/drp/GoodsEdit.vue:81-91,179（物资列表与保存）
 * - src/views/drp/GoodsMaintain.vue:161-178,221-225（台账字段与查询参数）
 * - src/views/drp/GoodsSearch.vue:145-156,87-92
 * - src/views/drp/NewGoodsbaseAdd.vue:192-201,237-248,285-368（查询参数、表格字段、表单模型）
 * - src/views/drp/GoodsOutStore.vue:99-121,199（出库保存体）
 * - src/views/drp/StoreRecord.vue:184-194,231-267,701-717（双模式查询与台账字段）
 * - src/views/drp/list/GoodsInfoGrid.vue:54-59,114-121（物资选择器）
 * - src/views/material/MaterialCatalog.vue:313-316,392-417
 * - src/views/material/MaterialCategory.vue:112-119
 * - src/views/material/MaterialSuppliers.vue:171-174,231-247
 * - src/views/material/MaterialDecompose.vue:115-123,184-193
 *
 * 对照后端：
 * - drp/domain/DefGoodsType.java、DefGoodsbaseInfo.java、DefInStore.java、DefOutStore.java
 * - drp/dto/GoodsbaseDto.java、OutStoreDto.java、DefGoodsOutStoreDto.java、GoodReturnInfo.java
 * - material/domain/MaterialCatalogStandardized.java、MaterialCatalogRaw.java、MaterialCategory.java
 * - material/domain/MaterialSuppliers.java、MaterialDecomposition.java
 * - material/dto/MaterialCategoryDto.java、MaterialDecomposeDto.java、MaterialCatalogVo.java
 */

/** PageHelper 分页结果契约（list/total/pageNum/pageSize/pages） */
export interface PageInfoResult<T> {
  list: T[]
  total: number
  pageNum: number
  pageSize: number
  pages: number
}

/* ------------------------------------------------------------------ */
/* 一、物资类别（/drp/goodstype/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 物资类别树节点
 * 后端 DefGoodsTypeDto 以 subTypes 承载子级（DefGoodsTypeController.java:114-140）
 */
export interface GoodsTypeNode {
  typeId?: number | string
  typeName?: string
  upTypeId?: number | string
  /** 1 为叶子类别（用于物资录入页类别下拉展平） */
  isLeaf?: number | string
  checked?: boolean
  selected?: boolean
  expanded?: boolean
  subTypes?: GoodsTypeNode[]
  /** 前端构建 el-tree 用的子级引用（与 subTypes 同源） */
  children?: GoodsTypeNode[]
  [key: string]: unknown
}

/** 物资类别树根节点（GET /drp/goodstype/typeTree 的 data） */
export interface GoodsTypeTreeRoot {
  typeId?: number | string
  typeName?: string
  subTypes?: GoodsTypeNode[]
}

/** 物资类别新增参数（GET /drp/goodstype/save，@RequestParam） */
export interface GoodsTypeSaveParams {
  upTypeId: number | string
  typeName: string
}

/** 物资类别修改参数（GET /drp/goodstype/update，@RequestParam） */
export interface GoodsTypeUpdateParams {
  typeId: number | string
  typeName: string
}

/* ------------------------------------------------------------------ */
/* 二、物资基础信息与盘点（/drp/goodsbase/*）                            */
/* ------------------------------------------------------------------ */

/** 物资基本信息行契约（GoodsbaseDto） */
export interface GoodsbaseItem {
  goodsId?: number | string
  goodsName?: string
  typeId?: number | string
  typeName?: string
  price?: number | string
  unit?: string
  num?: number | string
  /** 首次录入数量（入库总数量） */
  storeInNum?: number | string
  /** 出库总数量 */
  storeOutNum?: number | string
  /** 余量 */
  allNum?: number | string
  /** 盘点数量 */
  physical?: number | string
  entrepot?: number | string
  entrepotName?: string
  entrepotDate?: number | string
  userName?: string
  remark?: string
  imgId?: number | string
  checked?: boolean
  [key: string]: unknown
}

/** 物资分页查询参数（GET /drp/goodsbase/info，旧 paramData 原样保留） */
export interface GoodsbasePageParams {
  goodsName?: string
  /** 余量查询：'' 全部 / '1' 50-100 / '2' 20-50 / '3' 10-20 / '4' 小于等于0 */
  allowance?: string
  typeId?: number | string
  cateName?: string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 物资新增/修改请求体（POST /drp/goodsbase/save|update） */
export interface GoodsbaseSavePayload {
  goodsId?: number | string
  typeId?: number | string
  typeName?: string
  goodsName?: string
  price?: number | string
  unit?: string
  num?: number | string
  physical?: number | string
  entrepot?: number | string
  /** 旧版经 util.formatTimeStamp 转为时间戳后提交（NewGoodsbaseAdd.vue:547） */
  entrepotDate?: number | string
  remark?: string
  fileInfos?: UploadedAttachment[]
  checked?: boolean
  [key: string]: unknown
}

/** 盘点更新请求体（POST /drp/goodsbase/update，旧 GoodsMaintain.vue:283-287 仅 4 个字段） */
export interface GoodsbaseUpdatePayload {
  goodsId: number | string
  price: number | string
  num: number | string
  physical: number | string
}

/** 物资图片附件（旧 fileInfos 元素，来自上传响应） */
export interface UploadedAttachment {
  fileId?: number | string
  fileName?: string
  filePath?: string
  url?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 三、物资入库、出库与出入库记录（/drp/instore/*、/drp/outstore/*）      */
/* ------------------------------------------------------------------ */

/** 经办人列表项（GET /drp/instore/getOperatorList） */
export interface GoodsOperatorItem {
  keyValue?: number | string
  valueName?: string
  [key: string]: unknown
}

/** 入库保存请求体（POST /drp/instore/save；storeType 0 入库 / 1 入库退货） */
export interface InStoreSavePayload {
  goodsId: number | string
  num: number | string
  storeType: number
  remark?: string
}

/** 入库退货编辑请求体（POST /drp/instore/update，旧 inUpdateForm 全集） */
export interface InStoreReturnPayload {
  goodsId?: number | string
  inStoreId?: number | string
  goodsName?: string
  num?: number | string
  remark?: string
}

/** 出库保存请求体（POST /drp/outstore/save，旧 GoodsOutStore.vue:184-198） */
export interface OutStoreSavePayload {
  receiver?: string
  receiverDept: string
  lists: OutStoreGoodsItem[]
}

/** 出库明细行（saveGoodsList 元素，含领用数量与备注） */
export interface OutStoreGoodsItem {
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: string
  allNum?: number | string
  neckNum?: number | string
  note?: string
  [key: string]: unknown
}

/** 出库退货编辑请求体（POST /drp/outstore/update，旧 outUpdateForm 全集） */
export interface OutStoreReturnPayload {
  goodsId?: number | string
  outStoreId?: number | string
  goodsName?: string
  neckNum?: number | string
  note?: string
}

/** 出入库记录查询参数（旧 StoreRecord.vue:184-194 paramData 原样保留） */
export interface StoreRecordPageParams {
  goodsName?: string
  /** 入库人/出库人 */
  userName?: string
  typeId?: number | string
  pageNo?: number
  pageSize?: number
  startTime?: string
  endTime?: string
  storeType?: string
  /** 出库记录领用部门筛选 */
  receiverDept?: string
  cateName?: string
  [key: string]: unknown
}

/** 入库记录行契约（GoodsbaseDto 出入库台账字段） */
export interface InStoreRecordItem {
  inStoreId?: number | string
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: string
  num?: number | string
  allNum?: number | string
  entrepotName?: string
  entrepotDate?: string
  userName?: string
  remark?: string
  /** 退货数量合计（后端聚合） */
  returnNum?: number | string
  /** 关联退货记录 id 集合 */
  returnIds?: (number | string)[]
  [key: string]: unknown
}

/** 出库记录行契约 */
export interface OutStoreRecordItem {
  outStoreId?: number | string
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: string
  neckNum?: number | string
  allNum?: number | string
  allNumLastTime?: string
  outStoreTime?: string
  entrepotName?: string
  receiverDept?: string
  returnNum?: number | string
  returnIds?: (number | string)[]
  [key: string]: unknown
}

/** 退货信息详情行（GoodReturnInfo，旧 returnField 五列） */
export interface ReturnInfoItem {
  returnNum?: number | string
  note?: string
  returnTime?: string
  returnMan?: string
  inStoreId?: number | string
  outStoreId?: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 四、材料库管理（/material*）                                         */
/* ------------------------------------------------------------------ */

/** 材料类别树节点（后端 MaterialCategoryDto 以 subCate 承载子级） */
export interface MaterialCategoryNode {
  categoryId?: number | string
  categoryName?: string
  upCategoryId?: number | string
  /** 是否叶子（后端 DictConstant.IsLeaf） */
  isLeaf?: number | string
  subCate?: MaterialCategoryNode[]
  children?: MaterialCategoryNode[]
  disabled?: boolean
  expanded?: boolean
  [key: string]: unknown
}

/** 材料类别树根节点（POST /materialCategory/cateTree 的 data） */
export interface MaterialCategoryTreeRoot {
  categoryId?: number | string
  categoryName?: string
  subCate?: MaterialCategoryNode[]
}

/** 材料类别新增参数（POST /materialCategory/addCate，旧 Map<String,String>） */
export interface MaterialCategorySaveParams {
  upCategoryId: number | string
  categoryName: string
}

/** 材料类别修改参数（POST /materialCategory/updateCate） */
export interface MaterialCategoryUpdateParams {
  categoryId: number | string
  categoryName: string
}

/** 材料字典行契约（MaterialCatalogStandardized / MaterialCatalogRaw） */
export interface MaterialCatalogItem {
  /** 标准材料主键（MaterialCatalogStandardized.materialCode） */
  materialCode?: number | string
  materialName?: string
  categoryId?: number | string
  categoryName?: string
  specification?: string
  unit?: string
  referencePrice?: number | string
  latestPurchasePrice?: number | string
  remark?: string
  /** 待批改行：修正后材料名称/单位 */
  standardMaterialName?: string
  standardUnit?: string
  /** 待批改行：是否已批改 */
  checked?: boolean
  /** 待批改行：是否标记为非材料 */
  notMaterial?: boolean
  editing?: boolean
  [key: string]: unknown
}

/** 材料字典分页查询参数（POST /materialDictionary/pageList，旧 paramsData） */
export interface MaterialCatalogPageParams {
  pageNo?: number
  pageSize?: number
  categoryId?: number | string | null
  [key: string]: unknown
}

/** 待批改材料分页查询参数（POST /materialDictionary/pageUnCheckedMaterials） */
export interface UncheckedMaterialPageParams {
  pageNo?: number
  pageSize?: number
}

/** 供应商行契约（MaterialSuppliers） */
export interface MaterialSupplierItem {
  id?: number | string
  companyName?: string
  contractName?: string
  contractTitle?: string
  contractPhone?: string
  province?: string
  city?: string
  detailedAddress?: string
  email?: string
  notes?: string
  /** 旧展开区业务往来信息字段（旧 MaterialSuppliers.vue:88-115 注释掉的真实绑定） */
  index1?: number | string
  index2?: string
  index3?: number | string
  index4?: string
  editing?: boolean
  [key: string]: unknown
}

/** 供应商分页查询参数（POST /materialSuppliers/pageList，旧 paramsData） */
export interface MaterialSupplierPageParams {
  pageNo?: number
  pageSize?: number
}

/** 材料分解表子项（旧 decomposeTable 元素） */
export interface MaterialDecomposeChild {
  childMaterialId?: number | string
  childMaterialName?: string
  unit?: string
  ratioQuantity?: number | string
}

/** 材料分解表查询结果（MaterialDecomposeDto） */
export interface MaterialDecomposeResult {
  parentMaterialId?: number | string
  parentMaterialName?: string
  childMaterials?: MaterialDecomposeChild[]
  [key: string]: unknown
}

/** 材料分解表保存请求体（POST /materialDecompose/editSave，旧 MaterialDecompose.vue:184-193） */
export interface MaterialDecomposeSavePayload {
  parentMaterialId: number | string
  parentMaterialName?: string
  childMaterials: Array<{
    childMaterialId?: number | string
    childMaterialName?: string
    unit?: string
    ratioQuantity: number
  }>
}
