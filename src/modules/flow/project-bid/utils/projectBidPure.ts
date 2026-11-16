/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单共享纯函数（任务卡 T-0051）
 * 全部为无副作用纯函数，供 4 个分片 Subagent 的 composable 复用并便于单测。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/common/js/utils/util.js:108-141（format 字符串分支）、:143-166（formatTime）、
 *   :172-175（formatTimeStamp）、:544-556（getNowDate）
 * - src/common/js/utils/validator.js:48,54,75,84-86（url/positive 正则与 is_positive）
 * - 各表单 initformInfo()/getUploadData() 扁平化与「仅回填已声明键」模式
 *   （如 BailPayApply.vue:702-723、BidProject.vue:1033-1069、ForeignBusiCert.vue:430-455）
 */

/** 旧 validator.js:48 url 正则（BidProject.vue:684 同款，原样保留） */
const LEGACY_URL_REG = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?/

/** 旧 validator.js:54 positive 正则（is_positive 历史写法，原样保留） */
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 补零 */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/** 把入参安全转为 Date（无法解析返回 null；旧 util.format 的 replace 语义） */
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
 * （注意：旧版对 'yyyy-MM-dd' 字符串按 UTC 解析，东八区存在偏移，此处按契约零改动原样保留）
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
 * 日期值格式化为 yyyy-MM-dd 展示文本（展示侧）
 * 兼容 '' / null / Date / 13 位毫秒（串或数字）/ 10 位秒 / 'yyyy-MM-dd[ HH:mm:ss]' 字符串
 */
export function formatDateText(value: unknown): string {
  const date = toDate(value)
  if (!date) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** 当天日期（旧 util.getNowDate()，本地时区 yyyy-MM-dd） */
export function todayDateText(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/** 附件文件类型取文件名后缀（旧 BidProject.vue:826 / BidResult.vue:896-899 同款） */
export function extractFileType(fileName: unknown): string {
  const name = fileName === null || fileName === undefined ? '' : String(fileName)
  if (!name) return ''
  return name.substring(name.lastIndexOf('.') + 1)
}

/** 为附件列表补 fileType（旧代码回填附件后统一补后缀） */
export function withAttachFileType<T extends { fileName?: string; fileType?: string }>(
  attachs: T[]
): T[] {
  return (attachs || []).map((item) => ({
    ...item,
    fileType: item.fileType ?? extractFileType(item.fileName)
  }))
}

/**
 * 万元金额五位数提示判定（旧各表单 watch：Number(value) >= 10000 && isFormEdit && !hasShowX）
 * 例：BidProject.vue:651-666、BailPayApply.vue:459-482、ProjectPayApply.vue、FinMonthPlan.vue 等
 */
export function shouldPromptWanAmount(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  const num = Number(value)
  return Number.isFinite(num) && num >= 10000
}

/** 旧 validator.js:84-86 is_positive 语义（positive 正则命中或值松散等于 0） */
export function isPositiveNumber(value: unknown): boolean {
  if (value === 0) return true
  const text = value === null || value === undefined ? '' : String(value)
  return LEGACY_POSITIVE_REG.test(text) || text === '0'
}

/** 旧 validator.js:75 is_url 语义（BidProject.vue biddingUrl 校验同款） */
export function isUrlText(value: unknown): boolean {
  const text = value === null || value === undefined ? '' : String(value)
  return LEGACY_URL_REG.test(text)
}

/** 旧 validator.js:88-95 required 语义（value 非 null 且非空串） */
export function isRequiredFilled(value: unknown): boolean {
  return value !== null && value !== undefined && value !== ''
}

/**
 * 扁平化 { value } 包装的表单对象（旧 initformInfo/getUploadData 公共首步）
 * 例：BailPayApply.vue:702-708、ForeignBusiCert.vue:430-437
 */
export function flattenWrappedForm<T extends Record<string, { value?: unknown }>>(
  form: T
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(form || {})) {
    result[key] = field?.value
  }
  return result
}

/**
 * 「仅回填表单已声明键」合并（旧 getDetail 公共模式）
 * 例：BailPayApply.vue:609-613（res.data 覆盖 this.form 已声明键）
 * 注意：旧代码用 hasOwnProperty 判定，未声明的响应字段直接丢弃，行为原样保留。
 * source 容错为 unknown：各表单详情响应子实体（wfBaseMsg/业务体）为松散类型，
 * 非对象入参按无数据跳过，避免消费方重复强转。
 */
export function mergeDeclaredValues<T extends Record<string, unknown>>(
  target: T,
  source: unknown
): T {
  if (!source || typeof source !== 'object') return target
  const bag = target as Record<string, unknown>
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      bag[key] = value
    }
  }
  return target
}

/**
 * 构造默认流程标题（旧各表单 defWfTitle computed）
 * 例：BidProject.vue:746-748「申请人_项目名_项目登记申请」、
 * BailPayApply.vue:495-498「申请人_项目名_保证金支付申请」
 */
export function buildDefaultWfTitle(
  applyManName: unknown,
  subject: unknown,
  suffix: string
): string {
  const name = applyManName === null || applyManName === undefined ? '' : String(applyManName)
  const main = subject === null || subject === undefined ? '' : String(subject)
  return `${name}_${main}_${suffix}`
}

/**
 * 保函/外经证等选单回填的省市地址拼接（旧 onProjectOk：provinceName + cityName）
 * 例：ForeignBusiCert.vue:425、LetterOfGuaranteeApply.vue:1074
 */
export function joinProvinceCity(provinceName: unknown, cityName: unknown): string {
  const province = provinceName === null || provinceName === undefined ? '' : String(provinceName)
  const city = cityName === null || cityName === undefined ? '' : String(cityName)
  return `${province}${city}`
}
