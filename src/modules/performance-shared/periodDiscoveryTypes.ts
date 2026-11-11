/**
 * 绩效 V2 周期发现公共类型（T-0035 移植）
 *
 * 与旧 `periodDiscovery.js` 的宽松入参口径对应：后端契约字段显式声明，
 * 其余元数据经索引签名透传（不收敛旧响应结构）。
 */

/** 周期身份：periodType + periodKey 双键唯一确定一个考核周期 */
export interface PeriodIdentity {
  periodType: string
  periodKey: string
}

/** discover items 项：周期身份 + 服务端周期元数据（label/status/window/configWritable 等） */
export interface DiscoveredPeriod extends PeriodIdentity {
  label?: string
  periodStatus?: string
  windowStarted?: boolean
  configWritable?: boolean
  [key: string]: unknown
}

/** GET /periods/discover 的 data 形状（无游标/分页协议） */
export interface PeriodDiscoveryData {
  items: DiscoveredPeriod[]
  serverDefault: DiscoveredPeriod | null
}

/** HANDLING 权威解析结果（fail-closed 稳定记录，旧 :241 注释口径） */
export interface HandlingPeriodResolution {
  period: DiscoveredPeriod | null
  unavailable: boolean
  reason: string | null
}
