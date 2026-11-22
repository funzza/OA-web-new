/**
 * 行政印章与证照类流程表单接口契约类型（任务卡 T-0049）
 * 覆盖 9 条 /flow/* 路由与 5 个证照公共子组件：
 * - 证照使用 /busi/licenceuse/{info,save,submit}
 * - 证照归还 /busi/licenceBack/{info,save,submit}、busi/licenceuse/listLendLicences
 * - 证照转出借调注销 /busi/licenceTransfer/{info,save,submit}
 * - 公章使用 / 项目章使用 /busi/sealuse/{info,save,submit}
 * - 合同用章备案 /busi/pccrecord/{info,save,submit}
 * - 实验室项目合同用章 /busi/lab/{info,save,submit}、/busi/lab/getDetailList
 * - 检测业务报告出具 /busi/lab/subjectReport/{info,save,submit}
 * - 南昌县合同用章 /sellmanage/projectcachet/{info,save,submit}
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/admin_office/index.js:49-118（sealuse/licenceuse/pccrecord 三件套）
 * - src/views/flow/form/admin_office/{UseLicenceApply,LicenceBackApply,LicenceTransferApply,
 *   UseCachetApply,ProjectSealUse,ContractCachetApply,ProjectCachetApply,
 *   ProjectCachetSubjectReport}.vue、sell_manage/ProjectContractCachetApply.vue
 * 接口契约零改动：路径、HTTP 方法、请求参数与响应字段逐字对齐旧页面
 */

import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { UploadedFileItem } from '@/api/file'
import type { LicenceInfoItem } from '@/api/licence'

/** 流程基础信息载荷再导出（页面与 composable 统一从本目录引入） */
export type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 详情响应中的流程基础信息（兼容后端扩展回显字段） */
export interface AdminSealWfBaseMsg extends WfBaseMsgPayload {
  applyMan?: number | string
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
}

/** 数据字典下拉项（旧 getDictValByKeyCode 的 data 元素） */
export interface DictValueOption {
  keyValue?: string | number
  valueName?: string
}

/* ------------------------------------------------------------------ */
/* 一、证照使用申请（/busi/licenceuse/*）                               */
/* ------------------------------------------------------------------ */

/** 证照使用业务实体（GET /busi/licenceuse/info 的 licenceUse、保存载荷 licenceUse） */
export interface LicenceUseEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  isProject?: number | string
  /** 旧页面随表单整体提交的展示字段（'是'/'否'），接口契约零改动原样保留 */
  isProjectName?: string
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string | null
  orgName?: string
  useTime?: number | string | null
  backTime?: number | string | null
  useDay?: number | string
  bidId?: number | string
  projectName?: string
  projectCode?: string
  useDesc?: string
}

/** 证照使用申请详情响应（GET /busi/licenceuse/info 的 data） */
export interface LicenceUseDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  licenceUse?: LicenceUseEntity
  licences?: LicenceSelectRow[]
}

/** 证照使用申请保存/提交载荷（POST /busi/licenceuse/{save,submit}） */
export interface LicenceUseSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  licenceUse: LicenceUseEntity
  licences: LicenceSelectRow[]
}

/* ------------------------------------------------------------------ */
/* 二、证照归还申请（/busi/licenceBack/*）                              */
/* ------------------------------------------------------------------ */

/** 证照归还业务实体（GET /busi/licenceBack/info 的 licenceBack、载荷内嵌 licenceBack） */
export interface LicenceBackEntity {
  wfInstId?: number | string | null
  entId?: number | string
  useWfInstId?: number | string
  useWfTitle?: string
  projectName?: string
  projectCode?: string
  backDate?: number | string | null
  remark?: string
  createTime?: number | string | null
  applyMan?: number | string
  applyManName?: string
  orgName?: string
}

/**
 * 证照归还申请保存/提交载荷
 * 旧 initformInfo 将整个表单值平铺为请求体，再内嵌 wfBaseMsg/licenceBack/licences
 * （LicenseBackApply.vue:550-577），接口契约零改动原样保留该结构
 */
export interface LicenceBackSavePayload {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  entId?: number | string
  useWfInstId?: number | string
  useWfTitle?: string
  projectCode?: string
  projectName?: string
  backDate?: number | string | null
  remark?: string
  applyManName?: string
  orgName?: string
  nextStaffId?: number | string | null
  wfBaseMsg: WfBaseMsgPayload
  licenceBack: LicenceBackEntity
  licences: LicenceLendRow[]
}

/** 证照归还申请详情响应（GET /busi/licenceBack/info 的 data） */
export interface LicenceBackDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  licenceBack?: LicenceBackEntity
  licences?: LicenceLendRow[]
}

/* ------------------------------------------------------------------ */
/* 三、证照转出、借调、注销申请（/busi/licenceTransfer/*）               */
/* ------------------------------------------------------------------ */

/** 证照转出借调注销业务实体（GET /busi/licenceTransfer/info 的 licenceTransferExtend） */
export interface LicenceTransferEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string | null
  orgName?: string
  /** 办理类型：0 转出 / 1 借调 / 2 注销 */
  type?: number | string
  receiverEnterprise?: string
  linkMan?: string
  phone?: string
  remark?: string
  wfCode?: string
}

/** 证照转出借调注销详情响应（GET /busi/licenceTransfer/info 的 data） */
export interface LicenceTransferDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  licenceTransferExtend?: LicenceTransferEntity
  licenseList?: LicenceSelectRow[]
  attaches?: UploadedFileItem[]
}

/** 证照转出借调注销保存/提交载荷（POST /busi/licenceTransfer/{save,submit}） */
export interface LicenceTransferSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  licenceTransferExtend: LicenceTransferEntity
  licenseList: LicenceSelectRow[]
  attaches: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 四、公章使用 / 项目章使用申请（/busi/sealuse/*）                     */
/* ------------------------------------------------------------------ */

/** 公章使用业务实体（GET /busi/sealuse/info 的 sealUse、载荷 sealUse） */
export interface SealUseEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string | null
  orgName?: string
  /** 公章名称（字典 sealDesc 的 keyValue 多选数组） */
  sealDescs?: (string | number)[]
  useDesc?: string
  isProject?: number | string
  isProjectName?: string
  isSelfSupportingProject?: number | string
  bidId?: number | string
  projectName?: string
  projectCode?: string
  practiceSeal?: string
  wfCode?: string
}

/** 公章使用详情响应（GET /busi/sealuse/info 的 data） */
export interface SealUseDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  sealUse?: SealUseEntity
  fileInfos?: UploadedFileItem[]
  sealDescs?: (string | number)[]
}

/** 公章使用保存/提交载荷（POST /busi/sealuse/{save,submit}） */
export interface SealUseSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  sealUse: SealUseEntity
  fileInfos: UploadedFileItem[]
  sealDescs: (string | number)[]
}

/* ------------------------------------------------------------------ */
/* 五、合同用章申报审批备案（/busi/pccrecord/*）                        */
/* ------------------------------------------------------------------ */

/** 合同用章备案业务实体（GET /busi/pccrecord/info 的 pccRecord、载荷 pccRecord） */
export interface PccRecordEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  isProject?: number | string
  isProjectName?: string
  projectPrice?: number | string
  contractNum?: string
  projectDesc?: string
  recReason?: string
  contractor?: string
  signatory?: string
  recDate?: number | string | null
  projectId?: number | string
  projectName?: string
  entName?: string
  recMan?: number | string
}

/** 合同用章附件绑定的电子印章项（后端 StmPccRecordServiceImpl.java:240-245 DefSealInfo） */
export interface PccRecordSealInfoItem {
  seqId?: number | string
  sealName?: string
}

/** 合同用章备案附件项（保留后端详情回填的 sealList，供保存/提交原样还原 fileSealList） */
export type PccRecordAttachItem = UploadedFileItem & {
  sealList?: PccRecordSealInfoItem[]
}

/** 合同用章电子印章绑定项（后端 esign/dto/FileSeal.java:13-14） */
export interface PccRecordFileSealItem {
  fileId: number | string
  sealIdList: Array<number | string>
}

/** 合同用章备案详情响应（GET /busi/pccrecord/info 的 data） */
export interface PccRecordDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  pccRecord?: PccRecordEntity
  fileInfos?: PccRecordAttachItem[]
}

/** 合同用章备案保存/提交载荷（POST /busi/pccrecord/{save,submit}） */
export interface PccRecordSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  pccRecord: PccRecordEntity
  fileInfos: PccRecordAttachItem[]
  fileSealList: PccRecordFileSealItem[]
}

/* ------------------------------------------------------------------ */
/* 六、实验室项目合同用章申报审批（/busi/lab/*）                        */
/* ------------------------------------------------------------------ */

/** 检测服务项目（科目）行（labcc.subjects 元素；item_service 勾选项承载 serviceType） */
export interface LabSubjectRow {
  seqId?: number | string
  serviceType?: number | string
  amount?: number | string
  note?: string
}

/** 实验室项目合同用章业务实体（GET /busi/lab/info 的 labcc、载荷 labcc） */
export interface LabCcEntity {
  wfInstId?: number | string | null
  payType?: string
  projectName?: string
  projectAddr?: string
  totalServiceFee?: number | string
  applyMan?: number | string
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
  projectContents?: string
  projectLeader?: string
  dateContract?: number | string | null
  /** 合同类别：0 合同 / 1 委托单 */
  contractType?: number | string
  attachs?: UploadedFileItem[]
  subjects?: LabSubjectRow[]
}

/** 实验室项目合同用章详情响应（GET /busi/lab/info 的 data） */
export interface LabCcDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  labcc?: LabCcEntity
}

/** 实验室项目合同用章保存/提交载荷（POST /busi/lab/{save,submit}） */
export interface LabCcSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  labcc: LabCcEntity
}

/** 检测项目明细行（GET /busi/lab/getDetailList 的 data 元素） */
export interface LabDetailProjectItem {
  projectId?: number | string
  projectName?: string
  subjectList?: LabSubjectRow[]
}

/* ------------------------------------------------------------------ */
/* 七、检测业务报告出具审批（/busi/lab/subjectReport/*）                */
/* ------------------------------------------------------------------ */

/** 检测报告业务实体（GET /busi/lab/subjectReport/info 的 labCcSubjectReportExtend） */
export interface LabSubjectReportEntity {
  wfInstId?: number | string | null
  projectId?: number | string
  subjectId?: number | string
  client?: string
  reportCode?: string
  outputTime?: number | string | null
  projectName?: string
  subjectName?: string
  remark?: string
  applyMan?: number | string
  applyManName?: string
  orgName?: string
  applyDate?: number | string | null
}

/** 检测报告详情响应（GET /busi/lab/subjectReport/info 的 data） */
export interface LabSubjectReportDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  labCcSubjectReportExtend?: LabSubjectReportEntity
  attachList?: UploadedFileItem[]
}

/** 检测报告保存/提交载荷（POST /busi/lab/subjectReport/{save,submit}） */
export interface LabSubjectReportSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  labCcSubjectReportExtend: LabSubjectReportEntity
  attachList: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 八、南昌县分公司合同用章申报审批备案（/sellmanage/projectcachet/*）   */
/* ------------------------------------------------------------------ */

/** 南昌县合同用章业务实体（GET /sellmanage/projectcachet/info 的 projectCachetExtend） */
export interface ProjectCachetEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  /** 合同价（万元） */
  contractPrice?: number | string
  contractNum?: string
  projectDesc?: string
  recReason?: string
  applyCompany?: string
  signatory?: string
  signingDate?: number | string | null
  declarationDate?: number | string | null
  projectName?: string
  recMan?: number | string
  entName?: string
  inName?: string
  inAccount?: string
  inBank?: string
  outName?: string
  outAccount?: string
  outBank?: string
  outMoney?: number | string
  transferDate?: number | string | null
  contractType?: string | number
  contractTypeName?: string
  /** 1 工程项目合同用章 / 2 购销合同用章（路由 query.typeContract 带入） */
  typeContract?: string | number
}

/** 南昌县合同用章详情响应（GET /sellmanage/projectcachet/info 的 data） */
export interface ProjectCachetDetail {
  wfBaseMsg?: AdminSealWfBaseMsg
  projectCachetExtend?: ProjectCachetEntity
  fileInfos?: UploadedFileItem[]
}

/** 南昌县合同用章保存/提交载荷（POST /sellmanage/projectcachet/{save,submit}） */
export interface ProjectCachetSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  projectCachetExtend: ProjectCachetEntity
  fileInfos: UploadedFileItem[]
}

/* ------------------------------------------------------------------ */
/* 九、证照公共子组件契约                                               */
/* ------------------------------------------------------------------ */

/** 证照信息库勾选行（GET /licence/info/page 的 list 元素，含勾选态 needOriginal/note） */
export type LicenceSelectRow = LicenceInfoItem & {
  checked?: boolean
  needOriginal?: string | number
  note?: string
  outstandingExpenses?: number | string
  amount?: string | number
}

/** 待归还证照行（GET busi/licenceuse/listLendLicences 的 data 元素） */
export interface LicenceLendRow {
  licenceId?: number | string
  ownerName?: string
  cateName?: string
  professionalName?: string
  licenceNum?: number | string
  dayFee?: number | string
  useDay?: number | string
  totalFee?: number | string
  notBackReason?: string | number
  notBackReasonName?: string
  remark?: string
  checked?: boolean
}

/** 证照申请单行（POST busi/licenceuse/listLicenceuseByUser 的 list 元素） */
export interface LicenceUseApplyRow {
  wfInstId?: number | string
  wfTitle?: string
  applyManName?: string
  applyDate?: number | string
  projectName?: string
  checked?: boolean
}

/** 证照流程信息行（GET busi/licenceuse/getWfBylicenceId 的 data） */
export interface LicenceWfInfoDetail {
  licenceUse?: {
    applyManName?: string
    applyDate?: number | string
    useDesc?: string
    backTime?: number | string
  }
  wfBaseMsg?: WfBaseMsgPayload
}

/** 项目与投标联查行（POST /project/build/pageProjectAndBid 的 list 元素，CachetProjectModal 用） */
export interface ProjectAndBidItem {
  bidId?: number | string
  projectCode?: string
  projectName?: string
  registrantName?: string
  checked?: boolean
}
