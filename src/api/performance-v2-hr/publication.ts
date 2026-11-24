/**
 * 绩效 V2 结果待发布接口（T-0040）
 *
 * 对照旧前端（契约零改动，基址 /performance/appraisal/v2）：
 * - src/api/performanceV2/publicationApi.js（202 行）：group-candidates /
 *   ready-set / preview / execute 四个端点的路径、参数、请求头逐字对齐；
 * - src/api/performanceV2/schemeApi.js:39-56 discoverPeriods：旧页面经共享
 *   周期 mixin 以 entryClass=HANDLING 调周期发现，此处等价提供
 *   discoverPublicationPeriods（query 仅在提供 entryClass/periodType 时发送）。
 *
 * 返回形状对齐旧 httpCall.request：成功 resolve 完整 Result 信封
 * （{code, message, data}），由模型层 parse 函数防御式窄化 data；
 * 业务失败（preserveResultError）以 BusinessError reject（.raw 为原始
 * Result），模型层的 asPreservedResult 还原后按旧语义读取 reasonCode。
 *
 * 本模块绝不调用 GET /progress、GET /results、GET /summaries、GET /results/me，
 * 绝不借用 PERF_PROGRESS_READ / PERF_RESULT_QUERY；发布组仅限本人冻结组。
 */
import { httpClient } from '@/core/http'
import type { ApiResult, OaFailedResultData } from '@/types/api'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'

/** 基址（旧 publicationApi.js:44 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/** 发布模式（旧 publicationModel.js:28-31 PUBLICATION_MODES） */
export type PublicationModeValue = 'SELECTED' | 'ALL_READY'

/** 就绪条目发布方式（旧 publicationModel.js:33-36 PUBLICATION_ITEM_MODES） */
export type PublicationItemModeValue = 'NORMAL' | 'ABNORMAL'

/** 周期身份（来自 GET /periods/discover 的发现项） */
export interface PublicationPeriodIdentity {
  periodType: string
  periodKey: string
}

/** 周期发现可选过滤（旧 schemeApi.js:40-45：仅提供时才发送） */
export interface PublicationDiscoverParams {
  entryClass?: string
  periodType?: string
}

/** POST /publications/preview 请求体（旧 buildPreviewBody 输出形状冻结） */
export interface PublicationPreviewBody {
  commandDraft: {
    period: PublicationPeriodIdentity
    publisherGroupId: number
    mode: PublicationModeValue
    resultIds: number[]
    abnormalReason?: string
  }
  selection: {
    readySetVersion: number
    readySetHash: string
  }
}

/** POST /publications 执行项（乐观锁：expectedVersion = 预览 resultRowVersion） */
export interface PublicationExecuteItem {
  resultId: number
  expectedVersion: number
}

/** POST /publications 请求体（旧 buildExecuteBody 输出形状冻结） */
export interface PublicationExecuteBody {
  period: PublicationPeriodIdentity
  publisherGroupId: number
  mode: PublicationModeValue
  items: PublicationExecuteItem[]
  readySetVersion: number
  readySetHash: string
  expectedPublisherGroupVersion: number
  abnormalReason?: string
  previewAuthority: { ref: string }
}

/** GET /publications/group-candidates 响应 data（对齐 PerformanceV2PublicationDiscoveryOwner.java:135-141） */
export interface PublicationGroupCandidatesData {
  schemaVersion?: string
  period?: PublicationPeriodIdentity | null
  items?: Array<{ publisherGroupId?: number; publisherGroupName?: string }>
}

/** 就绪/预览受影响条目线结构（对齐 PerformanceV2PublicationAffectedSet.java:48-51） */
export interface PublicationAffectedItemWire {
  resultId?: number
  staffId?: number
  resultRowVersion?: number
  publicationMode?: PublicationItemModeValue | string
}

/** GET /publication-groups/{groupId}/ready-set 响应 data（对齐 PerformanceV2PublicationDiscoveryOwner.java:70-77） */
export interface PublicationReadySetData {
  period?: PublicationPeriodIdentity | null
  publisherGroupId?: number
  publisherGroupVersion?: number | null
  publishGroupRootVersion?: number
  readySetVersion?: number
  readySetHash?: string
  items?: PublicationAffectedItemWire[]
  publicationContractVersion?: string | null
  publicationEnabled?: boolean | null
}

/** POST /publications/preview 响应 data（对齐 PerformanceV2PublicationPreviewOwner.java:109-172） */
export interface PublicationPreviewData {
  executable?: boolean
  reasonCode?: string | null
  publicationContractVersion?: string | null
  scope?: { groupId?: number | null } | null
  sourceVersions?: {
    publishGroupRootVersion?: number | null
    readySetVersion?: number | null
    readySetHash?: string | null
  } | null
  items?: PublicationAffectedItemWire[]
  affectedSetHash?: string | null
  affectedCount?: number | null
  previewAuthority?: {
    ref?: string | null
    action?: string | null
    enterpriseId?: number | string | null
    actorUserId?: number | string | null
    actorStaffId?: number | string | null
    period?: PublicationPeriodIdentity | null
    requestHash?: string | null
    versions?: string | null
    affectedSetHash?: string | null
    expiresAt?: string | null
  } | null
  safePostStateSummary?: {
    selectedCount?: number
    normalCount?: number
    abnormalCount?: number
    confirmationTaskCount?: number
    inSiteOutboxCount?: number
    statusAfter?: string
  } | null
}

/** POST /publications 执行响应 data（对齐 PerformanceV2PublicationExecuteOwner.java:451-474） */
export interface PublicationExecuteData {
  committed?: boolean
  publicationContractVersion?: string | null
  publicationBatchId?: number | string | null
  items?: Array<{
    resultId?: number
    resultVersion?: number
    resultRowVersion?: number
    status?: string
    publishedByStaffId?: number
    publishedAt?: string | null
    confirmDeadline?: string | null
  }>
}

/** 同步参数校验失败（旧 publicationApi.js:50-62 的 coded Error 形状） */
class PublicationRequestError extends Error {
  readonly code: number
  readonly data: OaFailedResultData<string>

  constructor(reasonCode: string, message: string) {
    super(message)
    this.name = 'PublicationRequestError'
    this.code = -1
    this.data = { reasonCode, details: [] }
  }
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function assertPeriodIdentity(
  period: unknown,
  reasonCode: string,
  message: string
): asserts period is PublicationPeriodIdentity {
  const record = period as { periodType?: unknown; periodKey?: unknown } | null | undefined
  if (
    !record ||
    typeof record.periodType !== 'string' ||
    !record.periodType ||
    typeof record.periodKey !== 'string' ||
    !record.periodKey
  ) {
    throw new PublicationRequestError(reasonCode, message)
  }
}

/** 生成 UUID v4 幂等键（旧 src/api/performanceV2/idempotencyKey.js 等价） */
export function generatePublicationIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** 统一取回完整 Result 信封（对齐旧 httpCall.request 成功语义） */
async function requestEnvelope<T>(config: {
  method: 'GET' | 'POST'
  url: string
  params?: { entryClass?: string; periodType?: string; periodKey?: string }
  data?: unknown
  headers?: Record<string, string>
}): Promise<ApiResult<T>> {
  // httpClient.request 成功 resolve AxiosResponse，信封在 response.data（与
  // department-replace.ts 的 requestEnvelope 同口径，对齐旧 httpCall.request 语义）
  const response = await httpClient.request<ApiResult<T>>({
    method: config.method,
    url: config.url,
    params: config.params,
    data: config.data,
    headers: config.headers,
    // 页面负责区分真实失败与合法空列表并独占中文重试文案（旧 :112-116）
    preserveResultError: true,
    showError: false
  })
  return response.data
}

/**
 * 发现当前可办理的考核周期（旧页面经 mixin 的 GET /periods/discover）。
 * query 仅在提供 entryClass / periodType 时发送（旧 schemeApi.js:40-45）；
 * 发布人身份 PERF_PUBLICATION_READ 由后端按 token 判定。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export function discoverPublicationPeriods(
  params?: PublicationDiscoverParams
): Promise<ApiResult<PeriodDiscoveryData>> {
  const query: { entryClass?: string; periodType?: string } = {}
  if (params && params.entryClass) query.entryClass = params.entryClass
  if (params && params.periodType) query.periodType = params.periodType
  return requestEnvelope<PeriodDiscoveryData>({
    method: 'GET',
    url: V2_BASE_PATH + '/periods/discover',
    params: Object.keys(query).length ? query : undefined
  })
}

/**
 * 列出本人当期发布组候选。
 * GET /publications/group-candidates，query periodType/periodKey（旧 :100-117）。
 * @backend-debt(BD-689) PerformanceV2PublicationController.java:113-126 返回无类型 Map 投影
 */
export function getPublicationGroupCandidates(
  period: PublicationPeriodIdentity
): Promise<ApiResult<PublicationGroupCandidatesData>> {
  assertPeriodIdentity(
    period,
    'PERF_PERIOD_REQUIRED',
    '发布候选查询需要显式考核周期 (periodType, periodKey)'
  )
  return requestEnvelope<PublicationGroupCandidatesData>({
    method: 'GET',
    url: V2_BASE_PATH + '/publications/group-candidates',
    params: { periodType: period.periodType, periodKey: period.periodKey }
  })
}

/**
 * 加载本人冻结组的就绪结果集。
 * GET /publication-groups/{groupId}/ready-set（旧 :132-151）；groupId 仅接受
 * 正整数本人发布组标识，非正整数按 PERF_CROSS_GROUP_PUBLISH 同步拒绝。
 * @backend-debt(BD-689) PerformanceV2PublicationController.java:87-101 路径前缀与 /publications/* 分裂且含 COMPAT 能力协商字段
 */
export function getPublicationReadySet(
  period: PublicationPeriodIdentity,
  publisherGroupId: number
): Promise<ApiResult<PublicationReadySetData>> {
  assertPeriodIdentity(
    period,
    'PERF_PERIOD_REQUIRED',
    '发布候选查询需要显式考核周期 (periodType, periodKey)'
  )
  if (!isPositiveInteger(publisherGroupId)) {
    throw new PublicationRequestError(
      'PERF_CROSS_GROUP_PUBLISH',
      '发布组无效：groupId 只能是正整数的本人发布组标识，不得发送 0、负值或省略'
    )
  }
  return requestEnvelope<PublicationReadySetData>({
    method: 'GET',
    url: V2_BASE_PATH + '/publication-groups/' + publisherGroupId + '/ready-set',
    params: { periodType: period.periodType, periodKey: period.periodKey }
  })
}

/**
 * 预览一次原子发布命令。
 * POST /publications/preview（旧 :165-173）：严禁携带 Idempotency-Key。
 * @backend-debt(BD-686) PerformanceV2PublicationController.java:129-145 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 * @backend-debt(BD-689) 返动态 Map 投影，由消费侧校验 publicationContractVersion 与 previewAuthority
 */
export function previewPublication(
  body: PublicationPreviewBody
): Promise<ApiResult<PublicationPreviewData>> {
  return requestEnvelope<PublicationPreviewData>({
    method: 'POST',
    url: V2_BASE_PATH + '/publications/preview',
    data: body
  })
}

/**
 * 执行一次原子发布命令。
 * POST /publications（旧 :183-193）：请求头携带 Idempotency-Key；
 * 同一逻辑命令重放必须复用同一 key（unknownCommand 冻结重试路径），
 * 未提供时在 api 层生成（幂等键注入收口于本层）。
 * @backend-debt(BD-686) PerformanceV2PublicationController.java:148-165 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 */
export function executePublication(
  body: PublicationExecuteBody,
  idempotencyKey?: string
): Promise<ApiResult<PublicationExecuteData>> {
  const key = idempotencyKey || generatePublicationIdempotencyKey()
  return requestEnvelope<PublicationExecuteData>({
    method: 'POST',
    url: V2_BASE_PATH + '/publications',
    data: body,
    headers: { 'Idempotency-Key': key }
  })
}
