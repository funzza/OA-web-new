/**
 * 员工考核进度解析公共守卫（T-0040）
 *
 * 从 progressParse.ts 拆出的纯类型守卫与错误工厂（满足单文件 400 行门禁；
 * 行为与旧 progressModel.js :201-219、:621-639 一致）。供行解析与信封解析
 * 两个文件共用，无循环依赖。
 */
import type { ProgressPeriodIdentity } from '@/api/performance-v2-hr/progress'

/** 严格解析失败错误（name 固定，页面据此走 fail-closed 文案，旧 :201-206） */
export function invalidEnvelope(message: string): Error {
  const error = new Error(message)
  error.name = 'ProgressResponseError'
  ;(error as { code?: unknown }).code = 'PERF_INTERNAL_ERROR'
  return error
}

/** 是否严格解析失败（ProgressResponseError） */
export function isProgressResponseError(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    (error as { name?: unknown }).name === 'ProgressResponseError'
  )
}

export function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value && value > 0
  )
}

export function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value && value >= 0
  )
}

export function isPeriodIdentity(value: unknown): value is ProgressPeriodIdentity {
  return Boolean(
    value &&
    typeof (value as ProgressPeriodIdentity).periodType === 'string' &&
    (value as ProgressPeriodIdentity).periodType &&
    typeof (value as ProgressPeriodIdentity).periodKey === 'string' &&
    (value as ProgressPeriodIdentity).periodKey
  )
}

export function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** 分值：整数或 null（旧 isNullableScoreInteger :637-639） */
export function isNullableScoreInteger(value: unknown): boolean {
  return (
    value === null ||
    (typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value)
  )
}

/** 闭枚举字符串校验（旧 requireStringEnum :682-687） */
export function requireStringEnum<T extends string>(
  actual: unknown,
  allowed: readonly T[],
  fieldName: string
): T {
  if (typeof actual !== 'string' || allowed.indexOf(actual as T) === -1) {
    throw invalidEnvelope('员工考核进度 ' + fieldName + ' 值无效')
  }
  return actual as T
}
