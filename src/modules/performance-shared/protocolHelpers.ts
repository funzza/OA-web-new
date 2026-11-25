/**
 * 绩效 V2 共享协议辅助函数（错误构造与启用版本标识归类）
 *
 * 收敛来源（phase0-code-and-type-baseline.md §5.2.2 表 5-5）：
 * - `codedError` / `CodedPerformanceError`：对齐 `officialResultModel.ts:140`、
 *   `mutualWithdrawModel.ts:40`、`employeeReplaceModel.ts:108`、`scoreWithdrawModel.ts:92`；
 * - `normalizeEnabledVersionId`：严格对齐 `department-shared.ts:42` 与
 *   `template-scheme-options.ts:60`（SPEC API-P0-V2-EMPLOYEE-TEMPLATE-SCHEME-BINDING）：
 *   正安全整数 → `OK`、显式 `null` → `UNAVAILABLE`、缺失 `undefined`/空串 `""`/非法值 → `INVALID`。
 */
import { isPositiveInteger } from '@/core/utils/valueGuards'

/** 携带稳定域原因码 `code` 的绩效协议错误 */
export interface CodedPerformanceError extends Error {
  code: string
}

/**
 * 构造携带稳定域原因码 `code` 的错误实例（可选自定义 `name`，供模型校验与响应解析共用）。
 */
export function codedError(code: string, message: string, name?: string): CodedPerformanceError {
  const error: CodedPerformanceError = Object.assign(new Error(message), { code })
  if (name) {
    error.name = name
  }
  return error
}

/** `enabledVersionId` 原始字段的三态归类标签 */
export type EnabledVersionIdKind = 'OK' | 'UNAVAILABLE' | 'INVALID'

/** `enabledVersionId` 归类结果 */
export interface NormalizedEnabledVersionId {
  kind: EnabledVersionIdKind
  id: number | null
}

/** 同义别名（兼容部门域既有 `EnabledVersionIdentity` 命名） */
export type EnabledVersionIdentity = NormalizedEnabledVersionId

/**
 * 归类后端列表行中的 `enabledVersionId` 原始值：
 * - 显式 `null` → `{ kind: 'UNAVAILABLE', id: null }`（本期尚未启用，渲染为禁用项）
 * - 字段缺失 `undefined`、Jackson 空串 `""`、非整数、`<= 0` 或超安全整数上限 → `{ kind: 'INVALID', id: null }`
 * - 正安全整数（`1..Number.MAX_SAFE_INTEGER`）→ `{ kind: 'OK', id: raw }`
 */
export function normalizeEnabledVersionId(raw: unknown): NormalizedEnabledVersionId {
  if (raw === null) {
    return { kind: 'UNAVAILABLE', id: null }
  }
  if (raw === undefined) {
    return { kind: 'INVALID', id: null }
  }
  if (!isPositiveInteger(raw) || !Number.isSafeInteger(raw)) {
    return { kind: 'INVALID', id: null }
  }
  return { kind: 'OK', id: raw }
}

/**
 * 为 `UNAVAILABLE`（`enabledVersionId === null`）列表行生成唯一非数字哨兵值，
 * 避免与未触碰下拉的 `null` 值冲突。
 */
export function unavailableOptionValue(key: unknown): string {
  return '__UNAVAILABLE_' + String(key) + '__'
}
