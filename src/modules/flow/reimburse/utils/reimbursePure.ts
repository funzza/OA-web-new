/**
 * 费用报销纯函数与计算逻辑
 * 对照旧前端：amountValidator.js、dateFormatter.js、invoiceStatusMapper.js、
 * manualVerificationAggregator.js、fileSizeFormatter.js、ReimburseApply.vue
 * 落实 LI-061（详情回填精确累加与发票去重合并）
 */
import type { ExpenseCategoryItem, ReimbursementItemDto } from '@/api/flow/reimburse'
import type {
  InvoiceStatus,
  ReimburseInvoiceBinding,
  ReimburseInvoiceItem,
  ReimbursementItemModel,
  ReimburseFormModel,
  InvoiceUploadStats
} from '../types'

export { compressInvoiceImage } from './compressImage'

/** 两位小数精度加法 */
export function addAmount(a: number | string, b: number | string): number {
  const p = 100
  return (Math.round((Number(a) || 0) * p) + Math.round((Number(b) || 0) * p)) / p
}

/** 两位小数精度减法 */
export function subtractAmount(a: number | string, b: number | string): number {
  const p = 100
  return (Math.round((Number(a) || 0) * p) - Math.round((Number(b) || 0) * p)) / p
}

/** 判断金额是否为非数字或无效 */
export function isAmountNaN(amount: string | number | null | undefined): boolean {
  if (amount === null || amount === undefined || amount === '') return true
  return !Number.isFinite(Number(amount))
}

/** 判断金额是否为负数 */
export function isAmountNegative(amount: string | number | null | undefined): boolean {
  return Number(amount) < 0
}

/** 保存模式金额校验 */
export function validateAmountForSave(amount: string | number | null | undefined) {
  if (isAmountNaN(amount)) return { valid: false, message: '报销金额不能为非数字' }
  if (isAmountNegative(amount)) return { valid: false, message: '报销金额不能为负数' }
  return { valid: true, message: '' }
}

/** 提交模式金额校验 */
export function validateAmountForSubmit(amount: string | number | null | undefined) {
  if ((!amount && amount !== 0) || (typeof amount === 'string' && amount.trim() === '')) {
    return { valid: false, message: '请填写报销金额' }
  }
  return validateAmountForSave(amount)
}

/** 将日期值（支持数字与纯数字串毫秒时间戳、日期串）解析为 Date 对象（LI-078） */
function parseDateValue(dateValue: number | string): Date {
  if (typeof dateValue === 'number') return new Date(dateValue)
  const trimmed = dateValue.trim()
  return /^-?\d+$/.test(trimmed) ? new Date(Number(trimmed)) : new Date(trimmed)
}

/** 将单个日期值格式化为毫秒时间戳 */
export function formatExpenseDateForSubmission(
  dateValue: number | string | null | undefined
): number {
  if (dateValue === null || dateValue === undefined || dateValue === '') return 0
  if (typeof dateValue === 'number') return Number.isFinite(dateValue) ? dateValue : 0
  if (dateValue.trim() === '') return 0
  const time = parseDateValue(dateValue).getTime()
  return Number.isNaN(time) ? 0 : time
}

/** 提交时深拷贝并格式化报销明细行日期 */
export function formatItemsForSubmission(
  items: ReimbursementItemModel[] | ReimbursementItemDto[]
): ReimbursementItemDto[] {
  return items.map((item) => ({
    ...item,
    expenseDate: formatExpenseDateForSubmission(item.expenseDate)
  }))
}

/** 日期显示规范化为 YYYY-MM-DD（自动过滤 0 与 1970-01-01 纪元零值；兼容纯数字串时间戳） */
export function normalizeDateDisplay(dateValue: number | string | null | undefined): string {
  if (!dateValue) return ''
  if (typeof dateValue === 'string') {
    const trimmed = dateValue.trim()
    if (!trimmed || trimmed.startsWith('1970-01-01')) return ''
  }
  const d = parseDateValue(dateValue)
  if (Number.isNaN(d.getTime())) return String(dateValue)
  if (d.getTime() === 0) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 发票核验状态映射纯函数（LI-078：防御 Jackson null->""，仅布尔值消费 requiredVerification） */
export function mapInvoiceVerificationStatus(invoice: {
  manualVerificationRequired?: boolean | string
  requiredVerification?: boolean | string
  verificationResult?: string
}): InvoiceStatus {
  if (invoice.manualVerificationRequired === true) {
    return { icon: 'el-icon-warning', type: 'warning' }
  }
  if (typeof invoice.requiredVerification === 'boolean') {
    return !invoice.requiredVerification
      ? { icon: 'el-icon-error', type: 'danger' }
      : { icon: 'el-icon-success', type: 'success' }
  }
  if (invoice.verificationResult === '核验正确') {
    return { icon: 'el-icon-success', type: 'success' }
  }
  return { icon: 'el-icon-error', type: 'danger' }
}

/** 判断发票是否可用于报销绑定 */
export function isInvoiceUsable(invoice: {
  verificationStatus?: boolean
  manualVerificationRequired?: boolean
}): boolean {
  return invoice.verificationStatus === true || invoice.manualVerificationRequired === true
}

/** 计算发票对当前行的可分配额度 */
export function getInvoiceRemainingAmount(
  invoice: { amountTotal?: number | string; allocatedAmount?: number },
  currentRowAllocated: number,
  isSelected: boolean
): number {
  const safeNum = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  const amountTotal = safeNum(invoice.amountTotal)
  const totalAllocated = safeNum(invoice.allocatedAmount)
  if (isSelected) {
    const otherRowsAllocated = Math.max(0, totalAllocated - safeNum(currentRowAllocated))
    return Math.max(0, amountTotal - otherRowsAllocated)
  }
  return Math.max(0, amountTotal - totalAllocated)
}

/** 判断发票在弹窗中是否置灰 */
export function isInvoiceDisabledInSelection(
  invoice: {
    fileId: number | string
    amountTotal?: number | string
    allocatedAmount?: number
    verificationStatus?: boolean
    manualVerificationRequired?: boolean
  },
  selectedFileIds: Array<number | string>,
  currentRowAllocated: number,
  rowResidue: number
): boolean {
  if (!isInvoiceUsable(invoice)) return true
  if (selectedFileIds.includes(invoice.fileId)) return false
  if (rowResidue <= 0) return true
  return getInvoiceRemainingAmount(invoice, currentRowAllocated, false) <= 0
}

/** 人工核验统计聚合 */
export function aggregateManualVerification(
  invoices?: Array<{ manualVerificationRequired?: boolean }> | null
) {
  const count = (invoices || []).filter((inv) => inv.manualVerificationRequired === true).length
  return {
    manualVerificationRequired: count > 0,
    manualVerificationInvoiceCount: count
  }
}

/** 发票上传结果统计聚合 */
export function computeInvoiceUploadStats(
  invoices?: Array<{
    amountTotal?: number | string
    manualVerificationRequired?: boolean
    verificationStatus?: boolean
  }> | null
): InvoiceUploadStats {
  const list = invoices || []
  let totalAmount = 0
  let usableCount = 0
  let usableAmount = 0
  let manualCount = 0
  let manualAmount = 0

  list.forEach((inv) => {
    const amt = Number.isFinite(Number(inv.amountTotal)) ? Number(inv.amountTotal) : 0
    totalAmount = addAmount(totalAmount, amt)
    if (inv.manualVerificationRequired === true) {
      manualCount++
      manualAmount = addAmount(manualAmount, amt)
    }
    if (isInvoiceUsable(inv)) {
      usableCount++
      usableAmount = addAmount(usableAmount, amt)
    }
  })

  const unusableCount = list.length - usableCount
  const unusableAmount = Math.max(0, subtractAmount(totalAmount, usableAmount))

  return {
    total: list.length,
    totalAmount,
    usableCount,
    usableAmount,
    manualCount,
    manualAmount,
    unusableCount,
    unusableAmount
  }
}

/** 人类可读文件大小格式化 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0 B'
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  if (i < 0 || i >= sizes.length) return '0.0 B'
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
}

/** 动态流程标题生成纯函数 */
export function buildReimburseWfTitle(
  applicantName: string,
  items: ReimbursementItemModel[],
  expenseCategories: ExpenseCategoryItem[],
  totalAmount: number | string
): string {
  if (!applicantName) return ''

  let content = ''
  if (items && items.length > 0 && expenseCategories && expenseCategories.length > 0) {
    items.forEach((item) => {
      let itemStr = ''
      if (item.expenseType !== null && item.expenseType !== '') {
        const matched = expenseCategories.find((cat) => String(cat.id) === String(item.expenseType))
        itemStr += matched ? matched.name : ''
      }
      if (item.amount !== null && item.amount !== '') {
        itemStr += `￥${item.amount}元,`
      } else {
        itemStr += ','
      }
      content += itemStr
    })
    if (content.endsWith(',')) content = content.slice(0, -1)
    content = `(${content})`
  }

  if (Number(totalAmount) > 0) {
    return content
      ? `${applicantName}_费用报销_${content}_总￥${totalAmount}元`
      : `${applicantName}_费用报销_总￥${totalAmount}元`
  }
  return `${applicantName}_费用报销流程`
}

/** 保存模式表单校验 */
export function validateReimburseForSave(items: ReimbursementItemModel[]) {
  for (const item of items) {
    const res = validateAmountForSave(item.amount)
    if (!res.valid) return res
  }
  return { valid: true, message: '' }
}

/** 提交模式表单完整校验（8步严格顺序与旧前端对齐） */
export function validateReimburseForSubmit(
  form: ReimburseFormModel,
  items: ReimbursementItemModel[]
) {
  if (!form.taxpayer) return { valid: false, message: '请选择费用归属单位' }
  if (
    form.isCorporateAccount === '' ||
    form.isCorporateAccount === null ||
    form.isCorporateAccount === undefined
  ) {
    return { valid: false, message: '请选择是否为对公付款' }
  }
  if (form.isProject === '' || form.isProject === null || form.isProject === undefined) {
    return { valid: false, message: '请选择是否与项目相关' }
  }
  if (Number(form.isCorporateAccount) === 1 && !form.accountOwner) {
    return { valid: false, message: '请填写账号所有人' }
  }
  if (!form.accountNumber) return { valid: false, message: '请填写收款账号' }
  if (!form.depositBank) return { valid: false, message: '请填写开户行' }
  if (!items || items.length === 0) return { valid: false, message: '请填写报销明细' }

  for (const item of items) {
    if (!item.expenseType) return { valid: false, message: '请选择报销类型' }
    const amtResult = validateAmountForSubmit(item.amount)
    if (!amtResult.valid) return amtResult
    if (!item.description) return { valid: false, message: '请填写报销说明' }
    if (Number(item.haveInvoice) === 1) {
      const allocated = Number(item.allocatedAmount) || 0
      const amount = Number(item.amount) || 0
      if (Number.isFinite(allocated) && Number.isFinite(amount) && allocated < amount) {
        return { valid: false, message: '发票金额未覆盖报销金额，请补充关联发票或调整金额' }
      }
    }
  }
  return { valid: true, message: '' }
}

/** 更正收款账户表单校验 */
export function validateAccountForUpdate(form: {
  isCorporateAccount?: number | string | null
  accountOwner?: string
  accountNumber?: string
  depositBank?: string
}) {
  if (
    Number(form.isCorporateAccount) === 1 &&
    (!form.accountOwner || form.accountOwner.trim() === '')
  ) {
    return { valid: false, message: '请填写账号所有人' }
  }
  if (!form.accountNumber || form.accountNumber.trim() === '') {
    return { valid: false, message: '请填写收款账号' }
  }
  if (!form.depositBank || form.depositBank.trim() === '') {
    return { valid: false, message: '请填写开户行' }
  }
  return { valid: true, message: '' }
}

/**
 * 详情回填转换纯函数（落实 LI-061）
 * 按行真实累加 allocatedAmount，并按 fileId 去重合并顶层 invoices 数组
 */
export function normalizeReimburseDetailItems(rawItems: ReimbursementItemDto[]): {
  items: ReimbursementItemModel[]
  invoices: ReimburseInvoiceItem[]
} {
  const mergedInvoicesMap = new Map<string | number, ReimburseInvoiceItem>()

  const normalizedItems: ReimbursementItemModel[] = (Array.isArray(rawItems) ? rawItems : []).map(
    (rawItem, index) => {
      let rowAllocated = 0
      const rawInvoices = Array.isArray(rawItem.reimbursementInvoices)
        ? rawItem.reimbursementInvoices
        : []
      const invoiceBindings: ReimburseInvoiceBinding[] = []

      rawInvoices.forEach((inv) => {
        const status = mapInvoiceVerificationStatus(inv)
        const usedAmount = Number(inv.amountUsed) || 0
        rowAllocated = addAmount(rowAllocated, usedAmount)

        const binding: ReimburseInvoiceBinding = {
          ...inv,
          fileId: inv.fileId,
          consumptionType: String(inv.consumptionType || ''),
          fileName: String(inv.fileName || ''),
          amountTotal: inv.amountTotal || 0,
          allocatedAmount: usedAmount,
          invoiceNumber: inv.invoiceNumber,
          status,
          verificationStatus: inv.verificationStatus === true,
          verificationResultMsg: inv.verificationResultMsg || inv.verificationResult,
          manualVerificationRequired: inv.manualVerificationRequired || false,
          fullAllocated: usedAmount === Number(inv.amountTotal)
        }
        invoiceBindings.push(binding)

        const existing = mergedInvoicesMap.get(inv.fileId)
        if (existing) {
          existing.allocatedAmount = addAmount(existing.allocatedAmount || 0, usedAmount)
        } else {
          mergedInvoicesMap.set(inv.fileId, {
            ...inv,
            fileId: inv.fileId,
            status,
            verificationResultMsg: inv.verificationResultMsg || inv.verificationResult,
            verificationStatus: inv.verificationStatus === true,
            manualVerificationRequired: inv.manualVerificationRequired || false,
            allocatedAmount: usedAmount,
            checked: false
          })
        }
      })

      const rowAmount = Number(rawItem.amount) || 0
      const normalizedExpenseDate = normalizeDateDisplay(rawItem.expenseDate)
      return {
        id: String(rawItem.id || rawItem.itemId || `item_${Date.now()}_${index}`),
        itemId: rawItem.itemId,
        wfInstId: rawItem.wfInstId,
        expenseType: rawItem.expenseType ?? null,
        haveInvoice: Number(rawItem.haveInvoice) === 0 ? 0 : 1,
        amount: rawItem.amount ?? null,
        expenseDate: normalizedExpenseDate || null,
        description: rawItem.description ?? null,
        voucherFiles: Array.isArray(rawItem.voucherFiles) ? rawItem.voucherFiles : [],
        allocatedAmount: rowAllocated,
        fullAllocated: rowAllocated >= rowAmount && rowAmount > 0,
        invoiceBindings,
        relevanceTripFlow: rawItem.relevanceTripFlow,
        relevanceTripFlowTitle: rawItem.relevanceTripFlowTitle,
        relevanceTripDays: rawItem.relevanceTripDays
      }
    }
  )

  const invoices: ReimburseInvoiceItem[] = Array.from(mergedInvoicesMap.values()).map((inv) => {
    const total = Number(inv.amountTotal) || 0
    const allocated = Number(inv.allocatedAmount) || 0
    return {
      ...inv,
      fullAllocated: allocated >= total && total > 0
    }
  })

  return { items: normalizedItems, invoices }
}
