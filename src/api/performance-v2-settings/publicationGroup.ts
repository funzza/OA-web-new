/**
 * 绩效 V2 发布组接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/publicationGroupApi.js`（基准 commit 76d3468）：
 * - GET  /publication-groups（分页列表 + 周期级权威诊断 checks）
 * - GET  /publication-groups/member-candidates（显式周期内的启用成员候选）
 * - GET  /publication-groups/publisher-candidates（精确 perf:publication:publish 授权）
 * - POST /publication-groups（创建：完整未来配置，无 expectedVersion）
 * - PUT  /publication-groups/{groupId}（更新：完整配置 + 列表行权威 version）
 * - POST /publication-groups/recovery/preview（A 类预览卡，无 Idempotency-Key）
 * - POST /publication-groups/recovery（幂等执行；Idempotency-Key + previewAuthority）
 *
 * 契约要点（旧 publicationGroupApi.js 头注释）：
 * - 两路候选读仅为发布域投影，页面绝不取通用通讯录后自行过滤
 * - 创建带全新幂等键且无 expectedVersion；更新的 expectedVersion 必须来自
 *   列表行的聚合 `version`，绝不发明或借用
 * - 预览是物化预览授权的写（绝非零写 GET），因此无幂等键；恢复资格由服务端
 *   预览/执行门（blockers、executable、冻结/未发布周期检查）裁定，客户端绝不预判
 * - 读操作由页面分类拒绝态，走 preserveResultError:true + showError:false
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  MemberCandidatesData,
  MemberCandidatesQuery,
  PublicationGroupCreateBody,
  PublicationGroupItem,
  PublicationGroupPageData,
  PublicationGroupQuery,
  PublisherCandidatesData,
  PublisherCandidatesQuery,
  RecoveryExecuteBody,
  RecoveryExecuteData,
  RecoveryPreviewBody,
  RecoveryPreviewData,
  PublicationGroupUpdateBody
} from './types'

/** V2 设置域公共路径前缀（旧 publicationGroupApi.js:34 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 分页列出显式周期生效的发布组版本
 * 路径：GET /performance/appraisal/v2/publication-groups
 * 对照旧 publicationGroupApi.js:54-63。
 * @backend-debt(BD-654) PerformanceV2PublishGroupController.java:84-114 混合返回分页行与周期级权威诊断 checks
 */
export function listPublicationGroups(
  params: PublicationGroupQuery
): Promise<PublicationGroupPageData> {
  return http.request<PublicationGroupPageData>({
    method: 'GET',
    url: V2_BASE_PATH + '/publication-groups',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 列出显式周期内的启用成员候选
 * 路径：GET /performance/appraisal/v2/publication-groups/member-candidates
 * 对照旧 publicationGroupApi.js:81-90。已入组成员保留其全部权威现组身份。
 */
export function listMemberCandidates(params: MemberCandidatesQuery): Promise<MemberCandidatesData> {
  return http.request<MemberCandidatesData>({
    method: 'GET',
    url: V2_BASE_PATH + '/publication-groups/member-candidates',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 列出精确发布人候选（带分页，无周期键）
 * 路径：GET /performance/appraisal/v2/publication-groups/publisher-candidates
 * 对照旧 publicationGroupApi.js:107-116。仅显式有效 perf:publication:publish
 * 角色链授权的在职同租户员工；管理员全菜单、角色名、通配/前缀匹配与
 * perf:pubgroup:save 绝不构成候选授权。
 */
export function listPublisherCandidates(
  params?: PublisherCandidatesQuery
): Promise<PublisherCandidatesData> {
  return http.request<PublisherCandidatesData>({
    method: 'GET',
    url: V2_BASE_PATH + '/publication-groups/publisher-candidates',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 创建全新发布组（完整未来配置；全新幂等键，无 expectedVersion）
 * 路径：POST /performance/appraisal/v2/publication-groups
 * 对照旧 publicationGroupApi.js:136-146。每个发布人由后端以同一规范化
 * perf:publication:publish 权限在保存时复检。
 * @backend-debt(BD-650) PerformanceV2PublishGroupController.java:171-186 原始 byte[] 接收载荷（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function createPublicationGroup(
  body: PublicationGroupCreateBody,
  idempotencyKey?: string
): Promise<PublicationGroupItem> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<PublicationGroupItem>({
    method: 'POST',
    url: V2_BASE_PATH + '/publication-groups',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 更新既有发布组（追加新版本；expectedVersion 必须来自 GET 列表行的 version）
 * 路径：PUT /performance/appraisal/v2/publication-groups/{groupId}
 * 对照旧 publicationGroupApi.js:167-177。
 * @backend-debt(BD-650) PerformanceV2PublishGroupController.java:190-206 原始 byte[] 接收载荷（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function updatePublicationGroup(
  groupId: number | string,
  body: PublicationGroupUpdateBody,
  idempotencyKey?: string
): Promise<PublicationGroupItem> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<PublicationGroupItem>({
    method: 'PUT',
    url: V2_BASE_PATH + '/publication-groups/' + groupId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 请求服务端恢复预览（A 类预览卡，携带 commandDraft，无 Idempotency-Key）
 * 路径：POST /performance/appraisal/v2/publication-groups/recovery/preview
 * 对照旧 publicationGroupApi.js:196-204。预览物化预览授权（仅可执行时在
 * data.previewAuthority 返回 ref/expiresAt），绝非零写 GET。
 * @backend-debt(BD-654) PerformanceV2PublishGroupController.java:221-245 动态 Map 返回 blockers 与预览授权
 */
export function previewPublicationGroupRecovery(
  body: RecoveryPreviewBody
): Promise<RecoveryPreviewData> {
  return http.request<RecoveryPreviewData>({
    method: 'POST',
    url: V2_BASE_PATH + '/publication-groups/recovery/preview',
    data: body,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 执行确认后的发布组恢复（幂等命令：Idempotency-Key + previewAuthority 引用）
 * 路径：POST /performance/appraisal/v2/publication-groups/recovery
 * 对照旧 publicationGroupApi.js:221-231。仅回绑目标周期未发布的关联，
 * 绝不发布考核结果；未知结果必须以同一键与载荷原样重放。
 * @backend-debt(BD-650) PerformanceV2PublishGroupController.java:251-265 原始 byte[] 接收载荷（BD-002）
 */
export function executePublicationGroupRecovery(
  body: RecoveryExecuteBody,
  idempotencyKey?: string
): Promise<RecoveryExecuteData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<RecoveryExecuteData>({
    method: 'POST',
    url: V2_BASE_PATH + '/publication-groups/recovery',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
