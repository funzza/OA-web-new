/**
 * 证件费用纯函数（任务卡 T-0028：/licencemanage/expense、account、bill）
 * 自 licencePure.ts 拆出（D18 单文件 400 行门禁）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/licenceManage/Expense.vue:77-82（paramData）、:196-214（onEditOk）
 * - src/views/licenceManage/Account.vue:260-270（paramData）、:400-408（行预处理）、
 *   :413-443（search 筛选）、:468-517（onEdit/onEditOk）、:519-581（checkForm/formatStandard）、
 *   :587-591（toPercent）、:601-607（launchProcess）
 * - src/views/licenceManage/Bill.vue:84-91（paramData）、:223-230（launchProcess）
 */

import type {
  LicenceAccountEditModel,
  LicenceAccountQueryModel,
  LicenceBillQueryModel,
  LicenceExpenseQueryModel
} from '../types'

export interface LicenceFormCheckResult {
  valid: boolean
  message: string
}

/* ------------------------------------------------------------------ */
/* 一、证件费用登记（/licencemanage/expense）                           */
/* ------------------------------------------------------------------ */

/** 费用登记查询默认参数（旧 Expense.vue:77-82 paramData，entId 旧版硬编码 '1' 原样保留） */
export function createLicenceExpenseQuery(): LicenceExpenseQueryModel {
  return { pageNo: 1, pageSize: 10, entId: '1', cateName: '' }
}

/** 组装费用登记保存载荷（旧 Expense.vue:203-207：年金额与折价比例写回整行） */
export function buildCateCostSavePayload(
  row: Record<string, unknown>,
  price: number | string,
  discount: number | string
): Record<string, unknown> {
  return { ...row, price, discount }
}

/* ------------------------------------------------------------------ */
/* 二、证件费用台账（/licencemanage/account）                           */
/* ------------------------------------------------------------------ */

/** 费用台账查询默认参数（旧 Account.vue:260-270 paramData） */
export function createLicenceAccountQuery(): LicenceAccountQueryModel {
  return {
    pageNo: 1,
    pageSize: 10,
    ownerName: '',
    cateName: '',
    payMode: '',
    isStaff: '',
    isFree: '',
    isCompany: '',
    addItems: ''
  }
}

/** 小数转百分数（旧 Account.vue:587-591 toPercent：保留 1 位小数） */
export function toPercent(value: number | string): string {
  return `${(Number(value) * 100).toFixed(1)}%`
}

/** 百分数字符串转小数（旧 Account.vue:568-581 formatStandard：含 % 则除以 100） */
export function parseStandardValue(value: number | string): number {
  const text = String(value)
  if (text.indexOf('%') !== -1) {
    return parseFloat(text.replace('%', '')) / 100
  }
  return parseFloat(text)
}

/**
 * 公司标准/增项标准校验（旧 Account.vue:519-566 checkForm 原样移植）
 * 规则：浮点数或百分数；还原为小数后范围 0~1；还原后小数位不超过 4 位
 * （旧 :537-538 先 formatStandard 还原为小数，:541-559 再对还原值校验范围与精度）
 */
export function validateStandardValue(
  value: number | string,
  label: string
): LicenceFormCheckResult {
  const regPoint = /^\d+(\.\d+)?$/
  const regPercent = /^\d+(\.\d+)?%$/
  const text = String(value)
  if (!regPoint.test(text) && !regPercent.test(text)) {
    return { valid: false, message: `${label}只能为浮点数或百分数 ！` }
  }
  const standard = parseStandardValue(value)
  if (standard < 0 || standard > 1) {
    return { valid: false, message: `${label}范围：0 ~ 1 ！` }
  }
  // 旧 :551-558：对还原后的小数做精度校验（String(standard) 小数点后位数 > 4 即拦截）
  const standardText = String(standard)
  if (standardText.length - (standardText.indexOf('.') + 1) > 4) {
    return { valid: false, message: `${label}数值精度为4位小数` }
  }
  return { valid: true, message: '' }
}

/** 台账行展示预处理（旧 Account.vue:400-408：标准列转百分数、实际金额空则取参考金额） */
export function normalizeAccountRow(row: Record<string, unknown>): Record<string, unknown> {
  const next = { ...row }
  if (next.companyStandard !== undefined && next.companyStandard !== null) {
    next.companyStandard = toPercent(next.companyStandard as number)
  }
  if (next.addItemsStandard !== undefined && next.addItemsStandard !== null) {
    next.addItemsStandard = toPercent(next.addItemsStandard as number)
  }
  if (next.realAmount === '' || next.realAmount === null || next.realAmount === undefined) {
    next.realAmount = next.amount
  }
  return next
}

/**
 * 台账保存载荷（旧 Account.vue:484-517 onEditOk：编辑值写回整行，不计费时金额清零）
 * 公司标准/增项标准先经 formatStandard 还原为小数再提交（旧 :537-538,561-562：
 * 后端 LicenceAccountDto 两字段为 BigDecimal，不接受带 % 的字符串）
 */
export function buildAccountSavePayload(
  row: Record<string, unknown>,
  edit: LicenceAccountEditModel
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ...row,
    isStaff: edit.isStaff,
    isFree: edit.isFree,
    payMode: edit.payMode,
    isCompany: edit.isCompany,
    companyStandard: parseStandardValue(edit.companyStandard),
    addItems: edit.addItems,
    addItemsStandard: parseStandardValue(edit.addItemsStandard),
    realAmount: edit.realAmount,
    payRemark: edit.payRemark
  }
  if (payload.isFree == 1) {
    payload.amount = 0
    payload.realAmount = 0
  }
  return payload
}

/** 编辑弹窗回填（旧 Account.vue:468-482 onEdit） */
export function fillAccountEditModel(row: Record<string, unknown>): LicenceAccountEditModel {
  return {
    isStaff: row.isStaff as number | string,
    isFree: row.isFree as number | string,
    payMode: row.payMode as number | string,
    isCompany: row.isCompany as number | string,
    companyStandard: String(row.companyStandard ?? ''),
    addItems: row.addItems as number | string,
    addItemsStandard: String(row.addItemsStandard ?? ''),
    realAmount: row.realAmount as number | string,
    payRemark: (row.payRemark as string) ?? ''
  }
}

/** 是否可发起流程审批（旧 Account.vue:108：不计费禁用） */
export function canLaunchAccountFlow(row: Record<string, unknown>): boolean {
  return row.isFree !== 1 && String(row.isFree) !== '1'
}

/** 组装台账查询参数（旧 Account.vue:413-443 search：下拉为空串时不带条件） */
export function buildAccountQuery(
  query: LicenceAccountQueryModel,
  filters: {
    payMode?: number | string | null
    isStaff?: number | string | null
    isFree?: number | string | null
    isCompany?: number | string | null
    addItems?: number | string | null
  }
): Record<string, unknown> {
  const resolve = (value: number | string | null | undefined) =>
    value == null || value === '' ? '' : value
  return {
    ...query,
    payMode: resolve(filters.payMode),
    isStaff: resolve(filters.isStaff),
    isFree: resolve(filters.isFree),
    isCompany: resolve(filters.isCompany),
    addItems: resolve(filters.addItems)
  }
}

/** 台账「发起流程审批」跳转地址（旧 Account.vue:601-607） */
export function buildAccountFlowUrl(licenceId: number | string): string {
  return `/flow/ConstructorLicenceExpense?licenceId=${licenceId}`
}

/* ------------------------------------------------------------------ */
/* 三、证件费用账单（/licencemanage/bill）                              */
/* ------------------------------------------------------------------ */

/** 费用账单查询默认参数（旧 Bill.vue:84-91 paramData） */
export function createLicenceBillQuery(): LicenceBillQueryModel {
  return { pageNo: 1, pageSize: 10, orgName: '', ownerName: '', idCard: '', payMode: 0 }
}

/** 账单「发起流程审批」跳转地址（旧 Bill.vue:223-230） */
export function buildBillFlowUrl(idCard: number | string): string {
  return `/flow/ConstructorLicenceExpense?idCard=${idCard}`
}
