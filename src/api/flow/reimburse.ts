/**
 * 费用报销流程接口
 * 对照旧前端：ReimburseApply.vue:788,1032,1510,1538,1595,1603,1620,1635,1674
 * 后端对照：ReimburseController.java:41-137、InvoiceController.java:71-200、
 * TaxpayerIdentificationController.java:115-129、BankAccountController.java:33-36、
 * ExpenseCategoryController.java:115-129、TripController.java:78-81
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import { createFlowFormApi, type WfBaseMsgPayload, type FlowFormApi } from '@/api/flow/form-factory'

/** 发票核验原始数据及关联信息 */
export interface InvoiceItem {
  fileId: number | string
  recordId?: number | string
  wfInstId?: number | string
  itemId?: number | string
  fileName?: string
  invoiceNumber?: string
  invoiceName?: string
  consumptionType?: string
  amountTotal?: number | string
  taxAmount?: number | string
  buyerName?: string
  buyerTaxId?: string
  sellerName?: string
  sellerTaxId?: string
  issueDate?: number | string
  verificationResult?: string
  verificationResultMsg?: string
  verificationStatus?: boolean
  manualVerificationRequired?: boolean
  requiredVerification?: boolean
  amountUsed?: number | string
  allocatedAmount?: number
  fullAllocated?: boolean
  checked?: boolean
}

/** 报销明细行中关联的发票项 */
export interface ReimbursementInvoiceBinding {
  fileId: number | string
  recordId?: number | string
  wfInstId?: number | string
  itemId?: number | string
  consumptionType?: string
  fileName?: string
  amountTotal?: number | string
  amountUsed?: number | string
  allocatedAmount?: number
  invoiceNumber?: string
  invoiceName?: string
  taxAmount?: number | string
  buyerName?: string
  buyerTaxId?: string
  sellerName?: string
  sellerTaxId?: string
  issueDate?: number | string
  verificationResult?: string
  requiredVerification?: boolean
  status?: { icon: string; type: string }
  verificationStatus?: boolean
  verificationResultMsg?: string
  manualVerificationRequired?: boolean
  fullAllocated?: boolean
}

/** 报销明细行 DTO */
export interface ReimbursementItemDto {
  id?: string | number
  itemId?: string | number
  wfInstId?: string | number
  expenseType: string | number | null
  haveInvoice: number | string
  amount: number | string | null
  expenseDate: number | string | null // 提交时转为毫秒时间戳 number
  description: string | null
  voucherFiles?: UploadedFileItem[]
  allocatedAmount?: number
  fullAllocated?: boolean
  invoiceBindings?: ReimbursementInvoiceBinding[]
  reimbursementInvoices?: InvoiceItem[]
  relevanceTripFlow?: string | number | null
  relevanceTripFlowTitle?: string | null
  relevanceTripDays?: number | string | null
}

/** 费用报销业务实体（对应后端 ReimbursementExtend） */
export interface ReimbursementExtendEntity {
  wfInstId?: number | string
  wfId?: number | string
  wfCode?: string
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  entId?: number | string
  orgId?: number | string
  taxpayer?: string
  isProject?: number | string | null
  isCorporateAccount?: number | string | null
  bankAccountId?: number | string
  accountOwner?: string
  depositBank?: string
  accountNumber?: string
  invalid?: number | string
  totalAmount?: number | string
  remark?: string
  projectName?: string
  projectId?: number | string
  createTime?: number | string
  finishState?: number | string
  finishTime?: number | string
  manualVerificationRequired?: boolean
  manualVerificationInvoiceCount?: number
}

/** 报销流程详情响应 */
export interface ReimburseDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  reimbursement?: ReimbursementExtendEntity
  reimbursementItems?: ReimbursementItemDto[]
  attaches?: UploadedFileItem[]
}

/** 报销流程保存/提交请求载荷 */
export interface ReimburseSaveSubmitPayload {
  wfBaseMsg: WfBaseMsgPayload
  reimbursement: ReimbursementExtendEntity
  reimbursementItems: ReimbursementItemDto[]
  attaches: UploadedFileItem[]
}

/** 保存/提交响应结果 */
export interface ReimburseSaveResult {
  wfInstId?: number | string
  wfTitle?: string
  totalAmount?: number | string
  manualVerificationRequired?: boolean
  manualVerificationInvoiceCount?: number
}

/** 纳税人识别号下拉选项 */
export interface TaxpayerSelectItem {
  identificationId: number | string
  taxNumber: string
  nameView: string
}

/** 银行账户数据项 */
export interface BankAccountItem {
  accountId?: number | string
  userId?: number | string
  entId?: number | string
  isCorporateAccount?: number | string
  accountOwner?: string
  accountNumber?: string
  depositBank?: string
  valid?: number | string
  invalid?: number | string
}

/** 费用报销科目叶子节点 */
export interface ExpenseCategoryItem {
  id: number | string
  name: string
  parentId?: number | string
  entId?: number | string
}

/** 近一年出差流程项 */
export interface TripFlowItem {
  wfInstId: number | string
  wfTitle: string
  totalDays?: number | string
  tripDays?: number | string
}

/** 更正银行账户载荷 */
export interface BankAccountUpdatePayload {
  wfInstId: number | string
  accountOwner: string
  accountNumber: string
  depositBank: string
}

/**
 * 费用报销标准流程表单 API 实例
 */
export const reimburseFlowApi: FlowFormApi<ReimburseDetailResponse, ReimburseSaveSubmitPayload> =
  createFlowFormApi<ReimburseDetailResponse, ReimburseSaveSubmitPayload>('/reimburse', {
    infoPath: '/reimburse/getInfo'
  })

/**
 * 获取费用报销详情
 * 对照旧前端 ReimburseApply.vue:799，GET /reimburse/getInfo?wfInstId=
 */
export function getReimburseInfoApi(wfInstId: number | string) {
  return http.get<ReimburseDetailResponse>('/reimburse/getInfo', { wfInstId })
}

/**
 * 保存费用报销流程
 * 对照旧前端 ReimburseApply.vue:1510，POST /reimburse/save
 */
export function saveReimburseApi(payload: ReimburseSaveSubmitPayload) {
  return http.post<ReimburseSaveResult>('/reimburse/save', payload)
}

/**
 * 提交费用报销流程
 * 对照旧前端 ReimburseApply.vue:1538，POST /reimburse/submit
 */
export function submitReimburseApi(payload: ReimburseSaveSubmitPayload) {
  return http.post<ReimburseSaveResult>('/reimburse/submit', payload)
}

/**
 * 更正收款银行账户
 * 对照旧前端 ReimburseApply.vue:1674，POST /reimburse/updateAccount
 */
export function updateReimburseAccountApi(payload: BankAccountUpdatePayload) {
  return http.post<unknown>('/reimburse/updateAccount', payload)
}

/**
 * 核验发票
 * 对照旧前端 ReimburseApply.vue:1032，POST /invoice/validateInvoice
 */
export function validateInvoiceApi(payload: { fileId: number | string; taxpayer: string }) {
  return http.post<InvoiceItem>('/invoice/validateInvoice', payload)
}

/**
 * 获取纳税人识别号列表
 * 对照旧前端 ReimburseApply.vue:1595，GET /taxpayerIdentification/getSelectList
 */
export function getTaxpayerSelectListApi() {
  return http.get<TaxpayerSelectItem[]>('/taxpayerIdentification/getSelectList')
}

/**
 * 获取银行账户列表
 * 对照旧前端 ReimburseApply.vue:1603，GET /bankAccount/getAccounts
 */
export function getBankAccountsApi() {
  return http.get<BankAccountItem[]>('/bankAccount/getAccounts')
}

/**
 * 获取费用报销科目叶子节点
 * 对照旧前端 ReimburseApply.vue:1620，GET /expenseCategories/getLeafList
 */
export function getExpenseCategoryLeafListApi() {
  return http.get<ExpenseCategoryItem[]>('/expenseCategories/getLeafList')
}

/**
 * 获取近一年当前用户出差流程
 * 对照旧前端 ReimburseApply.vue:1635，GET /busi/trip/getForLastYearByUser
 */
export function getTripForLastYearByUserApi() {
  return http.get<TripFlowItem[]>('/busi/trip/getForLastYearByUser')
}
