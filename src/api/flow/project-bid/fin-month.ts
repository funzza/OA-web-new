/**
 * 自营项目月底资金使用计划申请流程接口（/busi/finmonth，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:61-71
 *   （getfinmonth 为旧后端既有大小写拼写，接口契约零改动原样保留）
 */

import { http } from '@/core/http'
import type { FinMonthPlanDetail, ProjectBidFlowPayload, ProjectBidWfInstParams } from './types'

/**
 * 获取自营项目月底资金使用计划详情
 * 路径：GET /busi/finmonth/getfinmonth，参数 { wfInstId }
 * 对照旧前端 store/index.js:65-67
 */
export function getFinMonthApi(params: ProjectBidWfInstParams): Promise<FinMonthPlanDetail> {
  return http.get<FinMonthPlanDetail>('/busi/finmonth/getfinmonth', params)
}

/**
 * 保存自营项目月底资金使用计划
 * 路径：POST /busi/finmonth/save
 * 对照旧前端 store/index.js:61-63；响应 data 为保存后的 wfInstId
 */
export function saveFinMonthApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/finmonth/save', payload)
}

/**
 * 提交自营项目月底资金使用计划（保存并启动流程）
 * 路径：POST /busi/finmonth/submit
 * 对照旧前端 store/index.js:69-71
 */
export function submitFinMonthApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/finmonth/submit', payload)
}
