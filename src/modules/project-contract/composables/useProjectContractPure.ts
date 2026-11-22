/**
 * 项目合同台账纯函数（任务卡 T-0034）
 * 旧前端对照（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - Contract.vue:548-628（V1 表单必填）、:965-1015（保存）
 * - ContractTest.vue:1146-1342（V2 表单必填）、:1415-1430（大类→类别字典联动）、:1880-1921（大类汇总）
 * - TicketDetail.vue:396-444（付款表单必填）
 * - InvoiceDetail.vue:417-466（开票表单必填）
 * - InvoiceDetail.vue:532-536、TicketDetail.vue:541-545（固定返回 /project/contract）
 * - ContractArchive.vue:137-149（分页）
 * 说明：纯函数不依赖 Vue/DOM，可直接单测；日期与金额语义对齐旧 util.js:172-175、validator.js:54,84-86。
 */

import type { ContractSummaryItem } from '@/api/project/contract'

/**
 * 字典项最小结构（旧 getDictValByKeyCode 返回值）
 * 字段与 @/api/sys/dict 的 DictValueItem 对齐（keyValue/valueName），
 * 采用类型别名以保持 useDict 返回数组的可赋值性（T-0068 移除索引签名）
 */
export type DictOptionItem = {
  keyValue?: string | number
  valueName?: string
}

/** 表单校验结果 */
export interface FormValidationResult {
  valid: boolean
  message: string
  field?: string
}

/** 合同大类与子类别字典集合（旧 ContractTest.vue:1806-1824 的四个字典） */
export interface ContractCategoryDicts {
  humanContract?: DictOptionItem[]
  materialContract?: DictOptionItem[]
  mechanicalContract?: DictOptionItem[]
  otherContract?: DictOptionItem[]
}

/** 大类 → 字典 key 映射（旧 ContractTest.vue:1415-1429） */
const BIG_CATEGORY_DICT_KEY: Record<string, keyof ContractCategoryDicts> = {
  '1': 'humanContract',
  '2': 'materialContract',
  '3': 'mechanicalContract',
  '4': 'otherContract'
}

/** 合同大类名称（旧 ContractTest.vue:1923-1932） */
export function getContractBigCategoryName(value: unknown): string {
  const map: Record<string, string> = { '1': '工费', '2': '材料费', '3': '机械费', '4': '其他费' }
  return map[String(value ?? '')] ?? ''
}

/** 合同执行状态名称（旧 ContractTest.vue:1952-1961） */
export function getContractStateName(value: unknown): string {
  const map: Record<string, string> = {
    '1': '履行中',
    '2': '已解除',
    '3': '已终止',
    '4': '履行完毕'
  }
  return map[String(value ?? '')] ?? ''
}

/** 数量是否以实际结算为准（旧 ContractTest.vue:1946-1951） */
export function getNumTentativeName(value: unknown): string {
  const map: Record<string, string> = { '1': '是', '2': '否' }
  return map[String(value ?? '')] ?? ''
}

/** 日期格式化为 yyyy-MM-dd（旧 util.format/formatTime 语义） */
export function formatDateYmd(value: Date | string | number | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 时间转毫秒时间戳（旧 util.js:172-175 formatTimeStamp，空值返回空串） */
export function toTimestamp(value: Date | string | number | null | undefined): number | string {
  if (!value) return ''
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? '' : timestamp
}

/** 金额正数校验（旧 validator.js:54,84-86 is_positive 语义：大于等于 0；空值按旧松散比较同样通过） */
export function isPositiveAmount(value: number | string | null | undefined): boolean {
  if (value === '' || value === null || value === undefined) return true
  const text = String(value).trim()
  if (!/^\d+(?:\.\d+)?$/.test(text)) return false
  return Number(text) >= 0
}

/** 页码跳转合法性（旧各页面 isGoOk） */
export function isPageJumpOk(toPage: unknown, pages: unknown): boolean {
  const page = Number(toPage)
  const total = Number(pages)
  return Number.isFinite(page) && Number.isFinite(total) && page >= 1 && page <= total
}

/**
 * 查询参数清洗：仅剔除 undefined/null/''，保留 0 与 false（归档 state=0 必须保留）
 * T-0068 泛型升级：入参约束由字符串索引签名放宽为 object，返回收敛为 Partial<T>，
 * 使移除索引签名后的具名 interface 同样满足约束并获得精确推导。
 */
export function cleanQueryParams<T extends object>(params: T): Partial<T> {
  const result: Partial<T> = {}
  const keys = Object.keys(params) as Array<keyof T & keyof typeof params>
  keys.forEach((key) => {
    const value: unknown = params[key]
    if (value === undefined || value === null || value === '') return
    result[key] = value as T[keyof T]
  })
  return result
}

/**
 * 数值转换（Jackson2Object null -> "" 陷阱防御：空串/空值/非法值一律回 0）
 * 严禁在金额、税率、单价×数量小计处裸写 Number(val)：Number('') === 0 会把空值静默变 0。
 */
export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 0
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

/** 分页总页数收敛（空串/空值/0 页按 1 页处理，替代旧代码 Number(x ?? 1) 在 '' 上失效的缺陷） */
export function toPageCount(value: unknown): number {
  const pages = toNumber(value)
  return pages > 0 ? pages : 1
}

/** 保留两位小数（金额展示与计算统一口径） */
export function roundAmount(value: number): number {
  return Math.round(value * 100) / 100
}

/** 合同结算比例 = 结算价 / 合同价 × 100%，分母为 0 或缺失返回 '—' */
export function calcSettlementRatio(contractPrice: unknown, settlePrice: unknown): string {
  const price = toNumber(contractPrice)
  if (price <= 0) return '—'
  const ratio = (toNumber(settlePrice) / price) * 100
  return `${ratio.toFixed(2)}%`
}

/** 未开票金额 = 合同金额 - 已开票金额（不小于 0 时不截断，允许负值提示超开） */
export function calcUninvoicedAmount(contractPrice: unknown, invoiceAmount: unknown): number {
  return roundAmount(toNumber(contractPrice) - toNumber(invoiceAmount))
}

/** 未收款余额 = 合同金额 - 已付款金额 */
export function calcUnpaidAmount(contractPrice: unknown, payAmount: unknown): number {
  return roundAmount(toNumber(contractPrice) - toNumber(payAmount))
}

/** 合同大类汇总（旧 ContractTest.vue:1880-1921；兼容后端 bigInvocie 拼写） */
export interface BigCategorySummaryItem {
  bigType: string
  count: number
  price: number
  invoice: number
  account: number
}

export function summarizeContractByBigCategory(
  items: ContractSummaryItem[] | null | undefined
): Record<string, BigCategorySummaryItem> {
  const result: Record<string, BigCategorySummaryItem> = {
    '1': { bigType: '1', count: 0, price: 0, invoice: 0, account: 0 },
    '2': { bigType: '2', count: 0, price: 0, invoice: 0, account: 0 },
    '3': { bigType: '3', count: 0, price: 0, invoice: 0, account: 0 },
    '4': { bigType: '4', count: 0, price: 0, invoice: 0, account: 0 }
  }
  ;(Array.isArray(items) ? items : []).forEach((item) => {
    const key = String(item.bigType ?? '')
    if (!result[key]) {
      result[key] = { bigType: key, count: 0, price: 0, invoice: 0, account: 0 }
    }
    result[key].count += toNumber(item.bigCount)
    result[key].price += toNumber(item.bigPrice)
    // 后端 Jackson2Object 全局 null -> ""：SumContractData.bigInvocie 为 BigDecimal，
    // NULL 会被序列化为空串，裸用 ?? 不会回退备选键，必须显式判空串与空值
    const invoiceValue =
      item.bigInvocie !== '' && item.bigInvocie != null ? item.bigInvocie : item.bigInvoice
    result[key].invoice += toNumber(invoiceValue)
    result[key].account += toNumber(item.bigAccount)
  })
  return result
}

/** 列表金额字段求和（合同价/开票金额/付款金额等；T-0068 泛型升级为 object 约束） */
export function sumAmounts<T extends object>(list: T[], key: keyof T): number {
  return roundAmount(list.reduce((sum, item) => sum + toNumber(item[key]), 0))
}

/** 大类 → 子类别下拉选项（旧 ContractTest.vue:1415-1429、1806-1824） */
export function resolveContractCategoryOptions(
  bigCategory: unknown,
  dicts: ContractCategoryDicts
): Array<{ label: string; value: string }> {
  const dictKey = BIG_CATEGORY_DICT_KEY[String(bigCategory ?? '')]
  if (!dictKey) return []
  return (Array.isArray(dicts[dictKey]) ? dicts[dictKey] : []).map((item) => ({
    label: String(item.valueName ?? ''),
    value: String(item.keyValue ?? '')
  }))
}

/** 合同分类树：大类 → 子类别（任务卡 §3.3“合同分类树构建”） */
export interface ContractCategoryTreeNode {
  key: string
  label: string
  children: Array<{ label: string; value: string }>
}

export function buildContractCategoryTree(
  dicts: ContractCategoryDicts
): ContractCategoryTreeNode[] {
  return ['1', '2', '3', '4'].map((key) => ({
    key,
    label: getContractBigCategoryName(key),
    children: resolveContractCategoryOptions(key, dicts)
  }))
}

/** V1 合同台账表单必填校验（旧 Contract.vue:563-616：合同名称/合同编号/签约人/结算方式） */
export function validateConbookForm(form: {
  contractName?: unknown
  contractNo?: unknown
  contractor?: unknown
  payment?: unknown
}): FormValidationResult {
  if (!String(form.contractName ?? '').trim())
    return { valid: false, message: '请输入合同名称', field: 'contractName' }
  if (!String(form.contractNo ?? '').trim())
    return { valid: false, message: '请输入合同编号', field: 'contractNo' }
  if (!String(form.contractor ?? '').trim())
    return { valid: false, message: '请输入签约人及联系方式', field: 'contractor' }
  if (!String(form.payment ?? '').trim())
    return { valid: false, message: '请输入结算方式', field: 'payment' }
  return { valid: true, message: '' }
}

/** V2 合同台账表单必填校验（旧 ContractTest.vue:1153-1222：项目/合同名称/合同编号） */
export function validateContractForm(form: {
  projectId?: unknown
  projectName?: unknown
  contractName?: unknown
  contractNo?: unknown
}): FormValidationResult {
  if (!String(form.projectId ?? '').trim() && !String(form.projectName ?? '').trim())
    return { valid: false, message: '请选择项目', field: 'projectName' }
  if (!String(form.contractName ?? '').trim())
    return { valid: false, message: '请输入合同名称', field: 'contractName' }
  if (!String(form.contractNo ?? '').trim())
    return { valid: false, message: '请输入合同编号', field: 'contractNo' }
  return { valid: true, message: '' }
}

/** 付款信息表单校验（旧 TicketDetail.vue:407-443） */
export function validateTakeForm(form: {
  payAccount?: unknown
  payAmount?: unknown
  payPeople?: unknown
  payee?: unknown
}): FormValidationResult {
  if (!String(form.payAccount ?? '').trim())
    return { valid: false, message: '请输入付款账号', field: 'payAccount' }
  if (!String(form.payPeople ?? '').trim())
    return { valid: false, message: '请输入转款人', field: 'payPeople' }
  if (!String(form.payee ?? '').trim())
    return { valid: false, message: '请输入收款单位', field: 'payee' }
  if (!isPositiveAmount(form.payAmount as number | string))
    return { valid: false, message: '请输入付款金额', field: 'payAmount' }
  return { valid: true, message: '' }
}

/** 开票信息表单校验（旧 InvoiceDetail.vue:425-460） */
export function validateInvoiceForm(form: {
  goodsDesc?: unknown
  invoiceCode?: unknown
  invoiceCate?: unknown
  invoiceAmount?: unknown
  invoiceUnit?: unknown
}): FormValidationResult {
  if (!String(form.goodsDesc ?? '').trim())
    return { valid: false, message: '请输入货物名称', field: 'goodsDesc' }
  if (!String(form.invoiceCode ?? '').trim())
    return { valid: false, message: '请输入发票代码', field: 'invoiceCode' }
  if (!String(form.invoiceCate ?? '').trim())
    return { valid: false, message: '请选择发票种类', field: 'invoiceCate' }
  if (!isPositiveAmount(form.invoiceAmount as number | string))
    return { valid: false, message: '请输入开票金额', field: 'invoiceAmount' }
  if (!String(form.invoiceUnit ?? '').trim())
    return { valid: false, message: '请输入开票单位', field: 'invoiceUnit' }
  return { valid: true, message: '' }
}

/** 允许的合同台账来源路由（LI-113 ②） */
const ALLOWED_CONTRACT_SOURCES = ['/project/contract', '/project/contractTest']

/** 返回合同台账时需保留的合同上下文查询键（LI-113 ②，顺序即旧页面透传顺序） */
const CONTRACT_CONTEXT_KEYS: Array<keyof ContractContextQuery> = [
  'conbookId',
  'projectId',
  'projectName',
  'contractPrice'
]

/** 合同上下文查询参数（值取自 route.query，形态为 unknown，由本函数统一判空收敛） */
export interface ContractContextQuery {
  conbookId?: unknown
  projectId?: unknown
  projectName?: unknown
  contractPrice?: unknown
}

/** 从路径/完整 URL 中提取 pathname（兼容 hash 路由写法） */
function extractPath(raw: unknown): string {
  if (!raw) return ''
  const text = String(raw)
  const hashIndex = text.indexOf('#')
  const withoutHash = hashIndex >= 0 ? text.slice(hashIndex + 1) : text
  const queryIndex = withoutHash.indexOf('?')
  return (queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash).trim()
}

/**
 * 开票/收款详情返回合同台账路径解析（LI-113 ②）
 * 优先 route.query.from（/project/contractTest 或 /project/contract），
 * 其次路由历史 back，兜底 /project/contract；保留合同上下文查询参数。
 */
export function resolveBackToContractRoute(
  from: unknown,
  currentQuery: ContractContextQuery = {},
  historyBack?: unknown
): { path: string; query: Record<string, string> } {
  const fromPath = extractPath(from)
  const backPath = extractPath(historyBack)
  let path = '/project/contract'
  if (ALLOWED_CONTRACT_SOURCES.includes(fromPath)) {
    path = fromPath
  } else if (ALLOWED_CONTRACT_SOURCES.includes(backPath)) {
    path = backPath
  }
  const query: Record<string, string> = {}
  CONTRACT_CONTEXT_KEYS.forEach((key) => {
    const value = currentQuery[key]
    if (value !== undefined && value !== null && value !== '') {
      query[key] = String(value)
    }
  })
  return { path, query }
}
