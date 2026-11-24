/**
 * 绩效 V2 考评接口内部助手（任务卡 T-0039 / T-0079 加固）
 *
 * 仅供本 api 目录各域文件复用：统一请求选项、本地前置校验守卫、整数判定、
 * 单目标选择器解析与预览命令包装。不对外导出（index.ts 桶导出不包含本文件）。
 *
 * @backend-debt(BD-002) 后端 BaseExceptionHandler.java:70-86 将绩效 V2 领域异常统一转译为 HTTP 200 + Result(code=-1, data.reasonCode)，需通过 preserveResultError 保留原始 Result 供 reasonCode 分类。
 * @backend-debt(BD-670) 绩效 V2 写接口统一接收原始字节流 @RequestBody byte[] 并经 PerformanceV2ResultResponses.java:26-52 对 Result 做字符串往返序列化以支持幂等重放，缺乏强 Schema 与单端点字节上限守卫。
 * @security-debt(SEC-671) 绩效 V2 自评、评分评语、互评与异议申诉等自由文本跨角色流转，须在渲染层保持纯文本/净化输出边界。
 */

import type { OaRequestOptions } from '@/core/http'
import {
  extractOaFailedResult,
  extractOaFailureReason,
  isOaFailedResult,
  type OaFailedResult,
  type OaFailedResultData
} from '@/types/api'
import type { PreviewBody } from './deptResultTypes'
import type { V2RequestOptions } from './types'

/** 本地前置校验失败错误类型：同时满足 Error 与统一业务失败信封 OaFailedResult 契约 */
export type PerfV2LocalGuardError<TReason extends string = string> = Error &
  OaFailedResult<TReason> & {
    code: number
    data: OaFailedResultData<TReason> & { reasonCode: TReason; details: unknown[] }
  }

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
 * 返回结构完全符合 T-0076 统一失败信封 OaFailedResult，可直接被 isOaFailedResult /
 * extractOaFailedResult / extractOaFailureReason 识别。
 * @param name - 旧工场的 error.name（空串表示不覆写，保持默认 'Error'）
 * @param message - 可直接展示的中文错误说明
 * @param reasonCode - 稳定域原因码
 */
export function localGuardError<TReason extends string = string>(
  name: string,
  message: string,
  reasonCode: TReason
): PerfV2LocalGuardError<TReason> {
  const data: OaFailedResultData<TReason> & { reasonCode: TReason; details: unknown[] } = {
    reasonCode,
    details: []
  }
  const error: PerfV2LocalGuardError<TReason> = Object.assign(new Error(message), {
    code: -1,
    data
  })
  if (name) {
    error.name = name
  }
  return error
}

export { isOaFailedResult, extractOaFailedResult, extractOaFailureReason }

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
