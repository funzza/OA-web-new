/**
 * 公章 / 项目章 / 合同用章备案三流程共享分支定义、提交校验与交互提示纯函数
 */

import type { AdminSealLicenceValidationResult, PccRecordFormData, SealUseFormData } from '../types'

/** 三类分支 wfId 常量（旧模板以 $route.query.wfId 数字比较） */
export const SEAL_USE_WF_BRANCH_IDS = {
  cooperativeProject: 1350333969973248,
  selfSupportingProject: 1350333969989632,
  contractSeal: 1495344283353088
} as const

/** wfId 解析出的流程分支（general 为兜底的普通公章使用） */
export type SealUseWfBranch =
  'cooperativeProject' | 'selfSupportingProject' | 'contractSeal' | 'general'

/** 依据 wfId 解析分支（数字比较，兼容路由字符串入参） */
export function resolveSealUseWfBranch(wfId: unknown): SealUseWfBranch {
  const id = Number(wfId)
  if (id === SEAL_USE_WF_BRANCH_IDS.cooperativeProject) return 'cooperativeProject'
  if (id === SEAL_USE_WF_BRANCH_IDS.selfSupportingProject) return 'selfSupportingProject'
  if (id === SEAL_USE_WF_BRANCH_IDS.contractSeal) return 'contractSeal'
  return 'general'
}

/** 是否项目类分支（合作 / 自营）：控制关联项目区渲染与 isProject 置位 */
export function isProjectSealBranch(branch: SealUseWfBranch): boolean {
  return branch === 'cooperativeProject' || branch === 'selfSupportingProject'
}

/** 正数校验正则（保持既有后端/前端校验口径） */
const LEGACY_POSITIVE_REGEX = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 严格不 trim 判空（对齐旧 validator.js 语义：仅 null/undefined/'' 视为空，0 与纯空格串非空） */
function isLegacyEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/** 正数或 0 校验：正则通过，或非空且数值为 0 */
function isLegacyPositiveValue(value: unknown): boolean {
  if (LEGACY_POSITIVE_REGEX.test(String(value))) return true
  return !isLegacyEmptyValue(value) && Number(value) === 0
}

/** 字段规则声明 */
interface LegacyFieldRule<K extends string = string> {
  key: K
  rules: string
  ruleTexts?: string
}

/** 解析带参数规则，如 max_length(30) → ['max_length', '30'] */
function parseRuleToken(rule: string): [string, string | null] {
  const matched = /^(.+?)\((.+)\)$/.exec(rule)
  return matched ? [matched[1], matched[2]] : [rule, null]
}

/** 单规则求值 */
function applyLegacyRule(method: string, param: string | null, value: unknown): boolean {
  switch (method) {
    case 'required':
      return !isLegacyEmptyValue(value)
    case 'is_positive':
      return isLegacyPositiveValue(value)
    case 'max_length':
      return String(value).length <= Number(param)
    default:
      return true
  }
}

/**
 * 按字段顺序执行规则校验，返回首个失败文案
 * 无 ruleTexts 的字段（isProject / bidId）沿用兜底文案「信息有误，请检查。」
 */
function runLegacyFieldRules<T extends object>(
  rules: Array<LegacyFieldRule<keyof T & string>>,
  model: T
): AdminSealLicenceValidationResult {
  for (const rule of rules) {
    const value = model[rule.key]
    const tokens = rule.rules.split('|')
    const texts = (rule.ruleTexts || '').split('|')
    for (let index = 0; index < tokens.length; index += 1) {
      const [method, param] = parseRuleToken(tokens[index])
      if (!applyLegacyRule(method, param, value)) {
        return { valid: false, message: texts[index] || '信息有误，请检查。' }
      }
    }
  }
  return { valid: true }
}

/** 公章使用申请 rules 校验：wfTitle/useDesc 必填；合作/自营分支 bidId 动态必填 */
export function validateUseCachetFormRules(
  form: SealUseFormData,
  branch: SealUseWfBranch
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof SealUseFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'useDesc', rules: 'required', ruleTexts: '用途说明不能为空' }
  ]
  if (isProjectSealBranch(branch)) {
    rules.push({ key: 'bidId', rules: 'required' })
  }
  return runLegacyFieldRules(rules, form)
}

/** 项目章使用申请 rules 校验：wfTitle/useDesc/isProject 必填；isProject==1 时 bidId 动态必填 */
export function validateProjectSealUseFormRules(
  form: SealUseFormData
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof SealUseFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'useDesc', rules: 'required', ruleTexts: '用途说明不能为空' },
    { key: 'isProject', rules: 'required' }
  ]
  if (String(form.isProject) === '1') {
    rules.push({ key: 'bidId', rules: 'required' })
  }
  return runLegacyFieldRules(rules, form)
}

/** 合同用章备案 rules 校验 */
export function validateContractCachetFormRules(
  form: PccRecordFormData
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof PccRecordFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'isProject', rules: 'required' },
    { key: 'projectPrice', rules: 'is_positive', ruleTexts: '合同价格必须为有效数字' },
    { key: 'contractor', rules: 'required', ruleTexts: '项目承包人不能为空' },
    { key: 'signatory', rules: 'required', ruleTexts: '合同签约人不能为空' }
  ]
  return runLegacyFieldRules(rules, form)
}

/** 公章名称多选非空校验 */
export function validateSealDescsNonEmpty(sealDescs: unknown): AdminSealLicenceValidationResult {
  const list = Array.isArray(sealDescs) ? sealDescs : []
  return list.length > 0 ? { valid: true } : { valid: false, message: '请选择公章名称！' }
}

/** 公章使用提交校验（顺序：合作/自营分支项目必选 → 公章名称非空 → rules 校验） */
export function validateUseCachetForSubmit(
  form: SealUseFormData,
  branch: SealUseWfBranch
): AdminSealLicenceValidationResult {
  if (isProjectSealBranch(branch) && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  const sealDescsRes = validateSealDescsNonEmpty(form.sealDescs)
  if (!sealDescsRes.valid) return sealDescsRes
  return validateUseCachetFormRules(form, branch)
}

/** 项目章使用提交校验（顺序：isProject==1 项目必选 → 公章名称非空 → rules 校验） */
export function validateProjectSealUseForSubmit(
  form: SealUseFormData
): AdminSealLicenceValidationResult {
  if (String(form.isProject) === '1' && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  const sealDescsRes = validateSealDescsNonEmpty(form.sealDescs)
  if (!sealDescsRes.valid) return sealDescsRes
  return validateProjectSealUseFormRules(form)
}

/** 合同用章备案提交校验（顺序：先 rules 校验，再 isProject==1 项目必选） */
export function validateContractCachetForSubmit(
  form: PccRecordFormData
): AdminSealLicenceValidationResult {
  const rulesRes = validateContractCachetFormRules(form)
  if (!rulesRes.valid) return rulesRes
  if (String(form.isProject) === '1' && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  return { valid: true }
}

/** 是否弹「金额单位为万元」一次性提示（非空 && >= 10000 && 编辑态） */
export function shouldShowProjectPriceTip(projectPrice: unknown, isFormEdit: boolean): boolean {
  if (!isFormEdit) return false
  if (isLegacyEmptyValue(projectPrice)) return false
  const num = Number(projectPrice)
  return Number.isFinite(num) && num >= 10000
}
