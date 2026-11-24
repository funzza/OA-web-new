/**
 * 绩效 V2 配置完整性检查接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/preflightApi.js`（基准 commit 76d3468）：
 * - GET /cycles/{periodKey}（周期详情，权威聚合版本）
 * - POST /cycles/{periodKey}/preflight（权威完整性检查）
 *
 * 契约要点（旧 preflightApi.js 头注释）：
 * - 只有 GET /cycles/{periodKey} 返回的聚合 `version` 可作为检查命令的
 *   expectedVersion；`snapshotVersion` 是快照内容引用，绝不可替代
 * - 常规检查请求绝不点名内部运行模式：body 在本层仅由 expectedVersion 单一
 *   事实构成，任何调用方都无法附加 runMode（后端 PR #177：省略 runMode 即
 *   权威完整检查；生效模式由服务端作为证据回报，客户端不需要也不展示）
 * - 每次逻辑检查携带一个 Idempotency-Key；未知结果以完全相同的
 *   method/path/scope/payload/key 原样重放，输入变更绝不复用旧 key
 * - idempotencyKey 为调用方必传参数（旧 preflightApi.js:62 不回退生成）
 */
import { http } from '@/core/http'
import type { CycleDetailData, CycleDetailQuery, PreflightResultData } from './types'

/** V2 设置域公共路径前缀（旧 preflightApi.js:24 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 读取周期详情
 * 路径：GET /performance/appraisal/v2/cycles/{periodKey}
 * 对照旧 preflightApi.js:37-46。读操作：页面在该读上记录失败原因码，
 * 走 preserveResultError:true + showError:false。
 * @backend-debt(BD-654) PerformanceV2CycleController.java:110-125 业务拒绝走 HTTP 200 非 0 code（BD-002）
 */
export function getCycleDetail(
  periodKey: string,
  params?: CycleDetailQuery
): Promise<CycleDetailData> {
  return http.request<CycleDetailData>({
    method: 'GET',
    url: V2_BASE_PATH + '/cycles/' + encodeURIComponent(periodKey),
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 执行周期配置完整性检查
 * 路径：POST /performance/appraisal/v2/cycles/{periodKey}/preflight
 * 对照旧 preflightApi.js:57-66。
 *
 * 请求体仅 `{ expectedVersion }` —— 与旧实现逐字段一致，绝不附加 runMode。
 *
 * @param periodKey 考核周期键（如 '2026-Q3'）
 * @param expectedVersion getCycleDetail 返回的周期聚合版本
 * @param idempotencyKey 本次逻辑命令的 Idempotency-Key（必传，不回退生成）
 * @backend-debt(BD-650) PerformanceV2CycleController.java:129-142 原始 byte[] 接收载荷（BD-002）
 * @backend-debt(BD-654) 预检阻断项以动态投影嵌套返回
 */
export function runPreflight(
  periodKey: string,
  expectedVersion: number,
  idempotencyKey: string
): Promise<PreflightResultData> {
  return http.request<PreflightResultData>({
    method: 'POST',
    url: V2_BASE_PATH + '/cycles/' + encodeURIComponent(periodKey) + '/preflight',
    data: { expectedVersion },
    headers: { 'Idempotency-Key': idempotencyKey },
    preserveResultError: true,
    showError: false
  })
}
