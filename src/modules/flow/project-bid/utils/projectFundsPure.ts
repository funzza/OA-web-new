/**
 * 工程项目资金与合同担保 4 表单纯函数（任务卡 T-0051 · Subagent C 分片）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/common/js/utils/validator.js:40（is_phone 正则）、:84-86（is_positive）、
 *   :88-95（required）、:478-507（validateForm 按字段声明顺序取首个未通过字段）
 * - src/common/js/utils/util.js:117-141（format 展示侧）、:172-175（formatTimeStamp 提交侧）
 * - ProjectPayApply.vue:739-756、ProjectFundsApply.vue:840-864、FinMonthPlan.vue:640-658、
 *   ProjectContractApply.vue:923-946（initformInfo 保存/提交载荷构造）
 * 全部为无副作用纯函数，供 4 个 composable 复用并便于单测。
 */

import { formatDateText, isPositiveNumber, isRequiredFilled } from './projectBidPure'

/** 旧 validator.js:40 is_phone 手机号正则（原样保留） */
const LEGACY_PHONE_REG = /^((\+?[0-9]{1,4})|(\(\+86\)))?(13|14|15|16|17|18|19)\d{9}$/

/** 旧 validator.js:68-71 is_phone 语义 */
export function isLegacyPhone(value: unknown): boolean {
  const text = value === null || value === undefined ? '' : String(value)
  return LEGACY_PHONE_REG.test(text)
}

/** 表单字段校验规则声明（旧 data.form 每字段 rules/ruleTexts 组合的结构化表达） */
export interface ProjectBidFieldRule {
  /** 字段键名（旧 data.form 键名） */
  key: string
  /** 必填（旧 rules 含 required） */
  required?: boolean
  /** 非空时必须为非负有效数字（旧 rules 含 is_positive） */
  positive?: boolean
  /** 必须为合法手机号（旧 rules 含 is_phone） */
  phone?: boolean
  /** 旧 ruleTexts 首个片段，提交拦截提示文案 */
  message: string
}

/**
 * 旧 validateForm 提交侧校验语义：
 * 按字段声明顺序（旧 data.form 插入顺序）返回首个未通过字段的提示文案；
 * 空值只触发 required，非空值才触发 is_positive / is_phone（旧 validator.js:233-249）。
 */
export function validateProjectBidForm(
  rules: ProjectBidFieldRule[],
  values: Record<string, unknown>
): { valid: boolean; message: string } {
  for (const rule of rules) {
    const value = values[rule.key]
    if (rule.required && !isRequiredFilled(value)) {
      return { valid: false, message: rule.message }
    }
    if (isRequiredFilled(value)) {
      if (rule.positive && !isPositiveNumber(value)) {
        return { valid: false, message: rule.message }
      }
      if (rule.phone && !isLegacyPhone(value)) {
        return { valid: false, message: rule.message }
      }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 申请月度展示文本（旧 util.format(value, 'yyyy-MM') 的展示侧等价）
 * 兼容 'yyyy-MM' / 'yyyy-MM-dd ...' 字符串与 10 位秒、13 位毫秒时间戳
 */
export function formatMonthText(value: unknown): string {
  if (!isRequiredFilled(value)) return ''
  const text = String(value)
  const matched = text.match(/^\d{4}-\d{2}/)
  if (matched) return matched[0]
  const full = formatDateText(value)
  return full ? full.slice(0, 7) : ''
}

/**
 * 自营项目月底资金计划默认流程标题
 * 旧 FinMonthPlan.vue:452：userName + '_' + projectName + '自营项目月度资金计划使用申请表'
 * （后缀前无下划线，与其余表单不同，原样保留）
 */
export function buildFinMonthWfTitle(applyManName: unknown, projectName: unknown): string {
  const name = applyManName === null || applyManName === undefined ? '' : String(applyManName)
  const project = projectName === null || projectName === undefined ? '' : String(projectName)
  return `${name}_${project}自营项目月度资金计划使用申请表`
}

/**
 * 4 表单提交校验规则表（旧各表单 data.form 的 rules/ruleTexts 结构化）
 * 顺序即旧 data.form 插入顺序，validateProjectBidForm 取首个未通过字段；
 * wfTitle 旧代码由 ok computed 每次渲染自动生成、恒非空，不参与提交校验，故均不列入。
 */

/** 工程款支付申请（旧 ProjectPayApply.vue:361-458） */
export const PROJECT_PAY_RULES: ProjectBidFieldRule[] = [
  { key: 'oldPrice', required: true, positive: true, message: '原合同价格必须为有效数字' },
  { key: 'newPrice', required: true, positive: true, message: '现变更后总价必须为有效数字' },
  { key: 'nature', required: true, message: '本期来款性质不能为空' },
  { key: 'currRec', required: true, positive: true, message: '本期到款金额必须为有效数字' },
  { key: 'currPay', required: true, positive: true, message: '本期支付金额必须为有效数字' },
  { key: 'totalPreRec', positive: true, message: '上期末累计到款额必须为有效数字' },
  { key: 'totalPrePay', positive: true, message: '上期末累计支付额必须为有效数字' },
  { key: 'totalCurrRec', positive: true, message: '本期末累计到款额必须为有效数字' },
  { key: 'totalCurrPay', positive: true, message: '本期末累计支付额必须为有效数字' },
  { key: 'useDesc', required: true, message: '本期来款用途明细不能为空' },
  { key: 'accountName', required: true, message: '项目账户名称不能为空' },
  { key: 'bankAddr', required: true, message: '开户银行地址不能为空' },
  { key: 'bankAccount', required: true, message: '银行账号不能为空' }
]

/** 工程项目请款申请（旧 ProjectFundsApply.vue:356-521） */
export const PROJECT_FUNDS_RULES: ProjectBidFieldRule[] = [
  { key: 'applyManName', required: true, message: '申请人不能为空' },
  { key: 'fundManName', required: true, message: '请款人不能为空' },
  { key: 'contractPeriod', required: true, positive: true, message: '合同工期必须为有效数字' },
  { key: 'bidDate', required: true, message: '中标日期不能为空' },
  { key: 'oldPrice', required: true, positive: true, message: '原合同价格必须为有效数字' },
  { key: 'newPrice', required: true, positive: true, message: '现变更后总价必须为有效数字' },
  { key: 'fundName', required: true, message: '本次业主支付款项名称不能为空' },
  { key: 'rate', required: true, message: '公司费率不能为空' },
  { key: 'currPay', required: true, positive: true, message: '本期支付金额必须为有效数字' },
  {
    key: 'lastTotalPay',
    required: true,
    positive: true,
    message: '上次末公司审批后累计支付额必须为有效数字'
  },
  { key: 'manFee', required: true, positive: true, message: '暂定管理费总额必须为有效数字' },
  { key: 'totalManFee', required: true, positive: true, message: '累计已收管理费必须为有效数字' },
  {
    key: 'totalCurrPay',
    required: true,
    positive: true,
    message: '本期末累计支付额必须为有效数字'
  },
  { key: 'feePayMethod', required: true, message: '管理费缴纳方式规定不能为空' },
  { key: 'accountName', required: true, message: '项目账户名称不能为空' },
  { key: 'relaPhone', required: true, phone: true, message: '输入正确的电话号码' },
  { key: 'bankAddr', required: true, message: '开户银行地址不能为空' },
  { key: 'bankAccount', required: true, message: '银行账号不能为空' },
  { key: 'useDesc', required: true, message: '本次款项用途说明不能为空' }
]

/** 自营项目月底资金使用计划申请表（旧 FinMonthPlan.vue:262-369） */
export const FIN_MONTH_RULES: ProjectBidFieldRule[] = [
  { key: 'applyMonth', required: true, message: '申请月度不能为空' },
  { key: 'projectName', required: true, message: '项目不能为空' },
  {
    key: 'proContractPrice',
    required: true,
    positive: true,
    message: '项目合同总价必须为有效数字'
  },
  {
    key: 'proRealPrice',
    required: true,
    positive: true,
    message: '项目实际完成产值必须为有效数字'
  },
  { key: 'meaOutput', required: true, positive: true, message: '已计量产值必须为有效数字' },
  { key: 'receivedMoney', required: true, positive: true, message: '已收业主拔款必须为有效数字' },
  { key: 'monthPreValue', required: true, positive: true, message: '本月预计产值必须为有效数字' },
  {
    key: 'monthPlanPay',
    required: true,
    positive: true,
    message: '本月计划支出金额必须为有效数字'
  },
  { key: 'deductMoney', required: true, message: '扣款金额不能为空' },
  { key: 'overContractPay', required: true, positive: true, message: '超合同比例付款不能为空' },
  { key: 'lowContractPay', required: true, positive: true, message: '低合同比例付款不能为空' },
  {
    key: 'otherReason',
    required: true,
    positive: true,
    message: '其他需说明的（如代开发票的税金或费用等）能为空'
  }
]

/** 项目合同担保申请（旧 ProjectContractApply.vue:440-638） */
export const PROJECT_CONTRACT_RULES: ProjectBidFieldRule[] = [
  { key: 'projectName', required: true, message: '项目不能为空' },
  { key: 'projectAddress', required: true, message: '项目所在地不能为空' },
  { key: 'guaranteeWay', required: true, message: '担保方式不能为空' },
  { key: 'openDate', required: true, message: '开标时间不能为空' },
  { key: 'insuranceGuarantee', required: true, message: '投保担保方式不能为空' },
  {
    key: 'tenderBondPaid',
    required: true,
    positive: true,
    message: '已缴投标担保金必须为有效数字'
  },
  { key: 'tenderSecurityPayer', required: true, message: '投标保证金交款方不能为空' },
  { key: 'successfulBiddert', required: true, message: '中标人不能为空' },
  { key: 'successfulDate', required: true, message: '中标日期不能为空' },
  { key: 'successfulPrice', required: true, positive: true, message: '中标价必须为有效数字' },
  { key: 'bidWinningPeriod', required: true, positive: true, message: '中标工期不能为空' },
  { key: 'biddingFile', required: true, positive: true, message: '招标文件不能为空' },
  { key: 'guaranteeType', required: true, positive: true, message: '担保类型不能为空' },
  { key: 'guaranteeMoney', required: true, positive: true, message: '担保金额不能为空' },
  { key: 'guaranteePeriod', required: true, message: '担保期限不能为空' },
  { key: 'guaranteeFee', required: true, positive: true, message: '担保费用明细不能为空' },
  { key: 'guaranteePayer', required: true, message: '担保交款方不能为空' },
  { key: 'pidAmount', required: true, positive: true, message: '实交金额必须为有效数字' },
  { key: 'inName', required: true, message: '转入账户名称不能为空' },
  { key: 'inAccount', required: true, message: '转入账号不能为空' },
  { key: 'inBank', required: true, message: '转入开户行不能为空' },
  { key: 'outName', required: true, message: '转出账户名称不能为空' },
  { key: 'outAccount', required: true, message: '转出账号不能为空' },
  { key: 'outBank', required: true, message: '转出开户行不能为空' },
  { key: 'outMoney', required: true, message: '转出金额必须为有效数字' }
]
