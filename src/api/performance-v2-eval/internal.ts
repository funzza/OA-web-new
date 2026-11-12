/**
 * 绩效 V2 考评接口内部助手（任务卡 T-0039）
 *
 * 仅供本 api 目录各域文件复用：统一请求选项、本地前置校验守卫、整数判定、
 * 单目标选择器解析与预览命令包装。不对外导出（index.ts 桶导出不包含本文件）。
 */

import type { OaRequestOptions } from '@/core/http'
import type { PreviewBody } from './deptResultTypes'
import type { V2RequestOptions } from './types'

/** V2 读与命令统一请求选项：保留业务失败 Result 供 reasonCode 分类，页面统一展示错误 */
export const V2_REQUEST_OPTIONS: OaRequestOptions = {
  preserveResultError: true,
  showError: false
}

/** 提交类命令选项：在统一选项之上携带幂等键请求头（预览类接口禁用本助手） */
export function idempotentOptions(idempotencyKey: string): V2RequestOptions {
  return {
    preserveResultError: true,
    showError: false,
    headers: { 'Idempotency-Key': idempotencyKey }
  }
}

/** 正整数判定（旧 objectionHandleApi.js:37-40 等各域同款） */
export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

/** 非负整数判定（旧 finalRatingApi.js:69-71） */
export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

/**
 * 本地前置校验失败错误：对齐旧各 api 文件 invalid*Error 工厂（发请求前抛出，
 * code=-1 且 data 携带 reasonCode/details，页面按保留失败 Result 同款分类）。
 * @param name - 旧工场的 error.name（空串表示不覆写，保持默认 'Error'）
 * @param message - 可直接展示的中文错误说明
 * @param reasonCode - 稳定域原因码
 */
export function localGuardError(
  name: string,
  message: string,
  reasonCode: string
): Error & { code: number; data: { reasonCode: string; details: unknown[] } } {
  const error = new Error(message) as Error & {
    code: number
    data: { reasonCode: string; details: unknown[] }
  }
  if (name) {
    error.name = name
  }
  error.code = -1
  error.data = { reasonCode, details: [] }
  return error
}

/**
 * 单目标选择器解析：数字直接作为 orgId，对象取 orgId 字段，其余为 null
 * （旧 officialResultApi.js:55-63 resolveOrgId / departmentHistoryApi.js:46-54）。
 */
export function resolveOrgId(options: unknown): number | null {
  if (typeof options === 'number') {
    return options
  }
  if (options && typeof options === 'object' && (options as { orgId?: unknown }).orgId != null) {
    return (options as { orgId: number }).orgId
  }
  return null
}

/**
 * 预览体包装：入参兼容裸 commandDraft 或 {commandDraft} 包装，统一回包
 * {commandDraft}（旧 officialResultApi.js:202-207 / mutualWithdrawApi.js:182-187）。
 */
export function wrapPreviewBody<T>(commandDraftOrBody: T | PreviewBody<T>): PreviewBody<T> {
  const wrapped = commandDraftOrBody as PreviewBody<T> | null
  if (wrapped && typeof wrapped === 'object' && (wrapped as PreviewBody<T>).commandDraft) {
    return { commandDraft: (wrapped as PreviewBody<T>).commandDraft }
  }
  return { commandDraft: commandDraftOrBody as T }
}
