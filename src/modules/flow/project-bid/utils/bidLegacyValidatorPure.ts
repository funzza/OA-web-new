/**
 * 投标立项、中标结果与检测采购共享底层校验引擎（叶子模块，无内部反向依赖）
 */

const LEGACY_URL_REG = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?/
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/
const LEGACY_RULE_PARAM_REG = /^(.+?)\((.+)\)$/

export interface FieldRuleSpec {
  key: string
  rules: string
  ruleTexts: string
}

export interface LegacyValidationResult {
  valid: boolean
  message: string
}

export function toIdStr(value: unknown): string {
  return value === null || value === undefined || value === '' ? '' : String(value)
}

function legacyIsPositive(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  return LEGACY_POSITIVE_REG.test(String(value)) || value == 0
}

/** 按字段规则表达式执行单字段校验 */
export function validateLegacyField(
  value: unknown,
  rules: string,
  ruleTexts: string
): string | null {
  if (!rules) return null
  const ruleList = rules.split('|')
  const textList = ruleTexts.split('|')
  for (let i = 0; i < ruleList.length; i += 1) {
    const matched = LEGACY_RULE_PARAM_REG.exec(ruleList[i])
    const name = matched ? matched[1] : ruleList[i]
    const param = matched ? matched[2] : null
    let passed = true
    if (name === 'required') {
      passed = value !== null && value !== undefined && value !== ''
    } else if (name === 'is_positive') {
      passed = legacyIsPositive(value)
    } else if (name === 'is_url') {
      passed = LEGACY_URL_REG.test(String(value ?? ''))
    } else if (name === 'max_length') {
      passed =
        param !== null &&
        /^[0-9]+$/.test(param) &&
        String(value ?? '').length <= parseInt(param, 10)
    }
    if (!passed) return textList[i] ?? '信息有误，请检查。'
  }
  return null
}

/** 按字段规则清单顺序执行表单校验 */
export function validateLegacyForm(
  specs: FieldRuleSpec[],
  values: object,
  skipKeys: string[] = []
): LegacyValidationResult {
  const skip = new Set(skipKeys)
  for (const spec of specs) {
    if (!spec.rules || skip.has(spec.key)) continue
    const message = validateLegacyField(Reflect.get(values, spec.key), spec.rules, spec.ruleTexts)
    if (message) return { valid: false, message }
  }
  return { valid: true, message: '' }
}
