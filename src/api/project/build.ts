/**
 * 在建项目接口
 * 对照旧前端：BuildModal.vue:157,175
 * 后端对照：BuildProjectController.java:94-111,277-281
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 项目登记人数据项 */
export interface BuildRegistrantItem {
  registrant: number | string
  registrantName: string
  [key: string]: unknown
}

/** 在建项目查询参数 */
export interface BuildProjectQueryParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
  flag?: number
  [key: string]: unknown
}

/** 在建项目实体 */
export interface BuildProjectItem {
  projectId: number | string
  projectCateName?: string
  projectName: string
  registrantName?: string
  checked?: boolean
  [key: string]: unknown
}

/** 在建项目分页响应 */
export interface BuildProjectPageResult {
  pageInfo: PageResult<BuildProjectItem>
  sumBidPrice?: string
  [key: string]: unknown
}

/**
 * 获取项目登记人列表
 * 对照旧前端 BuildModal.vue:157，GET /project/build/listRegistrant
 */
export function listBuildRegistrantApi() {
  return http.get<BuildRegistrantItem[]>('/project/build/listRegistrant')
}

/**
 * 分页查询在建项目
 * 对照旧前端 BuildModal.vue:175，POST /project/build/page
 */
export function pageBuildProjectApi(params: BuildProjectQueryParams) {
  return http.post<BuildProjectPageResult>('/project/build/page', params)
}
