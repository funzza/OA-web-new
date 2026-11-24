/**
 * 绩效 V2 HR 部门考评人替换接口（T-0040）
 *
 * 移植自旧 `src/api/performanceV2/departmentReplaceApi.js`（只读参照
 * 76d3468 基准，321 行）与 `idempotencyKey.js`（26 行），接口契约零改动，
 * 基址 /performance/appraisal/v2：
 * - GET  /periods/discover                                周期发现（entryClass=HANDLING 由共享层注入）
 * - GET  /departments/assignment-targets                  B 类候选源（选择器约束见下）
 * - POST /departments/{orgId}/evaluators/replace/preview  A 类预览（无幂等键）
 * - POST /departments/{orgId}/evaluators/replace          幂等执行（Idempotency-Key 请求头）
 *
 * 选择器约束（旧 :92-149）：授权页列表必须省略全部选择器取全集；显式 0/
 * 负数选择器在客户端拒绝、绝不作为隐藏全集请求发送；单独的 evaluatorId
 * 不得查询全集，必须伴随 evaluatingOrgId。
 *
 * 乐观锁约束（旧 :25-26,288-289）：expectedVersion 只取预览
 * sourceVersions.deptPeriodVersion，expectedAssignmentVersion 只取预览
 * sourceVersions.assignmentVersion；不得把 assignmentVersion 当
 * expectedVersion、batchVersion 当两者（字段映射在模型层 buildExecuteBody）。
 *
 * HTTP 适配：旧 httpCall.request 成功 resolve 完整 Result、业务失败以原始
 * Result reject（preserveResultError）；新仓 httpClient 成功剥离 data、失败
 * reject BusinessError。本文件统一还原旧语义：成功返回完整 Result 信封
 * （供共享层 parsePeriodDiscovery / 模型层解析消费），业务失败还原为原始
 * Result 形状 reject（供 resultReasons 谓词读取 data.reasonCode），传输层
 * 失败以无数值 code 的 Error reject（isUnknownResultError 判真 → 页面冻结
 * unknownCommand 保留同键重试）。
 */
import { BusinessError, httpClient } from '@/core/http'
import type { OaRequestConfig } from '@/core/http'
import { isOaFailedResult, type ApiResult, type OaFailedResultData } from '@/types/api'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** 客户端主动拒绝的错误（旧 invalidPeriodError/selectorInvalidError/invalidPreviewError 形状：数值 code + data.reasonCode） */
export class DepartmentReplaceClientError extends Error {
  public readonly code = -1
  public readonly data: OaFailedResultData<string>

  constructor(message: string, reasonCode: string) {
    super(message)
    this.name = 'DepartmentReplaceClientError'
    this.data = { reasonCode, details: [] }
  }
}

/** 显式周期选择器（旧 period 参数 { periodType, periodKey }） */
export interface DepartmentPeriodSelector {
  periodType: string
  periodKey: string
}

/** 周期发现查询参数（旧 schemeApi.discoverPeriods：仅透传 entryClass/periodType） */
export interface DepartmentDiscoverPeriodsQuery {
  entryClass?: string
  periodType?: string
}

/** 周期发现 data 负载形状（items + serverDefault，共享层自行严格解析） */
export interface DepartmentPeriodsDiscoverData {
  items: unknown
  serverDefault: unknown
}

/** 候选列表查询选项（旧 options { page, pageSize, evaluatingOrgId, evaluatorId }） */
export interface DepartmentAssignmentTargetsQuery {
  page?: number
  pageSize?: number
  evaluatingOrgId?: number
  evaluatorId?: number
}

/** B 类候选行冻结面（服务端多余字段如 frozenTargetSet/hash 由模型层丢弃） */
export interface DepartmentAssignmentTargetItem {
  evaluatingOrgId: number
  evaluatingOrgName: string
  evaluatorId: number
  evaluatorName: string
  assignmentVersion: number
  batchId: number
  batchState: string
  batchVersion: number
  deptPeriod: { id: number; version: number }
  stageState: string
  memberCount: number
}

/** 候选列表 data 分页负载（旧 assertDepartmentTargetsPage 严格校验口径） */
export interface DepartmentAssignmentTargetsData {
  items: DepartmentAssignmentTargetItem[]
  total: number
  page: number
  pageSize: number
  hasNext: boolean
}

/** 候选列表完整 Result 信封（跨页聚合合成信封同形） */
export type DepartmentAssignmentTargetsEnvelope = ApiResult<DepartmentAssignmentTargetsData> & {
  requestId?: string
}

/** 替换命令草稿（预览体恰 { commandDraft }，字段不可增减） */
export interface DepartmentReplaceCommandDraft {
  period: { periodType: string; periodKey: string }
  fromEvaluatorId: number
  toEvaluatorId: number
  reason: string
}

/** 替换执行体（乐观锁字段映射见模型层 buildExecuteBody） */
export interface DepartmentReplaceExecuteBody {
  period: { periodType: string; periodKey: string }
  fromEvaluatorId: number
  toEvaluatorId: number
  reason: string
  expectedVersion: number
  expectedAssignmentVersion: number
  previewAuthority: { ref: string }
}

/** 预览授权投影（对齐 PerformanceV2DepartmentAssignmentPreviewOwner.java:125-137） */
export interface DepartmentReplacePreviewAuthorityWire {
  ref?: string | null
  action?: string | null
  enterpriseId?: number | string | null
  actorUserId?: number | string | null
  actorStaffId?: number | string | null
  period?: DepartmentPeriodSelector | null
  requestHash?: string | null
  versions?: string | null
  affectedSetHash?: string | null
  expiresAt?: string | null
}

/** POST /departments/{orgId}/evaluators/replace/preview 响应 data 投影（对齐 PerformanceV2DepartmentAssignmentPreviewOwner.java:106-163） */
export interface DepartmentReplacePreviewData {
  executable?: boolean
  reasonCode?: string | null
  scope?: { orgId?: number; fromEvaluatorId?: number; toEvaluatorId?: number } | null
  sourceVersions?: {
    deptPeriodVersion?: number | null
    assignmentVersion?: number | null
    batchVersion?: number | null
    currentItemVersions?: unknown[] | null
  } | null
  frozenTargetSet?: { evaluatedOrgIds?: number[]; targetSetHash?: string | null } | null
  affectedOpenItems?: unknown[] | null
  affectedSetHash?: string | null
  affectedCount?: number | null
  deptCompletionStateBefore?: string | null
  previewAuthority?: DepartmentReplacePreviewAuthorityWire | string | null
  safePostStateSummary?: {
    oldAssignmentStateAfter?: string | null
    newAssignmentState?: string | null
    newBatchState?: string | null
    newItemCount?: number | null
    deptCompletionStateAfter?: string | null
    obligationGenerationAction?: string | null
  } | null
}

/** POST /departments/{orgId}/evaluators/replace 响应 data 投影（对齐 PerformanceV2DepartmentAssignmentExecuteOwner.java:418-435） */
export interface DepartmentReplaceExecuteData {
  committed?: boolean
  scope?: { orgId?: number; fromEvaluatorId?: number; toEvaluatorId?: number } | null
  frozenTargetSet?: { evaluatedOrgIds?: number[]; targetSetHash?: string | null } | null
  affectedOpenItems?: unknown[] | null
  affectedSetHash?: string | null
  affectedCount?: number | null
  deptPeriodVersion?: number | null
  assignmentVersion?: number | null
  batchVersion?: number | null
  oldAssignmentState?: string | null
  newAssignmentState?: string | null
  newBatchState?: string | null
  newItemCount?: number | null
  deptCompletionStateAfter?: string | null
  stageState?: string | null
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * 生成 UUID v4 幂等键（旧 idempotencyKey.js:10-21 原样承接）。
 * 一条逻辑命令一把键；结果未知重放复用同一把键（页面层保留）。
 */
export function generateDepartmentReplaceIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * 业务失败还原为原始 Result 形状 rejection；传输层失败转无数值 code 的
 * Error（对齐旧链路 http.js:90-104 的字符串/axios 错误 reject 语义，使
 * isUnknownResultError 判真）。code>=100 必为 HTTP 状态码（传输层），
 * 业务 Result code 仅 -1/1/2/3/4。
 */
function normalizeRejection(error: unknown): unknown {
  if (error instanceof BusinessError) {
    if (error.code < 100 && isOaFailedResult(error.raw)) {
      return error.raw
    }
    const raw = error.raw as { code?: unknown } | null
    if (
      error.code < 100 &&
      raw !== null &&
      typeof raw === 'object' &&
      typeof raw.code === 'number'
    ) {
      return raw
    }
    return new Error(error.message)
  }
  return error
}

/** 走统一 axios 封装取完整 Result 信封（preserveResultError + showError:false，旧 departmentReplaceApi 口径） */
async function requestEnvelope<T>(config: OaRequestConfig): Promise<ApiResult<T>> {
  try {
    const response = await httpClient.request<ApiResult<T>>(config)
    return response.data
  } catch (error) {
    throw normalizeRejection(error)
  }
}

/**
 * 周期发现（旧 departmentReplaceApi.js:81-88 的死导出在本域按同一契约提供，
 * 供 usePeriodDiscovery 注入；entryClass=HANDLING 由共享层从路由推导）。
 * GET /performance/appraisal/v2/periods/discover
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态 Map 周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export async function discoverDepartmentReplacePeriods(
  params?: DepartmentDiscoverPeriodsQuery
): Promise<ApiResult<DepartmentPeriodsDiscoverData>> {
  let query: Record<string, string> | undefined
  if (params && (params.entryClass || params.periodType)) {
    query = {}
    if (params.entryClass) query.entryClass = params.entryClass
    if (params.periodType) query.periodType = params.periodType
  }
  return requestEnvelope<DepartmentPeriodsDiscoverData>({
    method: 'GET',
    url: `${V2_BASE_PATH}/periods/discover`,
    params: query,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 查询当期可替换的部门考评人分配（旧 :104-149）。
 * GET /performance/appraisal/v2/departments/assignment-targets
 *
 * 全集必须省略全部选择器；evaluatingOrgId（可选附带 evaluatorId）只能是
 * 正整数收窄选择器；0/负数与单独 evaluatorId 在客户端拒绝。
 * @backend-debt(BD-687) PerformanceV2DepartmentAssignmentController.java:74-89 返动态 Map 且消费侧须跨页递归聚合全集
 */
export async function getDepartmentAssignmentTargets(
  period: DepartmentPeriodSelector | null | undefined,
  options?: DepartmentAssignmentTargetsQuery
): Promise<DepartmentAssignmentTargetsEnvelope> {
  let hasOrgSelector = false
  let hasEvaluatorSelector = false
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw new DepartmentReplaceClientError(
      '部门替换候选查询需要显式考核周期 (periodType, periodKey)',
      'PERF_PERIOD_REQUIRED'
    )
  }
  const params: Record<string, number | string> = {
    periodType: period.periodType,
    periodKey: period.periodKey
  }
  if (options && typeof options === 'object') {
    if (options.page != null) params.page = options.page
    if (options.pageSize != null) params.pageSize = options.pageSize
    if (options.evaluatingOrgId != null) {
      hasOrgSelector = true
      if (!isPositiveInteger(options.evaluatingOrgId)) {
        throw new DepartmentReplaceClientError(
          'evaluatingOrgId 只能是正整数的单目标选择器，不得发送 0 或负值',
          'PERF_WITHDRAW_SELECTOR_INVALID'
        )
      }
      params.evaluatingOrgId = options.evaluatingOrgId
    }
    if (options.evaluatorId != null) {
      hasEvaluatorSelector = true
      if (!isPositiveInteger(options.evaluatorId)) {
        throw new DepartmentReplaceClientError(
          'evaluatorId 只能是正整数的单目标选择器，不得发送 0 或负值',
          'PERF_WITHDRAW_SELECTOR_INVALID'
        )
      }
      params.evaluatorId = options.evaluatorId
    }
  }
  if (hasEvaluatorSelector && !hasOrgSelector) {
    throw new DepartmentReplaceClientError(
      '单独的 evaluatorId 不能查询全集，必须提供 evaluatingOrgId',
      'PERF_WITHDRAW_SELECTOR_INVALID'
    )
  }
  return requestEnvelope<DepartmentAssignmentTargetsData>({
    method: 'GET',
    url: `${V2_BASE_PATH}/departments/assignment-targets`,
    params,
    preserveResultError: true,
    showError: false
  })
}

function invalidDepartmentTargetsPageError(): DepartmentReplaceClientError {
  return new DepartmentReplaceClientError(
    '部门替换候选分页响应无效，无法组装完整候选列表',
    'PERF_INTERNAL_ERROR'
  )
}

/** 单页严格校验（旧 assertDepartmentTargetsPage :158-177，fail-closed） */
function assertDepartmentTargetsPage(
  data: DepartmentAssignmentTargetsData | null | undefined,
  requestedPage: number
): void {
  if (!data || typeof data !== 'object') throw invalidDepartmentTargetsPageError()
  if (!Array.isArray(data.items)) throw invalidDepartmentTargetsPageError()
  if (typeof data.total !== 'number' || data.total < 0) throw invalidDepartmentTargetsPageError()
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidDepartmentTargetsPageError()
  }
  if (typeof data.hasNext !== 'boolean') throw invalidDepartmentTargetsPageError()
  if (data.hasNext && data.items.length === 0) throw invalidDepartmentTargetsPageError()
}

/**
 * 跨页聚合全部可替换候选（旧 :187-227，页面实际调用它，语义原样承接）：
 * pageSize=50 从第 1 页递归取全，总数/推进一致性校验失败 fail-closed；
 * 永远省略全部选择器取全集。
 * @backend-debt(BD-687) 前端递归翻页聚合补偿无全量候选接口约束
 */
export async function getAllDepartmentAssignmentTargets(
  period: DepartmentPeriodSelector | null | undefined
): Promise<DepartmentAssignmentTargetsEnvelope> {
  let allItems: DepartmentAssignmentTargetItem[] = []
  async function fetchPage(page: number): Promise<DepartmentAssignmentTargetsEnvelope> {
    const envelope = await getDepartmentAssignmentTargets(period, { page, pageSize: 50 })
    const data = envelope && envelope.data
    assertDepartmentTargetsPage(data, page)
    const items = data.items
    const total = data.total
    const hasNext = data.hasNext
    allItems = allItems.concat(items)
    if (allItems.length > total) throw invalidDepartmentTargetsPageError()
    if (hasNext) {
      if (allItems.length >= total) throw invalidDepartmentTargetsPageError()
      return fetchPage(page + 1)
    }
    if (allItems.length !== total) throw invalidDepartmentTargetsPageError()
    return {
      code: envelope.code,
      message: envelope.message,
      requestId: envelope.requestId,
      data: { items: allItems, total, page: 1, pageSize: allItems.length, hasNext: false }
    }
  }
  return fetchPage(1)
}

/**
 * 预览一次部门考评人替换（A 类写前安全校验，无幂等键，旧 :240-280）。
 * POST /performance/appraisal/v2/departments/{orgId}/evaluators/replace/preview
 * body 恰 { commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason} }；
 * orgId 为候选行 evaluatingOrgId。
 * @backend-debt(BD-686) PerformanceV2DepartmentAssignmentController.java:92-107 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 * @backend-debt(BD-687) 响应返动态 Map 投影，由消费侧强校验 sourceVersions 与 previewAuthority
 */
export async function previewDepartmentReplace(
  orgId: number,
  commandDraft: DepartmentReplaceCommandDraft | null | undefined
): Promise<ApiResult<DepartmentReplacePreviewData>> {
  if (!isPositiveInteger(orgId)) {
    throw new DepartmentReplaceClientError(
      '预览需要正整数的 orgId 路径参数（来自候选行）',
      'PERF_WITHDRAW_SELECTOR_INVALID'
    )
  }
  if (!commandDraft || typeof commandDraft !== 'object') {
    throw new DepartmentReplaceClientError(
      '替换预览需要合法的 commandDraft',
      'PERF_CONFIG_CONFLICT'
    )
  }
  if (
    !commandDraft.period ||
    typeof commandDraft.period.periodType !== 'string' ||
    !commandDraft.period.periodType ||
    typeof commandDraft.period.periodKey !== 'string' ||
    !commandDraft.period.periodKey
  ) {
    throw new DepartmentReplaceClientError('替换预览需要显式考核周期', 'PERF_PERIOD_REQUIRED')
  }
  if (!isPositiveInteger(commandDraft.fromEvaluatorId)) {
    throw new DepartmentReplaceClientError(
      '预览需要正整数的 fromEvaluatorId（来自候选行）',
      'PERF_EVALUATOR_PERMISSION_INVALID'
    )
  }
  if (!isPositiveInteger(commandDraft.toEvaluatorId)) {
    throw new DepartmentReplaceClientError(
      '预览需要正整数的 toEvaluatorId（来自人员搜索）',
      'PERF_EVALUATOR_PERMISSION_INVALID'
    )
  }
  if (!isNonblankString(commandDraft.reason)) {
    throw new DepartmentReplaceClientError('请填写替换原因', 'PERF_REASON_REQUIRED')
  }
  const draft: DepartmentReplaceCommandDraft = {
    period: {
      periodType: commandDraft.period.periodType,
      periodKey: commandDraft.period.periodKey
    },
    fromEvaluatorId: commandDraft.fromEvaluatorId,
    toEvaluatorId: commandDraft.toEvaluatorId,
    reason: String(commandDraft.reason).trim()
  }
  return requestEnvelope<DepartmentReplacePreviewData>({
    method: 'POST',
    url: `${V2_BASE_PATH}/departments/${orgId}/evaluators/replace/preview`,
    data: { commandDraft: draft },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 执行一次部门考评人替换（幂等写，旧 :296-313）。
 * POST /performance/appraisal/v2/departments/{orgId}/evaluators/replace
 * Idempotency-Key 请求头在本 api 层注入：未显式传入时生成新键；
 * 结果未知重放由页面保留原键传入（key 参数）。
 * body 的 expectedVersion/expectedAssignmentVersion/previewAuthority 由
 * 模型层 buildExecuteBody 依预览 sourceVersions 构造，本函数不改动。
 * @backend-debt(BD-686) PerformanceV2DepartmentAssignmentController.java:109-125 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 */
export async function executeDepartmentReplace(
  orgId: number,
  body: DepartmentReplaceExecuteBody,
  idempotencyKey?: string
): Promise<ApiResult<DepartmentReplaceExecuteData>> {
  if (!isPositiveInteger(orgId)) {
    throw new DepartmentReplaceClientError(
      '执行需要正整数的 orgId 路径参数（来自候选行）',
      'PERF_WITHDRAW_SELECTOR_INVALID'
    )
  }
  if (!body || typeof body !== 'object') {
    throw new DepartmentReplaceClientError('替换执行需要合法的命令体', 'PERF_CONFIG_CONFLICT')
  }
  const key = idempotencyKey || generateDepartmentReplaceIdempotencyKey()
  return requestEnvelope<DepartmentReplaceExecuteData>({
    method: 'POST',
    url: `${V2_BASE_PATH}/departments/${orgId}/evaluators/replace`,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
