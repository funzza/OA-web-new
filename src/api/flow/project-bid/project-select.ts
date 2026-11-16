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
 */
export function getBuildProjectDetailApi(projectId: number | string): Promise<BuildProjectDetail> {
  return http.get<BuildProjectDetail>('/project/build/get', { projectId, isH: 0 })
}
