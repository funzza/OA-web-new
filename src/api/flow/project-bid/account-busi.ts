/**
 * 项目开销续户申请流程接口（/busi/accoutbusi，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:123-135
 * 注意：旧后端路径拼写为 accoutbusi（少一个 n），接口契约零改动原样保留（任务卡 §4.2）。
 */

import { http } from '@/core/http'
import type { AccountBusiDetail, ProjectBidFlowPayload, ProjectBidWfInstParams } from './types'

/**
 * 获取项目开销续户申请详情
 * 路径：GET /busi/accoutbusi/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:133-135
 */
export function getAccountBusiInfoApi(params: ProjectBidWfInstParams): Promise<AccountBusiDetail> {
  return http.get<AccountBusiDetail>('/busi/accoutbusi/info', params)
}

/**
 * 保存项目开销续户申请
 * 路径：POST /busi/accoutbusi/save
 * 对照旧前端 store/index.js:123-125；响应 data 为保存后的 wfInstId
 */
export function saveAccountBusiApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/accoutbusi/save', payload)
}

/**
 * 提交项目开销续户申请（保存并启动流程）
 * 路径：POST /busi/accoutbusi/submit
 * 对照旧前端 store/index.js:128-130
 */
export function submitAccountBusiApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/accoutbusi/submit', payload)
}
