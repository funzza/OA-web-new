/**
 * 人事档案域纯函数（T-0022）
 * 全部为无副作用纯函数，供各页面/composable/弹窗复用并便于单测。
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/common/js/utils/util.js:172-175（formatTimeStamp）、:143-166（formatTime）
 * - src/common/js/utils/util.js:640-701（idCardVerification）
 * - src/common/js/utils/util.js:594-627（checkBatchOption）
 * - src/filter/time-filter.js:46-85（dateFormat 过滤器）
 */

import { STAFF_CONTRACT_TYPE_LABEL_MAP } from '../types'

/** 日期展示支持的模式 */
export type DatePattern = 'YYYY-MM-DD' | 'YYYY-MM' | 'MM'

/**
 * 把日期值安全转换为 epoch 毫秒（提交侧）
 * 兼容：'' / null / undefined → ''；Date；数字（13 位毫秒或 10 位秒）；
 *      纯数字毫秒/秒字符串（教育经历等 VARCHAR 列按毫秒串存储，必须识别，否则已存记录日期被清空）；
 *      'yyyy-MM-dd HH:mm:ss' 与 'yyyy-MM-dd' 字符串；无法解析返回 ''（修旧 new Date('').getTime() = NaN 缺陷）
 */
export function toTimestamp(value: unknown): number | string {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  if (value instanceof Date) {
    const dateTime = value.getTime()
    return Number.isFinite(dateTime) ? dateTime : ''
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return ''
    }
    return value > 1e11 ? value : value * 1000
  }
  const text = String(value).trim()
  if (/^\d{13}$/.test(text)) {
    return Number(text)
  }
  if (/^\d{10}$/.test(text)) {
    return Number(text) * 1000
  }
  const date = new Date(text.replace(/-/g, '/'))
  const time = date.getTime()
  return Number.isFinite(time) ? time : ''
}

/**
 * 起止日期先后校验（旧 Training.vue:388-420、StaffContract.vue:367-382 的 vaildBegin/vaildEnd）
 * 任一侧为空时不做校验；开始晚于结束时返回旧文案「开始日期不能大于结束日期！」
 */
export function validateDateRange(start: unknown, end: unknown): { isOk: boolean; error: string } {
  const startTs = toTimestamp(start)
  const endTs = toTimestamp(end)
  if (startTs === '' || endTs === '') {
    return { isOk: true, error: '' }
  }
  if (Number(startTs) > Number(endTs)) {
    return { isOk: false, error: '开始日期不能大于结束日期！' }
  }
  return { isOk: true, error: '' }
}

/** 补零 */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * 把日期值转换为 el-date-picker（value-format="YYYY-MM-DD"）可识别的输入值
 * 兼容 '' / null / 'yyyy-MM-dd HH:mm:ss' 字符串 / 'yyyy-MM-dd' / 毫秒串或数字
 */
export function toDateInputValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  return formatDateSafe(value, 'YYYY-MM-DD')
}

/**
 * 把后端/本地日期值安全格式化为展示字符串（展示侧）
 * 兼容：'' / null / undefined → ''；13 位毫秒串或数字；10 位秒级；'yyyy-MM-dd HH:mm:ss' 与 'yyyy-MM-dd' 字符串
 * （旧 dateFormat 过滤器只接受字符串，数字入参会抛错，此处统一兼容）
 */
export function formatDateSafe(value: unknown, pattern: DatePattern = 'YYYY-MM-DD'): string {
  if (value === null || value === undefined || value === '') {
    return ''
  }

  let date: Date | null = null
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value > 1e11 ? value : value * 1000)
  } else {
    const text = String(value).trim()
    if (/^\d{13}$/.test(text)) {
      date = new Date(Number(text))
    } else if (/^\d{10}$/.test(text)) {
      date = new Date(Number(text) * 1000)
    } else if (text) {
      date = new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
    }
  }

  if (!date || Number.isNaN(date.getTime())) {
    return ''
  }

  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  if (pattern === 'MM') {
    return pad2(month)
  }
  if (pattern === 'YYYY-MM') {
    return `${year}-${pad2(month)}`
  }
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** 身份证校验位映射（旧 util.js:685-699） */
const ID_CARD_CHECK_CODES = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2']

/** 身份证前 17 位权重（旧 util.js:666-679） */
const ID_CARD_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]

/**
 * 身份证号码校验（18 位，复刻旧 util.idCardVerification 算法）
 * 与旧实现的差异仅为空值安全（旧代码 null 入参会抛 TypeError）与前 17 位严格数字判定
 */
export function validateIdCard(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false
  }
  const idCard = value.trim()
  if (idCard.length !== 18) {
    return false
  }
  if (!/^\d{17}$/.test(idCard.slice(0, 17))) {
    return false
  }
  let sum = 0
  for (let i = 0; i < 17; i += 1) {
    sum += Number(idCard[i]) * ID_CARD_WEIGHTS[i]
  }
  const expectCode = ID_CARD_CHECK_CODES[sum % 11]
  const actualCode = idCard[17]
  return actualCode === expectCode || actualCode.toUpperCase() === expectCode
}

/**
 * 邮箱格式校验（旧 Staff.vue:1362 正则原样复制，含未转义点号这一旧行为）
 */
export function isValidEmail(value: unknown): boolean {
  if (typeof value !== 'string' || !value.length) {
    return false
  }
  const reg = /^[a-z0-9]+([._\\-]*[a-z0-9])*@([a-z0-9]+[-a-z0-9]*[a-z0-9]+.){1,63}[a-z0-9]+$/
  return reg.test(value)
}

/** 批量操作类型 */
export type BatchOp = 'delete' | 'enable' | 'disable'

/** 批量勾选前置校验结果（复刻旧 util.checkBatchOption 语义） */
export interface BatchCheckResult {
  isOk: boolean
  error: string
}

/**
 * 读取行对象上指定字段的值（Reflect.get 安全访问，返回值标注为 unknown 防止 any 扩散）
 * 泛型函数无法用字面量默认参数限定键名，故经本辅助函数按字符串键取值
 */
function readRowField(row: object, key: string): unknown {
  return Reflect.get(row, key)
}

/**
 * 批量勾选前置校验：未选行 / 批量启用要求 state==0 / 批量停用要求 state==1
 * 复刻旧 util.js:594-627（删除不校验 state）
 * 泛型签名：调用方直接传入具名实体数组（如 CrmStaffItem[]/PostItem[]）与真实主键名，
 * 彻底告别「先强转成松散的字符串索引记录数组」的旧写法
 */
export function checkBatchSelection<T extends { state?: number | string | null }>(
  rows: T[],
  op: BatchOp,
  idName?: keyof T & string
): BatchCheckResult {
  if (!rows || rows.length === 0) {
    return { isOk: false, error: '请选择需要操作的信息！' }
  }
  const ids = extractBatchIds(rows, idName ?? 'id')
  if (ids.length === 0) {
    return { isOk: false, error: '请选择需要操作的信息！' }
  }
  if (op === 'enable') {
    const hasEnabled = rows.some((row) => String(row.state ?? '') !== '0')
    if (hasEnabled) {
      return { isOk: false, error: '不能启用已经启用的信息！' }
    }
  }
  if (op === 'disable') {
    const hasDisabled = rows.some((row) => String(row.state ?? '') !== '1')
    if (hasDisabled) {
      return { isOk: false, error: '不能停用已经停用的信息！' }
    }
  }
  return { isOk: true, error: '' }
}

/**
 * 从选中行提取 id 数组并滤空（旧 util.checkBatchOption 的 param 部分）
 * 重载①：调用方知晓真实主键名（keyof T & string），享受键名编译期校验；
 * 重载②：兼容历史 object[] 调用点（idName 缺省为 'id'）
 */
export function extractBatchIds<T extends object>(
  rows: T[],
  idName: keyof T & string
): Array<number | string>
export function extractBatchIds(rows: object[], idName?: string): Array<number | string>
export function extractBatchIds(rows: object[], idName = 'id'): Array<number | string> {
  const ids: Array<number | string> = []
  for (const row of rows) {
    const id = readRowField(row, idName)
    // 复刻旧 filter 语义：剔除 undefined / null / 空串（空串不触发 ??，必须显式判定）
    if ((typeof id === 'number' || typeof id === 'string') && id !== '') {
      ids.push(id)
    }
  }
  return ids
}

/** 1/0 布尔标志展示（合同种类 isJoin 等） */
export function formatBoolFlag(value: unknown, trueText = '是', falseText = '否'): string {
  return String(value ?? '') === '1' ? trueText : falseText
}

/** 松散 id 相等（旧代码大量使用 == 比较数字/字符串 id） */
export function sameId(a: unknown, b: unknown): boolean {
  if (a === undefined || a === null || a === '' || b === undefined || b === null || b === '') {
    return false
  }
  return String(a) === String(b)
}

/** 员工合同类型名称映射（旧 StaffContract.vue:530-561 switch，default 其他合同） */
export function formatContractTypeName(value: unknown): string {
  const key = String(value ?? '')
  return STAFF_CONTRACT_TYPE_LABEL_MAP[key] || '其他合同'
}

/** 岗位类别展示（旧 Post.vue:21-25：0 基层员工 / 1 管理层员工 / 其他 '/'） */
export function formatStationType(value: unknown): string {
  if (String(value) === '0') {
    return '基层员工'
  }
  if (String(value) === '1') {
    return '管理层员工'
  }
  return '/'
}

/** 字符串安全转换（LI-094：旧 v.toString() 在 null 时崩溃） */
export function safeString(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

/**
 * 非空取值（后端 Jackson2Object 全局 null -> "" 陷阱防御）
 * 后端把 JSON null 序列化为空串，`val ?? fallback` 不会作用于空串、
 * 裸 `Number('')` 更会变成 0；枚举/ID/主键回填一律经本函数显式判空后取兜底值
 */
export function pickNonEmpty<T>(value: T | '' | null | undefined, fallback: T): T {
  return value !== '' && value != null ? value : fallback
}

/**
 * 枚举/ID 下拉值归一化（el-select 按 === 严格匹配 v-model 与 :value）
 * 后端 Integer 列经 Jackson 反序列化为数字、选项 :value 亦为数字，
 * 历史字符串 "1" 与空串 "" 必须归一，否则编辑回显裸编码。
 * 空串/null/undefined → fallback；有限数字 → 原样；纯整数字串 → Number；其余 → fallback
 */
export function toOptionNumber(value: unknown, fallback: number | ''): number | '' {
  if (value === '' || value === null || value === undefined) {
    return fallback
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback
  }
  const text = String(value).trim()
  return /^-?\d+$/.test(text) ? Number(text) : fallback
}
