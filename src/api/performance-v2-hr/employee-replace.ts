/**
 * 绩效管理 v2 HR 员工考评人替换接口（T-0040）
 * 对照旧前端（只读参照）：
 * - src/api/performanceV2/employeeReplaceApi.js（203 行）
 * - src/api/performanceV2/schemeApi.js 的 discoverPeriods（页面实际经
 *   periodDiscoveryMixin 使用的周期发现契约，见核对表六-5 与 legacy-issues 7）
 * - src/api/performanceV2/idempotencyKey.js（UUID v4 幂等键）
 *
 * 契约要点（零改动承接）：
 * - GET  /performance/appraisal/v2/periods/discover
 *   query 仅 entryClass/periodType（由共享 usePeriodDiscovery 注入调用）
 * - GET  /performance/appraisal/v2/employee-configs/{staffId}/evaluators
 *   query periodType,periodKey；staffId 为路径正整数
 * - POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace/preview
 *   body 恰 {commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}}，无 Idempotency-Key
 * - POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace
 *   body {period,fromEvaluatorId,toEvaluatorId,reason,expectedVersion,
 *   expectedAssignmentVersion,previewAuthority}；请求头 Idempotency-Key（本层注入）
 *
 * 适配说明（新 http 层与旧 httpAdapter 的差异，行为保持一致）：
 * 1. 旧 httpCall.request 成功 resolve 完整 Result（{code,message,data}）；本仓
 *    http.request 已解包为 data。为使 performance-shared 的 parsePeriodDiscovery
 *    （读 result.data）与旧 model 解析函数行为一致，本文件各函数统一返回
 *    {data} 形状的信封。
 * 2. 旧 preserveResultError 以原始 Result 对象 reject；新层 reject BusinessError
 *    （code/message/raw）。本文件把 Result 形状还原为携带数值 code 与
 *    data.reasonCode 的 Error 再抛出，使共享 resultReasons 谓词（reasonOf 读
 *    .data.reasonCode、isUnknownResultError 判数值 .code）行为不变；传输层失败
 *    （无数值 Result）以普通 Error 抛出 → 结果未知语义保持。
 */

import { BusinessError, http } from '@/core/http'
import { isOaFailedResult, type OaFailedResultData } from '@/types/api'

/** V2 基址（与旧 V2_BASE_PATH 一致） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/** 周期身份（periodType + periodKey，显式周期，绝不前端猜期） */
export interface ReplacePeriodIdentity {
  periodType: string
  periodKey: string
}

/** 周期发现入参（旧 schemeApi.discoverPeriods 契约：仅 entryClass/periodType） */
export interface DiscoverPeriodsParams {
  entryClass?: string
  periodType?: string
}

/** 周期发现负载（items + serverDefault；具体校验在 performance-shared parsePeriodDiscovery） */
export interface PeriodDiscoveryPayload {
  items?: unknown
  serverDefault?: unknown
}

/** 完整 Result 信封（旧 resolve 完整 Result 的 data 通道形状） */
export interface ResultEnvelope<T> {
  data: T
}

/** 替换命令草稿（A-class 预览 body 的唯一内容） */
export interface ReplaceCommandDraft {
  period: { periodType: string; periodKey: string }
  fromEvaluatorId: number
  toEvaluatorId: number
  reason: string
}

/** 替换执行命令体（乐观锁字段映射见 composables/employeeReplaceModel.ts） */
export interface ReplaceExecuteBody {
  period: { periodType: string; periodKey: string }
  fromEvaluatorId: number
  toEvaluatorId: number
  reason: string
  expectedVersion: number
  expectedAssignmentVersion: number
  previewAuthority: { ref: string }
}

/** 带稳定域 reason 的客户端拒绝错误（旧 invalidStaffIdError/invalidPeriodError 形状） */
export interface CodedApiError extends Error {
  code: number
  data: OaFailedResultData<string>
}

/** 员工考评人快照单行（对齐 PerformanceV2EmployeeAssignmentReadOwner.java:166-176） */
export interface EmployeeEvaluatorSnapshotItemWire {
  evaluatorId?: number
  evaluatorName?: string | null
  assignmentNo?: number
  weight?: number | null
  scoreCopyId?: number
  status?: string | null
  operable?: boolean
}

/** GET /employee-configs/{staffId}/evaluators 响应 data 投影（对齐 PerformanceV2EmployeeAssignmentReadOwner.java:157-176） */
export interface EmployeeEvaluatorsSnapshotData {
  staffId?: number
  period?: ReplacePeriodIdentity | null
  form?: {
    id?: number | string | null
    version?: number | string | null
    state?: string | null
  } | null
  evaluators?: EmployeeEvaluatorSnapshotItemWire[]
}

/** POST /employee-configs/{staffId}/evaluators/replace/preview 响应 data 投影（对齐 PerformanceV2EmployeeAssignmentPreviewOwner.java:97-129） */
export interface EmployeeReplacePreviewData {
  executable?: boolean
  reasonCode?: string | null
  scope?: { staffId?: number; fromEvaluatorId?: number; toEvaluatorId?: number } | null
  sourceVersions?: {
    formVersion?: number | null
    assignmentVersion?: number | null
    currentScoreVersions?: unknown[] | null
  } | null
  affectedOpenItems?: unknown[] | null
  affectedSetHash?: string | null
  affectedCount?: number | null
  inheritWeight?: number | null
  previewAuthority?: {
    ref?: string | null
    action?: string | null
    enterpriseId?: number | string | null
    actorUserId?: number | string | null
    period?: ReplacePeriodIdentity | null
    requestHash?: string | null
    versions?: string | null
    affectedSetHash?: string | null
    expiresAt?: string | null
  } | null
  safePostStateSummary?: {
    oldAssignmentStateAfter?: string | null
    newAssignmentState?: string | null
    newScoreCopyState?: string | null
    formStateAfter?: string | null
    invalidatedScoreVersionCount?: number | null
    invalidatedResultCount?: number | null
    obligationGenerationAction?: string | null
  } | null
}

/** POST /employee-configs/{staffId}/evaluators/replace 响应 data 投影（对齐 PerformanceV2EmployeeAssignmentExecuteOwner.java:474-488） */
export interface EmployeeReplaceExecuteData {
  committed?: boolean
  scope?: { staffId?: number; fromEvaluatorId?: number; toEvaluatorId?: number } | null
  inheritWeight?: number | null
  affectedOpenItems?: unknown[] | null
  affectedSetHash?: string | null
  affectedCount?: number | null
  formVersion?: number | null
  assignmentVersion?: number | null
  newScoreCopyId?: number | null
  oldAssignmentState?: string | null
  newAssignmentState?: string | null
  newScoreCopyState?: string | null
  formStateAfter?: string | null
}

/** 生成 UUID v4 幂等键（旧 idempotencyKey.js：一条逻辑命令一键，未知结果重放同键） */
export function generateEmployeeReplaceIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // 旧版浏览器兜底（旧实现原样承接）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/** 客户端参数拒绝：数值 code + data.reasonCode（旧 :41-60） */
function codedApiError(message: string, reasonCode: string): CodedApiError {
  const error = new Error(message) as CodedApiError
  error.code = -1
  error.data = { reasonCode, details: [] }
  return error
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isPeriodIdentity(value: unknown): value is ReplacePeriodIdentity {
  return Boolean(
    value &&
    typeof (value as ReplacePeriodIdentity).periodType === 'string' &&
    (value as ReplacePeriodIdentity).periodType &&
    typeof (value as ReplacePeriodIdentity).periodKey === 'string' &&
    (value as ReplacePeriodIdentity).periodKey
  )
}

/** 把新层 BusinessError 还原为旧 preserveResultError 的 reject 语义 */
function toLegacyRejection(error: unknown): never {
  if (error instanceof BusinessError) {
    if (isOaFailedResult(error.raw)) {
      const preserved = new Error(
        typeof error.raw.message === 'string' && error.raw.message
          ? error.raw.message
          : error.message
      ) as CodedApiError
      preserved.code = error.raw.code
      preserved.data =
        error.raw.data && typeof error.raw.data === 'object' ? error.raw.data : { details: [] }
      throw preserved
    }
    const raw = error.raw as { code?: unknown; message?: unknown; data?: unknown } | null
    if (raw && typeof raw === 'object' && typeof raw.code === 'number') {
      // HTTP 200 业务失败 Result：还原 {code,message,data} 可读形状
      const preserved = new Error(
        typeof raw.message === 'string' && raw.message ? raw.message : error.message
      ) as CodedApiError
      preserved.code = raw.code
      preserved.data = raw.data as OaFailedResultData<string>
      throw preserved
    }
    // 传输层失败（无 Result）：普通 Error（无数值 code）→ isUnknownResultError=true，
    // 页面按“结果未知”冻结并同键重试（旧链路 reject axios 错误对象的同语义）。
    // 已知微小口径差：网关在非 2xx 响应体返回带数值 code 的 JSON 时，此处会按
    // 已知业务失败处理（旧链路按未知传输失败），此形状后端从不发放。
    throw new Error(error.message)
  }
  throw error
}

/** 统一：成功 resolve {data} 信封；失败按旧 Result 语义 reject */
async function resolveEnvelope<T>(run: () => Promise<T>): Promise<ResultEnvelope<T>> {
  try {
    return { data: await run() }
  } catch (error) {
    return toLegacyRejection(error)
  }
}

/**
 * 周期发现（本页 entryClass=HANDLING，经共享 usePeriodDiscovery 注入调用）
 * 路径：GET /performance/appraisal/v2/periods/discover
 * 失败 Result 保留给共享 mixin/页面 retryDiscovery 分类，页面只展示一次。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export function discoverEmployeeReplacePeriods(
  params?: DiscoverPeriodsParams
): Promise<ResultEnvelope<PeriodDiscoveryPayload>> {
  let query: { entryClass?: string; periodType?: string } | undefined
  if (params && (params.entryClass || params.periodType)) {
    query = {}
    if (params.entryClass) query.entryClass = params.entryClass
    if (params.periodType) query.periodType = params.periodType
  }
  return resolveEnvelope(() =>
    http.request<PeriodDiscoveryPayload>({
      method: 'GET',
      url: V2_BASE_PATH + '/periods/discover',
      params: query,
      preserveResultError: true,
      showError: false
    })
  )
}

/**
 * 查询一名员工当期考评人快照（exact-selector B-class 读）
 * 路径：GET /performance/appraisal/v2/employee-configs/{staffId}/evaluators
 * query：periodType,periodKey；staffId 路径参数正整数（严禁 0/负数/遗漏）。
 * @backend-debt(BD-687) PerformanceV2EmployeeAssignmentController.java:76-94 返回动态 Map 投影
 */
export function getEmployeeEvaluators(
  period: ReplacePeriodIdentity,
  staffId: number
): Promise<ResultEnvelope<EmployeeEvaluatorsSnapshotData>> {
  if (!isPeriodIdentity(period)) {
    throw codedApiError(
      '员工快照查询需要显式考核周期 (periodType, periodKey)',
      'PERF_PERIOD_REQUIRED'
    )
  }
  if (!isPositiveInteger(staffId)) {
    throw codedApiError(
      '员工快照查询需要正整数的 staffId，不得发送 0 或负值',
      'PERF_WITHDRAW_SELECTOR_INVALID'
    )
  }
  return resolveEnvelope(() =>
    http.request<EmployeeEvaluatorsSnapshotData>({
      method: 'GET',
      url: V2_BASE_PATH + '/employee-configs/' + staffId + '/evaluators',
      params: { periodType: period.periodType, periodKey: period.periodKey },
      preserveResultError: true,
      showError: false
    })
  )
}

/**
 * 替换预览（A-class，无 Idempotency-Key）
 * 路径：POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace/preview
 * body 恰 {commandDraft:{period,fromEvaluatorId,toEvaluatorId,reason}}；reason 非空。
 * @backend-debt(BD-686) PerformanceV2EmployeeAssignmentController.java:96-111 原始 byte[] 载荷接收且失败走 HTTP 200 非 0 code（BD-002）
 */
export function previewEmployeeReplace(
  staffId: number,
  commandDraft: ReplaceCommandDraft
): Promise<ResultEnvelope<EmployeeReplacePreviewData>> {
  if (!isPositiveInteger(staffId)) {
    throw codedApiError('预览需要正整数的 staffId 路径参数', 'PERF_WITHDRAW_SELECTOR_INVALID')
  }
  if (!commandDraft || typeof commandDraft !== 'object') {
    throw codedApiError('替换预览需要合法的 commandDraft', 'PERF_CONFIG_CONFLICT')
  }
  if (
    !commandDraft.period ||
    typeof commandDraft.period.periodType !== 'string' ||
    !commandDraft.period.periodType ||
    typeof commandDraft.period.periodKey !== 'string' ||
    !commandDraft.period.periodKey
  ) {
    throw codedApiError('替换预览需要显式考核周期', 'PERF_PERIOD_REQUIRED')
  }
  if (!isPositiveInteger(commandDraft.fromEvaluatorId)) {
    throw codedApiError('预览需要正整数的 fromEvaluatorId', 'PERF_EVALUATOR_PERMISSION_INVALID')
  }
  if (!isPositiveInteger(commandDraft.toEvaluatorId)) {
    throw codedApiError('预览需要正整数的 toEvaluatorId', 'PERF_EVALUATOR_PERMISSION_INVALID')
  }
  if (!isNonblankString(commandDraft.reason)) {
    throw codedApiError('请填写替换原因', 'PERF_REASON_REQUIRED')
  }
  const draft: ReplaceCommandDraft = {
    period: {
      periodType: commandDraft.period.periodType,
      periodKey: commandDraft.period.periodKey
    },
    fromEvaluatorId: commandDraft.fromEvaluatorId,
    toEvaluatorId: commandDraft.toEvaluatorId,
    reason: String(commandDraft.reason).trim()
  }
  return resolveEnvelope(() =>
    http.request<EmployeeReplacePreviewData>({
      method: 'POST',
      url: V2_BASE_PATH + '/employee-configs/' + staffId + '/evaluators/replace/preview',
      data: { commandDraft: draft },
      preserveResultError: true,
      showError: false
    })
  )
}

/**
 * 替换执行（幂等写，携带预览授权）
 * 路径：POST /performance/appraisal/v2/employee-configs/{staffId}/evaluators/replace
 * 请求头 Idempotency-Key：优先复用调用方保留的原键（未知结果同键重放），
 * 缺省时本层生成新键。严禁把 assignmentVersion 当 expectedVersion 发送
 * （由 composables/employeeReplaceModel.ts 的 buildExecuteBody 保证）。
 * @backend-debt(BD-686) PerformanceV2EmployeeAssignmentController.java:113-129 原始 byte[] 载荷接收且失败走 HTTP 200 非 0 code（BD-002）
 */
export function executeEmployeeReplace(
  staffId: number,
  body: ReplaceExecuteBody,
  idempotencyKey?: string
): Promise<ResultEnvelope<EmployeeReplaceExecuteData>> {
  if (!isPositiveInteger(staffId)) {
    throw codedApiError('执行需要正整数的 staffId 路径参数', 'PERF_WITHDRAW_SELECTOR_INVALID')
  }
  if (!body || typeof body !== 'object') {
    throw codedApiError('替换执行需要合法的命令体', 'PERF_CONFIG_CONFLICT')
  }
  const key = idempotencyKey || generateEmployeeReplaceIdempotencyKey()
  return resolveEnvelope(() =>
    http.request<EmployeeReplaceExecuteData>({
      method: 'POST',
      url: V2_BASE_PATH + '/employee-configs/' + staffId + '/evaluators/replace',
      data: body,
      headers: { 'Idempotency-Key': key },
      preserveResultError: true,
      showError: false
    })
  )
}
