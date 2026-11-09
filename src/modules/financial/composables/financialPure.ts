/**
 * 财务管理模块纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0024 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * LI-091：发票文件净化/校验、日期与金额格式化（修复旧 Vue2 过滤器多传参失灵）
 * LI-092：搜索页码重置、费用类别凭主键判编辑态、报销付款可付款行过滤与 submitTime 排序、银行账户对公/对私校验
 */

import type {
  BankAccountPageParams,
  ExpenseCategoryDeletePayload,
  ExpenseCategoryItem,
  ReimbursementPaymentItem,
  ReimbursementPaymentPageParams,
  TaxpayerIdentificationPageParams
} from '@/api/financial'
import { INVOICE_MAX_FILE_SIZE, INVOICE_VALID_TYPES } from '../types'

/** 付款操作固定note（对齐旧 ReimbursementPayment.vue:265-271,286） */
export const PAYMENT_NOTE = '已完成付款'

/** 付款操作载荷（批量付款入队元素） */
export interface PaymentTaskPayload {
  note: string
  taskId: number | string
  wfInstId: number | string
}

/** 文件校验失败原因（对齐旧 InvoiceVerification.vue:213-217 的 errorReasonsMap 键名） */
export type InvoiceFileInvalidReason = 'duplicate' | 'invalidType' | 'sizeExceed'

/** 文件校验结果 */
export interface InvoiceFileCheckResult {
  valid: boolean
  reason?: InvoiceFileInvalidReason
}

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/* ------------------------------------------------------------------ */
/* 一、发票查验（LI-091）                                               */
/* ------------------------------------------------------------------ */

/**
 * 文件名净化（替代旧 DOMPurify.sanitize，LI-091）：剥离 HTML 标签与尖括号，压缩连续空白
 * 对照旧 InvoiceVerification.vue:281,297（dompurify 用于错误消息渲染与重名/后缀判断）
 */
export function sanitizeFileName(name: unknown): string {
  return String(name ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim()
}

/**
 * 发票文件校验：防重名（与已上传文件名小写比较）→ 格式 → 大小
 * 对照旧 InvoiceVerification.vue:295-328（validTypes/maxFileSize 顺序一致）
 * @param file 待校验文件（name/size）
 * @param uploadedNames 已入队文件名列表
 */
export function validateInvoiceFile(
  file: { name?: string; size?: number },
  uploadedNames: string[] = []
): InvoiceFileCheckResult {
  const sanitizedName = sanitizeFileName(file.name)
  const lowerName = sanitizedName.toLowerCase()
  const duplicated = uploadedNames.some((item) => String(item).toLowerCase() === lowerName)
  if (duplicated) return { valid: false, reason: 'duplicate' }

  const ext = sanitizedName.split('.').pop()?.toLowerCase() ?? ''
  if (!INVOICE_VALID_TYPES.includes(ext)) return { valid: false, reason: 'invalidType' }

  if (Number(file.size) > INVOICE_MAX_FILE_SIZE) return { valid: false, reason: 'sizeExceed' }

  return { valid: true }
}

/**
 * 开票日期格式化：'YYYY年MM月dd日'
 * 修复旧 InvoiceVerification.vue:151 过滤器多传参导致 format 被时间值占据、格式化失灵的问题（LI-091）；
 * 目标格式对照旧"正确参照" InvoiceDetailModal.vue:57-69（yyyy年MM月dd日）
 */
export function formatInvoiceDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  const date = new Date(value as string | number | Date)
  if (Number.isNaN(date.getTime())) return String(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}年${month}月${day}日`
}

/**
 * 金额格式化：number 输出 ¥xx.xx，非 number 原样返回
 * 对照旧 InvoiceVerification.vue:508-510 的 currency 过滤器（修复多传参误用，LI-091）；
 * 与旧实现一致使用 toFixed(2) 字符串拼接，保留两位小数尾零
 */
export function formatInvoiceAmount(value: unknown): string {
  if (typeof value !== 'number') return value === null || value === undefined ? '' : String(value)
  return `¥${value.toFixed(2)}`
}

/** 是否核验正确（后端 verificationResult 唯一成功值） */
export function isInvoiceVerified(
  row: { verificationResult?: string } | null | undefined
): boolean {
  return row?.verificationResult === '核验正确'
}

/**
 * 摘要列"购方识别号"展示值：buyerTaxId || buyerName || '-'
 * LI-091：旧 InvoiceVerification.vue:92 标签写为购方识别号却只绑 buyerName
 */
export function invoiceBuyerTaxIdText(
  row:
    | {
        buyerTaxId?: string
        buyerName?: string
      }
    | null
    | undefined
): string {
  return row?.buyerTaxId || row?.buyerName || '-'
}

/* ------------------------------------------------------------------ */
/* 二、公司税号管理                                                     */
/* ------------------------------------------------------------------ */

/** 公司税号校验：15~18 位数字或字母（对齐旧 EnterpriseTaxNumber.vue:136-141 的 rules pattern） */
export function validateTaxNumber(value: unknown): boolean {
  return /^[0-9A-Za-z]{15,18}$/.test(String(value ?? ''))
}

/**
 * 公司税号弹窗表单校验（纯函数，提交前调用）
 * 对照旧 EnterpriseTaxNumber.vue:130-142 的 rules 与 :216-233 的提交流程
 */
export function validateTaxpayerForm(form: {
  companyName?: string
  taxNumber?: string
}): FieldCheckResult {
  if (!String(form.companyName ?? '').trim()) {
    return { valid: false, message: '公司名称不能为空' }
  }
  const taxNumber = String(form.taxNumber ?? '').trim()
  if (!taxNumber) {
    return { valid: false, message: '纳税人识别号不能为空' }
  }
  if (!validateTaxNumber(taxNumber)) {
    return { valid: false, message: '纳税人识别号格式不正确' }
  }
  return { valid: true, message: '' }
}

/** 构造公司税号查询参数：query 缺失兜底空串，其余透传（LI-092 页码重置由视图层负责） */
export function buildEnterpriseTaxQuery(
  raw: Partial<TaxpayerIdentificationPageParams>
): TaxpayerIdentificationPageParams {
  return { ...raw, query: raw.query ?? '' }
}

/* ------------------------------------------------------------------ */
/* 三、费用类别管理（LI-092）                                           */
/* ------------------------------------------------------------------ */

/** 费用类别树节点（children 由前端组装） */
export interface ExpenseCategoryTreeNode extends ExpenseCategoryItem {
  children: ExpenseCategoryTreeNode[]
}

/**
 * 取父级编码：'6602.01' → '6602'；'6602' → ''
 * 对照旧 ExpenseCategories.vue:235-242 的 getParentCode（无父级返回空串而非 null）
 */
export function getParentCode(code: unknown): string {
  const text = String(code ?? '')
  const parts = text.split('.')
  if (parts.length > 1) {
    parts.pop()
    return parts.join('.')
  }
  return ''
}

/**
 * 点分编码平铺数据组装树（row-key=code）
 * 对照旧 ExpenseCategories.vue:212-234 的 buildExpenseCategoryTree；
 * 行为兼容：父编码不在全量数据中的孤儿节点同样不入树（旧行为，核对表已记录）
 */
export function buildExpenseCategoryTree(
  list: ExpenseCategoryItem[] | null | undefined
): ExpenseCategoryTreeNode[] {
  if (!Array.isArray(list)) return []
  const nodes = new Map<string, ExpenseCategoryTreeNode>()
  list.forEach((item) => {
    const code = String(item.code ?? '')
    nodes.set(code, { ...item, code, children: [] })
  })
  const tree: ExpenseCategoryTreeNode[] = []
  nodes.forEach((node) => {
    const parentCode = getParentCode(node.code)
    const parent = parentCode ? nodes.get(parentCode) : undefined
    if (parent) {
      parent.children.push(node)
    } else if (!parentCode) {
      tree.push(node)
    }
  })
  return tree
}

/**
 * 科目编码校验：格式 → 唯一性（排除自身主键）→ 子级前缀
 * LI-092：旧 ExpenseCategories.vue:177-184 以 val 与 currentCategory.code 恒等提前放行，
 * 新增子级（预设 code=parentCode+'.）时唯一性校验被跳过；新实现凭主键 id 排除自身，
 * 新增态（无 id）任何重码都报错
 * @param params.code 待校验编码
 * @param params.id 编辑态主键（新增态为空）
 * @param params.parentCode 新增子级时的父编码
 * @param params.allCategories 全量平铺数据
 */
export function validateExpenseCategoryCode(params: {
  code: string
  id?: number | string | null
  parentCode?: string
  allCategories: ExpenseCategoryItem[]
}): FieldCheckResult {
  const code = String(params.code ?? '').trim()
  if (!/^\d{4}(\.\d{2})*$/.test(code)) {
    return { valid: false, message: '编码格式不正确。4位/以及每层两位数字，用点分隔' }
  }
  const duplicated = params.allCategories.some(
    (item) => String(item.code ?? '') === code && String(item.id ?? '') !== String(params.id ?? '')
  )
  if (duplicated) return { valid: false, message: '编码已存在' }
  const parentCode = String(params.parentCode ?? '')
  if (parentCode && !code.startsWith(`${parentCode}.`)) {
    return { valid: false, message: `子编码必须以前缀“${parentCode}.xx”填写xx为两位` }
  }
  return { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 四、报销费用付款（LI-092）                                           */
/* ------------------------------------------------------------------ */

/**
 * 是否可付款行：finishState != 1 && 当前用户为出纳 && invalid != 1
 * 对照旧 ReimbursementPayment.vue:48,139 的 disabled 条件（finishState == 1 || curUser != row.cashier || invalid == 1）
 */
export function isPayablePaymentRow(
  row:
    | { finishState?: number | string; cashier?: number | string; invalid?: number | string }
    | null
    | undefined,
  curUserId: number | string | null | undefined
): boolean {
  if (!row) return false
  return (
    row.finishState != 1 &&
    String(curUserId ?? '') === String(row.cashier ?? '') &&
    String(curUserId ?? '') !== '' &&
    row.invalid != 1
  )
}

/**
 * 从选中行收集批量付款载荷：仅可付款行、按 wfInstId 去重、保持顺序
 * LI-092：旧 ReimbursementPayment.vue:385-400 表头全选把非当前出纳/已付款行混入且重复入队
 */
export function collectPayablePaymentRows(
  rows: Array<{
    taskId?: number | string
    wfInstId?: number | string
    finishState?: number | string
    cashier?: number | string
    invalid?: number | string
  }>,
  curUserId: number | string | null | undefined
): PaymentTaskPayload[] {
  const payloads: PaymentTaskPayload[] = []
  const seen = new Set<string>()
  ;(rows || []).forEach((row) => {
    if (!isPayablePaymentRow(row, curUserId)) return
    const key = String(row.wfInstId ?? '')
    if (seen.has(key)) return
    seen.add(key)
    payloads.push({
      note: PAYMENT_NOTE,
      taskId: row.taskId as number | string,
      wfInstId: row.wfInstId as number | string
    })
  })
  return payloads
}

/** 时间列比较（无效时间按相等处理） */
function compareTimeValues(valueA: unknown, valueB: unknown): number {
  const timeA = new Date(String(valueA ?? '')).getTime()
  const timeB = new Date(String(valueB ?? '')).getTime()
  if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0
  return timeA - timeB
}

/**
 * 报销付款列表客户端排序（含 submitTime 分支）
 * 对照旧 ReimbursementPayment.vue:321-364；LI-092 补齐旧代码缺失的 submitTime case
 * @returns 新数组，不修改入参
 */
export function sortPaymentRows(
  rows: ReimbursementPaymentItem[] | null | undefined,
  sort: { prop?: string | null; order?: string | null }
): ReimbursementPaymentItem[] {
  const list = Array.isArray(rows) ? [...rows] : []
  const prop = sort?.prop
  const order = sort?.order
  if (!prop || !order) return list

  const timeColumns = ['applyTime', 'finishTime', 'submitTime']
  const sorted = list.sort((rowA, rowB) => {
    let valueA: unknown
    let valueB: unknown
    switch (prop) {
      case 'applyManName':
        valueA = rowA.applyManName
        valueB = rowB.applyManName
        break
      case 'applyTime':
      case 'finishTime':
      case 'submitTime':
        valueA = (rowA as Record<string, unknown>)[prop]
        valueB = (rowB as Record<string, unknown>)[prop]
        break
      case 'totalAmount':
        valueA = rowA.totalAmount
        valueB = rowB.totalAmount
        break
      case 'finishState':
        valueA = Number(rowA.finishState)
        valueB = Number(rowB.finishState)
        break
      default:
        return 0
    }
    let result: number
    if (timeColumns.includes(prop)) {
      result = compareTimeValues(valueA, valueB)
    } else if (typeof valueA === 'number' && typeof valueB === 'number') {
      result = valueA - valueB
    } else {
      result = String(valueA ?? '').localeCompare(String(valueB ?? ''))
    }
    return order === 'ascending' ? result : -result
  })
  return sorted
}

/**
 * 付款状态文案：finishState=='0' 且 invalid=='0' → 待付款；finishState=='0' 且 invalid=='1' → 待更正收款信息；否则已付款
 * 对照旧 ReimbursementPayment.vue:105-122
 */
export function formatPaymentState(
  row:
    | {
        finishState?: number | string
        invalid?: number | string
      }
    | null
    | undefined
): string {
  if (String(row?.finishState) === '0') {
    return String(row?.invalid) === '1' ? '待更正收款信息' : '待付款'
  }
  return '已付款'
}

/** 付款状态标签类型（0 未付款 danger，其余 success；对齐旧 ReimbursementPayment.vue:106） */
export function paymentStateTagType(
  row: { finishState?: number | string } | null | undefined
): 'danger' | 'success' {
  return String(row?.finishState) === '0' ? 'danger' : 'success'
}

/**
 * 构造报销付款查询参数（LI-092：查询页码重置由视图层负责）
 * 对照旧 ReimbursementPayment.vue:231-235
 */
export function buildPaymentQuery(
  raw: Partial<ReimbursementPaymentPageParams>
): ReimbursementPaymentPageParams {
  return { ...raw, query: raw.query ?? '' }
}

/**
 * 相关流程跳转地址：/flow/ReimburseApply?wfInstId=..&procInstId=..&tacheCode=..&isH=1
 * 对照旧 ReimbursementPayment.vue:313-318（旧版直接字符串拼接，行为零改动）
 */
export function buildReimburseFlowUrl(row: {
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
}): string {
  return `/flow/ReimburseApply?wfInstId=${row.wfInstId}&procInstId=${row.procInstId}&tacheCode=${row.tacheCode}&isH=1`
}

/* ------------------------------------------------------------------ */
/* 五、银行账户信息管理（LI-092）                                       */
/* ------------------------------------------------------------------ */

/** 是否对公账户文案（对照旧 BankAccounts.vue:273-275） */
export function formatAccountType(value: unknown): string {
  return Number(value) === 1 ? '是' : '否'
}

/** 是否允许编辑/删除：isRecordManually == 1 且 valid != 1（对照旧 BankAccounts.vue:96,104） */
export function canEditBankAccount(
  row:
    | {
        isRecordManually?: number | string
        valid?: number | string
      }
    | null
    | undefined
): boolean {
  if (!row) return false
  return Number(row.isRecordManually) === 1 && row.valid != 1
}

/** Luhn 模 10 校验（对照旧 BankAccounts.vue:394-416 的 validateBankCard 核心算法） */
export function luhnCheck(value: unknown): boolean {
  const cleaned = String(value ?? '').replace(/\D/g, '')
  if (!cleaned) return false
  let sum = 0
  const digits = cleaned.split('').reverse()
  for (let i = 0; i < digits.length; i += 1) {
    let digit = parseInt(digits[i], 10)
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

/**
 * 银行账号校验（按账户类型区分，LI-092）：
 * 对私账户（isCorporateAccount == 0）12~19 位数字 + Luhn 模 10；
 * 对公账户（isCorporateAccount == 1）8~32 位数字
 * 化解旧代码 form 正则 /^\d{16,32}$/（BankAccounts.vue:247）与 Luhn 12~19 位（:397,:415）互相冲突的问题
 */
export function validateBankAccountNumber(
  value: unknown,
  isCorporateAccount: unknown
): FieldCheckResult {
  const accountNumber = String(value ?? '').trim()
  if (!/^\d+$/.test(accountNumber)) {
    return { valid: false, message: '银行账号格式不正确（仅支持数字）' }
  }
  if (Number(isCorporateAccount) === 1) {
    if (accountNumber.length < 8 || accountNumber.length > 32) {
      return { valid: false, message: '银行账号格式不正确（对公账户8-32位数字）' }
    }
    return { valid: true, message: '' }
  }
  if (accountNumber.length < 12 || accountNumber.length > 19) {
    return { valid: false, message: '银行账号格式不正确（12-19位数字）' }
  }
  if (!luhnCheck(accountNumber)) {
    return { valid: false, message: '银行账号格式不正确' }
  }
  return { valid: true, message: '' }
}

/**
 * 银行账户弹窗表单校验（纯函数，提交前调用）
 * 对照旧 BankAccounts.vue:240-255 的 rules（持有人/账号/开户行 required）+ :394-416 的 Luhn 手写校验；
 * 账号规则按对公/对私区分（LI-092）
 */
export function validateBankAccountForm(form: {
  accountOwner?: string
  accountNumber?: string
  depositBank?: string
  isCorporateAccount?: number | string
}): FieldCheckResult {
  if (!String(form.accountOwner ?? '').trim()) {
    return { valid: false, message: '账号持有人不能为空' }
  }
  const accountNumber = String(form.accountNumber ?? '').trim()
  if (!accountNumber) {
    return { valid: false, message: '银行账号不能为空' }
  }
  if (!String(form.depositBank ?? '').trim()) {
    return { valid: false, message: '开户行不能为空' }
  }
  return validateBankAccountNumber(accountNumber, form.isCorporateAccount)
}

/**
 * 构造银行账户查询参数（LI-092：查询页码重置由视图层负责）
 * isCorporateAccount: null 全部 / true → '1' / false → '0'；
 * 任务卡 §4.1.5 要求同时携带 pageNo 与 pageNum（pageNum=pageNo）兼容后端
 */
export function buildBankAccountsQuery(
  search: { isCorporateAccount?: boolean | null; accountOwner?: string; accountNumber?: string },
  page: { pageNo?: number; pageSize?: number }
): BankAccountPageParams {
  const corporate =
    search.isCorporateAccount === null || search.isCorporateAccount === undefined
      ? null
      : search.isCorporateAccount
        ? '1'
        : '0'
  const pageNo = page.pageNo ?? 1
  return {
    pageNo,
    pageNum: pageNo,
    pageSize: page.pageSize ?? 8,
    isCorporateAccount: corporate,
    accountOwner: search.accountOwner ?? '',
    accountNumber: search.accountNumber ?? ''
  }
}

/** 费用类别删除载荷构造（对齐旧 ExpenseCategories.vue:286-290，仅 id/code/parentCode 三项） */
export function buildExpenseCategoryDeletePayload(
  row: ExpenseCategoryItem
): ExpenseCategoryDeletePayload {
  return {
    id: row.id as number | string,
    code: String(row.code ?? ''),
    parentCode: String(row.parentCode ?? '')
  }
}

/**
 * 费用类别弹窗表单校验（纯函数，提交前调用）
 * 对照旧 ExpenseCategories.vue:119-138 的 rules（code required + 编码规则、name required）
 */
export function validateExpenseCategorySubmit(params: {
  code: string
  name: string
  id?: number | string | null
  parentCode?: string
  allCategories: ExpenseCategoryItem[]
}): FieldCheckResult {
  const code = String(params.code ?? '').trim()
  if (!code) return { valid: false, message: '科目编码不能为空' }
  const name = String(params.name ?? '').trim()
  if (!name) return { valid: false, message: '科目名称不能为空' }
  return validateExpenseCategoryCode({
    code,
    id: params.id,
    parentCode: params.parentCode,
    allCategories: params.allCategories
  })
}
