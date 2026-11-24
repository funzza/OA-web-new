/**
 * 出差申请流程接口
 * 对照旧前端：WorkTravelApply.vue:726,894,965（基准 76d34685）
 * 后端对照：TripController（/busi/trip）
 * 注意：旧前端详情路径为 /busi/trip/get（非 /info），接口契约零改动
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { TripDetailResponse, TripSaveSubmitPayload } from './types'

/**
 * 出差申请三件套（详情走 /busi/trip/get）
 * @backend-debt(BD-316) TripController 全端点零权限注解，详情走非标准 /get 且由 Service 直接返 Result
 * @security-debt(SEC-315)
 */
const tripFlowApi: FlowFormApi<TripDetailResponse, TripSaveSubmitPayload, number | string> =
  createFlowFormApi<TripDetailResponse, TripSaveSubmitPayload, number | string>('/busi/trip', {
    infoPath: '/busi/trip/get'
  })

/**
 * 获取出差申请信息
 * 路径：GET /busi/trip/get?wfInstId=...
 * @backend-debt(BD-316)
 * @security-debt(SEC-315)
 */
export function getTripInfoApi(wfInstId: number | string): Promise<TripDetailResponse> {
  return tripFlowApi.getInfo(wfInstId)
}

/**
 * 保存出差申请
 * 路径：POST /busi/trip/save
 * @backend-debt(BD-316)
 */
export function saveTripApi(payload: TripSaveSubmitPayload): Promise<number | string> {
  return tripFlowApi.save(payload)
}

/**
 * 提交出差申请（保存并启动流程）
 * 路径：POST /busi/trip/submit
 * @backend-debt(BD-316)
 */
export function submitTripApi(payload: TripSaveSubmitPayload): Promise<number | string> {
  return tripFlowApi.submit(payload)
}
