/**
 * 跨模块日期格式化与分页跳转公共纯函数
 *
 * 统一承接全仓 13 位毫秒时间戳、10 位秒级时间戳、数字串时间戳、ISO / `YYYY-MM-DD` /
 * `YYYY/MM/DD` 日期串与 `Date` 对象的安全格式化，以及分页跳转页码合法性校验；
 * 显式防御后端 Jackson2Object 全局 `null -> ""` 序列化陷阱（杜绝 `Number("") === 0`
 * 误算为 `1970-01-01` 或合法页码）。
 */

const YMD_PATTERN = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/
const YMD_TIME_PATTERN =
  /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?$/

/** 两位整数补零（如 `3 -> "03"`、`12 -> "12"`） */
export function pad2(num: number): string {
  return String(num).padStart(2, '0')
}

function buildValidLocalDate(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
  seconds = 0,
  ms = 0
): Date | null {
  const date = new Date(year, month - 1, day, hours, minutes, seconds, ms)
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hours ||
    date.getMinutes() !== minutes ||
    date.getSeconds() !== seconds
  ) {
    return null
  }
  return date
}

function parseDateValue(value: unknown): Date | null {
  if (value === null || value === undefined) {
    return null
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    // 兼容 10 位秒级与 13 位毫秒级时间戳；0 等极小值直接按毫秒 epoch 解析
    const ms = Math.abs(value) >= 1e9 && Math.abs(value) < 1e11 ? value * 1000 : value
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  // 显式拦截后端 Jackson `null -> ""` 与纯空白字符串，防止 `Number("") === 0` 变 1970-01-01
  if (text.length === 0) {
    return null
  }
  if (/^\d{13}$/.test(text)) {
    const date = new Date(Number(text))
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (/^\d{10}$/.test(text)) {
    const date = new Date(Number(text) * 1000)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const ymdMatch = YMD_PATTERN.exec(text)
  if (ymdMatch) {
    return buildValidLocalDate(Number(ymdMatch[1]), Number(ymdMatch[2]), Number(ymdMatch[3]))
  }

  const ymdTimeMatch = YMD_TIME_PATTERN.exec(text)
  if (ymdTimeMatch) {
    return buildValidLocalDate(
      Number(ymdTimeMatch[1]),
      Number(ymdTimeMatch[2]),
      Number(ymdTimeMatch[3]),
      Number(ymdTimeMatch[4]),
      Number(ymdTimeMatch[5]),
      ymdTimeMatch[6] ? Number(ymdTimeMatch[6]) : 0,
      ymdTimeMatch[7] ? Number(ymdTimeMatch[7].padEnd(3, '0')) : 0
    )
  }

  // ISO 8601 带时区标识（Z 或 ±HH:MM）直接交由原生 Date 解析
  if (/[Zz]$|[+-]\d{2}:?\d{2}$/.test(text)) {
    const isoDate = new Date(text)
    return Number.isNaN(isoDate.getTime()) ? null : isoDate
  }

  const normalized = new Date(text.replace(/-/g, '/'))
  if (!Number.isNaN(normalized.getTime())) {
    return normalized
  }
  const fallbackDate = new Date(text)
  return Number.isNaN(fallbackDate.getTime()) ? null : fallbackDate
}

/**
 * 安全日期格式化（支持 `YYYY`、`MM`、`DD`、`HH`、`mm`、`ss` 占位令牌）。
 * 空值、`""`、纯空白或非法日期返回 `fallback`（默认 `""`）。
 */
export function formatDateSafe(value: unknown, pattern = 'YYYY-MM-DD', fallback = ''): string {
  const date = parseDateValue(value)
  if (!date) {
    return fallback
  }
  const tokens: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MM: pad2(date.getMonth() + 1),
    DD: pad2(date.getDate()),
    HH: pad2(date.getHours()),
    mm: pad2(date.getMinutes()),
    ss: pad2(date.getSeconds())
  }
  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => tokens[token] ?? token)
}

/**
 * 日期文本格式化（默认 `YYYY-MM-DD`，支持自定义模板与空值兜底文案）。
 */
export function formatDateText(value: unknown, pattern = 'YYYY-MM-DD', fallback = ''): string {
  return formatDateSafe(value, pattern, fallback)
}

/**
 * 日期格式化为 `YYYY-MM-DD`（空值或非法日期返回 `fallback`，默认 `""`）。
 */
export function formatDateYmd(value: unknown, fallback = ''): string {
  return formatDateSafe(value, 'YYYY-MM-DD', fallback)
}

/**
 * 将后端日期值转换为 `el-date-picker`（`value-format="YYYY-MM-DD"`）输入值。
 */
export function toDateInputValue(value: unknown, fallback = ''): string {
  return formatDateSafe(value, 'YYYY-MM-DD', fallback)
}

function parseFinitePageNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length === 0) {
      return null
    }
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/**
 * 分页页码跳转合法性判定：要求 `toPage` 与 `pages` 均为有限整数且满足 `1 <= toPage <= pages`。
 * 显式拦截后端 Jackson 空串 `""`、`null`、`undefined`、`NaN`、非整数与越界页码。
 */
export function isPageJumpOk(toPage: unknown, pages: unknown): boolean {
  const target = parseFinitePageNumber(toPage)
  const total = parseFinitePageNumber(pages)
  if (target === null || total === null) {
    return false
  }
  return (
    Number.isInteger(target) &&
    Number.isInteger(total) &&
    total >= 1 &&
    target >= 1 &&
    target <= total
  )
}
