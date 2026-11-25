/**
 * 绩效 V2 周期发现公共类型（T-0035 移植，T-0084 对齐 src/types/performance-period.ts 单一真相源）
 *
 * 对照后端 PerformanceV2DiscoverPayload.java & PerformanceV2CycleDiscoveryOwner.java。
 */
import type { DiscoveredPeriod } from '@/types/performance-period'

export type {
  DiscoveredPeriod,
  DiscoveredPeriodDeadlines,
  PeriodDiscoveryData,
  PeriodIdentity
} from '@/types/performance-period'

/** HANDLING 权威解析结果（fail-closed 稳定记录，旧 :241 注释口径） */
export interface HandlingPeriodResolution {
  period: DiscoveredPeriod | null
  unavailable: boolean
  reason: string | null
}
