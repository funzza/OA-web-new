/**
 * 进销存物资与材料库管理模块接口类型（任务卡 T-0027；T-0066 三方契约收紧）
 * 集中定义线级契约类型，规避 D18 单文件 400 行门禁；
 * 消费方仍从 '@/api/drp-material' 引入（index.ts 再导出）。
 *
 * T-0066 收紧说明：原 16 处字符串索引签名（敞口 unknown 值映射）已全部移除，
 * 字段名与可空性逐项对照后端 Java Domain/DTO 与 MyBatis Mapper XML 补齐，
 * 既有接口名与既有属性名只增不删不改名，确保模块内外部消费方零冲突。
 *
 * 对照后端（只读）：
 * - drp/domain/DefGoodsType.java、DefGoodsbaseInfo.java、DefInStore.java、DefOutStore.java
 * - drp/dto/DefGoodsTypeDto.java、GoodsbaseDto.java、OutStoreDto.java、DefGoodsOutStoreDto.java、
 *   GoodReturnInfo.java、GoodsOperator.java
 * - drp/controller/DefGoodsTypeController.java、DefGoodsbaseInfoController.java、
 *   DefInStoreController.java、DefGoodsOutStoreController.java
 * - mapper/drp/DefGoodsbaseInfoMapper.xml、DefInStoreMapper.xml、DefOutStoreMapper.xml
 * - material/domain/MaterialCategory.java、MaterialCatalogStandardized.java、MaterialCatalogRaw.java、
 *   MaterialDecomposition.java、MaterialSuppliers.java
 * - material/dto/MaterialCategoryDto.java、MaterialCatalogVo.java、MaterialDecomposeDto.java、
 *   MaterialSuppliersVo.java
 * - material/controller/MaterialCategoryController.java、MaterialDictionaryController.java、
 *   MaterialDecomposeController.java、MaterialSuppliersController.java
 * - mapper/material/MaterialCatalogMapper.xml、MaterialSuppliersMapper.xml
 * - sys/dto/FileInfo.java（ GoodsbaseDto.fileInfos 元素）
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
 * 空串陷阱说明：后端 Jackson2Object 全局把 JSON null 序列化为 ""，
 * 故数值/主键/日期字段统一声明为 `number | string`（可空），
 * 消费方必须显式 `val !== '' && val != null` 判空后再运算（见 drpMaterialPure.ts）。
 */

/**
 * 后端标量字段的线级形态（T-0066）
 * 后端 Jackson2Object 全局把 JSON null 序列化为 ""：BigDecimal/Long 字段线上既可能是
 * number 也可能是空串，Date 字段既可能是毫秒时间戳也可能是日期字符串。
 * 消费方必须显式 `val !== '' && val != null` 判空后再运算，
 * 严禁裸写 `Number(val)`（"" 会变 0）或只用 `val ?? fallback`（"" 不触发 ??）。
 */
export type BackendScalar = number | string | null | undefined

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
 * 后端 DefGoodsTypeDto 以 subTypes 承载子级（DefGoodsTypeController.java:114-140），
 * 字段全集对照 DefGoodsType.java:13-86（type_id/ent_id/org_id/type_name/up_type_id/
 * type_no/is_leaf/state/create_time/create_man_id/modify_time/modify_man_id/delete_mark）。
 * title/halfcheck/children 为前端构建 el-tree 的展示字段（旧 formtTreeData:42-55）；
 * cateName 为旧 treeSel 附带写入查询参数的冗余键（后端未使用，契约零改动保留）。
 */
export interface GoodsTypeNode {
  typeId?: number | string
  typeName?: string
  upTypeId?: number | string
  /** 是否有叶子节点（DefGoodsType.isLeaf，1 为叶子类别） */
  isLeaf?: number | string
  /** 企业 id */
  entId?: number | string
  /** 所属机构 id */
  orgId?: number | string
  /** 类别中文（DefGoodsType.typeNo） */
  typeNo?: string
  /** 启用状态（DictConstant.State） */
  state?: number | string
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
  /** 删除标识 0 未删除 / 1 回收站 */
  deleteMark?: number | string
  checked?: boolean
  selected?: boolean
  expanded?: boolean
  /** 后端返回的原始子级 */
  subTypes?: GoodsTypeNode[]
  /** 前端构建 el-tree 用的子级引用（与 subTypes 同源） */
  children?: GoodsTypeNode[]
  /** el-tree 展示标题（旧 formtTreeData 置为 typeName） */
  title?: string
  /** 旧 v-tree 半选展示字段（新仓 el-tree 不使用，契约保留） */
  halfcheck?: boolean
  /** 旧 treeSel 写入查询参数的冗余键（后端 goodsbase/info 未使用） */
  cateName?: string
}

/** 物资类别树根节点（GET /drp/goodstype/typeTree 的 data，DefGoodsTypeDto） */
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

/**
 * 物资基本信息行契约（GoodsbaseDto = DefGoodsbaseInfo + 台账聚合字段）
 * 字段全集对照 DefGoodsbaseInfo.java:13-128 与 GoodsbaseDto.java:25-72；
 * 台账聚合列（storeInNum/storeOutNum/allNum/entrepotName）对照
 * DefGoodsbaseInfoMapper.xml:32-113 listGoodsbaseInfo；returnNum/returnIds
 * 由 GoodsbaseDto 构造器初始化为 0/空集合（GoodsbaseDto.java:19-23）。
 * checked 为前端勾选态字段（旧 GoodsEdit.vue changeCheck）。
 */
export interface GoodsbaseItem {
  goodsId?: number | string
  goodsName?: string
  typeId?: number | string
  typeName?: string
  price?: number | string
  unit?: string
  num?: number | string
  /** 盘点数量 */
  physical?: number | string
  /** 仓库名称（字典 entrepot 的 keyValue） */
  entrepot?: string
  /** 仓库名称（字典 value_name，Mapper 子查询） */
  entrepotName?: string
  /** 入库时间（Date 字段，Jackson 序列化为时间戳或日期字符串） */
  entrepotDate?: number | string
  userName?: string
  remark?: string
  imgId?: number | string
  /** 首次录入数量（入库总数量，Mapper all_num 口径之一） */
  storeInNum?: number | string
  /** 出库总数量（Mapper deo.out_num） */
  storeOutNum?: number | string
  /** 余量（Mapper CASE 聚合列） */
  allNum?: number | string
  /** 拼音（查询用，Mapper name_pinyin） */
  namePinyin?: string
  /** 简称（查询用，Mapper initial） */
  initial?: string
  /** 企业 id */
  entId?: number | string
  /** 所属机构 id */
  orgId?: number | string
  state?: number | string
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
  deleteMark?: number | string
  /** 出入库记录类型（Mapper dis.store_type） */
  storeType?: number | string
  /** 物资图片附件（GoodsbaseDto.fileInfos，旧 attachs 原样提交） */
  fileInfos?: UploadedAttachment[]
  /** 入库数量（出入库台账口径） */
  neckNum?: number | string
  /** 出库金额（Mapper price * neck_num） */
  outAccount?: number | string
  /** 出库备注（DefOutStore.note） */
  note?: string
  /** 领用人 */
  receiver?: string
  /** 领用部门 */
  receiverDept?: string
  /** 出库时间 */
  outStoreTime?: number | string
  /** 入库记录 id */
  inStoreId?: number | string
  /** 出库记录 id */
  outStoreId?: number | string
  /** 退货源单 id（original_order，非空即为退货派生记录） */
  originalOrder?: number | string
  /** 是否存在退货记录（returns_exist，Controller 聚合退货） */
  returnsExist?: number | string
  /** 退货数量合计（Controller 聚合 returnDto.num） */
  returnNum?: number | string
  /** 关联退货记录 id 集合（Controller 聚合） */
  returnIds?: (number | string)[]
  /** 前端勾选态（旧 GoodsEdit.vue:117-134 changeCheck） */
  checked?: boolean
}

/**
 * 物资分页查询参数（GET /drp/goodsbase/info）
 * 旧 paramData 原样保留：GoodsMaintain.vue:100-106（物资名称/余量/类别/分页）、
 * NewGoodsbaseAdd.vue:192-201（名称/类别/库存量/仓库/入库人）、
 * GoodsInfoGrid.vue:54-59（物资选择器 goodsId/goodsName/分页）；
 * 后端入参口径对照 DefGoodsbaseInfoController.java:97-138 与
 * DefGoodsbaseInfoMapper.xml:84-111（selectedType/entrepot/operator/inStock 均为真实查询条件）。
 */
export interface GoodsbasePageParams {
  goodsId?: number | string
  goodsName?: string
  /** 物资类别下拉（叶子类别 typeId，Mapper selectedType） */
  selectedType?: number | string
  /** 库存量：'1' 有库存 / '0' 无库存（Controller 将 '0' 转 '2'） */
  inStock?: number | string
  /** 所在仓库（字典 entrepot 的 keyValue） */
  entrepot?: number | string
  /** 入库人（经办人 create_man_id） */
  operator?: number | string
  /** 余量查询：'' 全部 / '1' 50-100 / '2' 20-50 / '3' 10-20 / '4' 小于等于0 */
  allowance?: string
  typeId?: number | string
  cateName?: string
  pageNo?: number
  pageSize?: number
}

/**
 * 物资新增/修改请求体（POST /drp/goodsbase/save|update，@RequestBody GoodsbaseDto）
 * 旧表单模型对照 NewGoodsbaseAdd.vue:285-340（form 全集）与 onOk:541-548（dataInfo）；
 * 后端 update 实际读取 goodsId/goodsName/price/remark/num/entrepot/entrepotDate/
 * typeId/physical（DefGoodsbaseInfoController.java:61-79）。
 */
export interface GoodsbaseSavePayload {
  goodsId?: number | string
  typeId?: number | string
  typeName?: string
  goodsName?: string
  price?: number | string
  unit?: string
  num?: number | string
  physical?: number | string
  entrepot?: string
  /** 旧版经 util.formatTimeStamp 转为时间戳后提交（NewGoodsbaseAdd.vue:547） */
  entrepotDate?: number | string
  remark?: string
  fileInfos?: UploadedAttachment[]
}

/** 盘点更新请求体（POST /drp/goodsbase/update，旧 GoodsMaintain.vue:283-287 仅 4 个字段） */
export interface GoodsbaseUpdatePayload {
  goodsId: number | string
  price: number | string
  num: number | string
  physical: number | string
}

/**
 * 物资图片附件（GoodsbaseDto.fileInfos 元素）
 * 对照 sys/dto/FileInfo.java:12-14（fileId/fileName/filePath）与
 * 旧 NewGoodsbaseAdd.vue:516-517（上传成功后客户端补 url 访问地址）。
 */
export interface UploadedAttachment {
  fileId?: number | string
  fileName?: string
  filePath?: string
  /** 旧前端上传成功后由客户端补全的访问地址 */
  url?: string
}

/* ------------------------------------------------------------------ */
/* 三、物资入库、出库与出入库记录（/drp/instore/*、/drp/outstore/*）      */
/* ------------------------------------------------------------------ */

/**
 * 经办人列表项（GET /drp/instore/getOperatorList）
 * 对照 GoodsOperator.java:10-13 与 DefInStoreMapper.xml:158-166 selectOperatorList：
 * 列为 create_man_id（别名为 value）与 user_name（别名为 text）。
 */
export interface GoodsOperatorItem {
  /** 经办人用户 id（def_in_store.create_man_id） */
  value?: number | string
  /** 经办人姓名（sm_user.user_name） */
  text?: string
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

/** 出库明细行（saveGoodsList 元素，含领用数量与备注；后端读取 goodsId/neckNum） */
export interface OutStoreGoodsItem {
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: number | string
  allNum?: number | string
  neckNum?: number | string
  note?: string
}

/** 出库退货编辑请求体（POST /drp/outstore/update，旧 outUpdateForm 全集） */
export interface OutStoreReturnPayload {
  goodsId?: number | string
  outStoreId?: number | string
  goodsName?: string
  neckNum?: number | string
  note?: string
}

/**
 * 出入库记录查询参数（旧 StoreRecord.vue:184-194 paramData 原样保留）
 * 后端入参口径对照 DefInStoreMapper.xml:66-80 与 DefOutStoreMapper.xml:64-88。
 */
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
  /** 树点击时附带（后端未使用，按契约零改动保留） */
  cateName?: string
}

/**
 * 入库记录行契约（GoodsbaseDto 出入库台账字段）
 * 对照 DefInStoreMapper.xml:26-82 listStoreRecord（in_store_id/goods_id/ent_id/
 * name_pinyin/type_id/user_name/initial/price/store_type/unit/num/entrepot/
 * goods_name/entrepot_date(=create_time)/all_num/entrepot_name/remark/note/
 * original_order/returns_exist）+ Controller 聚合的 returnNum/returnIds。
 */
export interface InStoreRecordItem {
  inStoreId?: number | string
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: number | string
  num?: number | string
  allNum?: number | string
  entrepotName?: string
  entrepot?: string
  entrepotDate?: number | string
  userName?: string
  remark?: string
  note?: string
  storeType?: number | string
  namePinyin?: string
  initial?: string
  entId?: number | string
  originalOrder?: number | string
  returnsExist?: number | string
  /** 退货数量合计（后端聚合） */
  returnNum?: number | string
  /** 关联退货记录 id 集合 */
  returnIds?: (number | string)[]
}

/**
 * 出库记录行契约（GoodsbaseDto 出库台账字段）
 * 对照 DefOutStoreMapper.xml:26-91 pageOutStoreRecord（serial_number/out_store_id/
 * goods_id/goods_name/price/unit/neck_num/out_account/out_store_time/all_num/
 * entrepot_name/receiver/receiver_dept/user_name/note/original_order/returns_exist）
 * + Controller 聚合的 allNumLastTime/returnNum/returnIds。
 */
export interface OutStoreRecordItem {
  outStoreId?: number | string
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: number | string
  neckNum?: number | string
  allNum?: number | string
  allNumLastTime?: number | string
  outStoreTime?: number | string
  entrepotName?: string
  receiver?: string
  receiverDept?: string
  userName?: string
  note?: string
  outAccount?: number | string
  serialNumber?: number | string
  originalOrder?: number | string
  returnsExist?: number | string
  returnNum?: number | string
  returnIds?: (number | string)[]
}

/** 退货信息详情行（GoodReturnInfo，旧 returnField 五列） */
export interface ReturnInfoItem {
  returnNum?: number | string
  note?: string
  returnTime?: string
  returnMan?: string
  inStoreId?: number | string
  outStoreId?: number | string
}

/* ------------------------------------------------------------------ */
/* 四、材料库管理（/material*）                                         */
/* ------------------------------------------------------------------ */

/**
 * 材料类别树节点（后端 MaterialCategoryDto 以 subCate 承载子级）
 * 字段全集对照 MaterialCategory.java:13-74 与 MaterialCategoryDto.java:13-14。
 * title/children/disabled/expanded 为前端构建 el-tree 的展示字段
 * （旧 MaterialCategory.vue:137-152 formatTreeData）。
 */
export interface MaterialCategoryNode {
  categoryId?: number | string
  categoryName?: string
  upCategoryId?: number | string
  /** 是否叶子（DictConstant.IsLeaf） */
  isLeaf?: number | string
  entId?: number | string
  state?: number | string
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
  deleteMark?: number | string
  /** 后端返回的原始子级 */
  subCate?: MaterialCategoryNode[]
  /** 前端构建 el-tree 用的子级引用（与 subCate 同源） */
  children?: MaterialCategoryNode[]
  /** el-tree 展示标题（旧 formatTreeData 置为 categoryName） */
  title?: string
  /** 有子节点的节点置 true，仅叶子可选中（旧 formatTreeData:148） */
  disabled?: boolean
  expanded?: boolean
}

/** 材料类别树根节点（POST /materialCategory/cateTree 的 data，MaterialCategoryDto） */
export interface MaterialCategoryTreeRoot {
  categoryId?: number | string
  categoryName?: string
  entId?: number | string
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

/**
 * 材料字典行契约（MaterialCatalogVo / MaterialCatalogRaw / MaterialCatalogRawDto 并集）
 * 标准目录行对照 MaterialCatalogStandardized.java:13-52 + MaterialCatalogVo.java:13
 * （Mapper material/MaterialCatalogMapper.xml:20-40 selectDataByFilter）；
 * 待批改行对照 MaterialCatalogRaw.java:11-49 + MaterialCatalogRawDto.java:12-14
 * （Mapper material/MaterialCatalogRawMapper.xml）。
 * standardMaterialName/standardUnit/editing 为前端批改态字段
 * （旧 MaterialCatalog.vue:559-562 回填、toggleEdit:471-478）。
 */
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
  /** 待批改行：标准材料名称（MaterialCatalogRawDto.standardMaterialName） */
  standardMaterialName?: string
  /** 待批改行：标准材料单位（MaterialCatalogRawDto.standUnit 的旧前端命名） */
  standardUnit?: string
  /** 待批改行：标准材料单位（MaterialCatalogRawDto.standUnit 后端字段） */
  standUnit?: string
  /** 待批改行：标准材料名称（MaterialCatalogRaw.standardizedName） */
  standardizedName?: string
  /** 待批改行：标准材料 id（MaterialCatalogRaw.standardizedId） */
  standardizedId?: number | string
  /**
   * 待批改行：是否已批改
   * 线级三形态联合（T-0066 返工项 4）：后端 MaterialCatalogRaw.checked 为包装类
   * Boolean（MaterialCatalogRaw.java:49），数据库 NULL 真实存在
   * （MaterialCatalogRawMapper.xml:27 `not_material IS NULL`），而 null 经
   * Jackson2Object 全局序列化后线上呈空串 ""，故声明为 `boolean | '' | null`。
   * 若 checked: "" 原样提交至 MaterialDictionaryController.java:130 的
   * `if (materialRaw.getChecked())`，反序列化为 null 后将触发自动拆箱 NPE，
   * 故消费方必须 `=== true` 归一化后再使用（buildUncheckedTableRows 已统一归一）。
   */
  checked?: boolean | '' | null
  /**
   * 待批改行：是否标记为非材料（同 checked：包装类 Boolean + 线上空串/null 兼容，
   * 消费方须 `=== true` 归一化后使用）
   */
  notMaterial?: boolean | '' | null
  /** 前端行内编辑态（旧 toggleEdit） */
  editing?: boolean
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
}

/** 材料字典分页查询参数（POST /materialDictionary/pageList，旧 paramsData） */
export interface MaterialCatalogPageParams {
  pageNo?: number
  pageSize?: number
  categoryId?: number | string | null
}

/** 待批改材料分页查询参数（POST /materialDictionary/pageUnCheckedMaterials） */
export interface UncheckedMaterialPageParams {
  pageNo?: number
  pageSize?: number
}

/**
 * 供应商行契约（MaterialSuppliers / MaterialSuppliersVo）
 * 字段全集对照 MaterialSuppliers.java:13-98 与 MaterialSuppliersVo.java（空扩展），
 * Mapper material/MaterialSuppliersMapper.xml:34-38 为 select * 全列返回。
 * index1~index4 为旧前端展开区业务往来信息绑定项（旧 MaterialSuppliers.vue:88-115，
 * 后端无对应列，恒为空），新仓恢复字段绑定、无值展示 '-'。
 */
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
  createTime?: number | string
  createManId?: number | string
  modifyTime?: number | string
  modifyManId?: number | string
  /** 状态：1 活跃 / 0 不活跃 */
  status?: number | string
  deleteMark?: number | string
  /** 旧展开区：合作次数（后端无对应列） */
  index1?: number | string
  /** 旧展开区：采购类目（后端无对应列） */
  index2?: string
  /** 旧展开区：发生业务金额（后端无对应列） */
  index3?: number | string
  /** 旧展开区：相关项目（后端无对应列） */
  index4?: string
  /** 前端行内编辑态 */
  editing?: boolean
  /** 前端新增行标记（旧以 isNaN(Number(row.id)) 字符串嗅探，新仓显式标记） */
  isNew?: boolean
}

/** 供应商分页查询参数（POST /materialSuppliers/pageList，旧 paramsData） */
export interface MaterialSupplierPageParams {
  pageNo?: number
  pageSize?: number
}

/** 材料分解表子项（MaterialDecomposeDto.DecomposeItem，旧 decomposeTable 元素） */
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
