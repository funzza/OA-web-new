/**
 * 绩效管理 v2 HR 评分撤回接口（T-0040）
 *
 * 对照旧前端：src/api/performanceV2/scoreWithdrawApi.js:1-185（基准 76d3468），
 * 接口契约零改动，基址 /performance/appraisal/v2：
 * - GET  /periods/discover           周期发现（本页 entryClass=HANDLING 由共享层按路由解析）
 * - GET  /scores/withdrawal-targets  恰一冻结筛选 scoreCopyId / submissionBatchId / staffId
 * - POST /scores/withdraw/preview    A 类预览：仅 { commandDraft }，无 Idempotency-Key
 * - POST /scores/withdraw            幂等执行：Idempotency-Key 请求头在本层注入
 *
 * 本模块绝不调用 GET /progress、GET /results、GET /summaries、GET /results/me、
 * GET /mutual/withdrawal-targets，绝不借用 PERF_RESULT_QUERY / PERF_PROGRESS_READ。
 * 行为人身份仅由服务端解析；路由/查询/页面标识绝不作为授权依据。
 *
 * 适配说明（核对表五-5）：
 * - 旧 httpCall 在 preserveResultError 下以原始 Result 对象 reject；新 core 层
 *   抛 BusinessError(code, message, raw)。本层把业务失败还原为旧 Result 形状
 *   （数值 code + data.reasonCode），供共享 resultReasons 谓词零改动消费；
 * - 传输层失败（网络/超时/HTTP 状态码）还原为无数字 code 的普通 Error，
 *   使 isUnknownResultError 判为「业务结果未知」，走同键重放流程。
 */

import { BusinessError, http } from '@/core/http'
import type { OaRequestConfig } from '@/core/http'
import { isOaFailedResult, type OaFailedResultData } from '@/types/api'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** 撤回范围（旧 scoreWithdrawModel.js:22-26） */
export type ScoreWithdrawScope = 'ONE_COPY' | 'BATCH_BY_EVALUATOR' | 'WHOLE_EMPLOYEE'

/** 周期身份：periodType + periodKey 双键 */
export interface ScoreWithdrawPeriod {
  periodType: string
  periodKey: string
}

/** 周期发现入参（旧 mixin 转发的 query：entryClass 及切换类型时的 periodType） */
export interface DiscoverScoreWithdrawPeriodsParams {
  entryClass?: string
  periodType?: string
}

/** GET /scores/withdrawal-targets 选择器：恰一正整数键（evaluatorId 客户端拒绝） */
export interface ScoreWithdrawLookupSelector {
  scoreCopyId?: number
  submissionBatchId?: number
  staffId?: number
}

/** 撤回候选条目（B 类投影，模块侧 parseWithdrawalTargetEnvelope 再严格校验） */
export interface WithdrawalTargetItemWire {
  staffId: number
  scoreCopyId: number
  assignmentNo: number
  currentScoreVersion: number
  scoreCopyRowVersion: number
  status: string
}

/** GET /scores/withdrawal-targets 的 data 载荷 */
export interface WithdrawalTargetDataWire {
  scope: ScoreWithdrawScope
  selector: {
    scoreCopyId?: number | null
    submissionBatchId?: number | null
    staffId?: number | null
  }
  scopeRoot: { id: number; version: number }
  batchState?: string | null
  assignmentSetVersion?: string | null
  items: WithdrawalTargetItemWire[]
}

/** 预览授权（不透明引用 ref + 服务端投影元数据） */
export interface PreviewAuthorityWire {
  ref?: string | null
  action?: string
  enterpriseId?: number | string | null
  actorUserId?: number | string | null
  actorStaffId?: number | string | null
  period?: unknown
  requestHash?: string | null
  versions?: unknown
  affectedSetHash?: string | null
  expiresAt?: string | null
}

/** 预览返回的带版本选择器投影 */
export interface ScoreWithdrawSelectorWithVersionsWire {
  scoreCopyId?: number | null
  expectedScoreCopyVersion?: number | null
  submissionBatchId?: number | null
  expectedBatchVersion?: number | null
  expectedAssignmentSetVersion?: string | null
  expectedAffectedSetHash?: string | null
  formId?: number | null
  expectedFormVersion?: number | null
}

/** 预览受影响条目线结构 */
export interface ScoreWithdrawPreviewItemWire {
  staffId?: number | null
  scoreCopyId?: number | null
  assignmentNo?: number | null
  currentScoreVersion?: number | null
  scoreCopyRowVersion?: number | null
  status?: string | null
}

/** 预览撤回后安全状态摘要（对齐 PerformanceV2ScoreWithdrawalProjection.safePostStateSummary） */
export interface ScoreWithdrawSafePostStateSummaryWire {
  scope?: ScoreWithdrawScope | string | null
  withdrawnCopyCount?: number | null
  formStateAfter?: string | null
  invalidatedResultCount?: number | null
  obligationGenerationAction?: string | null
  /** ONE_COPY 分支键 */
  withdrawnCopyStateAfter?: string | null
  submissionBatchStateAfter?: string | null
  /** BATCH_BY_EVALUATOR 分支键 */
  batchStateAfter?: string | null
  /** WHOLE_EMPLOYEE 分支键 */
  allCopyStateAfter?: string | null
  affectedBatchStatesAfter?: Array<{
    submissionBatchId?: number | string | null
    state?: string | null
  }> | null
}

/** POST /scores/withdraw/preview 的 data 载荷 */
export interface ScoreWithdrawPreviewData {
  executable: boolean
  reasonCode?: string | null
  scope?: ScoreWithdrawScope | null
  selectorWithVersions?: ScoreWithdrawSelectorWithVersionsWire | null
  scopeRoot?: { id?: number; version?: number } | null
  assignmentSetVersion?: string | null
  affectedSetHash?: string | null
  items?: ScoreWithdrawPreviewItemWire[]
  previewAuthority?: PreviewAuthorityWire | string | null
  safePostStateSummary?: ScoreWithdrawSafePostStateSummaryWire | null
}

/** 预览 commandDraft：判别式 selector（ONE_COPY→scoreCopyId / BATCH→submissionBatchId / WHOLE→formId） */
export interface ScoreWithdrawCommandDraft {
  period: ScoreWithdrawPeriod
  scope: ScoreWithdrawScope
  selector: { scoreCopyId?: number; submissionBatchId?: number; formId?: number }
  reason: string
}

/** POST /scores/withdraw/preview 请求体：恰 { commandDraft } */
export interface ScoreWithdrawPreviewBody {
  commandDraft: ScoreWithdrawCommandDraft
}

/** POST /scores/withdraw 请求体（buildExecuteBody 产出：冻结载荷 + 预览版本/哈希 + 授权引用） */
export interface ScoreWithdrawExecuteBody {
  period: ScoreWithdrawPeriod
  scope: ScoreWithdrawScope
  selector: Record<string, number | string>
  reason: string
  previewAuthority: { ref: string }
}

/** POST /scores/withdraw 执行响应 data 投影（对齐 PerformanceV2ScoreWithdrawalProjection.java:86-100） */
export interface ScoreWithdrawExecuteData {
  committed?: boolean
  scope?: ScoreWithdrawScope | string
  scopeRoot?: { id?: number; version?: number } | null
  affectedSetHash?: string | null
  items?: Array<{
    staffId?: number
    scoreCopyId?: number
    previousVersion?: number
    status?: string
  }>
  formStatus?: string | null
}

/** 传输结果未知时冻结保留的原命令（含原 body 与原 Idempotency-Key，同键重放） */
export interface UnknownWithdrawCommand {
  action: 'execute'
  method: 'POST'
  path: '/scores/withdraw'
  scope: ScoreWithdrawScope
  body: ScoreWithdrawExecuteBody
  key: string
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

/** 客户端选择器拒绝（旧 scoreWithdrawApi.js:33-38 的 Result 形状：code -1 + data.reasonCode） */
function selectorInvalidError(message?: string): Error {
  const error = new Error(
    message ||
      '撤回选择无效：必须提供恰一正整数的 scoreCopyId、submissionBatchId 或 staffId，不得发送 0、负值或遗漏全部选择器'
  ) as Error & { code: number; data: OaFailedResultData<string> }
  error.code = -1
  error.data = { reasonCode: 'PERF_WITHDRAW_SELECTOR_INVALID', details: [] }
  return error
}

/**
 * 把 core 层 BusinessError 还原为旧保留失败形状：
 * - HTTP 200 业务失败（preserveResultError）：还原原始 Result（数值 code + data.reasonCode）；
 * - 传输层失败（网络/超时/HTTP 状态码）：还原无数字 code 的普通 Error（业务结果未知）。
 */
function unwrapRejection(error: unknown): unknown {
  if (error instanceof BusinessError) {
    const isHttpStatus = error.code >= 100 && error.code < 600
    if (!isHttpStatus && isOaFailedResult(error.raw)) {
      return error.raw
    }
    const raw = error.raw as { code?: unknown } | null
    if (!isHttpStatus && raw && typeof raw === 'object' && typeof raw.code === 'number') {
      return raw
    }
    return new Error(error.message)
  }
  return error
}

/** 统一请求出口：preserveResultError + showError:false，失败还原旧 Result 形状 */
async function requestPreserving<T>(config: OaRequestConfig): Promise<T> {
  try {
    return await http.request<T>(config)
  } catch (error) {
    throw unwrapRejection(error)
  }
}

/**
 * 生成本页幂等键（UUIDv4，旧 src/api/performanceV2/idempotencyKey.js:10-21 原样承接）。
 * 一个逻辑撤回命令一个键：执行前生成，传输结果未知时保留同键重放。
 */
export function generateScoreWithdrawIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // 旧浏览器兜底（旧实现同款）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
    const r = (Math.random() * 16) | 0
    const v = ch === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * 周期发现（本页经共享 usePeriodDiscovery 注入，entryClass=HANDLING）。
 * GET /performance/appraisal/v2/periods/discover
 * 返回 { data } 信封形状：共享 parsePeriodDiscovery 读取 result.data。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export async function discoverScoreWithdrawPeriods(
  params?: DiscoverScoreWithdrawPeriodsParams
): Promise<{ data: PeriodDiscoveryData }> {
  // 旧契约（schemeApi.js:39-55）：preserveResultError + showError:false，发现失败仅由
  // 页面展示一次、不弹全局提示；经统一出口剥壳，权限/周期类 reasonCode 可被页面谓词分类。
  const result = await requestPreserving<PeriodDiscoveryData>({
    method: 'GET',
    url: `${V2_BASE_PATH}/periods/discover`,
    params,
    preserveResultError: true,
    showError: false
  })
  return { data: result }
}

/** GET /scores/withdrawal-targets 查询参数 */
interface ScoreWithdrawTargetQueryParams {
  periodType: string
  periodKey: string
  scoreCopyId?: number
  submissionBatchId?: number
  staffId?: number
}

/** 选择器入参（含防御性拒绝的 evaluatorId 候选键） */
export interface ScoreWithdrawSelectorCandidate extends ScoreWithdrawLookupSelector {
  evaluatorId?: unknown
}

/**
 * 查询一条精确的撤回目标。
 * GET /performance/appraisal/v2/scores/withdrawal-targets
 *
 * 所选周期必须来自周期发现；恰一冻结筛选：ONE_COPY→scoreCopyId、
 * BATCH_BY_EVALUATOR→submissionBatchId、WHOLE_EMPLOYEE→staffId。
 * 遗漏全部筛选、0/负数全量请求与 evaluatorId 批次猜测均在客户端拒绝、绝不发出。
 * @backend-debt(BD-690) PerformanceV2ScoreWithdrawalController.java:63-78 多态单目标选择器返无类型 Map 投影
 */
export async function getScoreWithdrawalTarget(
  period: ScoreWithdrawPeriod | null,
  selector: ScoreWithdrawSelectorCandidate | null
): Promise<WithdrawalTargetDataWire> {
  let presentCount = 0
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw selectorInvalidError('撤回候选查询需要显式考核周期 (periodType, periodKey)')
  }
  const params: ScoreWithdrawTargetQueryParams = {
    periodType: period.periodType,
    periodKey: period.periodKey
  }
  if (!selector || typeof selector !== 'object') {
    throw selectorInvalidError()
  }
  // 防御 evaluatorId 批次猜测：出现即显式拒绝
  if (selector.evaluatorId != null) {
    throw selectorInvalidError(
      '撤回候选不支持按 evaluatorId 查询批次，请使用明确的 submissionBatchId'
    )
  }
  ;(
    ['scoreCopyId', 'submissionBatchId', 'staffId'] as Array<keyof ScoreWithdrawLookupSelector>
  ).forEach(function (key) {
    const val = selector[key]
    if (val != null) {
      presentCount += 1
      if (!isPositiveInteger(val)) {
        throw selectorInvalidError(
          `撤回选择无效：${key} 只能是正整数的单目标选择器，不得发送 0 或负值`
        )
      }
      params[key] = val
    }
  })
  if (presentCount !== 1) {
    throw selectorInvalidError()
  }
  // 恰一选择器已校验；确保绝不携带额外选择器字段
  return requestPreserving<WithdrawalTargetDataWire>({
    method: 'GET',
    url: `${V2_BASE_PATH}/scores/withdrawal-targets`,
    params,
    // 页面分类拒绝读取并把 reasonCode 记录在该读取上
    preserveResultError: true,
    showError: false
  })
}

function wrapPreviewBody(
  commandDraftOrBody: ScoreWithdrawCommandDraft | ScoreWithdrawPreviewBody
): ScoreWithdrawPreviewBody {
  if (commandDraftOrBody && 'commandDraft' in commandDraftOrBody) {
    return { commandDraft: commandDraftOrBody.commandDraft }
  }
  return { commandDraft: commandDraftOrBody }
}

/**
 * 预览一次版本化人事评分撤回。
 * POST /performance/appraisal/v2/scores/withdraw/preview
 * 绝不发送 Idempotency-Key；请求体恰为 { commandDraft }。
 * @backend-debt(BD-686) PerformanceV2ScoreWithdrawalController.java:80-92 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 */
export function previewScoreWithdraw(
  commandDraftOrBody: ScoreWithdrawCommandDraft | ScoreWithdrawPreviewBody
): Promise<ScoreWithdrawPreviewData> {
  return requestPreserving<ScoreWithdrawPreviewData>({
    method: 'POST',
    url: `${V2_BASE_PATH}/scores/withdraw/preview`,
    data: wrapPreviewBody(commandDraftOrBody),
    preserveResultError: true,
    showError: false
  })
}

/**
 * 执行一次版本化人事评分撤回。
 * POST /performance/appraisal/v2/scores/withdraw
 * 请求头注入 Idempotency-Key（缺省时本层生成；同键重放由页面保留原键传入）。
 * @backend-debt(BD-686) PerformanceV2ScoreWithdrawalController.java:94-107 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 */
export function executeScoreWithdraw(
  body: ScoreWithdrawExecuteBody,
  idempotencyKey?: string
): Promise<ScoreWithdrawExecuteData> {
  const key = idempotencyKey || generateScoreWithdrawIdempotencyKey()
  return requestPreserving<ScoreWithdrawExecuteData>({
    method: 'POST',
    url: `${V2_BASE_PATH}/scores/withdraw`,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
