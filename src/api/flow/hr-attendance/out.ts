/**
 * 外出申请流程接口
 * 对照旧前端：OutApply.vue:504,567,639（基准 76d34685）
 * 后端对照：OutController（/busi/out）
 * 注意：旧前端详情路径为 /busi/out/get（非 /info），接口契约零改动
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { OutDetailResponse, OutSaveSubmitPayload } from './types'

/**
 * 外出申请三件套（详情走 /busi/out/get）
 * @backend-debt(BD-316) BusiOutController 全端点零权限注解，详情走非标准 /get 且由 Service 直接返 Result
 * @security-debt(SEC-315)
 */
const outFlowApi: FlowFormApi<OutDetailResponse, OutSaveSubmitPayload, number | string> =
  createFlowFormApi<OutDetailResponse, OutSaveSubmitPayload, number | string>('/busi/out', {
    infoPath: '/busi/out/get'
  })

/**
 * 获取外出申请信息
 * 路径：GET /busi/out/get?wfInstId=...
 * @backend-debt(BD-316)
 * @security-debt(SEC-315)
 */
export function getOutInfoApi(wfInstId: number | string): Promise<OutDetailResponse> {
  return outFlowApi.getInfo(wfInstId)
}

/**
 * 保存外出申请
 * 路径：POST /busi/out/save
 * @backend-debt(BD-316)
 */
export function saveOutApi(payload: OutSaveSubmitPayload): Promise<number | string> {
  return outFlowApi.save(payload)
}

/**
 * 提交外出申请（保存并启动流程）
 * 路径：POST /busi/out/submit
 * @backend-debt(BD-316)
 */
export function submitOutApi(payload: OutSaveSubmitPayload): Promise<number | string> {
  return outFlowApi.submit(payload)
}
