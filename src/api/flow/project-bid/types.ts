/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单接口类型（任务卡 T-0051）
 * 本目录为 T-0051 共享接口层，14 条流程表单的 info/save/submit 契约集中在此定义；
 * 消费方从 '@/api/flow/project-bid' 引入（D18：业务页面仅允许从 src/api/ 引入接口与类型）。
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  DetectionOsItemDto,
  FurtherOperEntityDto,
  ProjectBidAccountBusiSub,
  ProjectBidProgressSub,
  ProjectFundsEntityDto,
  ProjectGuaranteeExtendDto
} from './detailTypes'

export * from './detailTypes'

/** 流程基础信息载荷（旧代码 wfBaseMsg，随保存/提交体透传） */
export interface ProjectBidWfBaseMsg {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string | null
  nextStaffId?: number | string | null
  isHide?: number | string | null
}

/** 通用附件行（对齐 @/api/file 的 UploadedFileItem 必要字段） */
export interface ProjectBidAttachItem extends UploadedFileItem {
  fileId: number | string
  fileName: string
  filePath?: string
  url?: string
  fileType?: string
  attachType?: number | string
}

/** 流程表单标准保存/提交载荷 */
export interface ProjectBidFlowPayload {
  wfBaseMsg: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  attachList?: ProjectBidAttachItem[]
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string | null
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string | Date
  bidId?: number | string
  bidName?: string
  projectCode?: number | string
  projectName?: string
  projectId?: number | string
  bidOpenDate?: number | string
  deposit?: number | string
  depositType?: number | string
  depositTypeName?: string
  isBided?: number | string
  isBidedName?: string
  bidedOrg?: string
  bidPrice?: number | string
  bidMan?: string
  lowerRate?: number | string
  LowerRate?: number | string
  companyBidPrice?: number | string
  controlPrice?: number | string
  companyLowerRate?: number | string
  noticeUrl?: string
  finalOpenDate?: number | string
  joinOrg?: string
  bidNum?: number | string
  period?: number | string
  bidDate?: number | string
  evaluateMethod?: string
  ownerUnit?: string
  projectOverview?: string
  remark?: string
  orgName?: string
  deptId?: number | string
  deptName?: string
  reason?: string
  totalMoney?: number | string
  osList?: DetectionOsItemDto[]
  openDate?: number | string | Date
  bidAmount?: number | string
  transferAmount?: number | string
  transferAmountType?: number | string
  endDate?: number | string | Date
  inName?: string
  inAccount?: string
  inBank?: string
  outName?: string
  outAccount?: string
  outBank?: string
  depositDesc?: string
  projectCateName?: string
  backAmount?: number | string
  backDate?: number | string | Date
  projectGuaranteeApplicationExtend?: ProjectGuaranteeExtendDto
  oldPrice?: number | string
  newPrice?: number | string
  nature?: string
  currRec?: number | string
  currPay?: number | string
  totalPreRec?: number | string
  totalPrePay?: number | string
  totalCurrRec?: number | string
  totalCurrPay?: number | string
  useDesc?: string
  accountName?: string
  relaPhone?: string
  bankAddr?: string
  bankAccount?: string
  projectFunds?: ProjectFundsEntityDto
  applyMonth?: number | string
  proContractPrice?: number | string
  proRealPrice?: number | string
  meaOutput?: number | string
  receivedMoney?: number | string
  monthPreValue?: number | string
  monthPlanPay?: number | string
  deductMoney?: string
  overContractPay?: string
  lowContractPay?: string
  otherReason?: string
  projectAddress?: string
  guaranteeWay?: number | string
  guaranteeWayName?: string
  guaranteeType?: number | string
  guaranteeTypeName?: string
  insuranceGuarantee?: string
  tenderBondPaid?: number | string
  tenderSecurityPayer?: string
  successfulBiddert?: string
  successfulDate?: number | string
  transferDate?: number | string
  paymentDate?: number | string
  successfulPrice?: number | string
  bidWinningPeriod?: number | string
  biddingFile?: string
  guaranteeMoney?: number | string
  guaranteePeriod?: string
  guaranteeFee?: string
  guaranteePayer?: string
  pidAmount?: number | string
  outMoney?: number | string
  furtherOper?: FurtherOperEntityDto
  address?: string
  accoutBusi?: ProjectBidAccountBusiSub
  attaches?: ProjectBidAttachItem[]
  projectAddr?: string
  contractPeriod?: number | string
  corpType?: number | string
  corpName?: string
  corpPhone?: string
  contractor?: string
  contractorPhone?: number | string
  openType?: string
  openTypeName?: string
  accoutType?: string
  accoutTypeName?: string
  accountDatum?: string
  accountDatumName?: string
  taxId?: string
  taxAddr?: string
  openBank?: string
  LinkMan?: string
  linkMan?: string
  linkPhone?: string
  stmProjectProgressExtend?: ProjectBidProgressSub
  progressRate?: number | string
}

/** 流程详情查询参数（旧代码统一传 { wfInstId }） */
export interface ProjectBidWfInstParams {
  wfInstId: number | string
}

/** 投标项目选单行（旧 ProjectModal.vue:123-129 表格字段） */
export interface BidProjectSelectItem {
  bidId?: number | string
  projectCode?: string | number
  projectName?: string
  projectCateName?: string
  registrant?: number | string
  registrantName?: string
  projectCost?: number | string
  bidOpenDate?: number | string
  provinceName?: string
  cityName?: string
  checked?: boolean
}

/** 在建项目选单行（旧 BuildModal.vue:120-125 表格字段） */
export interface BuildProjectSelectItem {
  projectId?: number | string
  projectCode?: string | number
  projectCateName?: string
  projectName?: string
  registrant?: number | string
  registrantName?: string
  bidDate?: number | string
  bidOpenDate?: number | string
  bidPrice?: number | string
  contractPeriod?: number | string
  contractor?: string
  contractorPhone?: string
  provinceName?: string
  cityName?: string
  period?: number | string
  checked?: boolean
}

/** 项目登记人下拉项（GET /project/build/listRegistrant） */
export interface ProjectBidRegistrantItem {
  registrant: number | string
  registrantName: string
}

/** 投标项目选单分页参数 */
export interface BidProjectSelectParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
}

/** 在建项目选单分页参数 */
export interface BuildProjectSelectParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
  flag?: number
}

/** 在建项目详情（GET /project/build/get，旧 ForeignBusiCert.vue:403-410 取 projectBase） */
export interface BuildProjectDetail {
  projectBase?: {
    projectId?: number | string
    projectName?: string
    bidDate?: number | string
    bidPrice?: number | string
    contractor?: string
    contractorPhone?: string
    provinceName?: string
    cityName?: string
    period?: number | string
  }
}
