/**
 * 项目与投标联查接口（任务卡 T-0049）
 * 覆盖项目章使用申请的「关联项目」选单（旧 CachetProjectModal）
 * 路径：POST /project/build/pageProjectAndBid，GET /project/build/listRegistrant
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - components/Business/CachetProjectModal/CachetProjectModal.vue:160,177
 * 说明：/project/build/page 与 listRegistrant 已由 @/api/project/build 提供（只读复用），
 * 本文件仅补充旧 CachetProjectModal 专用的 pageProjectAndBid 端点。
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-285)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import type { ProjectAndBidItem } from './types'

/** 项目与投标联查参数（对齐旧 CachetProjectModal.vue:169-176） */
export interface ProjectAndBidQueryParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
}

/**
 * 分页查询项目与投标联查列表
 * 路径：POST /project/build/pageProjectAndBid
 * 对照旧前端 CachetProjectModal.vue:177
 */
export function pageProjectAndBidApi(
  params: ProjectAndBidQueryParams
): Promise<PageResult<ProjectAndBidItem>> {
  return http.post<PageResult<ProjectAndBidItem>>('/project/build/pageProjectAndBid', params)
}
