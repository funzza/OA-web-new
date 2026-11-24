/**
 * 绩效 V2 周期发现接口（任务卡 T-0039）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/schemeApi.js:23-56 discoverPeriods；URL/方法/参数零改动。
 * schemeApi 其余函数（schemes 配置面）归属 T-0038/T-0040/T-0041，不在本模块承接。
 */

import { CODE_SUCCESS, http } from '@/core/http'
import { V2_REQUEST_OPTIONS } from './internal'
import type { PerfV2DiscoveryData, PerfV2DiscoveryResult } from './types'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** discoverPeriods 查询参数：entryClass 由共享周期 mixin 按页面路由解析 */
export interface DiscoverPeriodsQuery {
  entryClass?: string
  periodType?: string
}

/**
 * 周期发现：企业范围内周期元数据，返回 data.items + data.serverDefault，
 * 无游标/分页，空结果即显式空态，绝不猜测当前月/季。
 * 路径：GET /performance/appraisal/v2/periods/discover
 * 后端定位：PerformanceV2CycleController.java:74-103；PerformanceV2DiscoverPayload.java:13-120
 * 依据：旧 schemeApi.js:39-56（discoverPeriods）——无参调用省略 entryClass
 * （后端 COMPAT 联合负载），未知键（如过期游标）不发送。
 *
 * @backend-debt(BD-001) 后端 Jackson2Object 全局将 null 转为 ""，本端点仅在 PerformanceV2DiscoverPayload.java:77,114 局部覆写 serverDefault 与 item.version 的 null 序列化器，其余可空元数据仍受空串污染。
 * @backend-debt(BD-007) 未传 entryClass 时静默退回旧版 COMPAT 联合响应语义，且与前端剥壳口径存在信封回包桥接。
 * @backend-debt(BD-671) GET /periods/discover 为规避全局 Jackson2Object 空串化在单端点打补丁，并保留 COMPAT 过渡分支。
 *
 * 回包口径：旧适配器成功 resolve 完整 Result；新 core http 成功路径解包
 * Result.data（src/core/http/instance.ts:228），而 T-0035 usePeriodDiscovery
 * 注入契约要求 resolve 值携带 .data（performance-shared/periodDiscovery.ts:253
 * parsePeriodDiscovery 读 result.data.items），故此处以保留成功码的最小
 * Result 形状回包；业务失败仍按 preserveResultError 语义 reject，
 * denied-period 的 reasonCode 分类不受影响。
 */
export function discoverPeriods(params?: DiscoverPeriodsQuery): Promise<PerfV2DiscoveryResult> {
  let query: DiscoverPeriodsQuery | undefined
  if (params && (params.entryClass || params.periodType)) {
    query = {}
    if (params.entryClass) query.entryClass = params.entryClass
    if (params.periodType) query.periodType = params.periodType
  }
  return http
    .get<PerfV2DiscoveryData>(V2_BASE_PATH + '/periods/discover', query, V2_REQUEST_OPTIONS)
    .then((data) => ({ code: CODE_SUCCESS, data }))
}
