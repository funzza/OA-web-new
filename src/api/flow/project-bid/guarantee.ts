/**
 * 项目保函开具与项目合同担保申请流程接口（任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/project_manage/LetterOfGuaranteeApply.vue:1030,1202,1216
 *   （/busi/projectGuaranteeApplication/{info,save,submit}，直连 httpCall）
 * - src/store/modules/flow/form/project_manage/index.js:48-58
 *   （/busi/guar/{save,getGuar,submit}，经 mapActions 派发）
 */

import { http } from '@/core/http'
import type {
  ContractGuarDetail,
  ProjectGuaranteeDetail,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取项目保函开具申请详情
 * 路径：GET /busi/projectGuaranteeApplication/info，参数 { wfInstId }
 * 对照旧前端 LetterOfGuaranteeApply.vue:1027-1030
 */
export function getProjectGuaranteeInfoApi(
  params: ProjectBidWfInstParams
): Promise<ProjectGuaranteeDetail> {
  return http.get<ProjectGuaranteeDetail>('/busi/projectGuaranteeApplication/info', params)
}

/**
 * 保存项目保函开具申请
 * 路径：POST /busi/projectGuaranteeApplication/save
 * 对照旧前端 LetterOfGuaranteeApply.vue:1216；响应 data 为保存后的 wfInstId
 */
export function saveProjectGuaranteeApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectGuaranteeApplication/save', payload)
}

/**
 * 提交项目保函开具申请（保存并启动流程）
 * 路径：POST /busi/projectGuaranteeApplication/submit
 * 对照旧前端 LetterOfGuaranteeApply.vue:1202
 */
export function submitProjectGuaranteeApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/projectGuaranteeApplication/submit', payload)
}

/**
 * 获取项目合同担保申请详情
 * 路径：GET /busi/guar/getGuar，参数 { wfInstId }
 * 对照旧前端 store/index.js:52-54
 */
export function getGuarApi(params: ProjectBidWfInstParams): Promise<ContractGuarDetail> {
  return http.get<ContractGuarDetail>('/busi/guar/getGuar', params)
}

/**
 * 保存项目合同担保申请
 * 路径：POST /busi/guar/save
 * 对照旧前端 store/index.js:48-50；响应 data 为保存后的 wfInstId
 */
export function saveGuarApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/guar/save', payload)
}

/**
 * 提交项目合同担保申请（保存并启动流程）
 * 路径：POST /busi/guar/submit
 * 对照旧前端 store/index.js:56-58
 */
export function submitGuarApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/guar/submit', payload)
}
