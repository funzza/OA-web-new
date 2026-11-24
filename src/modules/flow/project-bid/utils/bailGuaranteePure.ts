/**
 * 保证金支/返与项目保函 3 表单共享纯函数（任务卡 T-0051 · Subagent B 独占）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BailPayApply.vue / BailBackApply.vue / LetterOfGuaranteeApply.vue
 * 全部为无副作用纯函数，供 3 个 composable 复用并便于单测；接口契约（字段名/层级）逐字沿用旧前端。
 */

import type {
  ProjectBidAttachItem,
  ProjectBidFlowPayload,
  ProjectGuaranteeExtendDto
} from '@/api/flow/project-bid'
import { isPositiveNumber, isRequiredFilled, toLegacyTimestamp } from './projectBidPure'

/** 表单校验结果（旧 validateForm 取首个未通过字段的反馈文案） */
export interface BailGuaranteeValidationResult {
  valid: boolean
  message: string
}

/** 旧各表单 data.form 插入顺序下的校验规则项 */
export interface BailGuaranteeFieldRule {
  key: string
  required?: boolean
  positive?: boolean
  message: string
}

/** 校验通过结果 */
const PASSED: BailGuaranteeValidationResult = { valid: true, message: '' }

/** 构造校验失败结果 */
function failed(message: string): BailGuaranteeValidationResult {
  return { valid: false, message }
}

/**
 * 保证金支付申请校验规则（旧 BailPayApply.vue:287-456，顺序即旧 data.form 插入顺序）
 * 注意：inName/inAccount/inBank 的 required 在旧代码中被注释（:389-405），保持非必填
 */
export const BAIL_PAY_RULES: BailGuaranteeFieldRule[] = [
  { key: 'wfTitle', required: true, message: '标题不能为空' },
  { key: 'openDate', required: true, message: '开标时间不能为空' },
  { key: 'depositType', required: true, message: '请选择保证金类型' },
  { key: 'deposit', required: true, positive: true, message: '投标保证金必须为有效数字' },
  { key: 'bidAmount', required: true, positive: true, message: '项目金额必须为有效数字' },
  {
    key: 'transferAmount',
    required: true,
    positive: true,
    message: '本项目转款合计必须为有效数字'
  },
  { key: 'endDate', required: true, message: '请选择投标保证金到账截止日期' },
  { key: 'outName', required: true, message: '转出账户名称不能为空' },
  { key: 'outAccount', required: true, message: '转出账号不能为空' },
  { key: 'outBank', required: true, message: '转出开户行不能为空' },
  { key: 'depositDesc', required: true, message: '请描述各方保证金的配比关系及利息情况' }
]

/** 保证金返还申请校验规则（旧 BailBackApply.vue:164-247，顺序即旧 data.form 插入顺序） */
export const BAIL_BACK_RULES: BailGuaranteeFieldRule[] = [
  { key: 'wfTitle', required: true, message: '标题不能为空' },
  { key: 'depositType', required: true, message: '请选择保证金类型' },
  { key: 'backAmount', required: true, positive: true, message: '返还金额必须为有效数字' },
  { key: 'backDate', required: true, message: '请选择返还日期' }
]

/** 旧 LetterOfGuaranteeApply.vue:669-675 保函类型下拉选项 */
export const GUARANTEE_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '履约保函', label: '履约保函' },
  { value: '农民工保函', label: '农民工保函' },
  { value: '预付款保函', label: '预付款保函' },
  { value: '质量保函', label: '质量保函' },
  { value: '其他保函', label: '其他保函' }
]

/** 旧 LetterOfGuaranteeApply.vue:815-819 有效期类型下拉选项 */
export const VALIDITY_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'duration', label: '按时长' },
  { value: 'end_date', label: '按截止日期' }
]

/** 旧 LetterOfGuaranteeApply.vue checkProjectIdAndWarn 守卫字段清单 */
export const GUARANTEE_PROJECT_GUARD_KEYS: readonly string[] = [
  'winningBidder',
  'guaranteeAmountYuan',
  'guaranteeType',
  'issuerEntity',
  'beneficiaryName',
  'beneficiaryAddress',
  'guaranteeDurationDays',
  'validityEndDate',
  'depositAmountYuan',
  'handlingFeeRate',
  'handlingFeeYuan',
  'additionalFeesYuan',
  'totalCostYuan',
  'desiredIssuanceDate',
  'desiredProcessingDays',
  'requiresTransferIssuance',
  'transferringBankName',
  'remark'
]

/** 旧 LetterOfGuaranteeApply.vue:838 保函金额提示阈值：单位为元，达 1 亿元（100000000）提示一次 */
export const GUARANTEE_AMOUNT_PROMPT_THRESHOLD = 100000000

/** 旧 LetterOfGuaranteeApply.vue:608-615 填表说明六条 */
export const GUARANTEE_INSTRUCTIONS: readonly string[] = [
  '保函金额/中标价：自动换算，保函金额/中标价，显示为百分比。',
  '保函押金比例：自动换算，保函押金/保函开具金额，显示为百分比。',
  '保函开具时长、保函有效期为非必填项，二选一即可。',
  '附件必须上传：招标文件、中标通知书、保函费用明细表及保函开具的其他相关资料。',
  '转开具保函的银行名称示例：中国银行**分行。',
  '农民工保函效期至少一年起。'
]

/** 按旧 data.form 插入顺序执行表单校验 */
export function validateByRules(
  rules: BailGuaranteeFieldRule[],
  form: object,
  skipKeys: readonly string[] = []
): BailGuaranteeValidationResult {
  for (const rule of rules) {
    if (skipKeys.includes(rule.key)) continue
    const value = Reflect.get(form, rule.key)
    if (rule.required && !isRequiredFilled(value)) {
      return failed(rule.message)
    }
    if (rule.positive && isRequiredFilled(value) && !isPositiveNumber(value)) {
      return failed(rule.message)
    }
  }
  return PASSED
}

/** 保证金支付申请提交前校验（旧 BailPayApply.vue:725-761） */
export function validateBailPayForm(form: object, branch: unknown): BailGuaranteeValidationResult {
  if (!isRequiredFilled(Reflect.get(form, 'bidName'))) {
    return failed('请选择项目！')
  }
  const skipDepositDesc = String(branch) === '1'
  return validateByRules(BAIL_PAY_RULES, form, skipDepositDesc ? ['depositDesc'] : [])
}

/** 保证金返还申请提交前校验（旧 BailBackApply.vue:460-491） */
export function validateBailBackForm(form: object): BailGuaranteeValidationResult {
  if (!isRequiredFilled(Reflect.get(form, 'bidName'))) {
    return failed('请选择项目！')
  }
  return validateByRules(BAIL_BACK_RULES, form)
}

/** 项目保函开具申请提交前校验（旧 LetterOfGuaranteeApply.vue:1163-1174） */
export function validateGuaranteeForm(form: object): BailGuaranteeValidationResult {
  if (!isRequiredFilled(Reflect.get(form, 'projectName'))) {
    return failed('请选择项目！')
  }
  return PASSED
}

/** 旧 util.js:172-175 formatTimeStamp 语义 */
export function toLegacyTimestampOrEmpty(value: unknown): number | string {
  return toLegacyTimestamp(value)
}

/** 旧 LetterOfGuaranteeApply.vue:1144-1149 日期判空后转毫秒，空值返回 null */
export function toTimestampOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const time = new Date(String(value)).getTime()
  return Number.isFinite(time) ? time : null
}

/** 旧 BailPayApply.vue:620 / BailBackApply.vue:394 编辑态日期回填：new Date(后端值) */
export function toLegacyEditDate(value: unknown): Date {
  if (value instanceof Date) return value
  if (typeof value === 'number') return new Date(value)
  const text = String(value ?? '')
  if (/^\d+$/.test(text)) return new Date(Number(text))
  return new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
}

function legacyParseFloat(value: unknown): number {
  if (value === null || value === undefined || value === '') return NaN
  if (typeof value === 'number') return value
  return parseFloat(String(value))
}

/** 旧 LetterOfGuaranteeApply.vue:1005-1010 computeRatio */
export function computeRatioPercent(numerator: unknown, denominator: unknown): number | null {
  const num = legacyParseFloat(numerator)
  const den = legacyParseFloat(denominator)
  if (Number.isNaN(num) || Number.isNaN(den) || den <= 0 || num < 0) {
    return null
  }
  return Number((num / den / 100).toFixed(6))
}

/** 旧 LetterOfGuaranteeApply.vue:937-941 calculateTotalCost */
export function computeTotalCostYuan(
  handlingFeeYuan: unknown,
  additionalFeesYuan: unknown
): number {
  const fee1 = legacyParseFloat(handlingFeeYuan)
  const fee2 = legacyParseFloat(additionalFeesYuan)
  return (Number.isNaN(fee1) ? 0 : fee1) + (Number.isNaN(fee2) ? 0 : fee2)
}

/** 旧 LetterOfGuaranteeApply.vue:954-966 validateAndSetPositiveInteger 的正数判定 */
export function isPositiveAmount(value: unknown): boolean {
  const num = legacyParseFloat(value)
  return !Number.isNaN(num) && num > 0
}

/** 旧 LetterOfGuaranteeApply.vue:837-844 watch：保函开具金额达 1 亿元提示一次 */
export function shouldPromptYiAmount(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  const num = Number(value)
  return Number.isFinite(num) && num >= GUARANTEE_AMOUNT_PROMPT_THRESHOLD
}

/** 保函字段联动补丁类型 */
export type GuaranteeFieldPatch = {
  amountToBidRatioPercent?: number | ''
  depositAmountYuan?: string | number
  depositRatioPercent?: number | ''
  guaranteeDurationDays?: string
  totalCostYuan?: number
  validityEndDate?: string
  transferringBankName?: string
}

/** 字段联动效果 */
export interface GuaranteeFieldEffect {
  patch: GuaranteeFieldPatch
  warning?: string
}

function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/** 字段变更联动纯函数（旧 LetterOfGuaranteeApply.vue 各字段 @input/@change 处理器） */
export function resolveGuaranteeFieldEffects(key: string, form: object): GuaranteeFieldEffect {
  const patch: GuaranteeFieldPatch = {}
  let warning: string | undefined

  switch (key) {
    case 'guaranteeAmountYuan':
      patch.amountToBidRatioPercent =
        computeRatioPercent(
          Reflect.get(form, 'guaranteeAmountYuan'),
          Reflect.get(form, 'bidPrice')
        ) ?? ''
      break
    case 'depositAmountYuan': {
      const current = Reflect.get(form, 'depositAmountYuan')
      if (!isBlankValue(current) && !isPositiveAmount(current)) {
        warning = '请输入大于0的有效数值'
        patch.depositAmountYuan = ''
      }
      const effective = patch.depositAmountYuan !== undefined ? '' : current
      patch.depositRatioPercent =
        computeRatioPercent(effective, Reflect.get(form, 'guaranteeAmountYuan')) ?? ''
      break
    }
    case 'guaranteeDurationDays': {
      const current = Reflect.get(form, 'guaranteeDurationDays')
      if (!isBlankValue(current) && !isPositiveAmount(current)) {
        warning = '请输入大于0的有效数值'
        patch.guaranteeDurationDays = ''
      }
      break
    }
    case 'handlingFeeYuan':
    case 'additionalFeesYuan':
      patch.totalCostYuan = computeTotalCostYuan(
        Reflect.get(form, 'handlingFeeYuan'),
        Reflect.get(form, 'additionalFeesYuan')
      )
      break
    case 'validityType': {
      const validityType = Reflect.get(form, 'validityType')
      if (validityType === 'duration') {
        patch.validityEndDate = ''
      } else if (validityType === 'end_date') {
        patch.guaranteeDurationDays = ''
      } else if (!validityType) {
        patch.validityEndDate = ''
        patch.guaranteeDurationDays = ''
      }
      break
    }
    case 'requiresTransferIssuance':
      if (!Reflect.get(form, 'requiresTransferIssuance')) {
        patch.transferringBankName = ''
      }
      break
    default:
      break
  }

  return { patch, warning }
}

/** 旧 BailPayApply.vue:614 oldViewMode：transferAmountType == '' || == 0 时为万元旧视图 */
export function isOldViewMode(transferAmountType: unknown): boolean {
  return transferAmountType === '' || transferAmountType === 0 || transferAmountType === '0'
}

/** 旧 BailPayApply.vue:702-723 initformInfo：保证金支付申请保存/提交载荷 */
export function buildBailPayPayload(
  form: object,
  attachs: ProjectBidAttachItem[],
  wfTitle: string
): ProjectBidFlowPayload {
  const formInfo = { ...form } as ProjectBidFlowPayload
  formInfo.wfBaseMsg = {
    wfId: Reflect.get(form, 'wfId') as string | number,
    wfTitle,
    importance: Reflect.get(form, 'importance') as string | number,
    nextStaffId: Reflect.get(form, 'nextStaffId') as string | number
  }
  delete formInfo.applyMan
  delete formInfo.applyDate
  formInfo.openDate = toLegacyTimestampOrEmpty(Reflect.get(form, 'openDate'))
  formInfo.endDate = toLegacyTimestampOrEmpty(Reflect.get(form, 'endDate'))
  formInfo.attachs = attachs
  return formInfo
}

/** 旧 BailBackApply.vue:439-458 initformInfo：保证金返还申请保存/提交载荷 */
export function buildBailBackPayload(form: object, wfTitle: string): ProjectBidFlowPayload {
  const formInfo = { ...form } as ProjectBidFlowPayload
  formInfo.wfBaseMsg = {
    wfId: Reflect.get(form, 'wfId') as string | number,
    wfTitle,
    importance: Reflect.get(form, 'importance') as string | number,
    nextStaffId: Reflect.get(form, 'nextStaffId') as string | number
  }
  delete formInfo.applyMan
  delete formInfo.applyDate
  formInfo.backDate = toLegacyTimestampOrEmpty(Reflect.get(form, 'backDate'))
  return formInfo
}

/** 旧 LetterOfGuaranteeApply.vue:1126-1161 initformInfo：项目保函开具申请保存/提交载荷 */
export function buildGuaranteePayload(
  form: object,
  attachs: ProjectBidAttachItem[],
  wfTitle: string
): ProjectBidFlowPayload {
  const extend: ProjectGuaranteeExtendDto = {}
  for (const [key, value] of Object.entries(form)) {
    Reflect.set(extend, key, value === '' ? null : value)
  }
  extend.validityEndDate = toTimestampOrNull(Reflect.get(form, 'validityEndDate'))
  extend.desiredIssuanceDate = toTimestampOrNull(Reflect.get(form, 'desiredIssuanceDate'))
  delete extend.applyMan
  delete extend.applyDate
  extend.attachs = attachs

  const wfBaseMsg = {
    wfInstId: Reflect.get(form, 'wfInstId') as string | number,
    wfId: Reflect.get(form, 'wfId') as string | number,
    wfTitle,
    importance: Reflect.get(form, 'importance') as string | number,
    nextStaffId: Reflect.get(form, 'nextStaffId') as string | number
  }
  return {
    projectGuaranteeApplicationExtend: extend,
    attachList: attachs,
    wfBaseMsg
  }
}
