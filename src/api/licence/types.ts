/**
 * 证照办理与证照管理模块接口契约类型（任务卡 T-0028）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/licenceManage/index.js:16-104（证照类别/证照信息/附件/归还预警）
 * - src/views/licenceManage/Expense.vue:167,207、Account.vue:394,509、Bill.vue:186,209（证件费用）
 * - src/views/licenceManage/Search.vue:639,672、Maintain.vue:1161,1238,1273,1373,1388（持有人/公司/变更）
 * 对照后端：
 * - LicenceInfoController.java:53、LicenceCateController.java:29
 * - LicenceBackWarnController.java:28、LicenceCostController.java:35
 * 接口契约零改动：路径、HTTP 方法、请求参数与响应字段逐字对齐旧页面
 */

/** 证照类别树节点（GET /licence/cate/cateTree、POST /licence/cate/getLicenceCateByCompany 的 data/subCates） */
export interface LicenceCateNode {
  cateId?: number | string
  /** 持有人视图下该字段实际为持有人身份证号（旧 Search.vue:657 直接赋给 personLicenceParams.idCard） */
  cateName?: string
  upCateId?: number | string
  licenceType?: number | string
  isLeaf?: number | string
  isFree?: number | string
  price?: number | string
  subCates?: LicenceCateNode[]
  [key: string]: unknown
}

/** 证照类别树根节点（cateTree 接口的 data） */
export interface LicenceCateTree {
  cateId?: number | string
  cateName?: string
  subCates?: LicenceCateNode[]
  [key: string]: unknown
}

/** 归属公司下拉项（POST /licence/cate/getHolderByCompanyList 的 data 元素） */
export interface LicenceCompanyOption {
  value?: number | string
  text?: string
  [key: string]: unknown
}

/** 证照信息行（GET /licence/info/page 的 list 元素、POST /licence/info/input 的请求体元素） */
export interface LicenceInfoItem {
  licenceId?: number | string
  licenceType?: number | string
  ownerName?: string
  sex?: number | string
  gender?: string
  idCard?: string
  ssId?: string
  cateId?: number | string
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
  [key: string]: unknown
}

/** 证照录入弹窗组装的文件信息（旧 LicenceManEdit.vue:640 licenceInfo.fileInfos = this.attachs） */
export interface LicenceAttachFileInfo {
  fileId?: number | string
  fileName?: string
  url?: string
  [key: string]: unknown
}

/** 证照附件行（GET /licence/info/listAttachs 的 data 元素，后端 LicenceInfoController.java:476-484） */
export interface LicenceAttachItem {
  attInfo?: {
    fileId?: number | string
    fileName?: string
    [key: string]: unknown
  }
  seqId?: number | string
}

/** 持证人及其证照（POST /licence/info/getLicenceByHolder 的 data 元素） */
export interface LicenceHolderInfo {
  idCard?: string
  ownerName?: string
  sex?: number | string
  companyName?: string
  list?: LicenceInfoItem[]
}

/** 归还提醒设置（GET /licence/warn/info 的 data） */
export interface LicenceBackWarnItem {
  seqId?: number | string
  inDays?: number | string
  outDays?: number | string
  days?: number | string
  [key: string]: unknown
}

/** 证件费用登记行（POST /licence/cost/cateList 的 list 元素） */
export interface LicenceCateCostItem {
  cateId?: number | string
  cateName?: string
  upCateName?: string
  price?: number | string
  discount?: number | string
  discountPrice?: number | string
  monthPrice?: number | string
  [key: string]: unknown
}

/** 证件费用台账行（POST /licence/cost/accountList 的 list 元素） */
export interface LicenceAccountItem {
  licenceId?: number | string
  cateId?: number | string
  cateName?: string
  upCateName?: string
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
  [key: string]: unknown
}

/** 证件费用账单行（POST /licence/cost/bill 的 list 元素） */
export interface LicenceBillItem {
  orgName?: string
  ownerName?: string
  idCard?: string
  costDetail?: string
  cateSum?: number | string
  totalAmount?: number | string
  [key: string]: unknown
}
