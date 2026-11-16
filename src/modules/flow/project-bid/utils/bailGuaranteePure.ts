/**
 * 保证金支/返与项目保函 3 表单共享纯函数（任务卡 T-0051 · Subagent B 独占）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/project_manage/BailPayApply.vue:287-456（form 字段与 rules）、
 *   :598-628（getDetail）、:702-723（initformInfo）、:725-801（onSubmit/onSave）
 * - src/views/flow/form/project_manage/BailBackApply.vue:164-247（form）、
 *   :379-400（getDetail）、:439-458（initformInfo）、:460-532（onSubmit/onSave）
 * - src/views/flow/form/project_manage/LetterOfGuaranteeApply.vue:676-813（form）、
 *   :1027-1059（getDetail）、:1126-1161（initformInfo）、:1163-1224（onSubmit/onSave）
 * 全部为无副作用纯函数，供 3 个 composable 复用并便于单测；接口契约（字段名/层级）逐字沿用旧前端。
 */

import { isPositiveNumber, isRequiredFilled, toLegacyTimestamp } from './projectBidPure'

/** 表单校验结果（旧 validateForm 取首个未通过字段的反馈文案） */
export interface BailGuaranteeValidationResult {
  valid: boolean
  message: string
}

/** 旧各表单 data.form 插入顺序下的校验规则项 */
export interface BailGuaranteeFieldRule {
  key: string
  /** 是否必填（旧 rules: 'required'） */
  required?: boolean
  /** 是否附加 is_positive 正数校验（旧 rules: 'required|is_positive'） */
  positive?: boolean
  /** 旧 ruleTexts：校验失败提示文案 */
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

/**
 * 保证金返还申请校验规则（旧 BailBackApply.vue:164-247，顺序即旧 data.form 插入顺序）
 */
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

/** 旧 LetterOfGuaranteeApply.vue:815-819 有效期类型下拉选项（占位项由 el-select placeholder 承接） */
export const VALIDITY_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'duration', label: '按时长' },
  { value: 'end_date', label: '按截止日期' }
]

/**
 * 旧 LetterOfGuaranteeApply.vue:168,249,270,288,412,431,453,521,539,557,578,323 等
 * checkProjectIdAndWarn 守卫字段清单：未选择项目时输入这些字段即告警并清空
 */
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

/**
 * 按旧 data.form 插入顺序执行表单校验（旧 validator.js:478-507 validateForm 取值语义）
 * @param rules 规则清单（顺序即旧插入顺序）
 * @param form 表单值
 * @param skipKeys 需跳过的字段键（旧 onSubmit 动态清空 rules 的场景，如分公司跳过 depositDesc）
 */
export function validateByRules(
  rules: BailGuaranteeFieldRule[],
  form: Record<string, unknown>,
  skipKeys: readonly string[] = []
): BailGuaranteeValidationResult {
  for (const rule of rules) {
    if (skipKeys.includes(rule.key)) continue
    const value = form[rule.key]
    if (rule.required && !isRequiredFilled(value)) {
      return failed(rule.message)
    }
    if (rule.positive && isRequiredFilled(value) && !isPositiveNumber(value)) {
      return failed(rule.message)
    }
  }
  return PASSED
}

/**
 * 保证金支付申请提交前校验（旧 BailPayApply.vue:725-761）
 * 顺序：先查项目（:727-730）→ 分公司跳过保证金描述校验（:731-734）→ validateForm（:737）
 */
export function validateBailPayForm(
  form: Record<string, unknown>,
  branch: unknown
): BailGuaranteeValidationResult {
  if (!isRequiredFilled(form.bidName)) {
    return failed('请选择项目！')
  }
  // 分公司（branch==1）无需填写保证金描述信息，跳过校验
  const skipDepositDesc = String(branch) === '1'
  return validateByRules(BAIL_PAY_RULES, form, skipDepositDesc ? ['depositDesc'] : [])
}

/**
 * 保证金返还申请提交前校验（旧 BailBackApply.vue:460-491）
 * 顺序：先查项目（:462-465）→ validateForm（:467）
 */
export function validateBailBackForm(form: Record<string, unknown>): BailGuaranteeValidationResult {
  if (!isRequiredFilled(form.bidName)) {
    return failed('请选择项目！')
  }
  return validateByRules(BAIL_BACK_RULES, form)
}

/**
 * 项目保函开具申请提交前校验（旧 LetterOfGuaranteeApply.vue:1163-1174）
 * 旧代码先人工校验项目（:1164-1167），validateForm 仅 projectName 的 required 生效
 * （additionalFeesYuan 的 min_value、desiredProcessingDays 的 integer|min_value、
 *  amountToBidRatioPercent 的 numeric|min_value 在旧 validator.js 中无对应实现，均为无效规则）
 */
export function validateGuaranteeForm(
  form: Record<string, unknown>
): BailGuaranteeValidationResult {
  if (!isRequiredFilled(form.projectName)) {
    return failed('请选择项目！')
  }
  return PASSED
}

/**
 * 旧 util.js:172-175 formatTimeStamp 语义（提交侧日期转毫秒时间戳）
 * 兼容 Date 实例（旧编辑态 endDate/backDate 由 vue-datepicker-local 绑定 Date 对象）
 */
export function toLegacyTimestampOrEmpty(value: unknown): number | string {
  return toLegacyTimestamp(value)
}

/**
 * 旧 LetterOfGuaranteeApply.vue:1144-1149「关键修复2」：日期判空后转毫秒，空值返回 null
 * （旧代码无 NaN 兜底；JSON 序列化时 NaN 同样输出 null，行为等价）
 */
export function toTimestampOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const time = new Date(String(value)).getTime()
  return Number.isFinite(time) ? time : null
}

/**
 * 旧 BailPayApply.vue:620 / BailBackApply.vue:394 编辑态日期回填：new Date(后端值)
 * 兼容毫秒数字（后端 java.util.Date 序列化为 "yyyy-MM-dd HH:mm:ss" 字符串或毫秒两种形态）
 */
export function toLegacyEditDate(value: unknown): Date {
  if (value instanceof Date) return value
  if (typeof value === 'number') return new Date(value)
  const text = String(value ?? '')
  if (/^\d+$/.test(text)) return new Date(Number(text))
  return new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
}

/** 旧 util.format(timeSpan, 'yyyy-MM-dd') 的 is_positive 宽松解析（parseFloat 前缀解析语义） */
function legacyParseFloat(value: unknown): number {
  if (value === null || value === undefined || value === '') return NaN
  if (typeof value === 'number') return value
  return parseFloat(String(value))
}

/**
 * 旧 LetterOfGuaranteeApply.vue:1005-1010 computeRatio
 * 保函金额/中标价（%）、保函押金/保函开具金额（%）共用：无效返回 null
 */
export function computeRatioPercent(numerator: unknown, denominator: unknown): number | null {
  const num = legacyParseFloat(numerator)
  const den = legacyParseFloat(denominator)
  if (Number.isNaN(num) || Number.isNaN(den) || den <= 0 || num < 0) {
    return null
  }
  return Number((num / den / 100).toFixed(6))
}

/**
 * 旧 LetterOfGuaranteeApply.vue:937-941 calculateTotalCost
 * 保函总费用合计 = 保函手续费金额 + 保函开具交通费、撤销费等其他金额
 */
export function computeTotalCostYuan(
  handlingFeeYuan: unknown,
  additionalFeesYuan: unknown
): number {
  const fee1 = legacyParseFloat(handlingFeeYuan)
  const fee2 = legacyParseFloat(additionalFeesYuan)
  return (Number.isNaN(fee1) ? 0 : fee1) + (Number.isNaN(fee2) ? 0 : fee2)
}

/**
 * 旧 LetterOfGuaranteeApply.vue:954-966 validateAndSetPositiveInteger 的正数判定
 * 空值由调用方按旧语义直接置空，不进入本判定
 */
export function isPositiveAmount(value: unknown): boolean {
  const num = legacyParseFloat(value)
  return !Number.isNaN(num) && num > 0
}

/**
 * 旧 LetterOfGuaranteeApply.vue:837-844 watch：保函开具金额单位为元，达 1 亿元提示一次
 */
export function shouldPromptYiAmount(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  const num = Number(value)
  return Number.isFinite(num) && num >= GUARANTEE_AMOUNT_PROMPT_THRESHOLD
}

/** 字段联动效果（旧各字段 @input/@change 处理器的纯函数化产物） */
export interface GuaranteeFieldEffect {
  /** 需合并回表单的补丁 */
  patch: Record<string, unknown>
  /** 需弹出的告警文案（旧 alert/正数校验提示） */
  warning?: string
}

/** 旧 validateAndSetPositiveInteger（:954-966）的「空值」判定 */
function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/**
 * 字段变更联动纯函数（旧 LetterOfGuaranteeApply.vue 各字段 @input/@change 处理器）
 * 调用方需保证：入参 form 已合入本次编辑值（且未选项目的守卫清空已生效）
 * @param key 变更字段键
 * @param form 当前表单值
 */
export function resolveGuaranteeFieldEffects(
  key: string,
  form: Record<string, unknown>
): GuaranteeFieldEffect {
  const patch: Record<string, unknown> = {}
  let warning: string | undefined

  switch (key) {
    case 'guaranteeAmountYuan':
      // 旧 :968-984 calculateRatioFromGuaranteeAmount：保函金额/中标价 自动换算
      patch.amountToBidRatioPercent =
        computeRatioPercent(form.guaranteeAmountYuan, form.bidPrice) ?? ''
      break
    case 'depositAmountYuan': {
      // 旧 :954-966 validateAndSetPositiveInteger + :986-1003 calculateDepositRatio
      const current = form.depositAmountYuan
      if (!isBlankValue(current) && !isPositiveAmount(current)) {
        warning = '请输入大于0的有效数值'
        patch.depositAmountYuan = ''
      }
      const effective = patch.depositAmountYuan !== undefined ? '' : current
      patch.depositRatioPercent = computeRatioPercent(effective, form.guaranteeAmountYuan) ?? ''
      break
    }
    case 'guaranteeDurationDays': {
      // 旧 :954-966 validateAndSetPositiveInteger（保函开具时长）
      const current = form.guaranteeDurationDays
      if (!isBlankValue(current) && !isPositiveAmount(current)) {
        warning = '请输入大于0的有效数值'
        patch.guaranteeDurationDays = ''
      }
      break
    }
    case 'handlingFeeYuan':
    case 'additionalFeesYuan':
      // 旧 :937-941 calculateTotalCost：保函总费用合计 = 手续费 + 交通/撤销费
      patch.totalCostYuan = computeTotalCostYuan(form.handlingFeeYuan, form.additionalFeesYuan)
      break
    case 'validityType':
      // 旧 :924-935 handleValidityTypeChange：切换有效期类型时清空另一字段，避免数据混乱
      if (form.validityType === 'duration') {
        patch.validityEndDate = ''
      } else if (form.validityType === 'end_date') {
        patch.guaranteeDurationDays = ''
      }
      break
    default:
      break
  }

  return { patch, warning }
}

/**
 * 旧 BailPayApply.vue:614 oldViewMode：transferAmountType == '' || == 0 时为万元旧视图
 * （后端 Jackson2Object 将 null 序列化为 ""，故 ''/0/'0' 均为万元口径）
 */
export function isOldViewMode(transferAmountType: unknown): boolean {
  return transferAmountType === '' || transferAmountType === 0 || transferAmountType === '0'
}

/**
 * 旧 BailPayApply.vue:702-723 initformInfo：保证金支付申请保存/提交载荷
 * 扁平表单 + wfBaseMsg 四键（wfId/wfTitle/importance/nextStaffId），删除 applyMan/applyDate，
 * openDate/endDate 走 formatTimeStamp，attachs 挂载在载荷顶层
 */
export function buildBailPayPayload(
  form: Record<string, unknown>,
  attachs: unknown[],
  wfTitle: string
): Record<string, unknown> {
  const formInfo: Record<string, unknown> = { ...form }
  formInfo.wfBaseMsg = {
    wfId: form.wfId,
    wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId
  }
  delete formInfo.applyMan
  delete formInfo.applyDate
  formInfo.openDate = toLegacyTimestampOrEmpty(form.openDate)
  formInfo.endDate = toLegacyTimestampOrEmpty(form.endDate)
  formInfo.attachs = attachs
  return formInfo
}

/**
 * 旧 BailBackApply.vue:439-458 initformInfo：保证金返还申请保存/提交载荷
 * 扁平表单 + wfBaseMsg 四键，删除 applyMan/applyDate（旧表单无 applyDate 键，删除为无操作），
 * backDate 走 formatTimeStamp；旧表单无附件区域，载荷不含 attachs
 */
export function buildBailBackPayload(
  form: Record<string, unknown>,
  wfTitle: string
): Record<string, unknown> {
  const formInfo: Record<string, unknown> = { ...form }
  formInfo.wfBaseMsg = {
    wfId: form.wfId,
    wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId
  }
  delete formInfo.applyMan
  delete formInfo.applyDate
  formInfo.backDate = toLegacyTimestampOrEmpty(form.backDate)
  return formInfo
}

/**
 * 旧 LetterOfGuaranteeApply.vue:1126-1161 initformInfo：项目保函开具申请保存/提交载荷
 * - 「关键修复1」：空串统一转 null，防止后端 Mybatis 报错（:1131-1134）
 * - 「关键修复2」：validityEndDate/desiredIssuanceDate 判空后转毫秒（:1144-1149）
 * - 业务体挂 projectGuaranteeApplicationExtend，附件挂 attachList（旧代码附件在 form.attachs，
 *   扁平化后 extend 内亦残留一份 attachs，接口契合一并保留）
 * - wfBaseMsg 为五键（含 wfInstId），与保证金两表单的四键不同
 */
export function buildGuaranteePayload(
  form: Record<string, unknown>,
  attachs: unknown[],
  wfTitle: string
): Record<string, unknown> {
  const extend: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(form)) {
    extend[key] = value === '' ? null : value
  }
  extend.validityEndDate = toTimestampOrNull(form.validityEndDate)
  extend.desiredIssuanceDate = toTimestampOrNull(form.desiredIssuanceDate)
  delete extend.applyMan
  delete extend.applyDate
  extend.attachs = attachs

  const wfBaseMsg = {
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle,
    importance: form.importance,
    nextStaffId: form.nextStaffId
  }
  return {
    projectGuaranteeApplicationExtend: extend,
    attachList: attachs,
    wfBaseMsg
  }
}
