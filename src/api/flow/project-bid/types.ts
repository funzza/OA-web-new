/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单接口类型（任务卡 T-0051）
 * 本目录为 T-0051 共享接口层，14 条流程表单的 info/save/submit 契约集中在此定义；
 * 消费方从 '@/api/flow/project-bid' 引入（D18：业务页面仅允许从 src/api/ 引入接口与类型）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidProject.vue、BidResult.vue
 * - src/views/flow/form/detection/detectionPurchase.vue
 * - src/views/flow/form/project_manage/{BailPayApply,BailBackApply,LetterOfGuaranteeApply,
 *   ProjectPayApply,ProjectFundsApply,FinMonthPlan,ProjectContractApply,
 *   ForeignBusiCert,ForeignBusiCancel,AccountBusi,ProjectProgressRegistration}.vue
 * - src/store/modules/flow/form/project_manage/index.js（/busi/depPay、/busi/depBack、
 *   /busi/guar、/busi/finmonth、/busi/bidPay、/busi/projectFunds、/busi/accoutbusi、
 *   /busi/projectProgress 的 save/submit/get 三件套）
 *
 * 契约保真原则（AGENTS.md §6 / 任务卡 §4.2）：路径、请求参数、字段名与旧前端严格一致，
 * 即使旧参数看似冗余也原样保留（如 /busi/accoutbusi 少一个 n 的拼写、project/build/get 恒带 isH:0）。
 */

/** 流程基础信息载荷（旧代码 wfBaseMsg，随保存/提交体透传） */
export interface ProjectBidWfBaseMsg {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string | null
  nextStaffId?: number | string | null
  [key: string]: unknown
}

/**
 * 流程表单标准保存/提交载荷
 * 旧代码 initformInfo()/getUploadData() 统一产出：扁平化表单字段 + wfBaseMsg + attachs
 * （部分表单另带 outfee/bidAptitudes/furtherOper/projectGuaranteeApplication 等子实体）
 */
export interface ProjectBidFlowPayload {
  wfBaseMsg: ProjectBidWfBaseMsg
  attachs?: unknown[]
  [key: string]: unknown
}

/** 通用附件行（对齐 @/api/file 的 UploadedFileItem 必要字段） */
export interface ProjectBidAttachItem {
  fileId: number | string
  fileName: string
  filePath?: string
  url?: string
  fileType?: string
  attachType?: number | string
  [key: string]: unknown
}

/** 流程详情查询参数（旧代码统一传 { wfInstId }） */
export interface ProjectBidWfInstParams {
  wfInstId: number | string
}

/** 投标项目选单行（旧 ProjectModal.vue:123-129 表格字段） */
export interface BidProjectSelectItem {
  bidId?: number | string
  projectCode?: string
  projectName?: string
  /** 项目类别名（旧 BailBackApply.vue:410-416 选单回填；后端 StmBidMapper.xml:45 别名字段） */
  projectCateName?: string
  registrant?: number | string
  registrantName?: string
  projectCost?: number | string
  bidOpenDate?: number | string
  provinceName?: string
  cityName?: string
  checked?: boolean
  [key: string]: unknown
}

/** 在建项目选单行（旧 BuildModal.vue:120-125 表格字段） */
export interface BuildProjectSelectItem {
  projectId?: number | string
  projectCateName?: string
  projectName?: string
  registrant?: number | string
  registrantName?: string
  bidDate?: number | string
  bidPrice?: number | string
  /** 合同工期（旧 ProjectFundsApply.vue:813 选单回填 data.contractPeriod） */
  contractPeriod?: number | string
  contractor?: string
  contractorPhone?: string
  provinceName?: string
  cityName?: string
  period?: number | string
  checked?: boolean
  [key: string]: unknown
}

/** 项目登记人下拉项（GET /project/build/listRegistrant） */
export interface ProjectBidRegistrantItem {
  registrant: number | string
  registrantName: string
  [key: string]: unknown
}

/** 投标项目选单分页参数（旧 ProjectModal.vue:169-176：keyword/registrant/pageNo/pageSize） */
export interface BidProjectSelectParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}

/** 在建项目选单分页参数（旧 BuildModal.vue:168-174：另带 flag 场景标识） */
export interface BuildProjectSelectParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
  flag?: number
  [key: string]: unknown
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
    [key: string]: unknown
  }
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 一、投标立项（/busi/bid/*，旧 BidProject.vue:821,1083,1233）            */
/* ------------------------------------------------------------------ */

/** 投标立项详情（GET busi/bid/getBidByWfInstId 的 data） */
export interface BidProjectFlowDetail {
  wfInstId?: number | string
  registrant?: number | string
  registrantName?: string
  province?: number | string
  city?: number | string
  bidOpenDate?: number | string
  attachs?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
  outfee?: Record<string, unknown>
  bidAptitudes?: Array<Record<string, unknown>>
  [key: string]: unknown
}

/** 投标立项保存/提交载荷（旧 getUploadData：表单扁平值 + wfBaseMsg + outfee + bidAptitudes） */
export interface BidProjectSavePayload extends ProjectBidFlowPayload {
  bidAptitudes?: Array<Record<string, unknown>>
  outfee?: Record<string, unknown>
}

/* ------------------------------------------------------------------ */
/* 二、中标结果反馈（/busi/bidResult/*，旧 BidResult.vue:842,890,1070,1240） */
/* ------------------------------------------------------------------ */

/** 中标结果反馈详情（GET busi/bidResult/get 的 data） */
export interface BidResultFlowDetail {
  attachs?: ProjectBidAttachItem[]
  wfBaseMsg?: ProjectBidWfBaseMsg
  [key: string]: unknown
}

/** 下浮率计算参数（旧 BidResult.vue:838-841：bidPrice/controlPrice） */
export interface LowerRateParams {
  bidPrice?: number | string
  controlPrice?: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 三、检测采购申请（/detection/purchase/*，旧 detectionPurchase.vue:443,657,669） */
/* ------------------------------------------------------------------ */

/** 检测采购详情（GET /detection/purchase/getDetectionPurchase 的 data） */
export interface DetectionPurchaseDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  osList?: Array<Record<string, unknown>>
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 四、保证金支付/返还（/busi/depPay、/busi/depBack，旧 store/index.js:16-45） */
/* ------------------------------------------------------------------ */

/** 保证金支付申请详情（GET /busi/depPay/getDepPay 的 data） */
export interface DepPayDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  transferAmountType?: number | string
  [key: string]: unknown
}

/** 保证金返还申请详情（GET /busi/depBack/getDepBack 的 data） */
export interface DepBackDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 五、项目保函开具与项目合同担保（/busi/projectGuaranteeApplication、/busi/guar） */
/* ------------------------------------------------------------------ */

/** 项目保函详情（GET busi/projectGuaranteeApplication/info 的 data） */
export interface ProjectGuaranteeDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  projectGuaranteeApplicationExtend?: Record<string, unknown>
  attachList?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/** 项目合同担保详情（GET /busi/guar/getGuar 的 data） */
export interface ContractGuarDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 六、工程款支付与工程项目请款（/busi/bidPay、/busi/projectFunds）        */
/* ------------------------------------------------------------------ */

/** 工程款支付详情（GET /busi/bidPay/getBidPay 的 data） */
export interface BidPayDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/** 工程项目请款详情（GET /busi/projectFunds/info 的 data） */
export interface ProjectFundsDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 七、自营项目月底资金使用计划（/busi/finmonth，旧 store/index.js:61-71）  */
/* ------------------------------------------------------------------ */

/** 月底资金计划详情（GET /busi/finmonth/getfinmonth 的 data） */
export interface FinMonthPlanDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 八、外地经营证明开具/注销（/busi/furtherOper，旧 ForeignBusiCert.vue:385,491,514） */
/* ------------------------------------------------------------------ */

/** 外经证详情（GET busi/furtherOper/info 的 data，业务体在 furtherOper 子键） */
export interface FurtherOperDetail {
  furtherOper?: Record<string, unknown>
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 九、项目开销续户与项目进度登记（/busi/accoutbusi、/busi/projectProgress） */
/* ------------------------------------------------------------------ */

/** 开销续户详情（GET /busi/accoutbusi/info 的 data；旧后端路径拼写少一个 n，原样保留） */
export interface AccountBusiDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}

/** 项目进度登记详情（GET /busi/projectProgress/info 的 data） */
export interface ProjectProgressDetail {
  wfBaseMsg?: ProjectBidWfBaseMsg
  attachs?: ProjectBidAttachItem[]
  [key: string]: unknown
}
