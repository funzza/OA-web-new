/**
 * 出差申请流程接口
 * 对照旧前端：WorkTravelApply.vue:726,894,965（基准 76d34685）
 * 后端对照：TripController（/busi/trip）
 * 注意：旧前端详情路径为 /busi/trip/get（非 /info），接口契约零改动
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { TripDetailResponse, TripSaveSubmitPayload } from './types'

/** 出差申请三件套（详情走 /busi/trip/get） */
const tripFlowApi: FlowFormApi<TripDetailResponse, TripSaveSubmitPayload> = createFlowFormApi<
  TripDetailResponse,
  TripSaveSubmitPayload
>('/busi/trip', {
  infoPath: '/busi/trip/get'
})

/**
 * 获取出差申请信息
 * 路径：GET /busi/trip/get?wfInstId=...
 */
export function getTripInfoApi(wfInstId: number | string): Promise<TripDetailResponse> {
  return tripFlowApi.getInfo(wfInstId)
}

/**
 * 保存出差申请
 * 路径：POST /busi/trip/save
 */
export function saveTripApi(payload: TripSaveSubmitPayload): Promise<unknown> {
  return tripFlowApi.save(payload)
}

/**
 * 提交出差申请（保存并启动流程）
 * 路径：POST /busi/trip/submit
 */
export function submitTripApi(payload: TripSaveSubmitPayload): Promise<unknown> {
  return tripFlowApi.submit(payload)
}
