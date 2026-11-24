/**
 * 考勤异常申诉流程接口
 * 对照旧前端：AttendanceUnusual.vue:376,507,557（基准 76d34685）
 * 后端对照：AttenController（/busi/atten）
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { AttenDetailResponse, AttenSaveSubmitPayload } from './types'

/**
 * 考勤异常申诉标准三件套（info/save/submit）
 * @backend-debt(BD-315) AttenAllegeController 全端点零权限注解与参与人校验，preCheck 允许外传 userId
 * @security-debt(SEC-315)
 */
const attenFlowApi: FlowFormApi<AttenDetailResponse, AttenSaveSubmitPayload, number | string> =
  createFlowFormApi<AttenDetailResponse, AttenSaveSubmitPayload, number | string>('/busi/atten')

/**
 * 获取考勤异常申诉信息
 * 路径：GET /busi/atten/info?wfInstId=...
 * @backend-debt(BD-315)
 * @security-debt(SEC-315)
 */
export function getAttenInfoApi(wfInstId: number | string): Promise<AttenDetailResponse> {
  return attenFlowApi.getInfo(wfInstId)
}

/**
 * 保存考勤异常申诉
 * 路径：POST /busi/atten/save
 * @backend-debt(BD-315)
 */
export function saveAttenApi(payload: AttenSaveSubmitPayload): Promise<number | string> {
  return attenFlowApi.save(payload)
}

/**
 * 提交考勤异常申诉（保存并启动流程）
 * 路径：POST /busi/atten/submit
 * @backend-debt(BD-315)
 */
export function submitAttenApi(payload: AttenSaveSubmitPayload): Promise<number | string> {
  return attenFlowApi.submit(payload)
}
