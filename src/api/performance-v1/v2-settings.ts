/**
 * 考核总体设置（GeneralSettings 页）专用 V2 接口（任务卡 T-0037「地基」分组）
 *
 * 该页实体已整体走 Performance V2 API，契约照旧：
 * - src/api/performanceV2/settingsApi.js:44-81（GET/PUT /settings，
 *   fail-closed 周期校验、Idempotency-Key 头、preserveResultError + showError:false）
 * - src/api/performanceV2/directoryApi.js:21-34（GET /staff/base/page 人员候选，
 *   固定合并 state:1/deleteMark:0/valid:0/hasUser:true，页固定传 pageSize:20）
 * - src/api/performanceV2/schemeApi.js:39-56（GET /periods/discover，
 *   GeneralSettings 经 entryClass=CONFIG 选周期，见 periodDiscoveryMixin.js:195-213）
 *
 * 返回口径：旧 httpCall.request resolve 完整 Result 信封（页面读
 * result.data，generalSettingsModel.js:141），新仓默认拦截器已剥信封，
 * 本文件函数返回信封内 data 载荷；业务失败经 preserveResultError 以
 * BusinessError 抛出，其 raw（完整 Result）.data 携带 reasonCode 供页面分类。
 */

import { http } from '@/core/http'
import type { PeriodDiscoveryData } from '@/modules/performance-shared'

/** V2 周期身份（periodType: MONTHLY/QUARTERLY...，periodKey: 2026-10 等） */
export interface V2PeriodIdentity {
  periodType: string
  periodKey: string
}

/** V2 截止期限规则：固定 {kind:'NTH_WORKING_DAY', n:正整数, of:'HANDLING_WINDOW'}，旧 {days:N} 形态不再产出 */
export interface V2DeadlineRule {
  kind?: string
  n?: number | string | null
  of?: string
  days?: number | string | null
}

/** GET /settings 的 data.settings 资源体（generalSettingsModel.js:142-186 逐字段核对） */
export interface V2SettingsResource {
  employeeEnabled?: boolean
  departmentEnabled?: boolean
  selfReportRule?: V2DeadlineRule | null
  evaluatorDeadlineRule?: V2DeadlineRule | null
  mutualDeadlineRule?: V2DeadlineRule | null
  finalDeadlineRule?: V2DeadlineRule | null
  confirmWorkdays?: number | string | null
  displayScale?: number | string | null
  finalEvaluatorStaffId?: number | string | null
  finalEvaluatorName?: string | null
  inSiteRequired?: boolean
  externalChannels?: string[]
  version?: number | string
}

/** GET /performance/appraisal/v2/settings 的 data 载荷 */
export interface V2SettingsPayload {
  settings?: V2SettingsResource
  /** 后端回显的请求目标周期；缺失时调用方以显式请求目标为准（settingsApi.js:17-19 注释） */
  period?: V2PeriodIdentity | null
  /** 应答配置版本的来源周期（仅展示，严禁作为 PUT 目标） */
  effectiveFromPeriod?: Partial<V2PeriodIdentity> | null
  periodFrozen?: boolean
  version?: number | string
}

/** PUT /settings 请求体（settingsApi.js:64-68） */
export interface V2UpdateSettingsPayload {
  effectiveFromPeriod: V2PeriodIdentity
  settings: V2SettingsResource
  /** 并发版本号，首次 PUT 为 0 */
  expectedVersion: number
}

/** 人员目录候选人项 */
export interface StaffCandidateItem {
  staffId?: number | string
  id?: number | string
  staff_id?: number | string
  staffName?: string
  name?: string
  staff_name?: string
  orgId?: number | string
  orgName?: string
  stationName?: string
}

/** GET /staff/base/page 候选人载荷（directoryApi.js:32 兜底 {list,total}） */
export interface StaffCandidatePage {
  list?: StaffCandidateItem[]
  total?: number
}

const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 读取显式目标周期的总体设置资源。
 * GET /performance/appraisal/v2/settings?periodType=...&periodKey=...
 * 无显式周期时 fail-closed 直接 reject，严禁无周期读取
 * （旧 FIX-FE-V2-CONFIG-UNFREEZE-F1-20260922 语义原样保留）。
 * @backend-debt(BD-631) V1 设置页跨代桥接 V2 /settings，错误码仍经 HTTP 200 Result.code 下发（BD-002）
 */
export function getV2Settings(period: V2PeriodIdentity): Promise<V2SettingsPayload> {
  if (!period || !period.periodType || !period.periodKey) {
    return Promise.reject(new Error('settings read requires an explicit target period'))
  }
  return http.get<V2SettingsPayload>(
    `${V2_BASE_PATH}/settings`,
    {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    {
      preserveResultError: true,
      showError: false
    }
  )
}

/**
 * 保存总体设置资源。
 * PUT /performance/appraisal/v2/settings，自动生成 Idempotency-Key 头；
 * body.effectiveFromPeriod 为用户所选目标周期（严禁回填 GET 的
 * effectiveFromPeriod 源周期，settingsApi.js:60-70 注释口径）。
 * @backend-debt(BD-631) PerformanceV2SettingsController.java:63 原始 byte[] 载荷接收且错误走 HTTP 200 非 0 code（BD-002）
 */
export function updateV2Settings(
  body: V2UpdateSettingsPayload,
  idempotencyKey?: string
): Promise<V2SettingsPayload> {
  // OaRequestOptions 仅含 showError 等控制开关，不收 headers；
  // 传自定义 Idempotency-Key 头须走底层 `http.request<T>`（OaRequestConfig，
  // （AxiosRequestConfig 扩展，见 src/core/http/types.ts:32），行为与
  // http.put 等价（method:'PUT' + data，信封剥取逻辑同一条链路）。
  return http.request<V2SettingsPayload>({
    method: 'PUT',
    url: `${V2_BASE_PATH}/settings`,
    data: body,
    headers: { 'Idempotency-Key': idempotencyKey || generateV2IdempotencyKey() },
    preserveResultError: true,
    showError: false
  })
}

/**
 * UUID v4 幂等键生成（一个逻辑命令一枚，未知结果重放复用同键；
 * 对照旧 performanceV2/idempotencyKey.js:10-20，crypto.randomUUID 不可用时回退随机模板）。
 */
export function generateV2IdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * 登录态机构/人员目录：按姓名搜索员工候选（页固定 pageSize:20）。
 * GET /staff/base/page，固定合并 state:1/deleteMark:0/valid:0/hasUser:true
 * （directoryApi.js:22-34 合并语义原样保留，看似冗余的固定参数不改）。
 * @backend-debt(BD-631) 复用公共人员分页宽表接口 /staff/base/page（固定附带冗余 valid:0 参数）
 */
export function listStaffCandidates(params: {
  staffName?: string
  pageSize?: number
  pageNo?: number
}): Promise<StaffCandidatePage> {
  const request = {
    pageNo: (params && params.pageNo) || 1,
    pageSize: (params && params.pageSize) || 8,
    staffName: (params && params.staffName) || '',
    state: 1,
    deleteMark: 0,
    valid: 0,
    hasUser: true
  }
  return http
    .get<StaffCandidatePage | null>('/staff/base/page', request)
    .then((data) => data || { list: [], total: 0 })
}

/**
 * 发现可配置周期（GeneralSettings 以 entryClass=CONFIG 调用；
 * 显式用户切换周期时可附 periodType，schemeApi.js:41-45 查询串构造原样保留）。
 * GET /performance/appraisal/v2/periods/discover
 * @backend-debt(BD-631) V1 设置页跨代桥接 V2 /periods/discover（BD-002）
 */
export function discoverPeriods(params?: {
  entryClass?: string
  periodType?: string
}): Promise<PeriodDiscoveryData> {
  let query: Record<string, string> | undefined
  if (params && (params.entryClass || params.periodType)) {
    query = {}
    if (params.entryClass) query.entryClass = params.entryClass
    if (params.periodType) query.periodType = params.periodType
  }
  return http.get<PeriodDiscoveryData>(`${V2_BASE_PATH}/periods/discover`, query, {
    preserveResultError: true,
    showError: false
  })
}
