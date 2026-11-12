/**
 * 绩效管理 v2 HR 域目录检索接口（T-0040 骨架）
 * 对照旧前端：src/api/performanceV2/directoryApi.js:9-34
 *
 * 复用决策（不重复造）：
 * 1. /sm/org/tree 与 /staff/base/page 在本仓已有契约一致的封装：
 *    - src/api/sys/org.ts getOrgTreeApi（GET /sm/org/tree，含树形归一化）
 *    - src/api/staff/index.ts pageStaffApi（GET /staff/base/page，参数透传）
 * 2. 机构树直接再导出 getOrgTreeApi（先例：src/api/info/index.ts:25）；
 *    员工联想按旧 listStaffCandidates 固定参数语义委托 pageStaffApi，
 *    不重复定义同一路径（先例：src/api/system/auditBid.ts:271-274）。
 */

import { pageStaffApi } from '@/api/staff'
import type { StaffItem } from '@/api/staff'
import type { PageResult } from '@/types/api'

// 机构树：复用 src/api/sys/org 既有封装（GET /sm/org/tree，旧 directoryApi.js:9-13）
export { getOrgTreeApi } from '@/api/sys/org'
export type { OrgTreeNode } from '@/api/sys/org'

/** 员工联想查询参数（旧 directoryApi.js:21-25 仅透传 pageNo/pageSize/staffName） */
export interface ListStaffCandidatesParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
}

/** 员工联想候选行：联想下拉消费 staffId / staffName（旧页面取值字段） */
export type StaffCandidate = Pick<StaffItem, 'staffId' | 'staffName'> & Partial<StaffItem>

/**
 * 员工联想分页查询（旧 directoryApi.js:21-34 的 listStaffCandidates）
 * 路径：GET /staff/base/page（委托 src/api/staff 的 pageStaffApi，路径零改动）
 * 固定过滤参数与旧实现一致：state=1、deleteMark=0、valid=0、hasUser=true；
 * 默认 pageNo=1、pageSize=8、staffName=''。
 * 空数据兜底 { list: [], total: 0 }（pageSize/pages 补 0 以满足 PageResult 必填字段）。
 */
export async function listStaffCandidates(
  params?: ListStaffCandidatesParams
): Promise<PageResult<StaffCandidate>> {
  const res = await pageStaffApi({
    pageNo: 1,
    pageSize: 8,
    staffName: '',
    ...params,
    state: 1,
    deleteMark: 0,
    valid: 0,
    hasUser: true
  })
  return res ?? { list: [], total: 0, pageSize: 0, pages: 0 }
}
