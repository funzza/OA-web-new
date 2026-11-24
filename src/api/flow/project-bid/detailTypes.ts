/**
 * 投标、检测与工程项目资金/保函/外经证类流程详情与子实体接口类型（任务卡 T-0051）
 * 由 src/api/flow/project-bid/types.ts 统一再导出。
 */

import type { QualInfoItem } from '@/api/car-qual'
import type { ProjectBidAttachItem, ProjectBidFlowPayload, ProjectBidWfBaseMsg } from './types'

/** 投标外付费用子实体（后端 StmBidOutfee.java:13-79） */
export interface BidOutfeeDto {
  bidId?: number | string
  regFee?: number | string
  notarialFee?: number | string
  travelFee?: number | string
  legalFee?: number | string
  builderFee?: number | string
  ohterFee?: number | string
  costIncome?: number | string
  partnerUnit?: string
  partnerType?: number | string
  partnerRela?: string
  partnerDesc?: string
}

/** 投标企业资质明细项（后端 StmBidAptitude） */
export interface BidAptitudeDto {
  id?: number | string
  bidId?: number | string
  aptitudeId?: number | string
  aptitudeName?: string
  aptitudeCate?: number | string
  aptitudeCateName?: string
  aptitudeProfession?: number | string
  aptitudeProfessionName?: string
  aptitudeLevel?: number | string
  aptitudeLevelName?: string
  aptitudeLevel1?: number | string
  aptitudeLevel1Name?: string
  qualCate?: string | number
  qualMajor?: string | number
  qualLevel1?: QualInfoItem[] | Array<string | number> | string | number
  qualLevel2?: string | number
}

/** 检测采购耗材明细项（后端 DetectionOsItem） */
export interface DetectionOsItemDto {
  id?: number | string
  purchaseId?: number | string
  purchaseName?: string
  name?: string
  spec?: string
  num?: number | string
  amount?: number | string
  unit?: string
  price?: number | string
  account?: number | string
  purpose?: string
  remark?: string
}

/** 项目保函开具申请扩展实体（后端 ProjectGuaranteeApplicationExtend） */
export interface ProjectGuaranteeExtendDto {
  id?: number | string | null
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string | null
  importance?: number | string | null
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string | null
  applyDate?: number | string | null
  projectId?: number | string | null
  projectName?: string | null
  projectAddress?: string | null
  bidDate?: number | string | null
  bidPrice?: number | string | null
  period?: number | string | null
  winningBidder?: string | null
  guaranteeAmountYuan?: number | string | null
  amountToBidRatioPercent?: number | string | null
  guaranteeType?: string | null
  issuerEntity?: string | null
  beneficiaryName?: string | null
  beneficiaryAddress?: string | null
  validityType?: string | null
  guaranteeDurationDays?: number | string | null
  validityStartDate?: number | string | null
  validityEndDate?: number | string | null
  depositAmountYuan?: number | string | null
  depositRatioPercent?: number | string | null
  handlingFeeRate?: string | null
  handlingFeeYuan?: number | string | null
  additionalFeesYuan?: number | string | null
  totalCostYuan?: number | string | null
  desiredIssuanceDate?: number | string | null
  desiredProcessingDays?: number | string | null
  requiresTransferIssuance?: boolean | string | number | null
  transferringBankName?: string | null
  remark?: string | null
  attachs?: ProjectBidAttachItem[]
}

/** 工程项目请款业务子实体（后端 StmProjectFunds） */
export interface ProjectFundsEntityDto {
  id?: number | string
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  fundManName?: string
  applyDate?: number | string
  projectId?: number | string
  projectName?: string
  contractPeriod?: number | string
  bidDate?: number | string
  oldPrice?: number | string
  newPrice?: number | string
  fundName?: string
  rate?: number | string
  currPay?: number | string
  lastTotalPay?: number | string
  manFee?: number | string
  totalManFee?: number | string
  totalCurrPay?: number | string
  feePayMethod?: string
  accountName?: string
  relaPhone?: string
  bankAddr?: string
  bankAccount?: string
  useDesc?: string
  attachs?: ProjectBidAttachItem[]
}

/** 外地经营证明业务子实体（后端 StmFurtherOper） */
export interface FurtherOperEntityDto {
  id?: number | string
  wfInstId?: number | string
  wfId?: number | string
  wfCode?: string
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  projectId?: number | string
  projectName?: string
  projectAddr?: string
  address?: string
  bidDate?: number | string
  bidPrice?: number | string
  applyPrice?: number | string
  contractPeriod?: number | string
  corpType?: number | string
  corpName?: string
  corpPhone?: string
  contractor?: string
  contractorPhone?: number | string
  taxMethod?: string
  taxId?: string
  taxAddr?: string
  openBank?: string
  bankAccount?: string
  LinkMan?: string
  linkMan?: string
  linkPhone?: string
  remark?: string
  attachs?: ProjectBidAttachItem[]
}

/** 项目开销续户业务子实体（后端 StmAccountBusi） */
export interface ProjectBidAccountBusiSub {
  id?: number | string
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  accoutType?: string
  accoutTypeList?: string[]
  openType?: string
  openTypeList?: string[]
  accountDatum?: string
  accountDatumList?: Array<string | number>
  reason?: string
  projectName?: string
  projectId?: number | string
  bidDate?: number | string
  bidPrice?: number | string
  openbankAddress?: string
  projectAddress?: string
  contractor?: string
  contractorPhone?: number | string
  practiceSeal?: string
}

/** 项目进度登记业务子实体（后端 StmProjectProgressExtend） */
export interface ProjectBidProgressSub {
  id?: number | string
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfCode?: string
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  orgName?: string
  applyDate?: number | string
  projectId?: number | string
  projectName?: string
  projectCode?: string | number
  completeProducation?: number | string
  measuredAmount?: string | number
  totalCost?: string | number
  allocateFund?: string | number
  remark?: string
}

/** 投标立项详情（GET busi/bid/getBidByWfInstId 的 data） */
export interface BidProjectFlowDetail extends Partial<ProjectBidFlowPayload> {
  registrant?: number | string
  registrantName?: string
  regDate?: number | string
  tenderMethod?: number | string
  tenderMethodName?: string
  province?: number | string
  provinceName?: string
  city?: number | string
  cityName?: string
  agency?: string
  biddingUrl?: string
  projectCost?: number | string
  depositEndDate?: number | string
  bidOpenType?: number | string
  bidOpenTypeName?: string
  bidOpenMan?: number | string
  bidOpenManName?: string
  isNeedConstructors?: number | string
  isNeedConstructorsName?: string
  constructorsRequire?: string
  isRejoin?: number | string
  isRejoinName?: string
  isModel?: number | string
  isModelName?: string
  attachs?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
  outfee?: BidOutfeeDto
  bidAptitudes?: BidAptitudeDto[]
}

/** 投标立项保存/提交载荷 */
export interface BidProjectSavePayload extends ProjectBidFlowPayload {
  bidAptitudes?: BidAptitudeDto[]
  outfee?: BidOutfeeDto
  regDate?: number | string
  tenderMethod?: number | string
  tenderMethodName?: string
  projectCate?: number | string
  province?: number | string
  provinceName?: string
  city?: number | string
  cityName?: string
  agency?: string
  biddingUrl?: string
  projectCost?: number | string
  depositEndDate?: number | string
  bidOpenType?: number | string
  bidOpenTypeName?: string
  bidOpenMan?: number | string
  bidOpenManName?: string
  isNeedConstructors?: number | string
  isNeedConstructorsName?: string
  constructorsRequire?: string
  isRejoin?: number | string
  isRejoinName?: string
  isModel?: number | string
  isModelName?: string
  regFee?: number | string
  notarialFee?: number | string
  travelFee?: number | string
  legalFee?: number | string
  builderFee?: number | string
  costIncome?: number | string
  partnerType?: number | string
  partnerTypeName?: string
  partnerUnit?: string
  partnerRela?: string
  partnerDesc?: string
  ohterFee?: number | string
}

/** 中标结果反馈详情（GET busi/bidResult/get 的 data） */
export interface BidResultFlowDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  createManId?: number | string
  createManName?: string
  attachs?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
}

/** 下浮率计算参数 */
export interface LowerRateParams {
  bidPrice?: number | string
  controlPrice?: number | string
}

/** 检测采购详情（GET /detection/purchase/getDetectionPurchase 的 data） */
export interface DetectionPurchaseDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  osList?: DetectionOsItemDto[]
  attachs?: ProjectBidAttachItem[]
}

/** 保证金支付申请详情（GET /busi/depPay/getDepPay 的 data） */
export interface DepPayDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 保证金返还申请详情（GET /busi/depBack/getDepBack 的 data） */
export interface DepBackDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 项目保函详情（GET busi/projectGuaranteeApplication/info 的 data） */
export interface ProjectGuaranteeDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  projectGuaranteeApplicationExtend?: ProjectGuaranteeExtendDto
  attachList?: ProjectBidAttachItem[]
}

/** 项目合同担保详情（GET /busi/guar/getGuar 的 data） */
export interface ContractGuarDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 工程款支付详情（GET /busi/bidPay/getBidPay 的 data） */
export interface BidPayDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 工程项目请款详情（GET /busi/projectFunds/info 的 data） */
export interface ProjectFundsDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  projectFunds?: ProjectFundsEntityDto
  attachs?: ProjectBidAttachItem[]
}

/** 月底资金计划详情（GET /busi/finmonth/getfinmonth 的 data） */
export interface FinMonthPlanDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 外经证详情（GET busi/furtherOper/info 的 data） */
export interface FurtherOperDetail {
  furtherOper?: FurtherOperEntityDto
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 开销续户详情（GET /busi/accoutbusi/info 的 data） */
export interface AccountBusiDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  accoutBusi?: ProjectBidAccountBusiSub
  attaches?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}

/** 项目进度登记详情（GET /busi/projectProgress/info 的 data） */
export interface ProjectProgressDetail extends Partial<ProjectBidFlowPayload> {
  id?: number | string
  stmProjectProgressExtend?: ProjectBidProgressSub
  attachList?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
}
