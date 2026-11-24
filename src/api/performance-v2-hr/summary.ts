/**
 * 当期考核结果汇总接口（T-0040）
 *
 * 对照旧前端基准 76d3468：src/api/performanceV2/summaryApi.js（221 行），
 * 接口契约零改动（路径 / 参数 / 字段名逐项一致）：
 * - GET /performance/appraisal/v2/periods/discover（周期发现，供 usePeriodDiscovery 注入）
 * - GET /performance/appraisal/v2/summaries（保留失败 Result：preserveResultError）
 * - GET /performance/appraisal/v2/summaries/form-view（只读考核表快照）
 * - GET /performance/appraisal/v2/summaries/export（Blob 下载，token 走请求头，
 *   旧 summaryApi.js:196-198；新仓统一走 src/core/http/transfer.ts 公共下载通道）
 *
 * 拒绝语义与旧实现一致：staffId/orgId 只接受正整数单目标选择器，0/负值/畸形
 * 周期在客户端拒绝并携带 PERF_PERIOD_SELECTOR_INVALID / PERF_PERIOD_REQUIRED。
 * 本页从不使用 legacy POST /exports 任务管线，也不在 URL 拼 token。
 */
import { BusinessError, downloadBlob, getHttpHooks, httpClient, saveBlobAsFile } from '@/core/http'
import { isOaFailedResult, type ApiResult, type OaFailedResultData } from '@/types/api'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** 冻结的 XLSX OOXML 媒体类型（旧 summaryExportModel.js:12；容忍参数后缀） */
const OOXML_SHEET_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** 周期身份：periodType + periodKey（只能来自周期发现） */
export interface SummaryPeriodIdentity {
  periodType: string
  periodKey: string
}

/**
 * 周期入参宽松形状：页面直传 usePeriodDiscovery.getPeriodParams() 结果
 * （字段可空，与旧页一致），非法周期由各接口客户端拒绝/按原样发送。
 */
export type SummaryPeriodInput =
  | SummaryPeriodIdentity
  | { periodType?: string | null; periodKey?: string | null }
  | null
  | undefined

/** GET /summaries 可选参数（本页仅用 page/pageSize，其余为契约原样保留） */
export interface SummaryListOptions {
  staffId?: number
  orgId?: number
  status?: string
  page?: number
  pageSize?: number
}

/** GET /summaries 的 data 形状（宽松透传，严格校验在 composables/summaryModel） */
export interface SummaryListData {
  items: unknown[]
  total: number
  page: number
  hasNext: boolean
}

/** 导出交付结果：workbook=已触发另存为；unreachable=异常响应体，一律不落盘 */
export type SummaryExportDelivery = { kind: 'workbook'; filename: string } | { kind: 'unreachable' }

/** 周期发现可选参数 */
export interface SummaryDiscoverPeriodsParams {
  entryClass?: string
  periodType?: string
}

/** GET /summaries/form-view 的 data 载荷形状（由 summaryFormViewModel 解析） */
export interface SummaryFormViewDataWire {
  period?: unknown
  staffId?: number
  staffName?: string | null
  formState?: string | null
  templateSnapshot?: unknown
  selfContent?: unknown
  selfScore?: unknown
  evaluators?: unknown
}

/** GET /summaries 实际下发的查询参数 */
interface SummaryListQueryParams {
  periodType?: string | null
  periodKey?: string | null
  staffId?: number
  orgId?: number
  status?: string
  page?: number
  pageSize?: number
}

/** 保留失败 Result 的宽松形状（resultReasons 谓词消费口径） */
interface PreservedResultShape {
  code?: unknown
  message?: unknown
  data?: { reasonCode?: unknown; details?: unknown; blockers?: unknown } | null
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

/** 客户端拒绝错误：与旧实现一致携带 code=-1 与 data.reasonCode（旧 :32-37,:129-135） */
function clientRefusal(message: string, reasonCode: string): Error {
  const error = new Error(message) as Error & { code: number; data: OaFailedResultData<string> }
  error.code = -1
  error.data = { reasonCode }
  return error
}

function refuseNonPositiveSelectorError(name: string): Error {
  return clientRefusal(
    '当期结果汇总的 ' +
      name +
      ' 只能是正整数单目标选择器；全集必须省略 ' +
      name +
      '，不得发送 0 或负值',
    'PERF_PERIOD_SELECTOR_INVALID'
  )
}

/**
 * 还原旧 httpAdapter 的保留失败契约：新拦截器把业务失败包成
 * BusinessError(raw=原始 Result)，此处在 api 层解包回原始 Result 对象 reject，
 * 使 performance-shared/resultReasons 的谓词（reasonOf/pageErrorText）可直接消费。
 */
function unwrapPreservedResult(error: unknown): unknown {
  if (error instanceof BusinessError) {
    if (isOaFailedResult(error.raw)) {
      return error.raw
    }
    const raw = error.raw as PreservedResultShape | null
    if (raw && typeof raw === 'object' && typeof raw.code === 'number') {
      return raw
    }
  }
  return error
}

/** 平台级 code 1/2 触发全局流程（等价拦截器既有行为：instance.ts:143-161） */
function followPlatformFailure(result: PreservedResultShape): void {
  const hooks = getHttpHooks()
  if (result.code === 1) {
    hooks.onUnauthorized()
    return
  }
  if (result.code === 2) {
    hooks.notifyError(String(result.message ?? '没有权限，请联系管理员授权'))
    hooks.onForbidden()
  }
}

/** 以原始 Result 形状 reject；平台 code 1/2 先走全局流程（导出路径跳过了拦截器） */
function rejectPreserved(error: unknown): never {
  const raw = unwrapPreservedResult(error) as PreservedResultShape | null
  if (raw && typeof raw === 'object' && (raw.code === 1 || raw.code === 2)) {
    followPlatformFailure(raw)
  }
  throw raw
}

/**
 * 周期发现：GET /periods/discover（旧 mixin 经 schemeApi.discoverPeriods 调用）。
 * 返回完整信封（performance-shared/periodDiscovery.parsePeriodDiscovery 读 result.data）。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export async function discoverPeriods(
  params?: SummaryDiscoverPeriodsParams
): Promise<ApiResult<PeriodDiscoveryData>> {
  try {
    // 旧契约（schemeApi.js:39-55）：preserveResultError + showError:false，
    // 发现失败仅由页面错误区展示一次、不弹全局提示。
    const response = await httpClient.get<ApiResult<PeriodDiscoveryData>>(
      V2_BASE_PATH + '/periods/discover',
      {
        params,
        preserveResultError: true,
        showError: false
      }
    )
    return response.data
  } catch (error) {
    throw unwrapPreservedResult(error)
  }
}

/**
 * 当期汇总列表：GET /summaries（旧 summaryApi.js:69-108）。
 * 周期必填；staffId/orgId 正整数单目标选择器；preserveResultError + 不弹全局提示。
 * @backend-debt(BD-690) PerformanceV2SummaryController.java:60-84 返回动态投影载荷
 */
export async function listSummaries(
  period: SummaryPeriodInput,
  options?: SummaryListOptions
): Promise<ApiResult<SummaryListData>> {
  const params: SummaryListQueryParams = {
    periodType: period?.periodType,
    periodKey: period?.periodKey
  }
  if (options) {
    if (options.staffId != null) {
      if (!isPositiveInteger(options.staffId)) throw refuseNonPositiveSelectorError('staffId')
      params.staffId = options.staffId
    }
    if (options.orgId != null) {
      if (!isPositiveInteger(options.orgId)) throw refuseNonPositiveSelectorError('orgId')
      params.orgId = options.orgId
    }
    if (options.status != null) params.status = options.status
    if (options.page != null) params.page = options.page
    if (options.pageSize != null) params.pageSize = options.pageSize
  }
  try {
    const response = await httpClient.get<ApiResult<SummaryListData>>(V2_BASE_PATH + '/summaries', {
      params,
      preserveResultError: true,
      showError: false
    })
    return response.data
  } catch (error) {
    rejectPreserved(error)
  }
}

/**
 * 只读考核表快照：GET /summaries/form-view（旧 summaryApi.js:125-150）。
 * 必须显式周期 + 正整数 staffId，其余在客户端拒绝且绝不发送。
 * @backend-debt(BD-690) PerformanceV2SummaryController.java:88-98 返回动态表单快照载荷
 */
export async function fetchSummaryFormView(
  period: SummaryPeriodInput,
  staffId: number
): Promise<ApiResult<SummaryFormViewDataWire>> {
  const periodType = period?.periodType
  const periodKey = period?.periodKey
  if (
    typeof periodType !== 'string' ||
    !periodType ||
    typeof periodKey !== 'string' ||
    !periodKey
  ) {
    throw clientRefusal(
      '查看考核表需要显式考核周期 (periodType, periodKey)，且只能来自周期发现',
      'PERF_PERIOD_REQUIRED'
    )
  }
  if (!isPositiveInteger(staffId)) throw refuseNonPositiveSelectorError('staffId')
  try {
    const response = await httpClient.get<ApiResult<SummaryFormViewDataWire>>(
      V2_BASE_PATH + '/summaries/form-view',
      {
        params: { periodType, periodKey, staffId },
        preserveResultError: true,
        showError: false
      }
    )
    return response.data
  } catch (error) {
    rejectPreserved(error)
  }
}

/** 缺省文件名兜底：绩效汇总表_<月度|季度>_<periodKey>.xlsx（旧 summaryExportModel.js:91-96） */
export function fallbackExportFilename(period: SummaryPeriodInput): string {
  const labels: Record<string, string> = { MONTHLY: '月度', QUARTERLY: '季度' }
  const periodType = period?.periodType
  return (
    '绩效汇总表_' +
    (labels[periodType ?? ''] || periodType || '') +
    '_' +
    (period?.periodKey || '') +
    '.xlsx'
  )
}

/**
 * 导出汇总表：GET /summaries/export（旧 summaryApi.js:177-213）。
 * 走公共下载通道（token 经请求头注入，绝不进 URL）。响应分类与旧页一致：
 * OOXML 工作簿 → 公共工具触发另存为；application/json 失败 Result → 以原始
 * Result reject（含平台 code 1/2 全局流程）；其他 Content-Type 一律不落盘。
 * @backend-debt(BD-685) PerformanceV2SummaryExportController.java:68,90-119 导出单元格文本缺失电子表格公式前缀注入转义
 * @security-debt(SEC-685) XLSX 导出缺少 [=+-@\t\r] 公式注入转义防护
 */
export async function exportSummaries(
  period: SummaryPeriodInput,
  options?: { orgId?: number }
): Promise<SummaryExportDelivery> {
  const params: { periodType?: string | null; periodKey?: string | null; orgId?: number } = {
    periodType: period?.periodType,
    periodKey: period?.periodKey
  }
  const orgId = options?.orgId
  if (orgId != null) {
    if (!isPositiveInteger(orgId)) throw refuseNonPositiveSelectorError('orgId')
    params.orgId = orgId
  }
  try {
    const download = await downloadBlob(
      V2_BASE_PATH + '/summaries/export',
      params,
      fallbackExportFilename(period)
    )
    const contentType = download.blob.type || ''
    // 工作簿之外（网关 HTML 错误页等）绝不保存为文件（旧 Summary.vue:746-751）
    if (contentType.toLowerCase().indexOf(OOXML_SHEET_CONTENT_TYPE) === -1) {
      return { kind: 'unreachable' }
    }
    saveBlobAsFile(download.blob, download.filename)
    return { kind: 'workbook', filename: download.filename }
  } catch (error) {
    if (error instanceof BusinessError) {
      // 失败 JSON 已由公共通道从 Blob 解析（transfer.ts:177-189）：还原为
      // 原始 Result 供页面映射 EXPORT_ERROR_TEXTS / blockers；无法解析的
      // 畸形体不落盘、不渲染业务文案，按导出服务响应异常处理。
      const raw = error.raw as PreservedResultShape | null
      if (raw && typeof raw === 'object' && typeof raw.code === 'number') {
        rejectPreserved(error)
      }
      return { kind: 'unreachable' }
    }
    throw error
  }
}
