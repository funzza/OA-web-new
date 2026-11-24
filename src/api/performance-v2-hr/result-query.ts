/**
 * 绩效管理 v2 HR 员工考核结果查询接口（T-0040）
 *
 * 对照旧前端 src/api/performanceV2/resultQueryApi.js（只读参照 76d3468 基准，
 * 173 行）；周期发现按旧页面实际链路（periodDiscoveryMixin → schemeApi.
 * discoverPeriods，旧 schemeApi.js:39-55）提供同契约函数，供共享
 * usePeriodDiscovery 注入：
 * - GET /performance/appraisal/v2/periods/discover（周期选择器数据；本页
 *   entryClass=HISTORY 由路由解析，见 performance-shared/periodDiscoveryEntryClass）
 * - GET /performance/appraisal/v2/results（显式 periodType + periodKey 来自
 *   discover；省略 staffId/orgId 列出授权全集；正整数是单目标选择器；
 *   0/负数绝不是合法全集请求，客户端拒绝）
 * - GET /performance/appraisal/v2/results/{resultId}（仅允许列表返回的
 *   正整数 resultId，无其他参数）
 *
 * 仅普通 page/pageSize 分页；本模块绝不调用 /results/me、/summaries、
 * /progress，绝不发送 actor 标识，绝不借用 PERF_PROGRESS_READ。
 *
 * 错误契约适配（行为等价）：旧 httpCall.request 在 preserveResultError 下以
 * 原始 Result 对象 reject（{code, message, data:{reasonCode}}）；新仓统一
 * 封装以 BusinessError(code, message, raw) reject。为保持共享 resultReasons
 * 谓词（按旧 Result 形状读取 data.reasonCode）行为零改动，本文件统一把
 * BusinessError 剥壳回 raw 再抛出。成功路径 http.get 已解包 Result.data，
 * 调用方直接消费 data（页面解析函数按解包后形状校验，规则不变）。
 */
import { http, BusinessError } from '@/core/http'
import { extractOaFailedResult, type OaFailedResultData } from '@/types/api'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'

/** v2 基址（旧 resultQueryApi.js:19） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/** 总分排序闭枚举（后端 PR #178 冻结；DEFAULT 以省略 sort 参数表达） */
export type ResultQuerySort = 'DEFAULT' | 'WEIGHTED_RAW_SCORE_ASC' | 'WEIGHTED_RAW_SCORE_DESC'

/** 排序合法值闭集（旧 api 侧 SORT_ENUM，resultQueryApi.js:26-30） */
const SORT_ENUM: readonly string[] = [
  'DEFAULT',
  'WEIGHTED_RAW_SCORE_ASC',
  'WEIGHTED_RAW_SCORE_DESC'
]

/**
 * 周期身份（periodType + periodKey 来自 discover；与旧一致宽松透传，
 * null/undefined 字段由 axios 序列化时丢弃，页面已确保合法周期才发请求）
 */
export interface ResultQueryPeriod {
  periodType?: string | null
  periodKey?: string | null
}

/** GET /results 除周期外的可选查询项（旧 options 形状逐字段一致） */
export interface ListResultQueryResultsOptions {
  staffId?: number
  orgId?: number
  status?: string
  grade?: string
  sort?: string
  page?: number
  pageSize?: number
}

/** 考核人 KPI 单项评分与备注（发布后投影） */
export interface ResultQueryEvaluatorKpiItem {
  key?: string | null
  score?: number | string | null
  remark?: string | null
}

/** 考核人评分行（发布后投影，服务端权威） */
export interface ResultQueryEvaluatorScore {
  displayName?: string | null
  weight?: string | number | null
  totalScore?: string | number | null
  evaluatorId?: number | string | null
  status?: string | null
  kpiItems?: ResultQueryEvaluatorKpiItem[] | string | null
  bonus?: number | string | null
  bonusReason?: string | null
  deduction?: number | string | null
  deductionReason?: string | null
  remark?: string | null
}

/** 部门联动投影（互评键由页面 model 剥离后消费） */
export interface ResultQueryDepartment {
  linked?: boolean | null
  orgId?: number | string | null
  orgName?: string | null
  finalGrade?: string | null
  coefficient?: { value?: unknown; displayValue?: unknown } | null
  calculationCoefficient?: string | number | null
  reason?: string | null
  mutualComments?: unknown
  namedMutualComments?: unknown
  departmentMutualComments?: unknown
  mutualEvaluations?: unknown
}

/** 个人绩效方案投影 */
export interface ResultQueryPersonalScheme {
  schemeName?: string | null
  schemeVersion?: number | string | null
  rangeMin?: number | string | null
  rangeMax?: number | string | null
}

/** 综合参考投影 */
export interface ResultQueryComprehensiveReference {
  value?: unknown
  displayValue?: unknown
  formula?: unknown
}

/** 服务端结果行投影（宽松透传，投影是权威；多余字段由页面 model 丢弃） */
export interface ResultQueryRow {
  resultId?: number
  staffId?: number
  staffName?: string | null
  orgId?: number | string
  orgName?: string | null
  period?: unknown
  status?: string
  published?: boolean
  resultVersion?: unknown
  resultRowVersion?: unknown
  evaluators?: ResultQueryEvaluatorScore[]
  weightedRawScore?: unknown
  weightedKpiScore?: unknown
  weightedAppliedAdjustment?: unknown
  personalGrade?: unknown
  personalScheme?: ResultQueryPersonalScheme | string | null
  personalCoefficient?: unknown
  department?: ResultQueryDepartment | null
  comprehensiveReference?: ResultQueryComprehensiveReference | null
  calculationBasis?: string | null
  publishedAt?: unknown
  confirmation?: unknown
  objection?: unknown
  mappedScore?: unknown
}

/** GET /results 的 data 形状（新封装已解包 Result.data；页面严格校验） */
export interface ResultQueryListData {
  items: ResultQueryRow[]
  total: number
  page: number
  hasNext: boolean
}

/** GET /results/{resultId} 的 data 形状（单行投影） */
export type ResultQueryDetailData = ResultQueryRow

/** GET /periods/discover 返回形状（usePeriodDiscovery 按旧契约读 result.data） */
export interface PeriodDiscoverEnvelope {
  data: PeriodDiscoveryData
}

/** 客户端拒绝错误（旧 refuse*Error 形状：Error + code=-1 + data.reasonCode） */
export interface ResultQueryRefusalError extends Error {
  code: number
  data: OaFailedResultData<string>
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function refuseResultQueryError(message: string): ResultQueryRefusalError {
  const error = new Error(message) as ResultQueryRefusalError
  error.name = 'ResultQueryRefusalError'
  error.code = -1
  error.data = { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID', details: [] }
  return error
}

/** 剥壳 BusinessError 回旧 preserveResultError 的原始 Result 形状再抛出 */
function rejectAsPreservedResult(error: unknown): unknown {
  const failed = extractOaFailedResult(error)
  if (failed) {
    return failed
  }
  if (error instanceof BusinessError) {
    return error.raw ?? error
  }
  return error
}

/** 周期发现可选过滤 */
export interface DiscoverResultQueryPeriodsParams {
  entryClass?: string
  periodType?: string
}

/** GET /results 实际下发的查询参数 */
interface ResultQueryRequestParams {
  periodType?: string | null
  periodKey?: string | null
  staffId?: number
  orgId?: number
  status?: string
  grade?: string
  sort?: string
  page?: number
  pageSize?: number
}

/**
 * 周期发现（对照旧 schemeApi.discoverPeriods，schemeApi.js:39-55）
 * 路径：GET /performance/appraisal/v2/periods/discover
 * 失败 Result 保留（preserveResultError + 不弹全局提示），由页面
 * retryDiscovery 做 reason 分类与中文文案映射；成功把已解包 data 装回
 * envelope 形状（usePeriodDiscovery.parsePeriodDiscovery 读 result.data）。
 * @backend-debt(BD-690) PerformanceV2CycleController.java:74-96 动态周期发现载荷且错误走 HTTP 200 Result.code（BD-002）
 */
export async function discoverResultQueryPeriodsApi(
  params?: DiscoverResultQueryPeriodsParams
): Promise<PeriodDiscoverEnvelope> {
  try {
    const data = await http.get<PeriodDiscoveryData>(V2_BASE_PATH + '/periods/discover', params, {
      preserveResultError: true,
      showError: false
    })
    return { data }
  } catch (error) {
    throw rejectAsPreservedResult(error)
  }
}

/**
 * 查询当前周期授权给 HR 调用方的员工考核结果
 * 路径：GET /performance/appraisal/v2/results（旧 resultQueryApi.js:91-142）
 *
 * 周期必须来自 discover。staffId/orgId 省略即授权全集；正整数是单目标
 * 选择器；0/负数客户端拒绝绝不发送。grade 是精确等级串，trim 后非空才发；
 * sort 仅接受冻结枚举且 DEFAULT 以省略参数表达；筛选与排序全部由后端在
 * 授权全集上完成后分页，本模块绝不缩小到当前页。
 * @backend-debt(BD-690) PerformanceV2ResultQueryController.java:60-84 返动态投影且部门联动含互评冗余键须消费侧白名单剥离
 */
export async function listResultQueryResultsApi(
  period: ResultQueryPeriod | null,
  options?: ListResultQueryResultsOptions
): Promise<ResultQueryListData> {
  const params: ResultQueryRequestParams = {
    periodType: period && period.periodType,
    periodKey: period && period.periodKey
  }
  let staffId: number | null = null
  let orgId: number | null = null
  let grade: string
  if (options && typeof options === 'object') {
    staffId = options.staffId != null ? options.staffId : null
    orgId = options.orgId != null ? options.orgId : null
    if (options.status != null) {
      params.status = options.status
    }
    grade = options.grade != null ? String(options.grade).trim() : ''
    if (grade !== '') {
      params.grade = grade
    }
    if (options.sort != null && options.sort !== '' && options.sort !== SORT_ENUM[0]) {
      if (SORT_ENUM.indexOf(options.sort) === -1) {
        throw refuseResultQueryError('员工结果列表排序只接受默认排序或精确总分升序/降序')
      }
      params.sort = options.sort
    }
    if (options.page != null) {
      params.page = options.page
    }
    if (options.pageSize != null) {
      params.pageSize = options.pageSize
    }
  }
  if (staffId != null) {
    if (!isPositiveInteger(staffId)) {
      throw refuseResultQueryError(
        '员工结果列表的 staffId 只能是正整数单目标选择器；全集必须省略 staffId，不得发送 0 或负值'
      )
    }
    params.staffId = staffId
  }
  if (orgId != null) {
    if (!isPositiveInteger(orgId)) {
      throw refuseResultQueryError(
        '员工结果列表的 orgId 只能是正整数单目标选择器；全集必须省略 orgId，不得发送 0 或负值'
      )
    }
    params.orgId = orgId
  }
  try {
    return await http.get<ResultQueryListData>(V2_BASE_PATH + '/results', params, {
      preserveResultError: true,
      showError: false
    })
  } catch (error) {
    throw rejectAsPreservedResult(error)
  }
}

/**
 * 按列表返回的 resultId 读取单条员工考核结果
 * 路径：GET /performance/appraisal/v2/results/{resultId}
 * 仅正整数 resultId 走路径，无周期/actor/员工/机构参数——绝不接受手工
 * 键入的标识绕过列表授权（旧 resultQueryApi.js:155-166）。
 * @backend-debt(BD-690) PerformanceV2ResultQueryController.java:86-95 返动态投影须消费侧白名单剥离
 */
export async function getResultQueryDetailApi(resultId: number): Promise<ResultQueryDetailData> {
  if (!isPositiveInteger(resultId)) {
    throw refuseResultQueryError('员工结果详情只能打开列表返回的正整数 resultId')
  }
  try {
    return await http.get<ResultQueryDetailData>(
      V2_BASE_PATH + '/results/' + resultId,
      {},
      {
        preserveResultError: true,
        showError: false
      }
    )
  } catch (error) {
    throw rejectAsPreservedResult(error)
  }
}
