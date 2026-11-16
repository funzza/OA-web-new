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
 */
export function getDepPayApi(params: ProjectBidWfInstParams): Promise<DepPayDetail> {
  return http.get<DepPayDetail>('/busi/depPay/getDepPay', params)
}

/**
 * 保存保证金支付申请
 * 路径：POST /busi/depPay/save
 * 对照旧前端 store/index.js:16-18 与 BailPayApply.vue:793；响应 data 为保存后的 wfInstId
 */
export function saveDepPayApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depPay/save', payload)
}

/**
 * 提交保证金支付申请（保存并启动流程）
 * 路径：POST /busi/depPay/submit
 * 对照旧前端 store/index.js:21-23 与 BailPayApply.vue:766
 */
export function submitDepPayApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/depPay/submit', payload)
}

/**
 * 获取保证金返还申请详情
 * 路径：GET /busi/depBack/getDepBack，参数 { wfInstId }
 * 对照旧前端 store/index.js:43-45
 */
export function getDepBackApi(params: ProjectBidWfInstParams): Promise<DepBackDetail> {
  return http.get<DepBackDetail>('/busi/depBack/getDepBack', params)
}

/**
 * 保存保证金返还申请
 * 路径：POST /busi/depBack/save
 * 对照旧前端 store/index.js:33-35；响应 data 为保存后的 wfInstId
 */
export function saveDepBackApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/depBack/save', payload)
}

/**
 * 提交保证金返还申请（保存并启动流程）
 * 路径：POST /busi/depBack/submit
 * 对照旧前端 store/index.js:38-40
 */
export function submitDepBackApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/busi/depBack/submit', payload)
}
