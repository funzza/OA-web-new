/**
 * 绩效 V2 周期发现公共契约类型
 *
 * 对照后端 PerformanceV2DiscoverPayload.java & PerformanceV2CycleDiscoveryOwner.java。
 * 下沉至 `src/types/` 供 `src/api/**` 与 `src/modules/performance-shared/` 单向复用，
 * 消除 `src/api/**` 对 `src/modules/**` 的反向依赖。
 */

/** 周期身份：periodType + periodKey 双键唯一确定一个考核周期 */
export interface PeriodIdentity {
  periodType: string
  periodKey: string
}

/** discover items 阶段截止时间（PerformanceV2CycleDiscoveryOwner.java:416-425） */
export interface DiscoveredPeriodDeadlines {
  selfReport?: string | null
  evaluator?: string | null
  mutual?: string | null
  final?: string | null
}

/** discover items 项：周期身份 + 服务端周期元数据（严格对齐 PerformanceV2DiscoverPayload.DiscoverItem 14 字段） */
export interface DiscoveredPeriod extends PeriodIdentity {
  label?: string
  businessPeriodStart?: string
  businessPeriodEnd?: string
  regime?: string
  periodStatus?: string
  stageStatus?: string | null
  entryClass?: string
  windowStarted?: boolean
  configWritable?: boolean
  deadlines?: DiscoveredPeriodDeadlines | null
  hardLockAt?: string | null
  version?: number | null
}

/** GET /periods/discover 的 data 形状（无游标/分页协议） */
export interface PeriodDiscoveryData {
  items: DiscoveredPeriod[]
  serverDefault: DiscoveredPeriod | null
}
