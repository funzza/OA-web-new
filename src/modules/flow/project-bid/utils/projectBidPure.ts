/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单共享纯函数
 * 全部为无副作用纯函数，供模块 composable 复用并便于单测。
 */

import { formatDateYmd } from '@/core/utils/dateFormat'

/** URL 校验正则（补齐首尾 ^...$ 锚点阻断 javascript:...//http://... 伪协议，SEC-015） */
const LEGACY_URL_REG = /^http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?$/i

/** 正数正则（原样保留历史校验口径） */
const LEGACY_POSITIVE_REG = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/**
 * 时间转毫秒时间戳（提交侧）
 * 空值返回 ''，否则 new Date(value).getTime()
 * （注意：对 'yyyy-MM-dd' 字符串按 UTC 解析，东八区存在偏移，按契约零改动原样保留）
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
  return formatDateYmd(value)
}

/** 当天日期（本地时区 yyyy-MM-dd） */
export function todayDateText(): string {
  return formatDateYmd(new Date())
}

/** 附件文件类型取文件名后缀 */
export function extractFileType(fileName: unknown): string {
  const name = fileName === null || fileName === undefined ? '' : String(fileName)
  if (!name) return ''
  return name.substring(name.lastIndexOf('.') + 1)
}

/** 为附件列表补 fileType */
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
 * 例：BidProject.vue、BailPayApply.vue、ProjectPayApply.vue、FinMonthPlan.vue 等
 */
export function shouldPromptWanAmount(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return false
  const num = Number(value)
  return Number.isFinite(num) && num >= 10000
}

/** 非负数值判定（positive 正则命中或值松散等于 0） */
export function isPositiveNumber(value: unknown): boolean {
  if (value === 0) return true
  const text = value === null || value === undefined ? '' : String(value)
  return LEGACY_POSITIVE_REG.test(text) || text === '0'
}

/** 旧 validator.js:75 is_url 语义（SEC-015 补齐锚点阻断伪协议注入） */
export function isUrlText(value: unknown): boolean {
  const text = value === null || value === undefined ? '' : String(value).trim()
  return LEGACY_URL_REG.test(text)
}

/** 旧 validator.js:88-95 required 语义（value 非 null 且非空串） */
export function isRequiredFilled(value: unknown): boolean {
  return value !== null && value !== undefined && value !== ''
}

/**
 * 扁平化 { value } 包装的表单对象（旧 initformInfo/getUploadData 公共首步）
 * 例：BailPayApply.vue、ForeignBusiCert.vue
 */
export function flattenWrappedForm<T extends object>(form: T): { [K in keyof T]: unknown } {
  const result = {} as { [K in keyof T]: unknown }
  for (const [key, field] of Object.entries(form || {})) {
    const val =
      field && typeof field === 'object' && 'value' in field
        ? Reflect.get(field, 'value')
        : undefined
    Reflect.set(result, key, val)
  }
  return result
}

/**
 * 「仅回填表单已声明键」合并（旧 getDetail 公共模式）
 * 例：BailPayApply.vue（res.data 覆盖 this.form 已声明键）
 * 注意：旧代码用 hasOwnProperty 判定，未声明的响应字段直接丢弃，行为原样保留。
 */
export function mergeDeclaredValues<T extends object>(target: T, source: unknown): T {
  if (!source || typeof source !== 'object') return target
  for (const [key, value] of Object.entries(source)) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      Reflect.set(target, key, value)
    }
  }
  return target
}

/**
 * 安全写入表单单个已声明字段（供 FlowFieldGrid @change 单键写回使用）
 */
export function setFormField<T extends object>(target: T, key: string, value: unknown): void {
  if (Object.prototype.hasOwnProperty.call(target, key)) {
    Reflect.set(target, key, value)
  }
}

/**
 * 安全合并已声明字段补丁（供 FlowFieldGrid @update:model-value 或联动 patch 使用）
 */
export function assignFormValues<T extends object>(target: T, patch: object): void {
  for (const [key, value] of Object.entries(patch)) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      Reflect.set(target, key, value)
    }
  }
}

/**
 * 构造默认流程标题（旧各表单 defWfTitle computed）
 * 例：BidProject.vue「申请人_项目名_项目登记申请」
 * BailPayApply.vue「申请人_项目名_保证金支付申请」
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
