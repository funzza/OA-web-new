/**
 * 财务费用类流程表单 · 项目关联选择接口（T-0052）
 *
 * 本卡涉及两种项目选择弹窗，旧前端用了两套不同组件与接口：
 *
 * 1) 7 个表单（住宿费月结、酒店签单、私车公用、建造师费用、建造师证照费用、
 *    履约出场、内转资金申请）用 `views/project/show/ProjectList.vue` →
 *    `POST /project/build/page`，已由 `@/api/project/build` 的
 *    `pageBuildProjectApi` 承接（既有文件，只读复用，严禁修改）；
 *    回传 `{ projectId, projectName }`。
 *
 * 2) 费用审批单（ExpenseApproval.vue:224）用
 *    `components/Business/CachetProjectModal/CachetProjectModal.vue` →
 *    `POST /project/build/pageProjectAndBid`（CachetProjectModal.vue:177），
 *    回传 `{ bidId, projectCode, projectName }`；该接口在新仓尚无封装，
 *    且 `src/api/project/build.ts` 为 T-0011 既有文件严禁修改，故在本目录定义。
 *
 * 后端对照：BuildProjectController.java:307-323（pageProjectAndBid 直接返回
 * PageInfo<BaseProject>，不再套 pageInfo 外层，与 /page 不同）。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/** 投标/在建项目行（pageProjectAndBid 返回） */
export interface BidProjectItem {
  /** 标段 ID（旧代码 CachetProjectModal 的勾选键） */
  bidId?: number | string
  /** 项目编号 */
  projectCode?: string
  /** 项目名称 */
  projectName?: string
  /** 登记人 ID */
  registrant?: number | string
  /** 登记日期 */
  regDate?: number | string
  /** 登记人姓名 */
  registrantName?: string
  /** 项目类别名称 */
  projectCateName?: string
}

/** 投标/在建项目分页查询参数（旧 CachetProjectModal.vue:171-176） */
export interface BidProjectQueryParams {
  /** 登记人 */
  registrant?: string | number
  /** 项目名称/编号关键词 */
  keyword?: string
  /** 页码 */
  pageNo?: number
  /** 每页条数 */
  pageSize?: number
}

/**
 * 分页查询投标与在建项目（含标段）
 * POST /project/build/pageProjectAndBid
 * 旧前端 CachetProjectModal.vue:177
 * @backend-debt(BD-356) 误用 POST + Map<String,String>、0 权限注解、允许外传 entId 覆写租户，且直接返回裸 PageInfo 与同控制器 /page 外包壳分裂
 * @backend-debt(BD-005) 分页查询走 POST + 弱 Map 入参
 * @backend-debt(BD-006) 纯只读列表查询误用 POST 动词
 * @security-debt(SEC-350) 费用审批单关联项目查询接口缺失权限注解与强制租户锁
 */
export function pageBidProjectApi(
  params: BidProjectQueryParams
): Promise<PageResult<BidProjectItem>> {
  return http.post<PageResult<BidProjectItem>>('/project/build/pageProjectAndBid', params)
}
