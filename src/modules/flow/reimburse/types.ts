/**
 * 费用报销业务模块类型定义
 * 对照旧前端 ReimburseApply.vue:348-503
 */

import type { UploadedFileItem } from '@/api/file'
import type { InvoiceItem } from '@/api/flow/reimburse'

/** 发票核验状态图标与标签类型 */
export interface InvoiceStatus {
  icon: string
  type: 'success' | 'warning' | 'danger' | 'info'
}

/** 报销模块使用的发票项 */
export interface ReimburseInvoiceItem extends InvoiceItem {
  status?: InvoiceStatus
  verified?: boolean
}

/** 报销费用明细行关联的发票信息 */
export interface ReimburseInvoiceBinding {
  recordId?: number | string
  wfInstId?: number | string
  itemId?: number | string
  fileId: number | string
  consumptionType: string
  fileName: string
  invoiceName?: string
  amountTotal: number | string
  amountUsed?: number | string
  taxAmount?: number | string
  allocatedAmount: number
  invoiceNumber?: string
  buyerName?: string
  buyerTaxId?: string
  sellerName?: string
  sellerTaxId?: string
  issueDate?: number | string
  status?: InvoiceStatus
  verificationStatus?: boolean
  verificationResult?: string
  verificationResultMsg?: string
  requiredVerification?: boolean
  manualVerificationRequired?: boolean
  fullAllocated?: boolean
}

/** 报销费用明细行模型 */
export interface ReimbursementItemModel {
  id: string
  itemId?: number | string
  wfInstId?: number | string
  expenseType: string | number | null
  haveInvoice: number // 1: 是, 0: 否
  amount: number | string | null
  expenseDate: number | string | null
  description: string | null
  voucherFiles: UploadedFileItem[]
  allocatedAmount: number
  fullAllocated: boolean
  invoiceBindings: ReimburseInvoiceBinding[]
  relevanceTripFlow?: string | number | null
  relevanceTripFlowTitle?: string | null
  relevanceTripDays?: number | string | null
}

/** 费用报销主表单数据模型 */
export interface ReimburseFormModel {
  wfInstId: number | string
  wfId: number | string
  wfTitle: string
  importance: string | number
  isHide: string | number
  nextStaffId: string | number | null
  applyMan: number | string
  applyManName: string
  applyDate: string
  orgName: string
  entId: number | string
  orgId: number | string
  taxpayer: string
  isProject: number | string | null // 1: 是, 0: 否, 初始 ''/null
  isCorporateAccount: number | string | null // 1: 是, 0: 否
  accountOwner: string
  depositBank: string
  accountNumber: string
  invalid: number | string
  totalAmount: number | string
  remark: string
  projectName: string
  projectId: number | string
}

/** 发票上传结果统计数据 */
export interface InvoiceUploadStats {
  total: number
  totalAmount: number
  usableCount: number
  usableAmount: number
  manualCount: number
  manualAmount: number
  unusableCount: number
  unusableAmount: number
}

/** 发票上传拦截过滤记录 */
export interface UploadFilterRecord {
  name: string
  reason: 'invalidType' | 'sizeExceed' | 'duplicate'
}

export const VALID_INVOICE_TYPES = ['pdf', 'ofd', 'jpg', 'jpeg', 'png', 'bmp']
export const IMAGE_INVOICE_TYPES = ['jpg', 'jpeg', 'png', 'bmp']
export const MAX_INVOICE_FILE_SIZE = 10 * 1024 * 1024
export const MAX_INVOICE_UPLOAD_FILE_SIZE = 3 * 1024 * 1024
