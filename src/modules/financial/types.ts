/**
 * 财务管理模块类型与常量定义
 * 线级契约类型统一定义于 src/api/financial/index.ts，此处仅做 re-export 与查询参数/选项常量收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

export type {
  InvoiceVerificationItem,
  TaxpayerIdentificationItem,
  TaxpayerIdentificationPageParams,
  TaxpayerIdentificationPayload,
  ExpenseCategoryItem,
  ExpenseCategoryPayload,
  ExpenseCategoryDeletePayload,
  ReimbursementPaymentItem,
  ReimbursementPaymentPageParams,
  FinishPaymentTaskPayload,
  BankAccountItem,
  BankAccountPageParams,
  BankAccountPayload
} from '@/api/financial'
import type { UploadedFileItem } from '@/api/file'

/** 发票上传队列文件（服务端返回文件元数据 + 核验状态角标） */
export interface InvoiceQueueFile extends UploadedFileItem {
  verifiedStatus?: 'success' | 'error'
}

/** 发票处理阶段（上传/解析/核验） */
export interface InvoiceProcessStage {
  label: string
  progress: number
  active: boolean
}

/** 发票三阶段进度状态 */
export type InvoiceProcessStages = Record<'upload' | 'parse' | 'verify', InvoiceProcessStage>

/** 公司税号查询初始参数（对齐旧 EnterpriseTaxNumber.vue:113-116 的 paramData，pageSize 固定 8） */
export const DEFAULT_ENTERPRISE_TAX_QUERY = {
  pageNo: 1,
  pageSize: 8,
  query: ''
}

/** 报销付款查询初始参数（对齐旧 ReimbursementPayment.vue:186-190 的 paramData；finishState '' 即全部） */
export const DEFAULT_PAYMENT_QUERY = {
  pageNo: 1,
  pageSize: 10,
  query: '',
  finishState: ''
}

/** 银行账户查询初始参数（对齐旧 BankAccounts.vue:231-235 的 search；isCorporateAccount null 即全部） */
export const DEFAULT_BANK_ACCOUNT_SEARCH = {
  isCorporateAccount: null as boolean | null,
  accountOwner: '',
  accountNumber: ''
}

/** 银行账户分页初始参数（对齐旧 BankAccounts.vue:212-215 的 paramData，pageSize 固定 8） */
export const DEFAULT_BANK_ACCOUNT_QUERY = {
  pageNo: 1,
  pageSize: 8
}

/** 银行账户弹窗表单初始模型（对齐旧 BankAccounts.vue:223-230 的 bankAccount，含旧版遗漏的 accountByUserId 兜底） */
export const BANK_ACCOUNT_FORM_DEFAULTS = {
  accountId: null as number | string | null,
  isCorporateAccount: 0,
  accountByUserId: '' as number | string,
  accountOwner: '',
  accountNumber: '',
  depositBank: ''
}

/** 银行账户弹窗表单模型 */
export interface BankAccountFormModel {
  accountId: number | string | null
  isCorporateAccount: number | string
  accountByUserId: number | string
  accountOwner: string
  accountNumber: string
  depositBank: string
}

/** 付款状态下拉选项（对齐旧 ReimbursementPayment.vue:203-207 的 paymentState，下载项旧版即为数字） */
export const PAYMENT_STATE_OPTIONS = [
  { value: '', label: '请选择' },
  { value: 0, label: '未付款' },
  { value: 1, label: '已付款' }
]

/** 是否对公账户筛选项（对齐旧 BankAccounts.vue:9-16，值为布尔，查询时转 0/1） */
export const CORPORATE_ACCOUNT_FILTER_OPTIONS = [
  { value: true, label: '是' },
  { value: false, label: '否' }
]

/** 发票文件允许格式（对齐旧 InvoiceVerification.vue:183 的 validTypes） */
export const INVOICE_VALID_TYPES = ['pdf', 'ofd', 'jpg', 'jpeg', 'png', 'bmp']

/** 发票单文件大小上限 4MB（对齐旧 InvoiceVerification.vue:184 的 maxFileSize） */
export const INVOICE_MAX_FILE_SIZE = 4 * 1024 * 1024

/** 发票处理阶段权重（对齐旧 InvoiceVerification.vue:185-189 的 stageWeights；旧 startProcessing 对 parse 传 0.4 与权重 0.3 不一致，新实现统一按此权重） */
export const INVOICE_STAGE_WEIGHTS = {
  upload: 0.3,
  parse: 0.3,
  verify: 0.4
}
