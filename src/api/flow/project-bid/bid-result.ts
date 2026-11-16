/**
 * 中标结果反馈流程接口（/busi/bidResult/*，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidResult.vue:890（get）
 * - src/views/flow/form/bid_manage/BidResult.vue:1070（submit）
 * - src/views/flow/form/bid_manage/BidResult.vue:1240（save）
 * - src/views/flow/form/bid_manage/BidResult.vue:842（getLowerRate，下浮率试算）
 * 说明：旧 BidResult.vue 的 xlsx 字样仅见于附件accept与格式提示文案（:261,990-991），
 * 全文件无 xlsx 库引入（LI-018 死依赖），新前端同样不引入。
 */

import { http } from '@/core/http'
import type {
  BidResultFlowDetail,
  LowerRateParams,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取中标结果反馈流程详情
 * 路径：GET /busi/bidResult/get，参数 { wfInstId }
 * 对照旧前端 BidResult.vue:888-890
 */
export function getBidResultApi(params: ProjectBidWfInstParams): Promise<BidResultFlowDetail> {
  return http.get<BidResultFlowDetail>('/busi/bidResult/get', params)
}

/**
 * 保存中标结果反馈
 * 路径：POST /busi/bidResult/save
 * 对照旧前端 BidResult.vue:1240；响应 data 为保存后的 wfInstId
 */
export function saveBidResultApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidResult/save', payload)
}

/**
 * 提交中标结果反馈（保存并启动流程）
 * 路径：POST /busi/bidResult/submit
 * 对照旧前端 BidResult.vue:1070
 */
export function submitBidResultApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/bidResult/submit', payload)
}

/**
 * 计算下浮率（投标报价与控制价试算）
 * 路径：GET /busi/bidResult/getLowerRate，参数 { bidPrice, controlPrice }
 * 对照旧前端 BidResult.vue:838-842；响应 data 为下浮率
 */
export function getLowerRateApi(params: LowerRateParams): Promise<number | string> {
  return http.get<number | string>('/busi/bidResult/getLowerRate', params)
}
