/**
 * 行政印章与证照类流程模块公共类型（任务卡 T-0049）
 * 供 3 个分片 Subagent 的 composable / view / component / 单测共用：
 * - Subagent A：证照三流程（useUseLicenceForm / useLicenceBackForm / useLicenceTransferForm）
 * - Subagent B：公章 / 项目章 / 合同用章备案三流程
 *   （useUseCachetForm / useProjectSealUseForm / useContractCachetForm）
 * - Subagent C：实验室合同用章 / 检测报告 / 南昌县合同用章三流程
 *   （useLabProjectCachetForm / useSubjectReportFlowForm / useSellProjectCachetForm）
 * 字段命名与旧前端表单对象逐字对齐（旧 form.xxx.value 平铺为 xxx），
 * 日期字段在表单内为 'YYYY-MM-DD' 展示串，保存/提交时由 composable 转毫秒时间戳。
 */

/** 附件文件项再导出（统一从本模块类型引入） */
export type { UploadedFileItem } from '@/api/file'

/** 接口契约类型再导出（避免分片直接跨层引用 api 目录） */
export type {
  DictValueOption,
  LabDetailProjectItem,
  LabSubjectRow,
  LicenceLendRow,
  LicenceSelectRow,
  LicenceUseApplyRow,
  LicenceWfInfoDetail,
  ProjectAndBidItem
} from '@/api/flow/admin-seal-licence'

/** 表单校验结果（对齐旧 validator 的 { valid, message } 消费形态） */
export interface AdminSealLicenceValidationResult {
  valid: boolean
  message?: string
}

/** 流程标题默认值拼接入参（旧 ok/defWfTitle 计算的纯函数化） */
export interface WfTitleParts {
  applyManName: string
  projectName?: string
  useDesc?: string
  signatory?: string
}

/* ------------------------------------------------------------------ */
/* 一、证照使用申请（UseLicenceApplyView）                              */
/* ------------------------------------------------------------------ */

/** 证照使用申请表单模型（旧 UseLicenceApply.vue:288-378 form 平铺） */
export interface LicenceUseFormData {
  wfTitle?: string
  importance?: string | number
  isProject?: string | number
  isProjectName?: string
  applyMan?: string | number
  applyManName?: string
  applyDate?: string
  orgName?: string
  useTime?: string
  backTime?: string
  useDay?: string | number
  bidId?: string | number
  projectName?: string
  projectCode?: string
  useDesc?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 二、证照归还申请（LicenceBackApplyView）                             */
/* ------------------------------------------------------------------ */

/** 证照归还申请表单模型（旧 LicenceBackApply.vue:194-265 form 平铺） */
export interface LicenceBackFormData {
  wfTitle?: string
  importance?: string | number
  entId?: string | number
  useWfInstId?: string | number
  useWfTitle?: string
  projectCode?: string
  projectName?: string
  backDate?: string
  remark?: string
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  applyDate?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 证照归还明细行编辑弹窗模型（未归还原因 + 备注） */
export interface LicenceBackItemEditForm {
  notBackReason?: string | number
  remark?: string
}

/* ------------------------------------------------------------------ */
/* 三、证照转出、借调、注销申请（LicenceTransferApplyView）              */
/* ------------------------------------------------------------------ */

/** 证照转出借调注销表单模型（旧 LicenceTransferApply.vue:319-393 form 平铺） */
export interface LicenceTransferFormData {
  wfTitle?: string
  importance?: string | number
  isHide?: string | number
  applyManName?: string
  applyMan?: string | number
  applyDate?: string
  orgName?: string
  /** 办理类型：0 转出 / 1 借调 / 2 注销 */
  type?: string | number
  receiverEnterprise?: string
  linkMan?: string
  phone?: string
  remark?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 办理类型下拉项（旧 LicenceTransferApply.vue:396-401 typeOptions） */
export interface LicenceTransferTypeOption {
  text: string
  value: number | string
}

/** 证照明细行编辑扩展字段（旧 onAddOk 注入的 outstandingExpenses/amount/note） */
export interface LicenceTransferRowExt {
  outstandingExpenses?: number | string
  amount?: string | number
  note?: string
}

/* ------------------------------------------------------------------ */
/* 四、公章使用 / 项目章使用申请（UseCachetApplyView / ProjectSealUseView） */
/* ------------------------------------------------------------------ */

/** 公章使用申请表单模型（旧 UseCachetApply.vue:225-314 form 平铺） */
export interface SealUseFormData {
  wfTitle?: string
  importance?: string | number
  isHide?: string | number
  applyManName?: string
  applyMan?: string | number
  applyDate?: string
  orgName?: string
  /** 公章名称多选（字典 sealDesc 的 keyValue 数组） */
  sealDescs?: (string | number)[]
  useDesc?: string
  isProject?: string | number
  isSelfSupportingProject?: string | number
  bidId?: string | number
  projectName?: string
  projectCode?: string
  practiceSeal?: string
  wfCode?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 公章使用流程的三类 wfId 分支（旧 UseCachetApply.vue:400-411） */
export interface SealUseWfBranches {
  /** 合作项目公章使用申请 wfId */
  cooperativeProjectWfId: number
  /** 自营项目公章使用申请 wfId */
  selfSupportingProjectWfId: number
  /** 合同用章申请 wfId */
  contractSealWfId: number
}

/* ------------------------------------------------------------------ */
/* 五、合同用章申报审批备案（ContractCachetApplyView）                  */
/* ------------------------------------------------------------------ */

/** 合同用章备案表单模型（旧 ContractCachetApply.vue:255-347 form 平铺） */
export interface PccRecordFormData {
  wfTitle?: string
  importance?: string | number
  isProject?: string | number
  isProjectName?: string
  projectPrice?: string | number
  contractNum?: string
  projectDesc?: string
  recReason?: string
  contractor?: string
  signatory?: string
  recDate?: string
  projectId?: string | number
  projectName?: string
  entName?: string
  recMan?: string | number
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 六、实验室项目合同用章申报审批（ProjectCachetApplyView）              */
/* ------------------------------------------------------------------ */

/** 实验室项目合同用章表单模型（旧 ProjectCachetApply.vue:307-400 form 平铺） */
export interface LabCcFormData {
  wfTitle?: string
  importance?: string | number
  payType?: string
  projectName?: string
  projectAddr?: string
  totalServiceFee?: string | number
  projectContents?: string
  projectLeader?: string
  dateContract?: string
  /** 合同类别：0 合同 / 1 委托单 */
  contractType?: string | number
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  applyDate?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 检测服务项目类别下拉项（旧 ProjectCachetApply.vue:287-305 serviceTypeList 原值） */
export const LAB_SERVICE_TYPE_OPTIONS: ReadonlyArray<{
  text: string
  value: number
}> = [
  { text: '土', value: 0 },
  { text: '集料', value: 1 },
  { text: '岩石', value: 2 },
  { text: '水泥', value: 3 },
  { text: '水泥混凝土、砂浆', value: 4 },
  { text: '水', value: 5 },
  { text: '外加剂', value: 6 },
  { text: '掺和料', value: 7 },
  { text: '无机结合料稳定材料', value: 8 },
  { text: '沥青', value: 9 },
  { text: '沥青混合料', value: 10 },
  { text: '钢材与连接接头', value: 11 },
  { text: '路基路面', value: 12 },
  { text: '混凝土结构', value: 13 },
  { text: '基坑、地基与基桩', value: 14 },
  { text: '交通安全设施', value: 15 },
  { text: '其他', value: 16 }
]

/** 检测服务项目类别中文名（旧 ProjectCachetSubjectReport.vue:595-649 switch 原值） */
export const LAB_SERVICE_TYPE_TEXT_MAP: Readonly<Record<number, string>> = {
  0: '土',
  1: '集料',
  2: '岩石',
  3: '水泥',
  4: '水泥混凝土、砂浆',
  5: '水',
  6: '外加剂',
  7: '掺和料',
  8: '无机结合料稳定材料',
  9: '沥青',
  10: '沥青混合料',
  11: '钢材与连接接头',
  12: '路基路面',
  13: '混凝土结构',
  14: '基坑、地基与基桩',
  15: '交通安全设施',
  16: '其他'
}

/* ------------------------------------------------------------------ */
/* 七、检测业务报告出具审批（ProjectCachetSubjectReportView）           */
/* ------------------------------------------------------------------ */

/** 检测报告表单模型（旧 ProjectCachetSubjectReport.vue:294-383 form 平铺） */
export interface SubjectReportFormData {
  wfTitle?: string
  importance?: string | number
  projectId?: string | number
  projectName?: string
  subjectId?: string | number
  subjectName?: string
  client?: string
  reportCode?: string
  outputTime?: string
  remark?: string
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  applyDate?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 项目下拉项（旧 projectSelectList：{ text: projectName, value: projectId }） */
export interface SubjectReportProjectOption {
  text: string
  value: string | number
}

/** 服务类别下拉项（旧 subjectList：{ value: seqId, id: serviceType, text: 中文名 }） */
export interface SubjectReportSubjectOption {
  value: string | number
  id: string | number
  text: string
}

/* ------------------------------------------------------------------ */
/* 八、南昌县分公司合同用章申报审批备案（SellProjectCachetView）        */
/* ------------------------------------------------------------------ */

/** 南昌县合同用章表单模型（旧 ProjectContractCachetApply.vue:326-471 form 平铺） */
export interface ProjectCachetFormData {
  wfTitle?: string
  importance?: string | number
  contractPrice?: string | number
  contractNum?: string
  projectDesc?: string
  recReason?: string
  applyCompany?: string
  signatory?: string
  signingDate?: string
  declarationDate?: string
  projectName?: string
  recMan?: string | number
  inName?: string
  inAccount?: string
  inBank?: string
  outName?: string
  outAccount?: string
  outBank?: string
  outMoney?: string | number
  transferDate?: string
  contractType?: string | number
  contractTypeName?: string
  /** 1 工程项目合同用章 / 2 购销合同用章 */
  typeContract?: string | number
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 南昌县合同用章的两种合同类型标题（旧 flow_remarkTitle 分支） */
export const PROJECT_CACHET_TYPE_TITLES: Readonly<Record<string, string>> = {
  '1': '_工程项目合同用章申报审批备案表',
  '2': '_购销合同用章申报审批备案表'
}
