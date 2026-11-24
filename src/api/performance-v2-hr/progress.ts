/**
 * 绩效 V2 考核进度页接口（T-0040）
 *
 * 对照旧前端（基准 76d3468）只迁移本页实际消费的端点：
 * - GET  /performance/appraisal/v2/periods/discover（周期发现，供
 *   usePeriodDiscovery 注入；仅转发 entryClass / periodType，progressApi.js:134-141）
 * - GET  /performance/appraisal/v2/progress/employees（员工进度列表，
 *   progressApi.js:228-258）
 * - GET  /performance/appraisal/v2/progress/employees/options（周期级筛选选项，
 *   progressApi.js:274-286；仅 periodType/periodKey，绝不转发筛选/分页参数）
 * - POST /performance/appraisal/v2/reminders/dispatch（人工催办，progressApi.js:309-333；
 *   body 恰 { period: { periodType, periodKey }, eventType }，幂等键走请求头
 *   Idempotency-Key；create-like 无 expectedVersion，从不发送 businessDate/
 *   obligation/recipient）
 *
 * 旧 GET /progress（listProgress，progressApi.js:156-211）本页未使用，不迁移
 * （核对表 4.3 已注明）。接口路径、参数、字段名与旧页面严格一致。
 *
 * 响应/失败形状适配（行为等价，见核对表 4.5）：旧 httpAdapter 成功 resolve
 * 完整 Result、preserveResultError 业务失败以原始 Result reject、传输失败以
 * 非数值 code 的字符串/错误对象 reject（isUnknownResultError 的判别依据）。
 * 本仓 httpClient 成功 resolve AxiosResponse、失败统一 reject BusinessError
 * （原始 Result 挂在 .raw），本文件在出口处还原旧形状。
 */
import { BusinessError, httpClient, type OaRequestConfig } from '@/core/http'
import { isOaFailedResult, type ApiResult, type OaFailedResultData } from '@/types/api'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'

/** 绩效 V2 基址（旧 progressApi.js:40 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 六种规范待办义务事件类型（backend#82 §5.7 冻结枚举，progressApi.js:47-54）。
 * 任何其他值在客户端拒绝、绝不发送。
 */
export const REMINDER_EVENT_TYPES = [
  'PENDING_PUBLICATION',
  'PENDING_CONFIRMATION',
  'PENDING_OBJECTION',
  'PENDING_SELF_SUBMISSION',
  'PENDING_SCORE_SUBMISSION',
  'PENDING_MUTUAL_SUBMISSION'
] as const

/** 催办事件类型（六枚举闭集） */
export type ReminderEventType = (typeof REMINDER_EVENT_TYPES)[number]

/**
 * 员工考核进度五枚举（employee-progress.v1 §5 冻结，progressApi.js:63-69）。
 * progressStatus 筛选与行标签只允许这五个精确值，绝不发送旧版状态联合。
 */
export const EMPLOYEE_PROGRESS_STATUSES = [
  'CONFIG_INCOMPLETE',
  'SELF_PENDING',
  'SCORE_PENDING',
  'COMPLETED',
  'UNKNOWN'
] as const

/** 员工考核进度状态（五枚举闭集） */
export type EmployeeProgressStatus = (typeof EMPLOYEE_PROGRESS_STATUSES)[number]

/** 显式周期身份：只能来自周期发现（progressApi.js:109-115 requireExplicitPeriod） */
export interface ProgressPeriodIdentity {
  periodType: string
  periodKey: string
}

/**
 * GET /progress/employees 可选筛选（progressApi.js:225）。
 * 未设置的筛选一律省略（空串绝不是“全部”占位符）；0/负数编号或非规范
 * progressStatus 由客户端拒绝、绝不发送。
 */
export interface EmployeeProgressFilterOptions {
  currentOrgId?: number
  evaluatorId?: number
  staffId?: number
  progressStatus?: string
  page?: number
  pageSize?: number
}

/** 客户端拒绝错误：携带旧实现一致的 code:-1 与 data.reasonCode，供 resultReasons 谓词消费 */
export interface ProgressClientRefusalError extends Error {
  code: number
  data: OaFailedResultData<string>
}

/** GET /progress/employees 响应项（对齐 PerformanceV2EmployeeProgressData.java:103-350） */
export interface EmployeeProgressItemWire {
  staffId?: number
  staffName?: string | null
  currentOrgId?: number | null
  currentOrgName?: string | null
  progressStatus?: EmployeeProgressStatus | string
  configurationComplete?: boolean | null
  selfAssessmentState?: string | null
  selfScore?: {
    kpiScore?: number | null
    bonus?: number | null
    deduction?: number | null
    totalScore?: number | null
  } | null
  evaluatorProgress?: Array<{
    assignmentNo?: number | null
    evaluatorId?: number | null
    evaluatorName?: string | null
    state?: string | null
    score?: {
      kpiScore?: number | null
      bonus?: number | null
      deduction?: number | null
      totalScore?: number | null
      submitted?: boolean | null
    } | null
  }>
  pendingReasons?: string[]
}

/** GET /progress/employees 响应 data（对齐 PerformanceV2EmployeeProgressData.java:26-38） */
export interface EmployeeProgressListData {
  schemaVersion?: string
  period?: ProgressPeriodIdentity | null
  items?: EmployeeProgressItemWire[]
  page?: number
  pageSize?: number
  total?: number
  hasNext?: boolean
}

/** GET /progress/employees/options 响应 data（对齐 PerformanceV2EmployeeProgressOptionsData.java:22-140） */
export interface EmployeeProgressOptionsData {
  schemaVersion?: string
  period?: ProgressPeriodIdentity | null
  departments?: Array<{ orgId?: number; orgName?: string | null }>
  evaluators?: Array<{
    evaluatorId?: number
    evaluatorName?: string | null
    completion?: string | null
    expectedTaskCount?: number | null
    submittedTaskCount?: number | null
    reason?: string | null
  }>
}

/** POST /reminders/dispatch 响应 data（对齐 PerformanceV2ReminderDispatchService.java:230-239） */
export interface ReminderDispatchResponseData {
  businessDate?: string
  actualPendingCount?: number
  createdOutboxCount?: number
  existingSameDayCount?: number
  skippedCompletedCount?: number
  failedSubjectCount?: number
  failedSubjects?: Array<{
    rootId?: string | null
    subjectId?: string | null
    subjectType?: string | null
    code?: string | null
    message?: string | null
  }>
}

/** 构造客户端拒绝错误（对应旧 progressApi.js:75-103 的四个错误工厂） */
function refusalError(
  name: string,
  message: string,
  reasonCode: string
): ProgressClientRefusalError {
  const error = new Error(message) as ProgressClientRefusalError
  error.name = name
  error.code = -1
  error.data = { reasonCode, details: [] }
  return error
}

/** 0/负数单目标选择器拒绝（旧 progressApi.js:75-80，name 保持默认 Error） */
function refuseNonPositiveSelectorError(name: string): ProgressClientRefusalError {
  return refusalError(
    'Error',
    '考核进度的 ' +
      name +
      ' 只能是正整数单目标选择器；全集必须省略 ' +
      name +
      '，不得发送 0 或负值',
    'PERF_PERIOD_SELECTOR_INVALID'
  )
}

/** 缺少显式周期拒绝（旧 progressApi.js:82-87 invalidPeriodError） */
function invalidPeriodError(): ProgressClientRefusalError {
  return refusalError(
    'Error',
    '员工考核进度查询需要显式考核周期 (periodType, periodKey)，且只能来自周期发现',
    'PERF_PERIOD_REQUIRED'
  )
}

/** 进度筛选值非法拒绝（旧 progressApi.js:89-95 invalidFilterError） */
function invalidFilterError(message: string): ProgressClientRefusalError {
  return refusalError('EmployeeProgressFilterError', message, 'PERF_PROGRESS_FILTER_INVALID')
}

/** 催办参数非法拒绝（旧 progressApi.js:97-103 invalidReminderError） */
function invalidReminderError(message: string, code: string): ProgressClientRefusalError {
  return refusalError('ReminderDispatchError', message, code)
}

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Math.floor(value) === value && value > 0
  )
}

/** 是否六种规范 PENDING_* 事件类型之一（旧 progressApi.js:105-107） */
export function isCanonicalReminderEventType(value: unknown): value is ReminderEventType {
  return (
    typeof value === 'string' && (REMINDER_EVENT_TYPES as readonly string[]).indexOf(value) !== -1
  )
}

/** 是否员工进度五枚举之一 */
export function isCanonicalEmployeeProgressStatus(value: unknown): value is EmployeeProgressStatus {
  return (
    typeof value === 'string' &&
    (EMPLOYEE_PROGRESS_STATUSES as readonly string[]).indexOf(value) !== -1
  )
}

/** 显式周期校验：periodType/periodKey 必须均为非空字符串（旧 :109-115） */
function requireExplicitPeriod(period: unknown): ProgressPeriodIdentity {
  const candidate = period as { periodType?: unknown; periodKey?: unknown } | null
  if (
    !candidate ||
    typeof candidate.periodType !== 'string' ||
    !candidate.periodType ||
    typeof candidate.periodKey !== 'string' ||
    !candidate.periodKey
  ) {
    throw invalidPeriodError()
  }
  return { periodType: candidate.periodType, periodKey: candidate.periodKey }
}

/** 周期发现可选过滤（仅转发 entryClass / periodType） */
export interface ProgressDiscoverPeriodsParams {
  entryClass?: string
  periodType?: string
}

/** GET /progress/employees 实际下发的查询参数 */
interface EmployeeProgressQueryParams {
  periodType: string
  periodKey: string
  currentOrgId?: number
  evaluatorId?: number
  staffId?: number
  progressStatus?: EmployeeProgressStatus
  page?: number
  pageSize?: number
}

/** 追加正整数筛选：空=全集哨兵不发，0/负数/非整数客户端拒绝（旧 :117-123） */
function appendPositiveIdFilter(
  params: EmployeeProgressQueryParams,
  name: 'currentOrgId' | 'evaluatorId' | 'staffId',
  value: unknown
): void {
  if (value == null || value === '') return
  if (!isPositiveInteger(value)) {
    throw refuseNonPositiveSelectorError(name)
  }
  params[name] = value
}

/**
 * 把 httpClient 的失败还原为旧失败形状：
 * - BusinessError 且 .raw 为数值 code 的完整 Result（HTTP 200 业务失败 / 平台
 *   1/2 已走全局流程后的 Result）→ 原样 reject 该 Result；
 * - 其余（传输层失败，业务结果未知）→ reject 仅含可读 message 的 Error
 *   （code 非数值，isUnknownResultError 判为未知，语义与旧字符串 reject 等价）。
 * 已知微小口径差（与 employee-replace.ts 同款披露）：网关在非 2xx 响应体返回带
 * 数值 code 的 JSON 时按已知业务失败处理（旧链路按未知传输失败，催办写路径在
 * 该边缘下不冻结）；后端 v2 域从不发放该形状（失败统一 HTTP 200 + code=-1）。
 */
function toPreservedRejection(error: unknown): unknown {
  if (error instanceof BusinessError) {
    if (isOaFailedResult(error.raw)) {
      return error.raw
    }
    const raw = error.raw as { code?: unknown } | null | undefined
    if (raw && typeof raw === 'object' && typeof raw.code === 'number') {
      return raw
    }
    return new Error(error.message)
  }
  return error
}

/** 以旧契约发出请求：成功 resolve 完整 Result，失败还原旧拒绝形状 */
async function requestResult<T>(config: OaRequestConfig): Promise<ApiResult<T>> {
  try {
    const response = await httpClient.request<ApiResult<T>>(config)
    return response.data as ApiResult<T>
  } catch (error) {
    throw toPreservedRejection(error)
  }
}

/**
 * 周期发现（旧 schemeApi.discoverPeriods:39-55，mixin 注入用）。
 * GET /performance/appraisal/v2/periods/discover
 * 仅转发 entryClass（及切换时的 periodType）；无参调用省略 query（后端 COMPAT）。
 * 失败 Result 保留（preserveResultError）供共享层与页面 retryDiscovery 分类。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export function discoverProgressPeriods(
  params?: ProgressDiscoverPeriodsParams
): Promise<ApiResult<PeriodDiscoveryData>> {
  const query: Record<string, string> = {}
  const entryClass = params?.entryClass
  const periodType = params?.periodType
  if (typeof entryClass === 'string' && entryClass) query.entryClass = entryClass
  if (typeof periodType === 'string' && periodType) query.periodType = periodType
  return requestResult<PeriodDiscoveryData>({
    method: 'GET',
    url: V2_BASE_PATH + '/periods/discover',
    params: Object.keys(query).length > 0 ? query : undefined,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 员工考核进度列表（employee-progress.v1 §3，旧 progressApi.js:228-258）。
 * GET /performance/appraisal/v2/progress/employees
 * query：periodType,periodKey（必发）+ currentOrgId?/evaluatorId?/staffId?
 * （正整数才发）+ progressStatus?（五枚举闭校验）+ page,pageSize。
 * 本页绝不发送旧版 orgId/status/groupId 选择器。
 * @backend-debt(BD-688) PerformanceV2EmployeeProgressController.java:65-89 进度明细与周期级筛选项拆分为双端点
 */
export function listEmployeeProgress(
  period: unknown,
  options?: EmployeeProgressFilterOptions
): Promise<ApiResult<EmployeeProgressListData>> {
  const explicit = requireExplicitPeriod(period)
  const params: EmployeeProgressQueryParams = {
    periodType: explicit.periodType,
    periodKey: explicit.periodKey
  }
  if (options && typeof options === 'object') {
    appendPositiveIdFilter(params, 'currentOrgId', options.currentOrgId ?? null)
    appendPositiveIdFilter(params, 'evaluatorId', options.evaluatorId ?? null)
    appendPositiveIdFilter(params, 'staffId', options.staffId ?? null)
    if (options.progressStatus != null && options.progressStatus !== '') {
      if (!isCanonicalEmployeeProgressStatus(options.progressStatus)) {
        throw invalidFilterError('员工考核进度筛选值无效，请重新选择')
      }
      params.progressStatus = options.progressStatus
    }
    if (options.page != null) {
      params.page = options.page
    }
    if (options.pageSize != null) {
      params.pageSize = options.pageSize
    }
  }
  return requestResult<EmployeeProgressListData>({
    method: 'GET',
    url: V2_BASE_PATH + '/progress/employees',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 周期级筛选选项（employee-progress.v1 §4，旧 progressApi.js:274-286）。
 * GET /performance/appraisal/v2/progress/employees/options
 * query 仅 periodType/periodKey：任何筛选/分页参数绝不转发，保证考核人完成
 * 摘要始终覆盖全期、不随分页/部门/进度筛选收缩。
 * @backend-debt(BD-688) PerformanceV2EmployeeProgressController.java:91-108 与进度列表双端点分离
 */
export function listEmployeeProgressOptions(
  period: unknown
): Promise<ApiResult<EmployeeProgressOptionsData>> {
  const explicit = requireExplicitPeriod(period)
  return requestResult<EmployeeProgressOptionsData>({
    method: 'GET',
    url: V2_BASE_PATH + '/progress/employees/options',
    params: {
      periodType: explicit.periodType,
      periodKey: explicit.periodKey
    },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 人工催办派发（backend#82 公共 HR 命令，旧 progressApi.js:309-333）。
 * POST /performance/appraisal/v2/reminders/dispatch
 * body 恰 { period: { periodType, periodKey }, eventType }；幂等键以请求头
 * Idempotency-Key 携带（一个逻辑催办一个键，未知结果重试必须原键原 body 重放）。
 * 命令为 create-like：无聚合 expectedVersion；从不发送 businessDate/义务/收件人
 * 选择；非六枚举 eventType 客户端拒绝、绝不发送。
 * @backend-debt(BD-686) PerformanceV2ReminderController.java:57-70 原始 byte[] 接收载荷且失败走 HTTP 200 非 0 code（BD-002）
 * @backend-debt(BD-688) 异常明细 rootId/subjectId 需以十进制字符串防御雪花精度与空串污染（BD-001/BD-004）
 */
export function dispatchReminder(
  period: unknown,
  eventType: string,
  idempotencyKey?: string
): Promise<ApiResult<ReminderDispatchResponseData>> {
  const candidate = period as { periodType?: unknown; periodKey?: unknown } | null
  if (
    !candidate ||
    typeof candidate.periodType !== 'string' ||
    !candidate.periodType ||
    typeof candidate.periodKey !== 'string' ||
    !candidate.periodKey
  ) {
    throw invalidReminderError(
      '人工催办需要显式考核周期 (periodType, periodKey)',
      'PERF_PERIOD_REQUIRED'
    )
  }
  if (!isCanonicalReminderEventType(eventType)) {
    throw invalidReminderError(
      '催办事件类型必须是六种待办义务类型之一',
      'PERF_REMINDER_EVENT_INVALID'
    )
  }
  const key = idempotencyKey || generateProgressIdempotencyKey()
  return requestResult<ReminderDispatchResponseData>({
    method: 'POST',
    url: V2_BASE_PATH + '/reminders/dispatch',
    data: {
      period: {
        periodType: candidate.periodType,
        periodKey: candidate.periodKey
      },
      eventType
    },
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 幂等键生成（移植旧 src/api/performanceV2/idempotencyKey.js:10-21）：
 * crypto.randomUUID 优先，兜底 Math.random UUIDv4。一个逻辑命令一个键，
 * 未知传输结果重放复用同一键。公共层暂无共享实现，先随本 api 文件交付。
 */
export function generateProgressIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
