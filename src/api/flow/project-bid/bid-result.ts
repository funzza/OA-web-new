/**
 * 中标结果反馈流程接口（/busi/bidResult/*，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidResult.vue:890（get）
 * - src/views/flow/form/bid_manage/BidResult.vue:1070（submit）
 * - src/views/flow/form/bid_manage/BidResult.vue:1240（save）
 * - src/views/flow/form/bid_manage/BidResult.vue:842（getLowerRate，下浮率试算）
 * 说明：旧 BidResult.vue 的 xlsx 字样仅见于附件accept与格式提示文案（:261,990-991），
 * 全文件无 xlsx 库引入（LI-018 死依赖），新前端同样不引入。
 */

import { http } from '@/core/http'
import type {
  BidResultFlowDetail,
  LowerRateParams,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取中标结果反馈流程详情
 * 路径：GET /busi/bidResult/get，参数 { wfInstId }
 * 对照旧前端 BidResult.vue:888-890
 * @backend-debt(BD-370) BidResultController 全端点缺权限注解且按 wfInstId 裸读投标报价与控制价
 * @backend-debt(BD-372) getBidResult 对 lowerRate 乘 100 造成小数/百分比口径漂移且存在 lowerRate/LowerRate 双键及查文件 NPE 风险
 * @backend-debt(BD-012) lowerRate/LowerRate 大小写双键历史兼容
 * @security-debt(SEC-370) GET /busi/bidResult/get 缺失权限与参与人校验
 */
export function getBidResultApi(params: ProjectBidWfInstParams): Promise<BidResultFlowDetail> {
  return http.get<BidResultFlowDetail>('/busi/bidResult/get', params)
}

/**
 * 保存中标结果反馈
 * 路径：POST /busi/bidResult/save
 * 对照旧前端 BidResult.vue:1240；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-372) 附件先全删后重插且 lowerRate 口径与详情不对称
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/bidResult/save 注释屏蔽权限注解
 */
export function saveBidResultApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidResult/save', payload)
}

/**
 * 提交中标结果反馈（保存并启动流程）
 * 路径：POST /busi/bidResult/submit
 * 对照旧前端 BidResult.vue:1070；后端 BidResultController.java:58-66 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-372) lowerRate/LowerRate 双键保真透传
 * @security-debt(SEC-370) POST /busi/bidResult/submit 注释屏蔽权限注解
 */
export function submitBidResultApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/bidResult/submit', payload)
}

/**
 * 计算下浮率（投标报价与控制价试算）
 * 路径：GET /busi/bidResult/getLowerRate，参数 { bidPrice, controlPrice }
 * 对照旧前端 BidResult.vue:838-842；响应 data 为下浮率
 * @backend-debt(BD-372) 独立无鉴权纯算术试算端点，与详情 getBidResult 的 ×100 口径不一致
 * @security-debt(SEC-370) GET /busi/bidResult/getLowerRate 缺失权限注解
 */
export function getLowerRateApi(params: LowerRateParams): Promise<number | string> {
  return http.get<number | string>('/busi/bidResult/getLowerRate', params)
}
