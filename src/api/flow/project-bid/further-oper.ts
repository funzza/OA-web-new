/**
 * 外地经营证明开具/注销申请流程接口（/busi/furtherOper，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/project_manage/ForeignBusiCert.vue:385,491,514
 * - src/views/flow/form/project_manage/ForeignBusiCancel.vue:385,491,514
 * （开具与注销共用同一组端点，旧代码两文件逐行同构）
 */

import { http } from '@/core/http'
import type { FurtherOperDetail, ProjectBidFlowPayload, ProjectBidWfInstParams } from './types'

/**
 * 获取外地经营证明申请详情
 * 路径：GET /busi/furtherOper/info，参数 { wfInstId }
 * 对照旧前端 ForeignBusiCert.vue:383-385；业务体在响应 furtherOper 子键
 */
export function getFurtherOperInfoApi(params: ProjectBidWfInstParams): Promise<FurtherOperDetail> {
  return http.get<FurtherOperDetail>('/busi/furtherOper/info', params)
}

/**
 * 保存外地经营证明申请
 * 路径：POST /busi/furtherOper/save
 * 对照旧前端 ForeignBusiCert.vue:514；响应 data 为保存后的 wfInstId
 */
export function saveFurtherOperApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/furtherOper/save', payload)
}

/**
 * 提交外地经营证明申请（保存并启动流程）
 * 路径：POST /busi/furtherOper/submit
 * 对照旧前端 ForeignBusiCert.vue:491
 */
export function submitFurtherOperApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/furtherOper/submit', payload)
}
