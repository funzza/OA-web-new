/**
 * 投标项目选单与在建项目详情接口（任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - components/Business/ProjectModal/ProjectModal.vue:160,177（登记人 / busi/bid/page）
 * - components/Business/BuildModal/BuildModal.vue:157,175（登记人 / project/build/page）
 * - src/views/flow/form/project_manage/ForeignBusiCert.vue:403（project/build/get 带 isH:0）
 *
 * 复用既有接口（只读引用，严禁修改既有文件）：
 * - GET /project/build/listRegistrant、POST /project/build/page → @/api/project/build
 * - POST /busi/bid/page → @/api/bid-detection
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type {
  BidProjectSelectItem,
  BidProjectSelectParams,
  BuildProjectDetail,
  BuildProjectSelectItem,
  BuildProjectSelectParams
} from './types'

/** 既有投标项目分页查询（旧 Manage.vue:253 同一端点；选单仅需 keyword/registrant 两个筛选项） */
export { pageBidApi } from '@/api/bid-detection'

/** 既有在建项目登记人与分页查询 */
export { listBuildRegistrantApi, pageBuildProjectApi } from '@/api/project/build'

/** 选单行类型再导出（消费方无需分别引入两个既有模块） */
export type { BidProjectSelectItem, BuildProjectSelectItem }

/**
 * 分页查询投标项目选单列表
 * 路径：POST /busi/bid/page
 * 对照旧前端 ProjectModal.vue:177（params.registrant/keyword/pageNo/pageSize）
 * @backend-debt(BD-381) 流程选单跨调 0 权限注解 POST /busi/bid/page，允许客户端外传 entId 覆写租户且直接返裸 PageInfo
 * @backend-debt(BD-005) 分页查询走 POST + 弱 Map 入参
 * @backend-debt(BD-006) 纯只读列表误用 POST 动词
 * @security-debt(SEC-370) 招投标流程选单跨调无权限与租户强锁的投标分页接口
 */
export function pageBidProjectSelectApi(
  params: BidProjectSelectParams
): Promise<PageResult<BidProjectSelectItem>> {
  return http.post<PageResult<BidProjectSelectItem>>('/busi/bid/page', params)
}

/**
 * 分页查询在建项目选单列表
 * 路径：POST /project/build/page
 * 对照旧前端 BuildModal.vue:175（params.registrant/keyword/pageNo/pageSize/flag）
 * @backend-debt(BD-381) 流程选单跨调 0 权限注解 POST /project/build/page，允许客户端外传 entId 覆写租户且多包一层 pageInfo 壳
 * @backend-debt(BD-005) 响应在 data 下再套一层 pageInfo 与裸 PageInfo 分裂
 * @backend-debt(BD-006) 纯只读列表误用 POST 动词
 * @security-debt(SEC-370) 工程流程选单跨调无权限与租户强锁的在建项目分页接口
 */
export function pageBuildProjectSelectApi(
  params: BuildProjectSelectParams
): Promise<{ pageInfo: PageResult<BuildProjectSelectItem> }> {
  return http.post<{ pageInfo: PageResult<BuildProjectSelectItem> }>('/project/build/page', params)
}

/**
 * 获取在建项目详情（外经证开具/注销选单回填用）
 * 路径：GET /project/build/get
 * 对照旧前端 ForeignBusiCert.vue:403（恒带 isH: 0，接口契约零改动原样保留）
 * @backend-debt(BD-381) 0 权限与租户归属校验且强依赖历史冗余查询参数 isH=0
 * @security-debt(SEC-370) 外经证流程跨调无权限校验的在建项目详情端点
 */
export function getBuildProjectDetailApi(projectId: number | string): Promise<BuildProjectDetail> {
  return http.get<BuildProjectDetail>('/project/build/get', { projectId, isH: 0 })
}
