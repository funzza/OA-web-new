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
 * @backend-debt(BD-370) ProjectGuaranteeApplicationController 全端点缺权限注解且按 wfInstId 裸读保函金额与受益人
 * @backend-debt(BD-374) 与 /busi/guar 双套保函流程并存且嵌套信封/附件键（attachList vs attachs）分裂
 * @security-debt(SEC-370) GET /busi/projectGuaranteeApplication/info 缺失权限与参与人校验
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
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-374) 附件通过 deleteByWfInstId 全删重插且与 /busi/guar 契约分裂
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/projectGuaranteeApplication/save 缺失权限注解
 */
export function saveProjectGuaranteeApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectGuaranteeApplication/save', payload)
}

/**
 * 提交项目保函开具申请（保存并启动流程）
 * 路径：POST /busi/projectGuaranteeApplication/submit
 * 对照旧前端 LetterOfGuaranteeApply.vue:1202；后端 ProjectGuaranteeApplicationController.java:43-45 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-374) 嵌套信封 projectGuaranteeApplicationExtend + attachList
 * @security-debt(SEC-370) POST /busi/projectGuaranteeApplication/submit 缺失权限注解
 */
export function submitProjectGuaranteeApi(
  payload: ProjectBidFlowPayload
): Promise<number | string> {
  return http.post<number | string>('/busi/projectGuaranteeApplication/submit', payload)
}

/**
 * 获取项目合同担保申请详情
 * 路径：GET /busi/guar/getGuar，参数 { wfInstId }
 * 对照旧前端 store/index.js:52-54
 * @backend-debt(BD-370) ProjectContractApplyController 全端点缺权限注解且按 wfInstId 裸读担保账号
 * @backend-debt(BD-373) 存在错拼字段 successfulBiddert 且查文件未判空易 NPE
 * @backend-debt(BD-374) 与 /busi/projectGuaranteeApplication 双套保函流程并存，扁平 DTO + attachs 契约分裂
 * @backend-debt(BD-012) 错拼字段 successfulBiddert 须原样保真
 * @security-debt(SEC-370) GET /busi/guar/getGuar 缺失权限与参与人校验
 * @security-debt(SEC-035) 只读详情明文返回转出账号 outAccount
 */
export function getGuarApi(params: ProjectBidWfInstParams): Promise<ContractGuarDetail> {
  return http.get<ContractGuarDetail>('/busi/guar/getGuar', params)
}

/**
 * 保存项目合同担保申请
 * 路径：POST /busi/guar/save
 * 对照旧前端 store/index.js:48-50；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) 附件通过 deleteByWfInstId 全删重插且含错拼字段 successfulBiddert
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/guar/save 注释屏蔽权限注解
 */
export function saveGuarApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/guar/save', payload)
}

/**
 * 提交项目合同担保申请（保存并启动流程）
 * 路径：POST /busi/guar/submit
 * 对照旧前端 store/index.js:56-58；后端 ProjectContractApplyController.java:54-60 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) ProjectContractApplyController.java:56 校验 outAccount 却错报"请填写转入账号"
 * @security-debt(SEC-370) POST /busi/guar/submit 注释屏蔽权限注解
 */
export function submitGuarApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/guar/submit', payload)
}
