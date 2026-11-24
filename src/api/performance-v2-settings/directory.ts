/**
 * 绩效 V2 通讯录只读接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/directoryApi.js`（基准 commit 76d3468）：
 * - GET /sm/org/tree（组织树）
 * - GET /sm/org/info?orgId=（组织详情）
 * - GET /staff/base/page（员工候选分页，固定过滤口径）
 *
 * 旧文件头注释要点：这些是既有鉴权 OA 组织/员工读取，留在 v2 传输边界之外
 * （legacy Result 信封）；不经路由状态提供任何企业/操作者/组织标识。
 *
 * 旧实现形态（directoryApi.js:9-34）走 `httpCall.get(...).then(r => r.data)`，
 * 即 resolve 旧 Result 信封的 `data` 字段（业务数据本体）；新封装
 * `http.request` 成功时同样剥壳返回 `Result.data`，语义一致。
 * 读操作保持旧默认（无 preserveResultError，showError 走全局默认 true）。
 */
import { http } from '@/core/http'
import type { OrgDetail, OrgTreeNode, StaffCandidatesData, StaffCandidatesQuery } from './types'

/**
 * 读取组织树
 * 路径：GET /sm/org/tree
 * 对照旧 directoryApi.js:9-13（旧实现以空对象 {} 作为 query 发起）。
 * @backend-debt(BD-653) 耦合旧 OA SysOrgController.java:128-138 单根对象非数组且空集返 ""（BD-001/BD-007）
 */
export function getOrganizationTree(): Promise<OrgTreeNode | OrgTreeNode[] | null> {
  return http.request<OrgTreeNode | OrgTreeNode[] | null>({
    method: 'GET',
    url: '/sm/org/tree',
    params: {}
  })
}

/**
 * 读取组织详情
 * 路径：GET /sm/org/info?orgId={orgId}
 * 对照旧 directoryApi.js:15-19。
 * @backend-debt(BD-653) 耦合旧 OA SysOrgController.java:151-154 未纳入 V2 统一权限与租户守卫
 */
export function getOrganizationDetail(orgId: number | string): Promise<OrgDetail | null> {
  return http.request<OrgDetail | null>({
    method: 'GET',
    url: '/sm/org/info',
    params: { orgId }
  })
}

/**
 * 分页查询员工候选
 * 路径：GET /staff/base/page
 * 对照旧 directoryApi.js:21-34：调用方仅传 pageNo/pageSize/staffName；
 * state:1、deleteMark:0、valid:0、hasUser:true 四项过滤由本层固定注入
 * （口径与旧代码逐项一致），默认 pageNo=1、pageSize=8、staffName=''。
 * data 为空时以 `{ list: [], total: 0 }` 兜底（旧 directoryApi.js:33）。
 * @backend-debt(BD-653) 耦合旧 OA StaffHandler.java:72-88 宽表分页接口且固定携带冗余 valid:0 参数
 */
export function listStaffCandidates(params?: StaffCandidatesQuery): Promise<StaffCandidatesData> {
  const request = {
    pageNo: params && params.pageNo ? params.pageNo : 1,
    pageSize: params && params.pageSize ? params.pageSize : 8,
    staffName: params && params.staffName ? params.staffName : '',
    state: 1,
    deleteMark: 0,
    valid: 0,
    hasUser: true
  }
  return http
    .request<StaffCandidatesData | null>({
      method: 'GET',
      url: '/staff/base/page',
      params: request
    })
    .then((data) => data || { list: [], total: 0 })
}
