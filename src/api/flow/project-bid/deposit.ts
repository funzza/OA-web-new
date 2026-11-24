/**
 * 保证金支付/返还申请流程接口（/busi/depPay、/busi/depBack，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:16-28（depPay 三件套）
 * - src/store/modules/flow/form/project_manage/index.js:33-45（depBack 三件套）
 * 旧表单经 mapActions 派发，路径与参数逐字承接：
 * - BailPayApply.vue:600（getDepPayForId）、:766（submitDepPay）、:793（saveDepPay）
 * - BailBackApply.vue（getDepBackForId / saveDepBack / submitDepBack）
 */

import { http } from '@/core/http'
import type {
  DepBackDetail,
  DepPayDetail,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取保证金支付申请详情
 * 路径：GET /busi/depPay/getDepPay，参数 { wfInstId }
 * 对照旧前端 store/index.js:26-28 与 BailPayApply.vue:565
 * @backend-debt(BD-370) DepPayController 全端点缺权限注解且按 wfInstId 裸读保证金出入账银行账号
 * @backend-debt(BD-373) 扁平 DTO 契约且详情逐条查文件未判空易 NPE
 * @security-debt(SEC-370) GET /busi/depPay/getDepPay 缺失权限与参与人校验
 * @security-debt(SEC-035) 只读详情明文返回转入/转出银行账号 inAccount/outAccount
 */
export function getDepPayApi(params: ProjectBidWfInstParams): Promise<DepPayDetail> {
  return http.get<DepPayDetail>('/busi/depPay/getDepPay', params)
}

/**
 * 保存保证金支付申请
 * 路径：POST /busi/depPay/save
 * 对照旧前端 store/index.js:16-18 与 BailPayApply.vue:793；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) saveDepPay 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) 附件更新通过 deleteByWfInstId 全删重插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/depPay/save 注释屏蔽权限注解
 */
export function saveDepPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depPay/save', payload)
}

/**
 * 提交保证金支付申请（保存并启动流程）
 * 路径：POST /busi/depPay/submit
 * 对照旧前端 store/index.js:21-23 与 BailPayApply.vue:766；后端 DepPayController.java:60-71 返回 Long wfInstId
 * @backend-debt(BD-370) saveDepPay 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) DepPayController.java:65 校验 outAccount 却错报"请填写转入账号"
 * @security-debt(SEC-370) POST /busi/depPay/submit 注释屏蔽权限注解
 */
export function submitDepPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depPay/submit', payload)
}

/**
 * 获取保证金返还申请详情
 * 路径：GET /busi/depBack/getDepBack，参数 { wfInstId }
 * 对照旧前端 store/index.js:43-45
 * @backend-debt(BD-370) DepBackController 全端点缺权限注解且按 wfInstId 裸读保证金返还账户
 * @backend-debt(BD-373) 扁平 DTO 契约且复用 DepositServiceImpl
 * @security-debt(SEC-370) GET /busi/depBack/getDepBack 缺失权限与参与人校验
 */
export function getDepBackApi(params: ProjectBidWfInstParams): Promise<DepBackDetail> {
  return http.get<DepBackDetail>('/busi/depBack/getDepBack', params)
}

/**
 * 保存保证金返还申请
 * 路径：POST /busi/depBack/save
 * 对照旧前端 store/index.js:33-35；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) saveDepBack 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) 扁平 DTO 且附件先全删后重插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @security-debt(SEC-370) POST /busi/depBack/save 注释屏蔽权限注解
 */
export function saveDepBackApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depBack/save', payload)
}

/**
 * 提交保证金返还申请（保存并启动流程）
 * 路径：POST /busi/depBack/submit
 * 对照旧前端 store/index.js:38-40；后端 DepBackController.java:60-66 返回 Long wfInstId
 * @backend-debt(BD-370) saveDepBack 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-373) 扁平 DTO 且仅校验 bidId/backAmount/backDate
 * @security-debt(SEC-370) POST /busi/depBack/submit 注释屏蔽权限注解
 */
export function submitDepBackApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depBack/submit', payload)
}
