/**
 * 财务管理模块接口（任务卡 T-0024）
 * 覆盖路由：/financialManagement、/financialManagement/InvoiceVerification、
 * /financialManagement/EnterpriseTaxNumber、/financialManagement/ExpenseCategories、
 * /financialManagement/ReimbursementPayment、/financialManagement/BankAccounts
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/financialManagement/index.js:7-56（6 条路由）
 * - src/views/financialManagement/InvoiceVerification.vue:254,377（上传与查验，旧为页面内直调）
 * - src/views/financialManagement/EnterpriseTaxNumber.vue:168,205,220,226（公司税号管理）
 * - src/views/financialManagement/ExpenseCategories.vue:204,286-290,311（费用类别管理）
 * - src/views/financialManagement/ReimbursementPayment.vue:239,265-271,286,301（报销费用付款）
 * - src/views/financialManagement/BankAccounts.vue:297,341,371,379（银行账户信息管理）
 * 对照后端：
 * - InvoiceController.java:71-72、FileController.java:114-115
 * - TaxpayerIdentificationController.java:30,77,94,102
 * - ExpenseCategoryController.java:29,59,76,84
 * - ReimburseController.java:82-83、ProcessTaskController.java:640,1152
 * - BankAccountController.java:38,61,83,98,113
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import { uploadAttachmentApi, type UploadedFileItem } from '@/api/file'

/* ------------------------------------------------------------------ */
/* 一、发票查验（/financialManagement/InvoiceVerification）             */
/* ------------------------------------------------------------------ */

/**
 * 发票核验结果行契约（POST /invoice/validateInvoice 的 data）
 * 字段对照后端 domain/ReimbursementInvoices.java:14-160（含 @Transient 核验派生字段）；
 * 后端无 originalName 字段，旧前端 originalName 取自上传响应的 fileName（旧 InvoiceVerification.vue:398）
 */
export interface InvoiceVerificationItem {
  fileId?: number | string
  fileName?: string
  invoiceName?: string
  consumptionType?: string
  invoiceCode?: string
  invoiceNumber?: string
  checkCode?: string
  issueDate?: string
  buyerName?: string
  buyerTaxId?: string
  sellerName?: string
  sellerTaxId?: string
  taxRate?: number | string
  taxAmount?: number | string
  priceExcludingTax?: number | string
  amountTotal?: number | string
  /** 核验结论文本，'核验正确' 为唯一成功值，其余为各类失败原因（后端 VerificationResults.java:13-25） */
  verificationResult?: string
  verificationStatus?: boolean
  verificationResultMsg?: string
  manualVerificationRequired?: boolean
  [key: string]: unknown
}

/**
 * 上传发票文件（委托 src/api/file 的 uploadAttachmentApi，POST /upload，multipart 字段名 file）
 * 对照旧 InvoiceVerification.vue:254（util.uploadFile）与后端 FileController.java:114-115
 */
export function uploadInvoiceFileApi(
  files: File | File[],
  onProgress?: (percent: number) => void
): Promise<UploadedFileItem[]> {
  return uploadAttachmentApi(files, onProgress)
}

/**
 * 核验发票
 * 路径：POST /invoice/validateInvoice，请求体 { fileId }
 * 对照旧 InvoiceVerification.vue:377（旧版仅传 fileId，未传 taxpayer）与后端 InvoiceController.java:71-72
 * 注意：业务失败时后端仍返回 code=0，由调用方按 verificationResult 判定成功/失败
 */
export function validateInvoiceApi(payload: {
  fileId: number | string
}): Promise<InvoiceVerificationItem> {
  return http.post<InvoiceVerificationItem>('/invoice/validateInvoice', payload)
}

/* ------------------------------------------------------------------ */
/* 二、公司税号管理（/financialManagement/EnterpriseTaxNumber）         */
/* ------------------------------------------------------------------ */

/** 公司税号行契约（POST /taxpayerIdentification/fuzzyPageQuery 列表行） */
export interface TaxpayerIdentificationItem {
  identificationId?: number | string
  companyName?: string
  taxNumber?: string
  state?: number | string
  createMan?: number | string
  createDate?: string
  modifyMan?: number | string
  modifyDate?: string
  deleteMark?: number | string
  [key: string]: unknown
}

/** 公司税号分页查询参数（对齐旧 EnterpriseTaxNumber.vue:113-116 的 paramData，pageSize 固定 8） */
export interface TaxpayerIdentificationPageParams {
  pageNo?: number
  pageSize?: number
  query?: string
  [key: string]: unknown
}

/** 公司税号新增/修改请求体（对齐旧 EnterpriseTaxNumber.vue:220,226；add 时 identificationId 为 null） */
export interface TaxpayerIdentificationPayload {
  identificationId: number | string | null
  companyName: string
  taxNumber: string
}

/**
 * 分页查询公司税号
 * 路径：POST /taxpayerIdentification/fuzzyPageQuery
 * 对照旧 EnterpriseTaxNumber.vue:168 与后端 TaxpayerIdentificationController.java:102-103
 */
export function pageTaxpayerApi(
  params?: TaxpayerIdentificationPageParams
): Promise<PageResult<TaxpayerIdentificationItem>> {
  return http.post<PageResult<TaxpayerIdentificationItem>>(
    '/taxpayerIdentification/fuzzyPageQuery',
    params
  )
}

/** 新增公司税号（POST /taxpayerIdentification/add，后端 TaxpayerIdentificationController.java:30-31） */
export function addTaxpayerApi(data: TaxpayerIdentificationPayload): Promise<unknown> {
  return http.post('/taxpayerIdentification/add', data)
}

/** 修改公司税号（POST /taxpayerIdentification/update，后端 TaxpayerIdentificationController.java:77-78） */
export function updateTaxpayerApi(data: TaxpayerIdentificationPayload): Promise<unknown> {
  return http.post('/taxpayerIdentification/update', data)
}

/** 删除公司税号（POST /taxpayerIdentification/delete，请求体为整行对象，后端 TaxpayerIdentificationController.java:94-95 逻辑删除） */
export function deleteTaxpayerApi(data: TaxpayerIdentificationItem): Promise<unknown> {
  return http.post('/taxpayerIdentification/delete', data)
}

/* ------------------------------------------------------------------ */
/* 三、费用类别管理（/financialManagement/ExpenseCategories）           */
/* ------------------------------------------------------------------ */

/**
 * 费用类别行契约（GET /expenseCategories/fetchAll 返回的平铺全量数据）
 * 字段对照后端 domain/ExpenseCategory.java；JSON 键名为 leaf（getter isLeaf()），不是 isLeaf
 */
export interface ExpenseCategoryItem {
  id?: number | string
  code?: string
  parentCode?: string
  name?: string
  leaf?: boolean | number | string
  childrenSize?: number | string
  state?: number | string
  createMan?: number | string
  createDate?: string
  modifyMan?: number | string
  modifyDate?: string
  deleteMark?: number | string
  [key: string]: unknown
}

/** 费用类别新增/修改请求体（对齐旧 ExpenseCategories.vue:311；add 时 parentCode 可缺省） */
export interface ExpenseCategoryPayload {
  id?: number | string
  code: string
  name: string
  parentCode?: string
  [key: string]: unknown
}

/** 费用类别删除请求体（对齐旧 ExpenseCategories.vue:286-290，仅三项） */
export interface ExpenseCategoryDeletePayload {
  id: number | string
  code: string
  parentCode: string
}

/**
 * 查询全部费用类别（平铺数组，前端按点分编码组装树）
 * 路径：GET /expenseCategories/fetchAll
 * 对照旧 ExpenseCategories.vue:204-209 与后端 ExpenseCategoryController.java:76-82
 */
export function fetchAllExpenseCategoriesApi(): Promise<ExpenseCategoryItem[]> {
  return http.get<ExpenseCategoryItem[]>('/expenseCategories/fetchAll')
}

/** 新增费用类别（POST /expenseCategories/add，后端 ExpenseCategoryController.java:29-30） */
export function addExpenseCategoryApi(data: ExpenseCategoryPayload): Promise<unknown> {
  return http.post('/expenseCategories/add', data)
}

/** 修改费用类别（POST /expenseCategories/update，后端 ExpenseCategoryController.java:59-60） */
export function updateExpenseCategoryApi(data: ExpenseCategoryPayload): Promise<unknown> {
  return http.post('/expenseCategories/update', data)
}

/** 删除费用科目（POST /expenseCategories/delete，后端 ExpenseCategoryController.java:84-85 级联删子科目） */
export function deleteExpenseCategoryApi(data: ExpenseCategoryDeletePayload): Promise<unknown> {
  return http.post('/expenseCategories/delete', data)
}

/* ------------------------------------------------------------------ */
/* 四、报销费用付款（/financialManagement/ReimbursementPayment）        */
/* ------------------------------------------------------------------ */

/**
 * 报销付款行契约（POST /reimburse/getPayment 列表行）
 * 字段对照后端 dto/ReimbursementPayment.java:17-35；accountNumber 后端已解密、
 * accountOwner 为空时后端回填 applyManName（ReimburseController.java:97-100）
 */
export interface ReimbursementPaymentItem {
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
  wfTitle?: string
  applyMan?: number | string
  applyManName?: string
  applyTime?: string
  finishTime?: string
  totalAmount?: number | string
  accountOwner?: string
  depositBank?: string
  accountNumber?: string
  submitTime?: string
  taskId?: number | string
  /** 0 未付款 / 1 已付款 */
  finishState?: number | string
  valid?: number | string
  /** 0 正常 / 1 收款信息有误 */
  invalid?: number | string
  /** 出纳（当前办理人）userId，仅本人可付款 */
  cashier?: number | string
  accountId?: number | string
  [key: string]: unknown
}

/** 报销付款分页查询参数（对齐旧 ReimbursementPayment.vue:186-190 的 paramData；finishState '' 全部 / '0' 未付款 / '1' 已付款） */
export interface ReimbursementPaymentPageParams {
  pageNo?: number
  pageSize?: number
  query?: string
  finishState?: string | number
  [key: string]: unknown
}

/** 付款操作请求体（对齐旧 ReimbursementPayment.vue:265-271；note 固定'已完成付款'，wfInstId 后端不读但旧版原样传） */
export interface FinishPaymentTaskPayload {
  note: string
  taskId: number | string
  wfInstId: number | string
}

/**
 * 分页查询报销付款列表
 * 路径：POST /reimburse/getPayment
 * 对照旧 ReimbursementPayment.vue:239 与后端 ReimburseController.java:82-83
 */
export function getReimbursementPaymentApi(
  params?: ReimbursementPaymentPageParams
): Promise<PageResult<ReimbursementPaymentItem>> {
  return http.post<PageResult<ReimbursementPaymentItem>>('/reimburse/getPayment', params)
}

/** 单笔付款（POST /process/inst/finishTask，后端 ProcessTaskController.java:640-642） */
export function finishPaymentTaskApi(data: FinishPaymentTaskPayload): Promise<unknown> {
  return http.post('/process/inst/finishTask', data)
}

/** 批量付款（POST /process/inst/finishTaskBatch，请求体为载荷数组，后端 ProcessTaskController.java:1152-1155） */
export function finishPaymentTaskBatchApi(data: FinishPaymentTaskPayload[]): Promise<unknown> {
  return http.post('/process/inst/finishTaskBatch', data)
}

/**
 * 标记收款信息有误
 * 路径：GET /bankAccount/setInvalid，参数 { accountId }
 * 对照旧 ReimbursementPayment.vue:301 与后端 BankAccountController.java:113-114
 */
export function setBankAccountInvalidApi(accountId: number | string): Promise<unknown> {
  return http.get('/bankAccount/setInvalid', { accountId })
}

/* ------------------------------------------------------------------ */
/* 五、银行账户信息管理（/financialManagement/BankAccounts）            */
/* ------------------------------------------------------------------ */

/**
 * 银行账户行契约（POST /bankAccount/pageAccounts 列表行）
 * 后端 SQL 仅返回 9 列（BankAccountsMapper.xml:33-65），实体其余字段为 null；
 * accountOwner 对公取 account_owner、对私取 sm_user.user_name；accountNumber 已解密
 */
export interface BankAccountItem {
  accountId?: number | string
  /** 0 私人账户 / 1 对公账户 */
  isCorporateAccount?: number | string
  accountByUserId?: number | string
  accountOwner?: string
  depositBank?: string
  accountNumber?: string
  /** 1 页面手动录入（可编辑/删除）/ 0 报销流程自动记录 */
  isRecordManually?: number | string
  /** 0 未验证 / 1 已验证（被报销流程引用） */
  valid?: number | string
  /** 0 正常 / 1 收款信息有误 */
  invalid?: number | string
  [key: string]: unknown
}

/**
 * 银行账户分页查询参数（对齐旧 BankAccounts.vue:212-215,277-283）
 * 任务卡 §4.1.5 要求同时携带 pageNo 与 pageNum（pageNum=pageNo）兼容后端；
 * isCorporateAccount: null 全部 / '1' 对公 / '0' 对私
 */
export interface BankAccountPageParams {
  pageNo?: number
  pageNum?: number
  pageSize?: number
  isCorporateAccount?: number | string | null
  accountOwner?: string
  accountNumber?: string
  [key: string]: unknown
}

/** 银行账户新增/修改请求体（对齐旧 BankAccounts.vue:371,379 的 bankAccount 全对象） */
export interface BankAccountPayload {
  accountId?: number | string | null
  isCorporateAccount?: number | string
  accountByUserId?: number | string
  accountOwner?: string
  accountNumber?: string
  depositBank?: string
  [key: string]: unknown
}

/**
 * 分页查询银行账户
 * 路径：POST /bankAccount/pageAccounts
 * 对照旧 BankAccounts.vue:297 与后端 BankAccountController.java:38-39
 */
export function pageBankAccountsApi(
  params?: BankAccountPageParams
): Promise<PageResult<BankAccountItem>> {
  return http.post<PageResult<BankAccountItem>>('/bankAccount/pageAccounts', params)
}

/** 新增银行账户（POST /bankAccount/save，后端 BankAccountController.java:61-62，服务端强制 isRecordManually=1/valid=0/invalid=0） */
export function saveBankAccountApi(data: BankAccountPayload): Promise<unknown> {
  return http.post('/bankAccount/save', data)
}

/** 修改银行账户（POST /bankAccount/update，后端 BankAccountController.java:83-84，必须带 accountId） */
export function updateBankAccountApi(data: BankAccountPayload): Promise<unknown> {
  return http.post('/bankAccount/update', data)
}

/** 删除银行账户（POST /bankAccount/delete，请求体为整行对象，后端 BankAccountController.java:98-99 软删） */
export function deleteBankAccountApi(data: BankAccountItem): Promise<unknown> {
  return http.post('/bankAccount/delete', data)
}
