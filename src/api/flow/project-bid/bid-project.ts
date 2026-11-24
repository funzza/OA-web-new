/**
 * 投标立项流程接口（/busi/bid/*，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidProject.vue:821（getBidByWfInstId）
 * - src/views/flow/form/bid_manage/BidProject.vue:1083（submit）
 * - src/views/flow/form/bid_manage/BidProject.vue:1233（save）
 * 后端对照：busi/controller/BidController.java
 * 省市区两级（sys/area/*）与企业资质（sys/aptitude/listByUp）复用既有接口：
 * - @/api/system/entConfig 的 listProvinceApi / listSubAreaApi
 * - @/api/car-qual 的 listQualInfoByUpApi
 */

import { http } from '@/core/http'
import type { BidProjectFlowDetail, BidProjectSavePayload, ProjectBidWfInstParams } from './types'

/**
 * 获取投标立项流程详情
 * 路径：GET /busi/bid/getBidByWfInstId，参数 { wfInstId }
 * 对照旧前端 BidProject.vue:819-821
 * @backend-debt(BD-370) BidController 全部端点缺权限注解且按 wfInstId 裸读商业投标标书与底价
 * @backend-debt(BD-371) 详情路径命名异构（getBidByWfInstId）、存在错拼字段 ohterFee 且 setDetail 查文件未判空易 NPE
 * @backend-debt(BD-012) 外付费用字段错拼 ohterFee 须原样保真
 * @security-debt(SEC-370) GET /busi/bid/getBidByWfInstId 缺失权限与参与人校验
 */
export function getBidProjectByWfInstIdApi(
  params: ProjectBidWfInstParams
): Promise<BidProjectFlowDetail> {
  return http.get<BidProjectFlowDetail>('/busi/bid/getBidByWfInstId', params)
}

/**
 * 保存投标立项
 * 路径：POST /busi/bid/save
 * 对照旧前端 BidProject.vue:1233；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) saveBid 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-371) 资质与附件子表先物理全删再重插且存在错拼字段 ohterFee
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 资质与附件子表先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/bid/save 注释屏蔽权限注解
 */
export function saveBidProjectApi(payload: BidProjectSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/bid/save', payload)
}

/**
 * 提交投标立项（保存并启动流程）
 * 路径：POST /busi/bid/submit
 * 对照旧前端 BidProject.vue:1083；后端 BidController.java:71-79 返回 Long wfInstId
 * @backend-debt(BD-370) saveBid 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-371) 资质与附件子表先删后插且保留错拼字段 ohterFee
 * @security-debt(SEC-370) POST /busi/bid/submit 注释屏蔽权限注解
 */
export function submitBidProjectApi(payload: BidProjectSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/bid/submit', payload)
}
