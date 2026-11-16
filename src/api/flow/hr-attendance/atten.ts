/**
 * 考勤异常申诉流程接口
 * 对照旧前端：AttendanceUnusual.vue:376,507,557（基准 76d34685）
 * 后端对照：AttenController（/busi/atten）
 */

import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type { AttenDetailResponse, AttenSaveSubmitPayload } from './types'

/** 考勤异常申诉标准三件套（info/save/submit） */
const attenFlowApi: FlowFormApi<AttenDetailResponse, AttenSaveSubmitPayload> = createFlowFormApi<
  AttenDetailResponse,
  AttenSaveSubmitPayload
>('/busi/atten')

/**
 * 获取考勤异常申诉信息
 * 路径：GET /busi/atten/info?wfInstId=...
 */
export function getAttenInfoApi(wfInstId: number | string): Promise<AttenDetailResponse> {
  return attenFlowApi.getInfo(wfInstId)
}

/**
 * 保存考勤异常申诉
 * 路径：POST /busi/atten/save
 */
export function saveAttenApi(payload: AttenSaveSubmitPayload): Promise<unknown> {
  return attenFlowApi.save(payload)
}

/**
 * 提交考勤异常申诉（保存并启动流程）
 * 路径：POST /busi/atten/submit
 */
export function submitAttenApi(payload: AttenSaveSubmitPayload): Promise<unknown> {
  return attenFlowApi.submit(payload)
}
