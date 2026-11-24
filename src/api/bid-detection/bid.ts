/**
 * 投标管理模块接口（任务卡 T-0030，/busi/bid/*）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/bid/index.js:16-18（bidPage → POST /busi/bid/page）
 * - src/store/modules/bid/index.js:21-23（removeBid → POST /busi/bid/removeBid，裸 id 数组体）
 * - src/store/modules/bid/index.js:25-27（getBid → GET /busi/bid/getBid）
 * - src/store/modules/bid/index.js:30-32（updateBid → POST /busi/bid/updateBid）
 * - src/store/modules/flow/index.js:83-85（listBidProc → GET /busi/bid/listBidProc）
 *
 * 对照后端：busi/controller/BidController.java:120-163
 *
 * 关联流程接口（GET /busi/bid/listBidProc）与弹窗复用既有公共层
 * （@/api/flow/inst 的 listBidProcApi 与 @/flow 的 RelaProcDialog），
 * 本模块不重复定义，避免同一契约两处实现。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type { BidDetail, BidManagePageParams, BidPageItem, BidUpdatePayload } from './types'

/**
 * 投标项目分页查询
 * 路径：POST /busi/bid/page
 * 对照旧 Manage.vue:253（bidPage(param)）与 BidController.java:120-124
 * 注：旧 paramData 恒带 finishState: 1，空筛选项以空串提交（接口契约零改动）
 *
 * @backend-debt(BD-470) POST 传 Map<String,String> 裸 Integer.valueOf，允许客户端传 entId 覆盖租户，且循环 N+1 查 WfBaseMsg
 * @security-debt(SEC-471) BidController 全部 8 个端点 0 权限注解，存在跨租户读改删风险
 */
export function pageBidApi(params: BidManagePageParams): Promise<PageResult<BidPageItem>> {
  return http.post<PageResult<BidPageItem>>('/busi/bid/page', params)
}

/**
 * 删除投标项目（支持批量）
 * 路径：POST /busi/bid/removeBid
 * 对照旧 Manage.vue:331（removeBid(ids)）与 BidController.java:146-151
 * 注：请求体为裸 id 数组（后端 @RequestBody List<Long>），原样保留
 *
 * @backend-debt(BD-471) removeBid 无 entId 租户隔离循环软删，且返回无参 Result.success() 空串
 * @security-debt(SEC-471) BidController.removeBid 注释掉权限注解，可按 bidIds 跨企批量软删
 */
export function removeBidApi(bidIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/bid/removeBid', bidIds)
}

/**
 * 投标项目详情
 * 路径：GET /busi/bid/getBid
 * 对照旧 Detail.vue:552 / Edit.vue:553（getBid(bidId)）与 BidController.java:87-93
 *
 * @backend-debt(BD-471) getBid 未校 entId 归属且 N+1 拼装附件/证照/公章（findById 未判空）
 * @security-debt(SEC-471) BidController.getBid 无权限注解且不校 entId，存在水平越权读取商业标书详情
 */
export function getBidApi(bidId: number | string): Promise<BidDetail> {
  return http.get<BidDetail>('/busi/bid/getBid', { bidId })
}

/**
 * 投标项目修改
 * 路径：POST /busi/bid/updateBid
 * 对照旧 Edit.vue:723（updateBid(params)）与 BidController.java:132-138
 *
 * @backend-debt(BD-471) updateBid 先无条件全删再重插附件与资质子表（LI-182②）且返回无参空串
 * @security-debt(SEC-471) BidController.updateBid 注释掉权限注解且无 entId 归属校验
 */
export function updateBidApi(payload: BidUpdatePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/bid/updateBid', payload)
}
