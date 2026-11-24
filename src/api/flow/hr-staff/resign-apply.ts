/**
 * 离职申请流程接口（含各部门多环节交接）
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/ResignApply.vue:1091（info）
 * - src/views/flow/form/human_resource/ResignApply.vue:1341（save）
 * - src/views/flow/form/human_resource/ResignApply.vue:1298（submit）
 * - src/views/flow/form/human_resource/ResignApply.vue:1436（getCertExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1572（saveCertExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1585（saveDeptExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1599（saveCertFeeExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1612（saveAdminExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1626（saveFinanceExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1639（saveHrExchange）
 * - src/views/flow/form/human_resource/ResignApply.vue:1666（getHandoverRes）
 * 后端对照：StmResignApplyController（/busi/resignApply）
 *
 * @backend-debt(BD-333)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { OaEmptyResult } from '@/types/api'

/** 离职申请关联的证照行（旧 ResignApply.vue:897-905 表格列与 :1240-1246 组装） */
export interface ResignLicenceItem {
  seqId?: number | string
  wfInstId?: number | string
  licenceId?: number | string
  /** 证照到期时间（提交时转为毫秒时间戳） */
  expiration?: number | string
  ownerName?: string
  cateId?: number | string
  cateName?: string
  professionalName?: string
  licenceNo?: string
  dayFee?: number | string
  grade?: string
  isLend?: number | string
}

/** 离职申请业务实体（旧前端键名为 resignApply） */
export interface ResignApplyEntity {
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  entId?: number | string
  finishState?: number | string
  createTime?: number | string
  finishTime?: number | string
  /** 所在岗位 */
  stationName?: string
  /** 入职时间（提交时转为毫秒时间戳） */
  hireDate?: number | string
  /** 预计离职时间（提交时转为毫秒时间戳） */
  expectedDepartureTime?: number | string
  /** 离职类型：辞职 / 合同期满 / 其它 */
  dimissionTypeName?: string
  /** 是否有证书在公司注册：1 是 / 0 否 */
  haveCertificate?: number | string
  haveCertificateName?: string
  /** 离职原因 */
  cause?: string
  projectId?: number | string
  projectName?: string
  /** 交接单 ID（各环节交接保存时携带） */
  handoverId?: number | string
  /** 《离职申请表》附件 ID（旧 ResignApply.vue:1227） */
  attachId?: number | string
  /** 流程编码，提交时固定为 resignApply */
  wfCode?: string
}

/** 离职申请详情响应（旧 ResignApply.vue:1094-1097） */
export interface ResignApplyDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  resignApply?: ResignApplyEntity
  /** 《离职申请表》附件（旧代码为单对象，为空时兜底为数组） */
  fileInfo?: UploadedFileItem | UploadedFileItem[]
  /** 发起人在公司注册的证照列表 */
  licenceInfos?: ResignLicenceItem[]
}

/** 离职申请保存/提交请求载荷（旧 ResignApply.vue:1224-1228） */
export interface ResignApplySavePayload {
  resignApply: ResignApplyEntity
  wfBaseMsg: WfBaseMsgPayload
  licences: ResignLicenceItem[]
}

/**
 * 离职申请保存/提交响应
 * 旧前端 ResignApply.vue:1344 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type ResignApplySaveResult = number | string

/**
 * 获取离职申请详情
 * 路径：GET /busi/resignApply/info
 * 对照旧前端 ResignApply.vue:1091
 */
export function getResignApplyInfoApi(
  wfInstId: number | string
): Promise<ResignApplyDetailResponse> {
  return http.get<ResignApplyDetailResponse>('/busi/resignApply/info', { wfInstId })
}

/**
 * 保存离职申请
 * 路径：POST /busi/resignApply/save
 * 对照旧前端 ResignApply.vue:1341（响应体为新建流程实例 ID）
 */
export function saveResignApplyApi(
  payload: ResignApplySavePayload
): Promise<ResignApplySaveResult> {
  return http.post<ResignApplySaveResult>('/busi/resignApply/save', payload)
}

/**
 * 提交离职申请
 * 路径：POST /busi/resignApply/submit，响应 data 为 wfInstId（StmResignApplyController.java:52-55）
 * 对照旧前端 ResignApply.vue:1298
 */
export function submitResignApplyApi(
  payload: ResignApplySavePayload
): Promise<ResignApplySaveResult> {
  return http.post<ResignApplySaveResult>('/busi/resignApply/submit', payload)
}

/* ------------------------------------------------------------------ */
/* 二、证书环节交接（tacheCode = CertExchange / CertFeeExchange）        */
/* ------------------------------------------------------------------ */

/** 证书交接表单（旧 ResignApply.vue:719-723） */
export interface CertExchangeForm {
  professionalCertificatesEntry?: string
  jobTitleCertificatesEntry?: string
  functionalDepartmentCertificatesEntry?: string
}

/** 证书费用结算交接表单（旧 ResignApply.vue:725-731） */
export interface CertFeeExchangeForm {
  socialSecurityStopPaymentProcessed?: string
  socialSecurityStopPaymentDate?: string
  professionalCertificatesPaymentSettled?: string
  jobTitleCertificatesPaymentSettled?: string
  functionalDepartmentCertificatesPaymentSettled?: string
}

/**
 * 获取证书交接信息（进入证书费用环节时预填三类证书交接情况）
 * 路径：GET /busi/resignApply/getCertExchange
 * 对照旧前端 ResignApply.vue:1433-1442
 */
export function getCertExchangeApi(handoverId: number | string): Promise<CertExchangeForm> {
  return http.get<CertExchangeForm>('/busi/resignApply/getCertExchange', { handoverId })
}

/**
 * 保存证书交接
 * 路径：POST /busi/resignApply/saveCertExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:83-87）
 * 对照旧前端 ResignApply.vue:1567-1578
 */
export function saveCertExchangeApi(
  payload: CertExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveCertExchange', payload)
}

/**
 * 保存证书费用结算交接
 * 路径：POST /busi/resignApply/saveCertFeeExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:89-93）
 * 对照旧前端 ResignApply.vue:1594-1605
 */
export function saveCertFeeExchangeApi(
  payload: CertFeeExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveCertFeeExchange', payload)
}

/* ------------------------------------------------------------------ */
/* 三、部门环节交接（tacheCode = DeptExchange）                          */
/* ------------------------------------------------------------------ */

/** 部门交接表单（旧 ResignApply.vue:757-760） */
export interface DeptExchangeForm {
  handoverCompleted?: string
  documentsReturned?: string
}

/**
 * 保存部门交接
 * 路径：POST /busi/resignApply/saveDeptExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:113-117）
 * 对照旧前端 ResignApply.vue:1580-1592
 */
export function saveDeptExchangeApi(
  payload: DeptExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveDeptExchange', payload)
}

/* ------------------------------------------------------------------ */
/* 四、行政环节交接（tacheCode = AdminExchange）                         */
/* ------------------------------------------------------------------ */

/** 行政交接表单（旧 ResignApply.vue:733-741） */
export interface AdminExchangeForm {
  officeSuppliesReturned?: string
  workUniformCleaned?: string
  dormitoryCheckout?: string
  borrowedMaterialsReturned?: string
  equipmentReturned?: string
  mealCardReturned?: string
  businessTravelRetrieved?: string
}

/**
 * 保存行政交接
 * 路径：POST /busi/resignApply/saveAdminExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:95-99）
 * 对照旧前端 ResignApply.vue:1607-1618
 */
export function saveAdminExchangeApi(
  payload: AdminExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveAdminExchange', payload)
}

/* ------------------------------------------------------------------ */
/* 五、财务环节交接（tacheCode = FinanceExchange）                       */
/* ------------------------------------------------------------------ */

/** 财务交接表单（旧 ResignApply.vue:743-747） */
export interface FinanceExchangeForm {
  loanAndPaymentsSettled?: string
  borrowedDocumentsSettled?: string
  socialSecurityDeductionsSettled?: string
}

/**
 * 保存财务交接
 * 路径：POST /busi/resignApply/saveFinanceExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:101-105）
 * 对照旧前端 ResignApply.vue:1621-1632
 */
export function saveFinanceExchangeApi(
  payload: FinanceExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveFinanceExchange', payload)
}

/* ------------------------------------------------------------------ */
/* 六、人事环节交接（tacheCode = HRExchange）                            */
/* ------------------------------------------------------------------ */

/** 人事交接表单（旧 ResignApply.vue:749-755） */
export interface HrExchangeForm {
  payrollProcessed?: string
  stopSalaryDate?: string
  socialSecurityStopPayment?: string
  stopInsuranceDate?: string
  trainingAgreementSettled?: string
}

/**
 * 保存人事交接
 * 路径：POST /busi/resignApply/saveHrExchange，后端返无参 Result.success() 空串（StmResignApplyController.java:107-111）
 * 对照旧前端 ResignApply.vue:1634-1646
 */
export function saveHrExchangeApi(
  payload: HrExchangeForm & { handoverId: number | string }
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/resignApply/saveHrExchange', payload)
}

/* ------------------------------------------------------------------ */
/* 七、交接汇总查询（归档类环节只读查看）                                 */
/* ------------------------------------------------------------------ */

/** 交接汇总响应（旧 ResignApply.vue:1666-1693 逐字段回填 6 张交接表单） */
export interface ResignHandoverSummary {
  seqId?: number | string
  officeSuppliesReturned?: string
  workUniformCleaned?: string
  dormitoryCheckout?: string
  borrowedMaterialsReturned?: string
  equipmentReturned?: string
  mealCardReturned?: string
  businessTravelRetrieved?: string
  handoverCompleted?: string
  documentsReturned?: string
  professionalCertificatesEntry?: string
  jobTitleCertificatesEntry?: string
  functionalDepartmentCertificatesEntry?: string
  socialSecurityStopPaymentProcessed?: string
  socialSecurityStopPaymentDate?: string
  professionalCertificatesPaymentSettled?: string
  jobTitleCertificatesPaymentSettled?: string
  functionalDepartmentCertificatesPaymentSettled?: string
  loanAndPaymentsSettled?: string
  borrowedDocumentsSettled?: string
  socialSecurityDeductionsSettled?: string
  payrollProcessed?: string
  stopSalaryDate?: string
  socialSecurityStopPayment?: string
  stopInsuranceDate?: string
  trainingAgreementSettled?: string
}

/**
 * 获取离职交接汇总结果
 * 路径：GET /busi/resignApply/getHandoverRes
 * 对照旧前端 ResignApply.vue:1661-1693
 */
export function getHandoverResApi(handoverId: number | string): Promise<ResignHandoverSummary> {
  return http.get<ResignHandoverSummary>('/busi/resignApply/getHandoverRes', { handoverId })
}
