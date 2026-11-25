/**
 * 跨层公共基础值与周期标识守卫
 *
 * 供 `src/core/`、`src/api/` 与 `src/modules/` 单向复用，消除各模块内联重复守卫并
 * 防御后端 Jackson2Object 全局 `null -> ""` 序列化陷阱。
 */

/** 最小周期身份契约（兼容 MONTHLY / QUARTERLY / ANNUAL 等全部后端权威 periodType） */
export interface PeriodIdentityLike {
  periodType: string
  periodKey: string
}

/**
 * 严格正整数守卫（仅接受有限正整数 number）。
 * 显式拒绝后端 Jackson 空串 `""`、数字字符串、`NaN`、`Infinity`、`0`、负数与小数。
 */
export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value > 0
}

/**
 * 严格非负整数守卫（仅接受有限非负整数 number）。
 * 与证照域兼容字符串入参的守卫保持隔离，绝不隐式把 `""` 或数字串转为 `0`。
 */
export function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0
  )
}

/** 非空非纯空白字符串守卫 */
export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/** 字符串裁剪为空兜底 `null`；非字符串输入返回 `null` */
export function trimToNull(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/** 字符串裁剪为空兜底 `""`；非字符串输入返回 `""` */
export function trimToEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * 标量空值判定（抵御后端 Jackson `null -> ""`）。
 * 仅对 `null`、`undefined` 与纯空白字符串返回 `true`；显式保留数字 `0` 与布尔 `false` 为非空。
 */
export function isEmptyScalar(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim().length === 0)
  )
}

/**
 * 周期身份结构守卫：要求非 `null` 非数组对象且 `periodType`、`periodKey` 均为非空非纯空白字符串。
 * 兼容 `MONTHLY`、`QUARTERLY`、`ANNUAL` 等全部后端权威 `periodType` 值，不做白名单截断。
 */
export function isPeriodIdentity(value: unknown): value is PeriodIdentityLike {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const periodType: unknown = Reflect.get(value, 'periodType')
  const periodKey: unknown = Reflect.get(value, 'periodKey')
  return isNonblankString(periodType) && isNonblankString(periodKey)
}
