/**
 * 加班申请流程接口
 * 对照旧前端：WorkOvertime.vue:371,417,467（基准 76d34685）
 * 后端对照：OvertimeController（/busi/overtime）
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { OvertimeDetailResponse, OvertimeSaveSubmitPayload } from './types'

/**
 * 加班申请标准三件套（info/save/submit，无附件）
 * @backend-debt(BD-315) OvertimeController 全端点零权限注解，DTO 类名错拼 WfOverime
 * @security-debt(SEC-315)
 */
const overtimeFlowApi: FlowFormApi<
  OvertimeDetailResponse,
  OvertimeSaveSubmitPayload,
  number | string
> = createFlowFormApi<OvertimeDetailResponse, OvertimeSaveSubmitPayload, number | string>(
  '/busi/overtime'
)

/**
 * 获取加班申请信息
 * 路径：GET /busi/overtime/info?wfInstId=...
 * @backend-debt(BD-315)
 * @security-debt(SEC-315)
 */
export function getOvertimeInfoApi(wfInstId: number | string): Promise<OvertimeDetailResponse> {
  return overtimeFlowApi.getInfo(wfInstId)
}

/**
 * 保存加班申请
 * 路径：POST /busi/overtime/save
 * @backend-debt(BD-315)
 */
export function saveOvertimeApi(payload: OvertimeSaveSubmitPayload): Promise<number | string> {
  return overtimeFlowApi.save(payload)
}

/**
 * 提交加班申请（保存并启动流程）
 * 路径：POST /busi/overtime/submit
 * @backend-debt(BD-315)
 */
export function submitOvertimeApi(payload: OvertimeSaveSubmitPayload): Promise<number | string> {
  return overtimeFlowApi.submit(payload)
}
