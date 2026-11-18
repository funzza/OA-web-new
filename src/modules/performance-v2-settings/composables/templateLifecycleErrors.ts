/**
 * 模板生命周期命令体装配与错误分流纯函数（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的确认体装配
 * （:1271-1291）与错误分流（:1348-1397）拆为模块级纯函数，与
 * useTemplateLifecycle（状态与管道）分离以满足 D18 单文件 ≤400 行。
 *
 * 契约零改动要点：
 * - enable/disable 的确认体带 `effectiveFromPeriod`（页面当前周期）；
 *   **delete 恰两字段 `{expectedVersion, reason}`，不带 effectiveFromPeriod**
 *   （后端 delete DTO 拒收未知字段，旧 :1283-1290 注释）
 * - 错误分流六分支顺序与旧一致：stale / frozen / inUse /
 *   PERF_IDEMPOTENCY_PAYLOAD_MISMATCH / 未知结果（页面级冻结）/ 其余已知
 */
import type { TemplatePeriodRef } from '../models/template-model'

/** 生命周期动作 */
export type TemplateLifecycleAction = 'enable' | 'disable' | 'delete'

/** 生命周期确认请求体 */
export interface TemplateLifecycleBody {
  effectiveFromPeriod?: TemplatePeriodRef
  expectedVersion?: number
  confirm?: boolean
  reason?: string
}

/**
 * 按动作装配确认体（旧 confirmLifecycle :1271-1291）。
 */
export function buildLifecycleBody(
  action: TemplateLifecycleAction,
  rootVersion: number | undefined,
  period: TemplatePeriodRef,
  reason: string
): TemplateLifecycleBody {
  if (action === 'enable') {
    return {
      effectiveFromPeriod: { periodType: period.periodType, periodKey: period.periodKey },
      expectedVersion: rootVersion,
      confirm: true
    }
  }
  if (action === 'disable') {
    return {
      effectiveFromPeriod: { periodType: period.periodType, periodKey: period.periodKey },
      expectedVersion: rootVersion,
      reason
    }
  }
  // delete：恰两字段，不带 effectiveFromPeriod（后端拒收未知字段）
  return { expectedVersion: rootVersion, reason }
}

/** 错误分流结果（旧 handleLifecycleError 的六分支归类） */
export type LifecycleErrorBranch =
  'stale' | 'frozen' | 'inUse' | 'idempotencyMismatch' | 'unknown' | 'known'

/** 分流谓词集合（共享层，注入以便单测替换） */
export interface LifecycleErrorPredicates {
  isStaleVersionError: (error: unknown) => boolean
  isFrozenError: (error: unknown) => boolean
  isInUseError: (error: unknown) => boolean
  isUnknownResultError: (error: unknown) => boolean
  isMissingResourceResult: (error: unknown) => boolean
  reasonOf: (error: unknown) => string | null
}

/**
 * 错误分流六分支（旧 handleLifecycleError :1348-1397，顺序逐条一致）。
 * 返回分支标识，由调用方执行对应的弹窗/刷新/冻结动作。
 */
export function classifyLifecycleError(
  error: unknown,
  predicates: LifecycleErrorPredicates
): LifecycleErrorBranch {
  if (predicates.isStaleVersionError(error)) return 'stale'
  if (predicates.isFrozenError(error)) return 'frozen'
  if (predicates.isInUseError(error)) return 'inUse'
  if (predicates.reasonOf(error) === 'PERF_IDEMPOTENCY_PAYLOAD_MISMATCH') {
    return 'idempotencyMismatch'
  }
  if (predicates.isUnknownResultError(error)) return 'unknown'
  return 'known'
}
