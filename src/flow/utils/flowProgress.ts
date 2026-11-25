/**
 * 流程表单填写进度与标题展示公共纯函数
 *
 * 统一沉淀 7 个流程子模块（`admin-seal-licence`、`fin-expense`、`hr-attendance`、
 * `hr-staff`、`project-bid`、`reimburse`）共享的字段非空判定、展示层标题空段收敛、
 * 分节必填/选填状态推导与缺失项收集逻辑。
 */

import type { FlowSectionStatus } from '../types'

export type { FlowSectionStatus }

/**
 * 判定流程表单字段是否已有有效填写值。
 * 防御后端 Jackson2Object 全局 `null -> ""` 陷阱：
 * - `null` / `undefined` -> `false`
 * - `Array` -> `length > 0`
 * - `Date` -> 合法时间戳（非 `Invalid Date`）
 * - `string` -> `trim().length > 0`
 * - `number` -> `Number.isFinite(value)`（显式保留数字 `0`）
 * - `boolean` -> `true`（显式保留布尔 `false`）
 * - 其余非空对象 -> `true`
 */
export function hasFlowFieldValue(value: unknown): boolean {
  if (value === null || value === undefined) {
    return false
  }
  if (Array.isArray(value)) {
    return value.length > 0
  }
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime())
  }
  if (typeof value === 'string') {
    return value.trim().length > 0
  }
  if (typeof value === 'number') {
    return Number.isFinite(value)
  }
  if (typeof value === 'boolean') {
    return true
  }
  return true
}

/**
 * 界面展示层清理新建空段导致的前导/尾部下划线与连续下划线（`__` / `_ _`）。
 * 注意：仅用于只读展示层，严禁用于改动提交给后端的 `wfTitle` 拼接协议（D17）。
 */
export function formatDisplayWfTitle(title: string | null | undefined, fallback = '—'): string {
  if (!title) {
    return fallback
  }
  const cleaned = title.replace(/_(?:\s*_)+/g, '_').replace(/^[\s_]+|[\s_]+$/g, '')
  return cleaned || fallback
}

/**
 * 必填分节状态推导：非编辑态或缺失数为 `0` 时返回 `'done'`，否则返回 `'todo'`。
 */
export function requiredStatus(isFormEdit: boolean, missingCount: number): FlowSectionStatus {
  return !isFormEdit || missingCount === 0 ? 'done' : 'todo'
}

/**
 * 选填分节状态推导：已有内容返回 `'done'`，否则返回 `'optional'`。
 */
export function optionalStatus(hasContent: boolean): FlowSectionStatus {
  return hasContent ? 'done' : 'optional'
}

/**
 * 收集 `[字段中文名, 字段值]` 列表中尚未填写的字段中文名清单。
 */
export function missingOf(items: ReadonlyArray<readonly [string, unknown]>): string[] {
  return items.filter(([, val]) => !hasFlowFieldValue(val)).map(([label]) => label)
}
