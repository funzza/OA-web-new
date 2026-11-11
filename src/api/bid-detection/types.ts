/**
 * 投标管理与检测业务管理模块接口类型（任务卡 T-0030）
 * 集中定义行级契约类型，规避 D18 单文件 400 行门禁；
 * 消费方仍从 '@/api/bid-detection' 引入（index.ts 再导出）。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/bid/Manage.vue:111-121,172-184（查询参数与列表字段）
 * - src/views/bid/Detail.vue:318-484,560-598（详情表单、outfee、sealUses、licUses）
 * - src/views/bid/Edit.vue:318-484,679-710（编辑表单与提交体）
 * - src/views/detectionServiceManagement/index.vue:135-144,181-189（检测列表）
 * - src/views/detectionServiceManagement/detail.vue:217-297,314-407（检测详情）
 *
 * 对照后端：
 * - busi/controller/BidController.java（/busi/bid/*）
 * - busi/dto/BidDto.java、busi/domain/StmBid.java、StmBidOutfee.java
 * - busi/dto/WfSealUse.java、WfLicenceUse.java、StmSealUseExtend.java
 * - busi/controller/LabccController.java（/busi/lab/*）
 * - busi/controller/LabCcSubjectReportController.java（/busi/lab/subjectReport/*）
 * - busi/domain/StmLabCc.java、StmLabCcSubject.java、StmLabCcSubjectReport.java
 * - busi/dto/LabCcDetailDto.java
 */

/** 通用文件元数据（后端 FileInfo / BidAttach / attaches 行） */
export interface BidDetectionFileItem {
  fileId?: number | string
  fileName?: string
  filePath?: string
  url?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 一、投标管理（/busi/bid/*）                                          */
/* ------------------------------------------------------------------ */

/** 投标项目分页行（BidDto，含省份/城市/字典/登记人名等展示字段） */
export interface BidPageItem {
  bidId?: number | string
  wfInstId?: number | string
  projectCode?: string
  projectName?: string
  projectCate?: string
  projectCateName?: string
  tenderMethod?: string
  tenderMethodName?: string
  tenderee?: string
  projectCost?: number | string
  otherRequest?: string
  projectOverview?: string
  biddingUrl?: string
  bidOpenDate?: string
  province?: number | string
  provinceName?: string
  city?: number | string
  cityName?: string
  registrant?: number | string
  registrantName?: string
  createManId?: number | string
  createManName?: string
  createTime?: string
  modifyTime?: string
  modifyManName?: string
  finishState?: number | string
  [key: string]: unknown
}

/** 投标项目查询参数（旧 Manage.vue:111-121 paramData，恒带 finishState:1） */
export interface BidManagePageParams {
  projectName?: string
  projectCode?: string
  projectCate?: string
  registrantName?: string
  startTime?: string
  endTime?: string
  /** 旧 paramData 常驻值：流程状态 1（接口契约零改动，原样保留） */
  finishState?: number | string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/**
 * 招标公告截图附件行（BidAttach）
 * fileId / fileName 为必填（对齐通用组件 OaAttachmentUpload 的 UploadedFileItem 契约）
 */
export interface BidAttachItem {
  fileId: number | string
  fileName: string
  filePath?: string
  url?: string
  [key: string]: unknown
}

/** 费用支出明细（StmBidOutfee，旧 form.outfee 四个可编辑字段） */
export interface BidOutfee {
  ohterFee?: number | string
  costIncome?: number | string
  partnerUnit?: string
  partnerRela?: string
  regFee?: number | string
  notarialFee?: number | string
  travelFee?: number | string
  legalFee?: number | string
  builderFee?: number | string
  partnerType?: number | string
  partnerDesc?: string
  [key: string]: unknown
}

/** 流程基础信息（WfBaseMsg，旧 form.wfBaseMsg 随提交体透传） */
export interface BidWfBaseMsg {
  importance?: number | string
  wfTitle?: string
  wfId?: number | string
  wfInstId?: number | string
  [key: string]: unknown
}

/** 公章使用明细行（WfSealUse：sealUse + sealDescsName + fileInfos） */
export interface BidSealUseItem {
  sealUse?: {
    applyDate?: string
    applyManName?: string
    orgName?: string
    useDesc?: string
    [key: string]: unknown
  }
  sealDescs?: string[]
  sealDescsName?: string[]
  /** 前端拼接后的公章名称（旧 Detail.vue:589-594） */
  sealNames?: string
  fileInfos?: BidDetectionFileItem[]
  [key: string]: unknown
}

/** 证照使用清单行（StmLicenceListDto，旧 licences 表格行） */
export interface BidLicenceRow {
  licenceName?: string
  licenceNum?: number | string
  needOriginal?: number | string
  remark?: string
  ownerName?: string
  professionalName?: string
  cateName?: string
  [key: string]: unknown
}

/** 证照使用明细行（WfLicenceUse：licenceUse + licences） */
export interface BidLicenceUseItem {
  licenceUse?: {
    applyDate?: string
    applyManName?: string
    orgName?: string
    useDesc?: string
    [key: string]: unknown
  }
  licences?: BidLicenceRow[]
  [key: string]: unknown
}

/** 投标项目详情（GET /busi/bid/getBid 的 data） */
export interface BidDetail extends BidPageItem {
  attachs?: BidAttachItem[]
  outfee?: BidOutfee
  wfBaseMsg?: BidWfBaseMsg
  bidAptitudes?: unknown[]
  licUses?: BidLicenceUseItem[]
  sealUses?: BidSealUseItem[]
}

/** 投标项目修改提交体（旧 Edit.vue:679-710 getUploadData） */
export interface BidUpdatePayload {
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 二、检测业务管理（/busi/lab/* 与 /busi/lab/subjectReport/*）            */
/* ------------------------------------------------------------------ */

/** 检测项目列表行（StmLabCc） */
export interface LabCcListItem {
  wfInstId?: number | string
  projectId?: number | string
  projectName?: string
  projectAddr?: string
  totalServiceFee?: number | string
  payType?: string
  projectLeader?: string
  applyMan?: number | string
  applyDate?: string
  createTime?: string
  finishState?: number | string
  finishTime?: string
  projectContents?: string
  dateContract?: string
  projectFinishState?: number | string
  contractType?: number | string
  contractTypeName?: string
  [key: string]: unknown
}

/** 检测项目列表查询参数（旧 index.vue:135-144 paramDate） */
export interface LabCcListParams {
  projectName?: string
  projectLeader?: string
  contractType?: string
  projectFinishState?: string
  dateContractBegin?: string
  dateContractEnd?: string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 检测项目详情（LabCcDetailDto：StmLabCc + contractTypeName + attaches） */
export interface LabCcDetail extends LabCcListItem {
  contractTypeName?: string
  attaches?: BidDetectionFileItem[]
}

/** 检测科目行（StmLabCcSubject，reportState 由后端计算） */
export interface LabCcSubjectItem {
  seqId?: number | string
  projectId?: number | string
  serviceType?: number | string
  typeName?: string
  amount?: number | string
  note?: string
  finishState?: number | string
  /** 0 无已通过审核报告 / 1 有（后端 LabccController.java:161-175 计算） */
  reportState?: number | string
  [key: string]: unknown
}

/** 检测科目查询参数（旧 detail.vue:346-350，projectId 实传 wfInstId） */
export interface LabCcSubjectParams {
  projectId?: number | string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 检测报告行（StmLabCcSubjectReport，报告明细/用印记录两接口共用） */
export interface LabCcSubjectReportItem {
  wfInstId?: number | string
  subjectId?: number | string
  reportCode?: string
  typeName?: string
  client?: string
  outputTime?: string
  createTime?: string
  finishState?: number | string
  projectName?: string
  subjectName?: string
  remark?: string
  [key: string]: unknown
}

/** 报告明细列表查询参数（旧 detail.vue:333-336，projectId 实传 wfInstId） */
export interface LabCcReportDetailParams {
  projectId?: number | string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 报告列表查询参数（旧 detail.vue:359-364） */
export interface LabCcReportListParams {
  subjectId?: number | string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}
