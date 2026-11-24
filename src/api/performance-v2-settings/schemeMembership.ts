/**
 * 绩效 V2 个人方案成员关系接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/schemeMembershipApi.js`（基准 commit 76d3468）：
 * - GET /schemes/personal/{schemeId}/members（成员投影，供 PersonalSchemeDetail 页）
 * - POST /schemes/personal/transfer（有界单人划转命令）
 *
 * 契约要点（旧 schemeMembershipApi.js 头注释）：
 * - 两条命令的周期均为显式必填，缺失/半填由后端拒绝而非默认
 * - 成员行 `version` 是安全划转必须回显的乐观锁身份
 * - transfer 逐员工返回关联结果：成功（仅真实移动 transferred=true）、
 *   已在目标上的幂等重放（transferred=false）或稳定的逐员工 errorCode
 * - transfer 写命令权限为 perf:empcfg:save（复用员工配置保存权，页面层校验）
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  SchemeMembersData,
  SchemeMembersQuery,
  TransferMembersBody,
  TransferMembersData
} from './types'

/** V2 设置域公共路径前缀（旧 schemeMembershipApi.js:29 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 列出绑定到某个人方案的员工（租户内批量投影，页面严禁替换为逐员工查询）
 * 路径：GET /performance/appraisal/v2/schemes/personal/{schemeId}/members
 * 对照旧 schemeMembershipApi.js:49-59。读操作带 preserveResultError:true +
 * showError:false：页面自行分类拒绝/周期态（denied / retryable）。
 * @backend-debt(BD-654) PerformanceV2PersonalSchemeController.java:125-145 业务拒绝走 HTTP 200 非 0 code（BD-002）
 */
export function listPersonalSchemeMembers(
  schemeId: number | string,
  params: SchemeMembersQuery
): Promise<SchemeMembersData> {
  return http.request<SchemeMembersData>({
    method: 'GET',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId + '/members',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 将选中员工划转到另一份个人方案
 * 路径：POST /performance/appraisal/v2/schemes/personal/transfer
 * 对照旧 schemeMembershipApi.js:84-96。
 *
 * 请求形态缺陷（无目标方案/空 items/null 员工项/重复员工）由后端整单拒绝为
 * 一个失败 Result；业务态均为成功 Result 内的逐人失败。传输层失败的业务结果
 * 未知，必须先安全刷新成员关系再考虑重试。
 * @backend-debt(BD-650) PerformanceV2PersonalSchemeController.java:152-164 原始 byte[] 接收载荷缺体量上限（BD-002）
 * @backend-debt(BD-654) 逐人失败态嵌套在 HTTP 200 成功信封内
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function transferPersonalSchemeMembers(
  body: TransferMembersBody,
  idempotencyKey?: string
): Promise<TransferMembersData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TransferMembersData>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/personal/transfer',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
