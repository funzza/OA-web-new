/**
 * 投标管理与检测业务管理模块类型与常量（任务卡 T-0030）
 * 行级契约类型统一定义于 src/api/bid-detection/types.ts，此处 re-export 并收敛
 * 查询参数 / 选项 / 表单模型等展示层类型与常量
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  BidAttachItem,
  BidDetail,
  BidDetectionFileItem,
  BidLicenceRow,
  BidLicenceUseItem,
  BidManagePageParams,
  BidOutfee,
  BidPageItem,
  BidSealUseItem,
  BidUpdatePayload,
  BidWfBaseMsg,
  LabCcDetail,
  LabCcListItem,
  LabCcListParams,
  LabCcReportDetailParams,
  LabCcReportListParams,
  LabCcSubjectItem,
  LabCcSubjectParams,
  LabCcSubjectReportItem
} from '@/api/bid-detection/types'

/** 投标项目管理查询条件（对齐旧 Manage.vue:111-121 的 paramData） */
export interface BidManageQuery {
  projectName: string
  projectCode: string
  projectCate: string
  registrantName: string
  startTime: string
  endTime: string
  pageNo: number
  pageSize: number
}

/** 投标项目管理查询初值（旧 paramData；finishState:1 为常驻参数，见 buildBidManageQuery） */
export const DEFAULT_BID_MANAGE_QUERY: BidManageQuery = {
  projectName: '',
  projectCode: '',
  projectCate: '',
  registrantName: '',
  startTime: '',
  endTime: '',
  pageNo: 1,
  pageSize: 10
}

/** 投标表单模型（旧 Detail.vue / Edit.vue form 的扁平值部分） */
export interface BidFormModel {
  /** 主键类字段保留后端原始类型（Long），提交时原样透传（接口契约零改动） */
  bidId: string | number
  wfInstId: string | number
  /**
   * 工程所在省内外标志（后端 StmBid.isProvince，StmBid.java:51-52）
   * 旧 Edit.vue:328-330 表单项 + :574-578 详情通用回填 + :686-688 展平提交，
   * 新旧页均无 UI 绑定，随提交体原样往返以保持载荷形状一致（接口契约零擅改）
   */
  isProvince: string | number
  province: string | number
  city: string | number
  projectCate: string
  projectCateName: string
  tenderMethod: string
  tenderee: string
  projectCode: string
  projectName: string
  projectCost: string
  bidOpenDate: string
  /**
   * 资质要求（保真字段）：后端 StmBid/BidDto 均无该列（quali_request 仅存在于
   * StmDepositPay.java:45-46），旧 Edit.vue:103-111 / Detail.vue:104-112 模板整块注释、
   * 恒为空串，但旧 Edit.vue:679-688 getUploadData 展平提交体仍携带 qualiRequest:''。
   * 新前端保留该键维持提交载荷形状，仅在此处初始化为 ''，详情回填不再赋值
   */
  qualiRequest: string
  otherRequest: string
  projectOverview: string
  biddingUrl: string
  applyMan: string | number
  applyManName: string
}

/** 费用支出明细模型（旧 form.outfee 四个可编辑字段） */
export interface BidOutfeeModel {
  ohterFee: string
  costIncome: string
  partnerUnit: string
  partnerRela: string
}

/** 流程基础信息模型（旧 form.wfBaseMsg，随提交体透传） */
export interface BidWfBaseMsgModel {
  importance: string
  wfTitle: string
  wfId: string
}

/** 创建投标表单空模型（旧 data() 中 form 各字段初值） */
export function createBidFormModel(): BidFormModel {
  return {
    bidId: '',
    wfInstId: '',
    isProvince: '',
    province: '',
    city: '',
    projectCate: '',
    projectCateName: '',
    tenderMethod: '',
    tenderee: '',
    projectCode: '',
    projectName: '',
    projectCost: '',
    bidOpenDate: '',
    qualiRequest: '',
    otherRequest: '',
    projectOverview: '',
    biddingUrl: '',
    applyMan: '',
    applyManName: ''
  }
}

/** 创建费用支出明细空模型（旧 form.outfee 初值） */
export function createBidOutfeeModel(): BidOutfeeModel {
  return {
    ohterFee: '',
    costIncome: '',
    partnerUnit: '',
    partnerRela: ''
  }
}

/** 创建流程基础信息空模型（旧 form.wfBaseMsg 初值，importance 默认 '1'） */
export function createBidWfBaseMsgModel(): BidWfBaseMsgModel {
  return {
    importance: '1',
    wfTitle: '',
    wfId: ''
  }
}

/** 检测业务列表查询条件（对齐旧 index.vue:135-144 的 paramDate） */
export interface DetectionListQuery {
  projectName: string
  projectLeader: string
  contractType: string
  projectFinishState: string
  dateContractBegin: string
  dateContractEnd: string
  pageNo: number
  pageSize: number
}

/** 检测业务列表查询初值 */
export const DEFAULT_DETECTION_LIST_QUERY: DetectionListQuery = {
  projectName: '',
  projectLeader: '',
  contractType: '',
  projectFinishState: '',
  dateContractBegin: '',
  dateContractEnd: '',
  pageNo: 1,
  pageSize: 10
}

/** 合同类别筛选项（对齐旧 index.vue:25-29 的 options，顺序原样） */
export const DETECTION_CONTRACT_TYPE_OPTIONS = [
  { value: '0', label: '合同' },
  { value: '1', label: '委托单' }
]

/** 业务状态筛选项（对齐旧 index.vue:36-40 的 options，顺序原样） */
export const DETECTION_STATUS_OPTIONS = [
  { value: '0', label: '进行中' },
  { value: '1', label: '已结束' }
]

/** 检测项目详情表单（旧 detail.vue:219-261 的 form 扁平值） */
export interface DetectionDetailForm {
  projectName: string
  projectAddr: string
  dateContract: string
  totalServiceFee: string
  payType: string
  contractTypeName: string
  projectLeader: string
  projectContents: string
}

/** 创建检测项目详情空表单 */
export function createDetectionDetailForm(): DetectionDetailForm {
  return {
    projectName: '',
    projectAddr: '',
    dateContract: '',
    totalServiceFee: '',
    payType: '',
    contractTypeName: '',
    projectLeader: '',
    projectContents: ''
  }
}
