/**
 * 项目财务、结算与法务台账域纯函数（任务卡 T-0033）
 * 全部为无副作用纯函数，供各页面/弹窗复用并便于单测。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/common/js/utils/util.js:143-175（formatTime / formatTimeStamp）、getNowDate/getNowYearMonth
 * - src/common/js/utils/validator.js:54,84-95,422-471,478-507（is_positive/required/max_length/validateForm）
 * - InvoicePay.vue:971-1001（发票/结算汇总，旧为带副作用 computed）
 * - MaterialPurchase.vue:726-741（物资明细金额与三类合计，旧为带副作用 computed）
 * - LegalStanding.vue:818-830（导出参数构建，LI-112② 崩溃点）、:1047-1059（结案/关联映射）
 * - Account.vue:725-774（万元五位数提示）
 */

import type {
  GoodsPurDetailRow,
  InvoiceDetailRow,
  InvoiceStatementRow,
  LegalQueryParams,
  LedgerAttachEntry,
  LedgerAttachFile
} from '@/api/project/ledgerTypes'
import type { LedgerAttachRow } from '../types'
import type {
  AccountFormModel,
  DepositFormModel,
  EquipmentRentalFormModel,
  GoodsPurFormModel,
  GoodsItemFormModel,
  InvoicePayFormModel
} from '../types'

/**
 * 日期展示支持的模式
 * T-0068 缺陷 2：法务开庭时间后端 @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss",
 * timezone = "GMT+8")（StmProjectLegal.java:81）且 LegalBaseSection.vue 日期控件
 * value-format 为 "YYYY-MM-DD HH:mm:ss"，原仅 'YYYY-MM-DD' 会截断时分秒，
 * 故增补完整时间模式。
 */
export type DatePattern = 'YYYY-MM-DD' | 'YYYY-MM' | 'YYYY-MM-DD HH:mm:ss'

/** 旧 validator.js:494 无 ruleTexts 字段时的兜底文案 */
const INVALID_TIP = '信息有误，请检查。'

/** 旧 validator.js:54 positive 正则（原样保留，含 ^ 与 $ 分局锚定的历史写法） */
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 补零 */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** 把入参安全转为 Date（无法解析返回 null） */
function toDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  if (typeof value === 'number') {
    const date = new Date(value > 1e11 ? value : value * 1000)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const text = String(value).trim()
  if (/^\d{13}$/.test(text)) return new Date(Number(text))
  if (/^\d{10}$/.test(text)) return new Date(Number(text) * 1000)
  if (!text) return null
  const date = new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 时间转毫秒时间戳（提交侧）
 * 旧 util.js:172-175 formatTimeStamp 原样语义：空值返回 ''，否则 new Date(value).getTime()
 * （注意：旧版对 'yyyy-MM-dd' 按 UTC 解析，东八区存在偏移，此处按契约零改动原样保留）
 */
export function toLegacyTimestamp(value: unknown): number | string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isFinite(time) ? time : ''
  }
  const time = new Date(String(value)).getTime()
  return Number.isFinite(time) ? time : ''
}

/**
 * 日期值安全格式化为展示字符串（展示侧）
 * 兼容 '' / null / Date / 13 位毫秒（串或数字）/ 10 位秒 / 'yyyy-MM-dd[ HH:mm:ss]' 字符串
 * T-0068 缺陷 2：新增 'YYYY-MM-DD HH:mm:ss' 分支（法务开庭时间，旧版截断为
 * 'YYYY-MM-DD' 与后端 @JsonFormat 及 el-date-picker value-format 失配）
 */
export function formatDateSafe(value: unknown, pattern: DatePattern = 'YYYY-MM-DD'): string {
  const date = toDate(value)
  if (!date) return ''
  if (pattern === 'YYYY-MM') {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
  }
  const dateText = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  if (pattern === 'YYYY-MM-DD HH:mm:ss') {
    return `${dateText} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  }
  return dateText
}

/** 把后端/本地日期值转换为 el-date-picker（value-format="YYYY-MM-DD"）可识别的输入值 */
export function toDateInputValue(value: unknown): string {
  return formatDateSafe(value, 'YYYY-MM-DD')
}

/** 当天日期输入值（旧 util.getNowDate()，本地时区 yyyy-MM-dd） */
export function todayDateInput(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/** 当前年月（旧 util.getNowYearMonth()，本地时区 yyyy-MM） */
export function currentYearMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
}

/** 旧 validator.js:474-476 isEmpty（0 与非空字符串均为非空） */
export function isEmptyValue(value: unknown): boolean {
  return value !== 0 && (value === null || value === undefined || value === '')
}

/**
 * 旧 validator.js:84-86 is_positive 原样语义：
 * positive 正则命中（历史写法实际按前缀匹配）或值松散等于 0（含空串，由 required 规则另行兜底）
 */
export function isPositiveNumber(value: unknown): boolean {
  if (value === 0) return true
  const text = value === null || value === undefined ? '' : String(value)
  return LEGACY_POSITIVE_REG.test(text) || text === '0' || (text !== '' && Number(text) === 0)
}

/**
 * 万元金额五位数提示（旧 Account.vue:725-774 watch：parseInt(value).toString().length == 5）
 * 旧 Deposit.vue:319-369 同名 watch 指向不存在的 addAccountForm 永不触发，按行为兼容不迁移
 */
export function shouldWarnAmountDigits(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  const num = parseInt(String(value), 10)
  if (Number.isNaN(num)) return false
  return String(num).length === 5
}

/**
 * 空串防御数值转换（Jackson2Object 全局 null -> "" 陷阱防御，AGENTS.md 铁律四）
 * 显式守卫 '' / null / undefined，严禁裸 Number('') === 0 把空值静默变 0，
 * 亦严禁仅用 val ?? fallback（'' 不触发 ??）；非有限数字（NaN/Infinity）按 0 兜底，
 * 防止 NaN 透传进入保存体。适用于工程款拨付、保证金万元、单价×数量小计、
 * 主表总金额、发票付款、法务涉案金额、税率等全部金额口径。
 */
export function toLedgerAmount(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 0
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

/**
 * 物资采购明细行结算金额（旧 MaterialPurchase.vue:740 原样：供货数量 × 结算单价）
 * 旧版依赖 JS 隐式转换（空值与非数字均产出 0，非数字会进一步产生 NaN 透传）；
 * 新实现经 toLedgerAmount 显式防空串并按 0 兜底，避免 NaN 进入保存体（核对表第九节 B 类候选问题）
 */
export function calcGoodsDetailAmount(supNum: unknown, price: unknown): number {
  return toLedgerAmount(supNum) * toLedgerAmount(price)
}

/** 物资采购三类合计（旧 MaterialPurchase.vue:726-741 computed dealAccount 带副作用改纯函数） */
export interface GoodsPurTotals {
  totalNum: number
  totalSupplyMoney: number
  monthSupplyMoney: number
}

export function calcGoodsPurTotals(
  rows: GoodsPurDetailRow[],
  month: string = currentYearMonth()
): GoodsPurTotals {
  const totals: GoodsPurTotals = { totalNum: 0, totalSupplyMoney: 0, monthSupplyMoney: 0 }
  if (!Array.isArray(rows)) return totals
  rows.forEach((row) => {
    totals.totalNum += toLedgerAmount(row.supNum)
    totals.totalSupplyMoney += toLedgerAmount(row.account)
    if (String(row.setPeriod ?? '') === month) {
      totals.monthSupplyMoney += toLedgerAmount(row.account)
    }
  })
  return totals
}

/** 发票台账汇总（旧 InvoicePay.vue:971-1001 四个带副作用 computed 改纯函数） */
export interface InvoiceTotals {
  invoiceAccount: number
  payMoney: number
  finalAccount: number
}

export function calcInvoiceTotals(rows: InvoiceDetailRow[]): InvoiceTotals {
  const totals: InvoiceTotals = { invoiceAccount: 0, payMoney: 0, finalAccount: 0 }
  if (!Array.isArray(rows)) return totals
  rows.forEach((row) => {
    totals.invoiceAccount += toLedgerAmount(row.currInvoiceAccount)
    totals.payMoney += toLedgerAmount(row.monPayMoney)
    totals.finalAccount += toLedgerAmount(row.finalAccount)
  })
  return totals
}

/** 结算单数量合计（旧 InvoicePay.vue:987-993 dealFinalnum） */
export function calcStatementNumTotal(rows: InvoiceStatementRow[]): number {
  if (!Array.isArray(rows)) return 0
  return rows.reduce((total, row) => total + toLedgerAmount(row.num), 0)
}

/* ------------------------------------------------------------------ */
/* 表单必填校验（旧 validator rules 逐字段复刻，返回首个错误文案，'' 为通过） */
/* ------------------------------------------------------------------ */

/** 保证金表单校验（旧 Deposit.vue:239-290 的 rules/ruleTexts） */
export function validateDepositForm(form: DepositFormModel): string {
  if (isEmptyValue(form.projectName)) return '请选择项目'
  if (isEmptyValue(form.depositType)) return INVALID_TIP
  const amountFields: Array<[string, string]> = [
    ['subOwnerDeposit', '提交业主保证金必须为有效的数字'],
    ['returnOwnerDeposit', '业主归还保证金必须为有效的数字'],
    ['approvalAmount', '公司审批支付金额必须为有效的数字'],
    ['guaranteeAmount', '提供保涵金额必须为有效的数字'],
    ['collectDeposit', '收取保证金必须为有效的数字'],
    ['returnBankAmount', '保函归还银行退回金额必须为有效的数字']
  ]
  for (const [key, message] of amountFields) {
    const value = form[key as keyof DepositFormModel]
    if (isEmptyValue(value) || !isPositiveNumber(value)) return message
  }
  return ''
}

/** 资金台账表单校验（旧 Account.vue:576-684 的 rules/ruleTexts；currOwnerPay/otherFee 无 rules） */
export function validateAccountForm(form: AccountFormModel): string {
  if (isEmptyValue(form.projectName)) return '请选择项目'
  const amountFields: Array<[string, string]> = [
    ['currOwnerMeasure', '业主本次计量必须为有效的数字'],
    ['totalOwnerMeasure', '业主累计计量必须为有效的数字'],
    ['totalOwnerPay', '业主累计支付必须为有效的数字'],
    ['receivableManageFee', '应收管理费必须为有效的数字'],
    ['finalManageFee', '累计实收管理费必须为有效的数字'],
    ['totalManageFee', '累计实收管理费必须为有效的数字'],
    ['parentFee', '收取母体资质费必须为有效的数字'],
    ['collectPayroll', '收取派驻人工资必须为有效的数字'],
    ['externalFee', '收取外经证费用必须为有效的数字']
  ]
  for (const [key, message] of amountFields) {
    const value = form[key as keyof AccountFormModel]
    if (!isEmptyValue(value) && !isPositiveNumber(value)) return message
  }
  return ''
}

/** 发票台账主单校验（旧 InvoicePay.vue:780-813：projectName/taxShopName required；invoiceNo 无 rules） */
export function validateInvoicePayForm(form: InvoicePayFormModel): string {
  if (isEmptyValue(form.projectName)) return '请选择项目'
  if (isEmptyValue(form.taxShopName)) return '请填写应税服务（商品）名称'
  return ''
}

/** 设备租赁主单校验（旧 EquipmentRental.vue:561-567：projectName required） */
export function validateEquipmentForm(form: EquipmentRentalFormModel): string {
  if (isEmptyValue(form.projectName)) return '请选择项目'
  return ''
}

/** 物资采购主单校验（旧 MaterialPurchase.vue:522-528：projectName required） */
export function validateGoodsPurForm(form: GoodsPurFormModel): string {
  if (isEmptyValue(form.projectName)) return '请选择项目'
  return ''
}

/** 物资采购明细行校验（旧 MaterialPurchase.vue:607-620：物品名称 required|max_length(30)、结算周期 required） */
export function validateGoodsItemForm(form: GoodsItemFormModel): string {
  if (isEmptyValue(form.goodsName) || String(form.goodsName).length > 30) return '物品名称不能为空'
  if (isEmptyValue(form.setPeriod)) return '结算周期不能为空'
  return ''
}

/* ------------------------------------------------------------------ */
/* 法务台账                                                            */
/* ------------------------------------------------------------------ */

/**
 * 构建法务台账导出查询参数（LI-112② 修复）
 * 旧 LegalStanding.vue:818-830 buildQueryParams 读取不存在的 this.paramData.startTime/endTime
 * （组件 data 实为 accountParam）导致 TypeError；新实现只读传入的查询对象并格式化起止日期。
 * 参数与返回值收敛为 LegalQueryParams 精确类型（清除弱类型字典伪类型）。
 */
export function buildLegalExportParams(param: LegalQueryParams): LegalQueryParams {
  const result: LegalQueryParams = { ...param }
  if (result.startTime) {
    result.startTime = formatDateSafe(result.startTime, 'YYYY-MM-DD')
  }
  if (result.endTime) {
    result.endTime = formatDateSafe(result.endTime, 'YYYY-MM-DD')
  }
  return result
}

/**
 * 法务结案列双键名兼容读取（LI-116：后端/旧前端键名不一致）
 * 后端列表/导出键名为 caseIdCloseName（LegalProjectDto:16 / LegalData:54），
 * 旧前端表单显示键名为 caseIsCloseName（LegalStanding.vue:687）；
 * T-0068 缺陷 4：原裸 `??` 在 caseIsCloseName 为 ""（Jackson2Object 全局
 * null -> ""）时不回退 caseIdCloseName，改为显式 `!== '' && != null` 非空守卫
 * （与 ledgerFormPure.firstNonEmptyText 同口径），避免列恒空。
 */
export function pickLegalCaseCloseName(row: {
  caseIsCloseName?: string
  caseIdCloseName?: string
}): string {
  const primary = row.caseIsCloseName
  if (primary !== '' && primary != null) return primary
  const fallback = row.caseIdCloseName
  if (fallback !== '' && fallback != null) return fallback
  return ''
}

/** 案件结案情况标签（旧 LegalStanding.vue:1049-1059） */
export function legalCaseCloseLabel(value: unknown): string {
  switch (String(value ?? '')) {
    case '1':
      return '已结案'
    case '2':
      return '未结案'
    default:
      return '请选择'
  }
}

/** 是否与项目关联标签（旧 LegalStanding.vue:1047） */
export function legalIsProjectLabel(value: unknown): string {
  return String(value) === '1' ? '是' : '否'
}

/* ------------------------------------------------------------------ */
/* 附件归一化（兼容 FileInfo[] 与 [{ attInfo, seqId }] 两种响应结构）      */
/* ------------------------------------------------------------------ */

/** 把两种附件响应结构统一为 { fileId, fileName, filePath?, seqId? } 行 */
export function normalizeLedgerAttachRows(
  items: Array<LedgerAttachFile | LedgerAttachEntry> | null | undefined
): LedgerAttachRow[] {
  if (!Array.isArray(items)) return []
  return items.map((item) => {
    const entry = item as LedgerAttachEntry
    if (entry && typeof entry === 'object' && entry.attInfo) {
      return {
        ...entry.attInfo,
        fileId: entry.attInfo.fileId ?? '',
        fileName: entry.attInfo.fileName ?? '',
        seqId: entry.seqId
      }
    }
    const file = item as LedgerAttachFile
    return {
      ...file,
      fileId: file.fileId ?? '',
      fileName: file.fileName ?? ''
    }
  })
}
