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
 * @backend-debt(BD-370) FurtherOperController 全端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @backend-debt(BD-378) 外经证开具与注销两条流程共用同组端点，后端仅存核心列且旧载荷混用 LinkMan/linkMan 与 projectAddr/address 双键
 * @security-debt(SEC-370) GET /busi/furtherOper/info 缺失权限与参与人校验
 */
export function getFurtherOperInfoApi(params: ProjectBidWfInstParams): Promise<FurtherOperDetail> {
  return http.get<FurtherOperDetail>('/busi/furtherOper/info', params)
}

/**
 * 保存外地经营证明申请
 * 路径：POST /busi/furtherOper/save
 * 对照旧前端 ForeignBusiCert.vue:514；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-378) 开具/注销双流共用接口，WfFurtherOper 无附件落库列
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @security-debt(SEC-370) POST /busi/furtherOper/save 注释屏蔽权限注解
 */
export function saveFurtherOperApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/furtherOper/save', payload)
}

/**
 * 提交外地经营证明申请（保存并启动流程）
 * 路径：POST /busi/furtherOper/submit
 * 对照旧前端 ForeignBusiCert.vue:491；后端 FurtherOperController.java:49-54 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-378) 开具/注销双流共用提交端点且仅校验 projectId 与 applyPrice
 * @security-debt(SEC-370) POST /busi/furtherOper/submit 注释屏蔽权限注解
 */
export function submitFurtherOperApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/furtherOper/submit', payload)
}
