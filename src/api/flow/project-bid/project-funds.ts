/**
 * 工程款支付与工程项目请款申请流程接口（任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:89-101（/busi/bidPay 三件套）
 * - src/store/modules/flow/form/project_manage/index.js:106-118（/busi/projectFunds 三件套）
 */

import { http } from '@/core/http'
import type {
  BidPayDetail,
  ProjectFundsDetail,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取工程款支付申请详情
 * 路径：GET /busi/bidPay/getBidPay，参数 { wfInstId }
 * 对照旧前端 store/index.js:99-101
 */
export function getBidPayApi(params: ProjectBidWfInstParams): Promise<BidPayDetail> {
  return http.get<BidPayDetail>('/busi/bidPay/getBidPay', params)
}

/**
 * 保存工程款支付申请
 * 路径：POST /busi/bidPay/save
 * 对照旧前端 store/index.js:89-91；响应 data 为保存后的 wfInstId
 */
export function saveBidPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidPay/save', payload)
}

/**
 * 提交工程款支付申请（保存并启动流程）
 * 路径：POST /busi/bidPay/submit
 * 对照旧前端 store/index.js:94-96
 */
export function submitBidPayApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/bidPay/submit', payload)
}

/**
 * 获取工程项目请款申请详情
 * 路径：GET /busi/projectFunds/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:116-118
 */
export function getProjectFundsInfoApi(
  params: ProjectBidWfInstParams
): Promise<ProjectFundsDetail> {
  return http.get<ProjectFundsDetail>('/busi/projectFunds/info', params)
}

/**
 * 保存工程项目请款申请
 * 路径：POST /busi/projectFunds/save
 * 对照旧前端 store/index.js:106-108；响应 data 为保存后的 wfInstId
 */
export function saveProjectFundsApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectFunds/save', payload)
}

/**
 * 提交工程项目请款申请（保存并启动流程）
 * 路径：POST /busi/projectFunds/submit
 * 对照旧前端 store/index.js:111-113
 */
export function submitProjectFundsApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/projectFunds/submit', payload)
}
