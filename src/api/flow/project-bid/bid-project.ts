/**
 * 投标立项流程接口（/busi/bid/*，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidProject.vue:821（getBidByWfInstId）
 * - src/views/flow/form/bid_manage/BidProject.vue:1083（submit）
 * - src/views/flow/form/bid_manage/BidProject.vue:1233（save）
 * 后端对照：busi/controller/BidController.java
 * 省市区两级（sys/area/*）与企业资质（sys/aptitude/listByUp）复用既有接口：
 * - @/api/system/entConfig 的 listProvinceApi / listSubAreaApi
 * - @/api/car-qual 的 listQualInfoByUpApi
 */

import { http } from '@/core/http'
import type { BidProjectFlowDetail, BidProjectSavePayload, ProjectBidWfInstParams } from './types'

/**
 * 获取投标立项流程详情
 * 路径：GET /busi/bid/getBidByWfInstId，参数 { wfInstId }
 * 对照旧前端 BidProject.vue:819-821
 */
export function getBidProjectByWfInstIdApi(
  params: ProjectBidWfInstParams
): Promise<BidProjectFlowDetail> {
  return http.get<BidProjectFlowDetail>('/busi/bid/getBidByWfInstId', params)
}

/**
 * 保存投标立项
 * 路径：POST /busi/bid/save
 * 对照旧前端 BidProject.vue:1233；响应 data 为保存后的 wfInstId
 */
export function saveBidProjectApi(payload: BidProjectSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/bid/save', payload)
}

/**
 * 提交投标立项（保存并启动流程）
 * 路径：POST /busi/bid/submit
 * 对照旧前端 BidProject.vue:1083
 */
export function submitBidProjectApi(payload: BidProjectSavePayload): Promise<unknown> {
  return http.post<unknown>('/busi/bid/submit', payload)
}
