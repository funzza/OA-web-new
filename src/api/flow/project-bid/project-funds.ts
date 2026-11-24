/**
 * 工程款支付与工程项目请款申请流程接口（任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:89-101（/busi/bidPay 三件套）
 * - src/store/modules/flow/form/project_manage/index.js:106-118（/busi/projectFunds 三件套）
 */

import { http } from '@/core/http'
import type {
  BidPayDetail,
  ProjectFundsDetail,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取工程款支付申请详情
 * 路径：GET /busi/bidPay/getBidPay，参数 { wfInstId }
 * 对照旧前端 store/index.js:99-101
 * @backend-debt(BD-370) BidPayController 全端点缺权限注解且按 wfInstId 裸读工程款银行账号
 * @backend-debt(BD-376) 与 /busi/projectFunds 同域双套请款信封割裂（扁平 DTO vs 嵌套 projectFunds）且明文返 bankAccount
 * @security-debt(SEC-370) GET /busi/bidPay/getBidPay 缺失权限与参与人校验
 * @security-debt(SEC-035) 只读详情明文返回工程款收款银行账号 bankAccount
 */
export function getBidPayApi(params: ProjectBidWfInstParams): Promise<BidPayDetail> {
  return http.get<BidPayDetail>('/busi/bidPay/getBidPay', params)
}

/**
 * 保存工程款支付申请
 * 路径：POST /busi/bidPay/save
 * 对照旧前端 store/index.js:89-91；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) saveBidPay 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-376) 扁平 DTO 且附件先全删后重插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/bidPay/save 注释屏蔽权限注解
 */
export function saveBidPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidPay/save', payload)
}

/**
 * 提交工程款支付申请（保存并启动流程）
 * 路径：POST /busi/bidPay/submit
 * 对照旧前端 store/index.js:94-96；后端 BidPayController.java:60-67 返回 Long wfInstId
 * @backend-debt(BD-370) saveBidPay 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-376) 扁平 DTO 契约
 * @security-debt(SEC-370) POST /busi/bidPay/submit 注释屏蔽权限注解
 */
export function submitBidPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidPay/submit', payload)
}

/**
 * 获取工程项目请款申请详情
 * 路径：GET /busi/projectFunds/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:116-118
 * @backend-debt(BD-370) ProjectFundsController 全端点缺权限注解且按 wfInstId 裸读请款银行账号
 * @backend-debt(BD-376) 与 /busi/bidPay 信封割裂（嵌套 projectFunds 子键）、查文件未判空易 NPE 且明文返 bankAccount
 * @security-debt(SEC-370) GET /busi/projectFunds/info 缺失权限与参与人校验
 * @security-debt(SEC-035) 只读详情明文返回工程项目请款收款银行账号 bankAccount
 */
export function getProjectFundsInfoApi(
  params: ProjectBidWfInstParams
): Promise<ProjectFundsDetail> {
  return http.get<ProjectFundsDetail>('/busi/projectFunds/info', params)
}

/**
 * 保存工程项目请款申请
 * 路径：POST /busi/projectFunds/save
 * 对照旧前端 store/index.js:106-108；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-376) 附件先物理全删后重插且嵌套 projectFunds 子键
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/projectFunds/save 注释屏蔽权限注解
 */
export function saveProjectFundsApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectFunds/save', payload)
}

/**
 * 提交工程项目请款申请（保存并启动流程）
 * 路径：POST /busi/projectFunds/submit
 * 对照旧前端 store/index.js:111-113；后端 ProjectFundsController.java:49-56 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-376) 嵌套 projectFunds 子键
 * @security-debt(SEC-370) POST /busi/projectFunds/submit 注释屏蔽权限注解
 */
export function submitProjectFundsApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectFunds/submit', payload)
}
