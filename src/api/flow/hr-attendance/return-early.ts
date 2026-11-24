/**
 * 【外出/出差】提前返岗流程接口
 * 对照旧前端：ReturnToWorkEarlyApply.vue:672,698,706,819,824（基准 76d34685）
 * 后端对照：ReturnToWorkEarlyController（/busi/returnToWorkEarly）
 * 注意：详情业务实体键为旧拼写 returnToWorkEarlyExtend、附件键为 attaches，接口契约零改动
 */

import { http } from '@/core/http'
import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type {
  ReturnEarlyRelevanceFlowItem,
  ReturnToWorkEarlyDetailResponse,
  ReturnToWorkEarlySaveSubmitPayload
} from './types'

/**
 * 提前返岗标准三件套（info/save/submit）
 * @backend-debt(BD-317) ReturnToWorkEarlyApplyController 全端点零权限，详情键非标准 returnToWorkEarlyExtend，查询误用 POST
 * @security-debt(SEC-315)
 */
const returnToWorkEarlyFlowApi: FlowFormApi<
  ReturnToWorkEarlyDetailResponse,
  ReturnToWorkEarlySaveSubmitPayload,
  number | string
> = createFlowFormApi<
  ReturnToWorkEarlyDetailResponse,
  ReturnToWorkEarlySaveSubmitPayload,
  number | string
>('/busi/returnToWorkEarly')

/**
 * 获取提前返岗申请信息
 * 路径：GET /busi/returnToWorkEarly/info?wfInstId=...
 * @backend-debt(BD-317)
 * @security-debt(SEC-315)
 */
export function getReturnToWorkEarlyInfoApi(
  wfInstId: number | string
): Promise<ReturnToWorkEarlyDetailResponse> {
  return returnToWorkEarlyFlowApi.getInfo(wfInstId)
}

/**
 * 保存提前返岗申请
 * 路径：POST /busi/returnToWorkEarly/save
 * @backend-debt(BD-317)
 */
export function saveReturnToWorkEarlyApi(
  payload: ReturnToWorkEarlySaveSubmitPayload
): Promise<number | string> {
  return returnToWorkEarlyFlowApi.save(payload)
}

/**
 * 提交提前返岗申请（保存并启动流程）
 * 路径：POST /busi/returnToWorkEarly/submit
 * @backend-debt(BD-317)
 */
export function submitReturnToWorkEarlyApi(
  payload: ReturnToWorkEarlySaveSubmitPayload
): Promise<number | string> {
  return returnToWorkEarlyFlowApi.submit(payload)
}

/**
 * 获取可关联的外出流程列表
 * 路径：POST /busi/returnToWorkEarly/getRelevanceFlowByOut（空 body）
 * 对照旧前端：ReturnToWorkEarlyApply.vue:819
 * @backend-debt(BD-317)
 */
export function getRelevanceFlowByOutApi(): Promise<ReturnEarlyRelevanceFlowItem[]> {
  return http.post<ReturnEarlyRelevanceFlowItem[]>(
    '/busi/returnToWorkEarly/getRelevanceFlowByOut',
    {}
  )
}

/**
 * 获取可关联的出差流程列表
 * 路径：POST /busi/returnToWorkEarly/getRelevanceFlowByTrip（空 body）
 * 对照旧前端：ReturnToWorkEarlyApply.vue:824
 * @backend-debt(BD-317)
 */
export function getRelevanceFlowByTripApi(): Promise<ReturnEarlyRelevanceFlowItem[]> {
  return http.post<ReturnEarlyRelevanceFlowItem[]>(
    '/busi/returnToWorkEarly/getRelevanceFlowByTrip',
    {}
  )
}
