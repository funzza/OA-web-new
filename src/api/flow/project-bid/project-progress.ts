/**
 * 项目进度登记流程接口（/busi/projectProgress，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:139-147
 */

import { http } from '@/core/http'
import type { ProjectBidFlowPayload, ProjectBidWfInstParams, ProjectProgressDetail } from './types'

/**
 * 获取项目进度登记详情
 * 路径：GET /busi/projectProgress/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:139-141
 */
export function getProjectProgressInfoApi(
  params: ProjectBidWfInstParams
): Promise<ProjectProgressDetail> {
  return http.get<ProjectProgressDetail>('/busi/projectProgress/info', params)
}

/**
 * 保存项目进度登记
 * 路径：POST /busi/projectProgress/save
 * 对照旧前端 store/index.js:145-147；响应 data 为保存后的 wfInstId
 */
export function saveProjectProgressApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectProgress/save', payload)
}

/**
 * 提交项目进度登记（保存并启动流程）
 * 路径：POST /busi/projectProgress/submit
 * 对照旧前端 store/index.js:142-144
 */
export function submitProjectProgressApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/projectProgress/submit', payload)
}
