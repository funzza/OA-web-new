/**
 * 证照办理与证照管理模块接口契约类型（任务卡 T-0028）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/licenceManage/index.js:16-104（证照类别/证照信息/附件/归还预警）
 * - src/views/licenceManage/Expense.vue:167,207、Account.vue:394,509、Bill.vue:186,209（证件费用）
 * - src/views/licenceManage/Search.vue:639,672、Maintain.vue:1161,1238,1273,1373,1388（持有人/公司/变更）
 * 对照后端：
 * - LicenceInfoController.java:53、LicenceCateController.java:29
 * - LicenceBackWarnController.java:28、LicenceCostController.java:35
 * 接口契约零改动：路径、HTTP 方法、请求参数与响应字段逐字对齐旧页面与后端 DTO/Entity
 */

/** 证照类别树节点（GET /licence/cate/cateTree、POST /licence/cate/getLicenceCateByCompany 的 data/subCates，对应 DefLicenceCateDto.java） */
export interface LicenceCateNode {
  cateId?: number | string
  /** 持有人视图下 cateId 为持有人身份证号，cateName 为姓名（DefLicenceInfoMapper.xml:473-476） */
  cateName?: string
  upCateId?: number | string
  licenceType?: number | string
  cateNo?: string
  isLeaf?: number | string
  state?: number | string
  deleteMark?: number | string
  isFree?: number | string
  price?: number | string
  discount?: number | string
  realCateId?: number | string
  subCates?: LicenceCateNode[]
}

/** 证照类别树根节点（cateTree 接口的 data，对应 DefLicenceCateDto.java） */
export interface LicenceCateTree {
  cateId?: number | string
  cateName?: string
  entId?: number | string
  subCates?: LicenceCateNode[]
}

/** 归属公司下拉项（POST /licence/cate/getHolderByCompanyList 的 data 元素，DefLicenceCateMapper.xml:89-100） */
export interface LicenceCompanyOption {
  value?: number | string
  text?: string
}

/** 证照附件文件信息（对应后端 FileInfo.java 及旧 LicenceManEdit.vue:640 attachs 元素） */
export interface LicenceAttachFileInfo {
  fileId?: number | string
  fileName?: string
  filePath?: string
  url?: string
}

/** 证照信息行（GET /licence/info/page 的 list 元素、POST /licence/info/input 与 update 请求体，对应 LicenceInfo.java / HolderInfo.licenceAttachInfo） */
export interface LicenceInfoItem {
  licenceId?: number | string
  licenceType?: number | string
  ownerName?: string
  sex?: number | string
  gender?: string
  idCard?: string
  ssId?: string
  cateId?: number | string | null
  cateName?: string
  cateByCompany?: number | string
  cateByCompanyName?: string
  professionalName?: string
  grade?: string
  licenceNo?: string
  /** 录入/修改接口收时间戳（旧 Maintain.vue:952-953 formatTimeStamp），V2 接口收日期字符串 */
  issuing?: number | string
  yearlyInspection?: number | string
  dayFee?: number | string
  warningDays?: number | string
  remark?: string
  isLend?: number | string
  licenceState?: number | string
  checked?: boolean
  fileInfos?: LicenceAttachFileInfo[]
  /** 持有人视图（POST /licence/info/getLicenceByHolder）卡片内证照附件列表（HolderInfo.java:1659） */
  attachs?: LicenceAttachFileInfo[]
  /** 本地待保存行唯一标识（仅供 /licencemanage/edit 表格 row-key 使用，提交前剥离） */
  _localKey?: number | string
}

/** 证照附件行（GET /licence/info/listAttachs 的 data 元素，后端 LicenceInfoController.java:476-484） */
export interface LicenceAttachItem {
  attInfo?: LicenceAttachFileInfo
  seqId?: number | string
}

/** 持证人及其证照（POST /licence/info/getLicenceByHolder 的 data 元素，对应 HolderInfo.java） */
export interface LicenceHolderInfo {
  idCard?: string
  ownerName?: string
  sex?: number | string
  companyName?: string
  list?: LicenceInfoItem[]
}

/** 归还提醒设置（GET /licence/warn/info 的 data 与 POST /licence/warn/save 请求体，对应 DefLicenceBackWarnDto.java） */
export interface LicenceBackWarnItem {
  seqId?: number | string
  entId?: number | string
  inDays?: number | string
  outDays?: number | string
  days?: number | string
  createTime?: string
  createManId?: number | string
  createManName?: string
  modifyTime?: string
  modifyManId?: number | string
  modifyManName?: string
  deleteMark?: number | string
}

/** 证件费用登记行（POST /licence/cost/cateList 的 list 元素与 POST /licence/cost/saveCost 请求体，对应 CateCostDto.java） */
export interface LicenceCateCostItem {
  cateId?: number | string
  cateName?: string
  upCateName?: string
  price?: number | string
  discount?: number | string
  discountPrice?: number | string
  monthPrice?: number | string
}

/** 证件费用台账行（POST /licence/cost/accountList 的 list 元素与 POST /licence/cost/saveAccount 请求体，对应 LicenceAccountDto.java） */
export interface LicenceAccountItem {
  serialNumber?: number | string
  licenceId?: number | string
  cateId?: number | string
  licenceNo?: string
  cateName?: string
  upCateName?: string
  constructorOrg?: string
  ownerName?: string
  idCard?: string
  isStaff?: number | string
  isFree?: number | string
  catePrice?: number | string
  payMode?: number | string
  isCompany?: number | string
  companyStandard?: number | string
  addItems?: number | string
  addItemsStandard?: number | string
  amount?: number | string
  realAmount?: number | string
  payRemark?: string
  dateStart?: string
  dateEnd?: string
  applyManName?: string
  finishTime?: string
}

/** 证件费用账单行（POST /licence/cost/bill 的 list 元素，对应 LicenceBillDto.java） */
export interface LicenceBillItem {
  serialNumber?: number | string
  orgName?: string
  ownerName?: string
  idCard?: string
  costDetail?: string
  cateSum?: number | string
  totalAmount?: number | string
  period?: string
}

/** 证照分页查询与导出请求参数（GET /licence/info/page、outPutLicenceCompany、outPutLicence） */
export interface LicencePageQueryParams {
  ownerName?: string
  idCard?: string
  keyword?: string
  cateId?: number | string | null
  pageNo?: number
  pageSize?: number
  professionalName?: string
  licenceType?: number | string
  cateName?: string
  isLend?: number | string
}

/** 变更持有人请求参数（POST /licence/info/updateHolder，对应 LicenceInfoController.java:554-568） */
export interface LicenceUpdateHolderParams {
  licenceIdList: (number | string)[]
  ownerName: string
  sex: number | string
  idCard: string
  companyId: number | string
}

/** 持有人视图 V2 新增/修改证照请求体（POST /licence/info/updateLicenceInfoV2，对应 LicenceInfoController.java:589） */
export interface LicenceEditLicenceV2Payload {
  licenceId?: number | string
  idCard?: string
  licenceNo?: string
  cateId?: number | string
  cateName?: string
  professionalName?: string
  issuing?: string
  yearlyInspection?: string
  remark?: string
}

/** 证件费用登记分页查询参数（POST /licence/cost/cateList） */
export interface LicenceCateCostQueryParams {
  pageNo: number
  pageSize: number
  entId: number | string
  cateName: string
}

/** 证件费用台账查询与导出参数（POST /licence/cost/accountList、GET /licence/cost/downAccount） */
export interface LicenceAccountQueryParams {
  pageNo: number
  pageSize: number
  ownerName: string
  cateName: string
  payMode: number | string
  isStaff: number | string
  isFree: number | string
  isCompany: number | string
  addItems: number | string
}

/** 证件费用账单查询与导出参数（POST /licence/cost/bill、GET /licence/cost/downBill） */
export interface LicenceBillQueryParams {
  pageNo: number
  pageSize: number
  orgName: string
  ownerName: string
  idCard: string
  payMode: number | string
}
