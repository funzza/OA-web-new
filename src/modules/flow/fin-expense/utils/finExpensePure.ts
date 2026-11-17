/**
 * 财务费用与专项审批流程表单 · 公共纯函数（T-0052）
 * 对照旧前端 src/common/js/utils/util.js 与 validator.js 的对应实现，
 * 以及各表单中的计算/校验逻辑。逻辑与视图分离，便于单测（AGENTS.md §6）。
 *
 * 注意：以下函数**逐行复刻**旧算法（含旧代码的宽松/怪异行为），
 * 以确保接口与业务行为零改动；疑似问题只在 docs/checklists 登记，不擅改。
 */

/** 两位小数精度加法（对照新仓 reimbursePure.addAmount） */
export function addAmount(a: number | string, b: number | string): number {
  const p = 100
  return (Math.round((Number(a) || 0) * p) + Math.round((Number(b) || 0) * p)) / p
}

/** 两位小数精度减法 */
export function subtractAmount(a: number | string, b: number | string): number {
  const p = 100
  return (Math.round((Number(a) || 0) * p) - Math.round((Number(b) || 0) * p)) / p
}

/**
 * 旧式浮点加法：返回 `.toFixed(2)` 字符串
 * 对照旧前端 util.js:744-750（utils.floatAdd）
 * 履约出场明细 subtotal / totalCost 依赖该字符串语义，故原样保留。
 */
export function floatAdd(arg1: number | string, arg2: number | string): string {
  let r1 = 0
  let r2 = 0
  try {
    r1 = arg1.toString().split('.')[1].length
  } catch {
    r1 = 0
  }
  try {
    r2 = arg2.toString().split('.')[1].length
  } catch {
    r2 = 0
  }
  const m = Math.pow(10, Math.max(r1, r2))
  return ((Number(arg1) * m + Number(arg2) * m) / m).toFixed(2)
}

/** 判断值是否为空（旧 validator 的 required 语义：null/undefined/空白串均为空） */
export function isRequiredEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

/** 判断是否为有效数字（旧 validator 的 money 规则口径） */
export function isValidNumber(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  return Number.isFinite(Number(value))
}

/** 当前日期，格式 YYYY-MM-DD（对照旧前端 util.js:544-556 getNowDate） */
export function getNowDate(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${year}-${month < 10 ? `0${month}` : month}-${day < 10 ? `0${day}` : day}`
}

/**
 * 日期显示格式化：毫秒时间戳或日期字符串 → YYYY-MM-DD
 * 对照旧前端 util.js:117-141（util.format(timeSpan, 'yyyy-MM-dd')）
 */
export function formatDateDisplay(dateValue: number | string | null | undefined): string {
  if (dateValue === null || dateValue === undefined || dateValue === '') return ''
  const d = new Date(typeof dateValue === 'number' ? dateValue : String(dateValue))
  if (Number.isNaN(d.getTime())) return String(dateValue)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * 月份显示格式化：毫秒时间戳或日期字符串 → YYYY-MM
 * 对照旧前端 util.format(payMonth, 'yyyy-MM')
 */
export function formatMonthDisplay(dateValue: number | string | null | undefined): string {
  if (dateValue === null || dateValue === undefined || dateValue === '') return ''
  const d = new Date(typeof dateValue === 'number' ? dateValue : String(dateValue))
  if (Number.isNaN(d.getTime())) return String(dateValue)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * 日期转毫秒时间戳；空值返回空串
 * 对照旧前端 util.js:172-175（util.formatTimeStamp）
 */
export function formatDateToTimeStamp(
  dateValue: number | string | null | undefined
): number | string {
  if (!dateValue) return ''
  const time = new Date(dateValue).getTime()
  return Number.isNaN(time) ? '' : time
}

/**
 * 小数转百分比展示：`Number(n * 100).toFixed(1) + '%'`
 * 对照旧前端 ConstructorLicenceExpense.vue:873-877（toPercent）
 */
export function toPercent(value: number | string | null | undefined): string {
  const percent = (Number(value) * 100).toFixed(1)
  return `${percent}%`
}

/** 证照计费周期对应的天数（对照旧 ConstructorLicenceExpense.vue:504-519） */
export function licencePayModeDays(payMode: number | string | null | undefined): number {
  const oneDay = 1000 * 60 * 60 * 24
  switch (Number(payMode)) {
    case 0:
      return oneDay * 30
    case 1:
      return oneDay * 365
    case 2:
      return oneDay * 365 * 3
    case 3:
      return oneDay * 365 * 5
    default:
      return oneDay
  }
}

/** 把日期值（YYYY-MM-DD 字符串或毫秒时间戳）解析为毫秒时间戳，无效返回 NaN */
function parseDateValue(dateValue: number | string | null | undefined): number {
  if (dateValue === null || dateValue === undefined || dateValue === '') return Number.NaN
  if (typeof dateValue === 'number') return Number.isFinite(dateValue) ? dateValue : Number.NaN
  return new Date(String(dateValue)).getTime()
}

/**
 * 由计费周期与起始时间推导计费结束时间（毫秒时间戳）
 * 对照旧前端 ConstructorLicenceExpense.vue:496-528（getDateEnd）
 * 起始时间为空或未选周期时返回 undefined（旧代码同样不返回）。
 */
export function computeLicenceDateEnd(
  payMode: number | string | null | undefined,
  dateStart: number | string | null | undefined
): number | undefined {
  if (!dateStart || payMode === '' || payMode === null || payMode === undefined) return undefined
  const start = parseDateValue(dateStart)
  if (Number.isNaN(start)) return undefined
  return start + licencePayModeDays(payMode)
}

/**
 * 计算两个日期之间的整天数（向下取整）
 * 对照旧前端 HotelExpense.vue:744-751 与 :437-444（days 计算）
 */
export function computeStayDays(
  checkInDate: number | string | null | undefined,
  leftDate: number | string | null | undefined
): number | undefined {
  if (!leftDate || !checkInDate) return undefined
  const left = parseDateValue(leftDate)
  const checkIn = parseDateValue(checkInDate)
  if (Number.isNaN(left) || Number.isNaN(checkIn)) return undefined
  return parseInt(String((left - checkIn) / (1000 * 60 * 60 * 24)))
}

/**
 * 银行账号校验：19 位 Luhn 校验
 * 对照旧前端 util.js:702-741（bankAccountVerification），**逐行复刻**。
 *
 * 旧代码机制说明（已登记核对表问题专节，未擅改）：
 * 旧实现在 forEach 回调里写 `return false`，而 forEach 忽略回调返回值，
 * 因此非数字字符只会被"跳过不入数组"而非直接判否；一旦跳过，
 * 后续下标整体左移，`bankAccountNumArr[18]` 取到 undefined，
 * sum 变为 NaN，`sum % 10 !== 0` 成立，最终仍返回 false。
 * 即：旧代码"想写提前返回但写错位置"，结果恰好仍判否，但依赖 NaN 比较，
 * 属脆弱实现；本函数原样复刻以保证迁移前后行为一致。
 */
export function verifyBankAccount(bankAccount: string): boolean {
  if (typeof bankAccount !== 'string') return false
  // 1. 将银行卡号字符串转为字符数组
  const bankAccountCharArr = bankAccount.split('')
  // 2. 校验是否为 19 位
  if (bankAccountCharArr.length !== 19) {
    return false
  }
  // 3. 将字符数组转为数字数组（非数字或空白字符被跳过，复刻旧行为并修补空格转0漏洞）
  const bankAccountNumArr: number[] = []
  bankAccountCharArr.forEach((item) => {
    if (item.trim() === '' || !(Number(item) >= 0)) {
      return false
    }
    bankAccountNumArr.push(Number(item))
  })
  let sum = 0
  // 4. 奇数位处理（处理为奇数位，实际是账号的偶数位）
  for (let i = 1; i < 19; i += 2) {
    const temp = bankAccountNumArr[i] * 2
    if (temp >= 10) {
      const tempArr = String(temp).split('')
      sum += Number(tempArr[0])
      sum += Number(tempArr[1])
    } else {
      sum += temp
    }
  }
  // 5. 偶数位处理
  for (let i = 0; i < 19; i += 2) {
    sum += bankAccountNumArr[i]
  }
  // 6. 校验
  if (sum % 10 !== 0) {
    return false
  }
  return true
}

/** 车辆类型值 → 名称（对照旧 PrivateCarUse.vue:800-801） */
export function mapCarTypeName(carType: number | string | null | undefined): string {
  const map: Record<string, string> = { '0': '油车', '1': '纯电车', '2': '油电混动车' }
  return map[String(carType)] || ''
}

/** 是否有公共交通值 → 名称（对照旧 PrivateCarUse.vue:798） */
export function mapPublicTransportName(value: number | string | null | undefined): string {
  return Number(value) === 0 ? '无' : '有'
}

/** 金额千分位展示（供只读态与打印使用，不改变入库值） */
export function formatAmountDisplay(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return ''
  const num = Number(amount)
  if (!Number.isFinite(num)) return String(amount)
  return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 人民币整数部分转中文大写（分组：个/万/亿/万亿） */
function integerToChinese(intStr: string): string {
  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
  const intUnits = ['', '拾', '佰', '仟']
  const groupUnits = ['', '万', '亿', '万亿']
  const groups: string[] = []
  let rest = intStr
  while (rest.length > 4) {
    groups.unshift(rest.slice(-4))
    rest = rest.slice(0, -4)
  }
  groups.unshift(rest)
  const groupCount = groups.length
  let result = ''
  for (let g = 0; g < groupCount; g += 1) {
    const group = groups[g]
    const groupUnit = groupUnits[groupCount - 1 - g]
    let groupStr = ''
    let zeroPending = false
    for (let i = 0; i < group.length; i += 1) {
      const d = Number(group[i])
      const u = intUnits[group.length - 1 - i]
      if (d === 0) {
        zeroPending = true
      } else {
        if (zeroPending && groupStr !== '') groupStr += '零'
        zeroPending = false
        groupStr += digits[d] + u
      }
    }
    if (groupStr === '') {
      // 整组为零（如 100000005 中间的万组）：结果非空且不在末组时补一个零
      if (result !== '' && g !== groupCount - 1 && !result.endsWith('零')) result += '零'
    } else {
      result += groupStr + groupUnit
    }
  }
  return result
}

/**
 * 金额转人民币中文大写（如 1234.5 → 壹仟贰佰叁拾肆元伍角）
 * 供表单汇总展示与打印使用，不改变入库数值。
 */
export function amountToChinese(amount: number | string | null | undefined): string {
  const num = Number(amount)
  if (!Number.isFinite(num)) return ''
  if (num === 0) return '零元整'
  const head = num < 0 ? '负' : ''
  const fixed = Math.abs(num).toFixed(2)
  const dotIndex = fixed.indexOf('.')
  const intPart = fixed.slice(0, dotIndex)
  const decPart = fixed.slice(dotIndex + 1)
  let intStr = integerToChinese(intPart)
  if (!intStr) intStr = '零'
  const digits = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖']
  const fractionUnits = ['角', '分']
  let decStr = ''
  for (let i = 0; i < decPart.length; i += 1) {
    const d = Number(decPart[i])
    if (d === 0) {
      if (decStr !== '') decStr += '零'
    } else {
      decStr += digits[d] + fractionUnits[i]
    }
  }
  decStr = decStr.replace(/零+$/, '')
  if (!decStr) return `${head}${intStr}元整`
  return `${head}${intStr}元${decStr}`
}

/**
 * 读取保存/提交响应中的 wfInstId，按原值类型归一（T-0060 修复）。
 *
 * 背景（真机写库闭环实测暴露）：财务费用类 8 张表单的后端 save/submit
 * （StmExpApprovalController / ConstructorLicenceCostController 等）均返回
 * `Result.success(Long wfInstId)`，经 src/core/http 剥壳后即为**裸数字**；
 * 而各表单 onSaved 长期按 `{ wfInstId }` 对象形状读取，导致保存后
 * form.wfInstId 恒为空——用户保存后直接点「撤销」时请求体缺 wfInstId，
 * 后端 ProcessTaskController.cancelProcess:857 抛「业务流程实例ID不能为空」。
 * 此处兼容裸数字与对象两种形状，与 tests/e2e/helpers/flowClosure.ts 的
 * readWfInstId 同口径；保留原值类型（数字/字符串，对齐其余流程模块
 * `newInstId as string` 的运行时语义），无法识别时返回空串。
 */
export function readSavedWfInstId(res: unknown): number | string {
  if (typeof res === 'string') return res.trim()
  if (typeof res === 'number') return Number.isFinite(res) ? res : ''
  const id = (res as { wfInstId?: unknown } | null | undefined)?.wfInstId
  if (typeof id === 'string') return id.trim()
  if (typeof id === 'number') return Number.isFinite(id) ? id : ''
  return ''
}
