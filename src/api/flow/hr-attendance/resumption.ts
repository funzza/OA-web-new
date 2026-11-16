/**
 * 销假流程接口
 * 对照旧前端：ResumptionFromLeave.vue:681,790,802,861（基准 76d34685）
 * 后端对照：ResumptionFromLeaveController（/busi/resumptionFromLeave）
 * 注意：保存/提交载荷附件键为旧拼写 attaches（ResumptionFromLeave.vue:751），接口契约零改动
 */

import { http } from '@/core/http'
import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'
import type {
  HolidayRecordItem,
  ResumptionFromLeaveDetailResponse,
  ResumptionFromLeaveSaveSubmitPayload
} from './types'

/** 销假标准三件套（info/save/submit） */
const resumptionFlowApi: FlowFormApi<
  ResumptionFromLeaveDetailResponse,
  ResumptionFromLeaveSaveSubmitPayload
> = createFlowFormApi<ResumptionFromLeaveDetailResponse, ResumptionFromLeaveSaveSubmitPayload>(
  '/busi/resumptionFromLeave'
)

/**
 * 获取销假申请信息
 * 路径：GET /busi/resumptionFromLeave/info?wfInstId=...
 */
export function getResumptionInfoApi(
  wfInstId: number | string
): Promise<ResumptionFromLeaveDetailResponse> {
  return resumptionFlowApi.getInfo(wfInstId)
}

/**
 * 保存销假申请
 * 路径：POST /busi/resumptionFromLeave/save
 */
export function saveResumptionApi(payload: ResumptionFromLeaveSaveSubmitPayload): Promise<unknown> {
  return resumptionFlowApi.save(payload)
}

/**
 * 提交销假申请（保存并启动流程）
 * 路径：POST /busi/resumptionFromLeave/submit
 */
export function submitResumptionApi(
  payload: ResumptionFromLeaveSaveSubmitPayload
): Promise<unknown> {
  return resumptionFlowApi.submit(payload)
}

/**
 * 获取可关联的休假记录（下拉选项数据源）
 * 路径：GET /busi/resumptionFromLeave/getHolidayRecord
 * 对照旧前端：ResumptionFromLeave.vue:681
 */
export function getHolidayRecordApi(): Promise<HolidayRecordItem[]> {
  return http.get<HolidayRecordItem[]>('/busi/resumptionFromLeave/getHolidayRecord')
}
