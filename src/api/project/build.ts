/**
 * 在建项目接口（任务卡 T-0011 既有，T-0067 伪类型清零）
 * 对照旧前端：BuildModal.vue:157,175、show/ProjectList.vue:176-188
 * 后端对照：BuildProjectController.java:94-111（/page）、277-281（listRegistrant）、
 *          :68-84（save/update 入参 BuildProjectExtend）
 * T-0067：索引签名全部收敛为真实字段可选属性；既有导出函数名与必选属性集保持不变，
 *         新增后端字段一律可选，确保全仓十余个流程模块与 9 个外部单测零改动直过 vue-tsc。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 项目登记人数据项（listRegistrant 返回 List<Map<String,String>>） */
export interface BuildRegistrantItem {
  registrant: number | string
  registrantName: string
}

/** 在建项目查询参数（POST /project/build/page 的 filter，兼容 BuildModal 与 ProjectList 两种形态） */
export interface BuildProjectQueryParams {
  registrant?: string | number
  keyword?: string
  pageNo?: number
  pageSize?: number
  flag?: number
  projectCate?: string
  projectName?: string
  manager?: string
  engineer?: string
  contractor?: string
  isProvince?: string
  areaName?: string
  bidDate?: string
  projectState?: string
  startTime?: string
  endTime?: string
  projectCates?: string
}

/** 在建项目实体（StmProjectBase/BaseProjectDto，后端 null->"" 统一按可空收付） */
export interface BuildProjectItem {
  projectId: number | string
  projectName: string
  projectCode?: string
  projectCateName?: string
  registrantName?: string
  checked?: boolean
  projectCate?: number | string
  projectState?: number | string
  province?: number | string
  city?: number | string
  provinceName?: string
  cityName?: string
  contractor?: string
  contractorPhone?: string
  bidDate?: string
  bidPrice?: number | string
  period?: string
  qualityRequireName?: string
  manager?: string
  engineer?: string
  openDate?: string
  finishDate?: string
  regDate?: string
  registrant?: number | string
  contractPrice?: number | string
}

/**
 * 在建项目分页响应（pageProject 返回 pageInfo + sumBidPrice；
 * 后端 mapper/project/StmProjectBaseMapper.xml:221-223 为 IFNULL(sum(a.bid_price),0) as sumBidPrice，
 * 口径 BigDecimal，JSON 非空为 number、空为 ""，故按 number | string 收付）
 */
export interface BuildProjectPageResult {
  pageInfo: PageResult<BuildProjectItem>
  sumBidPrice?: number | string
}

/**
 * 获取项目登记人列表
 * 对照旧前端 BuildModal.vue:157，GET /project/build/listRegistrant
 *
 * @backend-debt(BD-455) BuildProjectController.listRegistrant 缺权限注解且直返 Map<String,String>
 * @security-debt(SEC-451) BuildProjectController 查询与统计接口缺失权限注解
 */
export function listBuildRegistrantApi(): Promise<BuildRegistrantItem[]> {
  return http.get<BuildRegistrantItem[]>('/project/build/listRegistrant')
}

/**
 * 分页查询在建项目
 * 对照旧前端 BuildModal.vue:175，POST /project/build/page
 *
 * @backend-debt(BD-455) POST /project/build/page 允许客户端传入非空 entId 覆盖会话租户，且逗号拆分 projectCates 与 Map 弱分页
 * @security-debt(SEC-451) BuildProjectController.pageProject 0 权限注解且可跨租户指定 entId 查询
 */
export function pageBuildProjectApi(
  params: BuildProjectQueryParams
): Promise<BuildProjectPageResult> {
  return http.post<BuildProjectPageResult>('/project/build/page', params)
}
