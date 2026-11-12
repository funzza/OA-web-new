/**
 * 个人考核结果命令共享类型与助手（T-0039）
 *
 * 确认/异议命令 composable 共用的保留命令形状、页面上下文注入面与严格
 * 重放同一性助手。移植自旧 `PersonalResult.vue`（只读参照 76d3468 基准）。
 */
import type { PerfV2Period } from '@/api/performance-v2-eval'
import type { ConfirmationProjection, PublishedDisplay } from './personalResultModel'

/** 保留的未决确认命令（旧 pendingConfirmCommand，PersonalResult.vue:975-983） */
export interface PendingConfirmCommand {
  resultId: number
  period: PerfV2Period
  expectedVersion: number
  idempotencyKey: string
  confirmationId: unknown
  roundNo: unknown
  replayed: boolean
}

/** 保留的未决异议命令（旧 pendingObjectionCommand，:1158-1166） */
export interface PendingObjectionCommand {
  resultId: number
  period: PerfV2Period
  reason: string
  evaluatorIds: number[]
  expectedVersion: number
  idempotencyKey: string
  replayed: boolean
}

/** 命令 composable 的页面上下文注入（读取器全部函数化，保持解耦可测） */
export interface PersonalResultCommandContext {
  /** 当前已发布展示投影 */
  published: () => PublishedDisplay | null
  /** 当前确认投影（可能诚实缺席） */
  confirmation: () => ConfirmationProjection | null
  /** 确认/异议动作是否可提供（权限码 && 后端动作均严格 true） */
  canOfferConfirm: () => boolean
  canOfferObjection: () => boolean
  /** 是否已选中发现周期 */
  hasValidPeriod: () => boolean
  /** 当前周期请求参数（发现列表内身份） */
  getPeriodParams: () => { periodType: string | null; periodKey: string | null }
  /** 当前选择器周期（重试前周期一致性校验） */
  selectedPeriod: () => { periodType: string | null; periodKey: string | null }
  /** 刷新 GET /results/me（携带命令捕获的原周期） */
  loadResult: (periodOverride?: PerfV2Period | null) => Promise<unknown>
  /** 写成功后刷新是否失败（resultError/resultDenied/resultPeriodInvalid 任一） */
  resultRefreshFailed: () => boolean
}

/** 保留命令的异议考核人选择严格重放同一性（旧 sameEvaluatorIds，:415-417） */
export function sameEvaluatorIds(left: number[], right: number[]): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** 周期身份完整且为字符串时构造 PerfV2Period，否则 null */
export function toPeriodIdentity(
  period: { periodType: string | null; periodKey: string | null } | null
): PerfV2Period | null {
  if (!period || !period.periodType || !period.periodKey) return null
  return { periodType: period.periodType, periodKey: period.periodKey }
}
