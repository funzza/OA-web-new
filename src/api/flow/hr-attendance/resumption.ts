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

/**
 * 销假标准三件套（info/save/submit）
 * @backend-debt(BD-317) ResumptionFromLeaveController 全端点零权限、info 不限 HTTP 动词且附件键拼为 attaches
 * @security-debt(SEC-315)
 */
const resumptionFlowApi: FlowFormApi<
  ResumptionFromLeaveDetailResponse,
  ResumptionFromLeaveSaveSubmitPayload,
  number | string
> = createFlowFormApi<
  ResumptionFromLeaveDetailResponse,
  ResumptionFromLeaveSaveSubmitPayload,
  number | string
>('/busi/resumptionFromLeave')

/**
 * 获取销假申请信息
 * 路径：GET /busi/resumptionFromLeave/info?wfInstId=...
 * @backend-debt(BD-317)
 * @security-debt(SEC-315)
 */
export function getResumptionInfoApi(
  wfInstId: number | string
): Promise<ResumptionFromLeaveDetailResponse> {
  return resumptionFlowApi.getInfo(wfInstId)
}

/**
 * 保存销假申请
 * 路径：POST /busi/resumptionFromLeave/save
 * @backend-debt(BD-317)
 */
export function saveResumptionApi(
  payload: ResumptionFromLeaveSaveSubmitPayload
): Promise<number | string> {
  return resumptionFlowApi.save(payload)
}

/**
 * 提交销假申请（保存并启动流程）
 * 路径：POST /busi/resumptionFromLeave/submit
 * @backend-debt(BD-317)
 */
export function submitResumptionApi(
  payload: ResumptionFromLeaveSaveSubmitPayload
): Promise<number | string> {
  return resumptionFlowApi.submit(payload)
}

/**
 * 获取可关联的休假记录（下拉选项数据源）
 * 路径：GET /busi/resumptionFromLeave/getHolidayRecord
 * 对照旧前端：ResumptionFromLeave.vue:681
 * @backend-debt(BD-317)
 */
export function getHolidayRecordApi(): Promise<HolidayRecordItem[]> {
  return http.get<HolidayRecordItem[]>('/busi/resumptionFromLeave/getHolidayRecord')
}
