/**
 * 财务管理模块——银行账户信息管理纯函数（自 financialPure.ts 拆分以严守 400 有效行红线）
 * 全部为无副作用纯函数，由 financialPure.ts 统一重导出，对外导出名与行为 100% 不变
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * LI-092：对公/对私账号区分校验、搜索页码重置与 pageNo/pageNum 双参兼容、对公 Luhn 冲突化解
 */

import type { BankAccountPageParams } from '@/api/financial'
import type { FieldCheckResult } from './financialPure'

/** 是否为数值 1（铁律④：显式拦截空串 '' 与 null/undefined，严禁裸写 Number(val)） */
function isFlagOne(value: unknown): boolean {
  return value !== '' && value != null && Number(value) === 1
}

/** 是否对公账户文案（对照旧 BankAccounts.vue:273-275） */
export function formatAccountType(value: unknown): string {
  return isFlagOne(value) ? '是' : '否'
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
  return isFlagOne(row.isRecordManually) && !isFlagOne(row.valid)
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
  if (isFlagOne(isCorporateAccount)) {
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
