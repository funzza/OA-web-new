/**
 * 绩效 V2 方案接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/schemeApi.js`（基准 commit 76d3468）：
 * - GET /periods/discover（全部 V2 页面的周期发现）
 * - 个人方案：list / get（version 只读历史）/ create / update / enable /
 *   disable / delete（DELETE 携带请求体）
 * - 部门方案：同构 7 函数，create 额外携带 threshold
 *
 * 契约要点（旧 schemeApi.js 头注释）：
 * - 路径全部位于 /performance/appraisal/v2 之下
 * - 系数为十进制字符串，严禁二进制浮点
 * - rootVersion 是 PUT/enable/disable/delete 的 expectedVersion 唯一来源
 * - 所有写命令必须携带 Idempotency-Key
 * - 列表/详情为普通读（showError 走全局默认 true，由统一拦截器提示一次）
 * - 写命令与周期发现为 preserveResultError:true + showError:false，
 *   由页面自行按 reasonCode 分类展示（版本冲突/确认缺失/周期不可用等）
 */
import { http, httpClient } from '@/core/http'
import type { ApiResult } from '@/types/api'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  DiscoverPeriodsQuery,
  PeriodDiscoveryData,
  PersonalSchemeCreateBody,
  PersonalSchemeUpdateBody,
  SchemeDetailQuery,
  SchemeDisableBody,
  SchemeEnableBody,
  SchemePageData,
  SchemeQuery,
  SchemeRecord,
  DepartmentSchemeCreateBody,
  DepartmentSchemeUpdateBody
} from './types'

/** V2 设置域公共路径前缀（旧 schemeApi.js:21 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 周期发现：返回企业范围内周期元数据（items + serverDefault）
 * 路径：GET /performance/appraisal/v2/periods/discover
 * 对照旧 schemeApi.js:39-56。
 *
 * 注意：本函数 resolve 完整 Result 信封（而非剥壳 data），供共享层
 * `parsePeriodDiscovery`（performance-shared/periodDiscovery.ts:253）按
 * `result.data` 读取；失败时以保留原始 Result 的 BusinessError reject。
 * 空结果即显式空态，绝不猜测当前月/季。
 *
 * @param params 仅识别 entryClass（HANDLING | HISTORY | CONFIG）与
 *   periodType（MONTHLY | QUARTERLY）；两者皆缺省时不携带 query（后端
 *   COMPAT union payload），未知键绝不发送
 * @backend-debt(BD-654) PerformanceV2CycleController.java:74-96 须保留 httpClient 完整 ApiResult 信封供共享层消费（BD-002/BD-003）
 */
export function discoverPeriods(
  params?: DiscoverPeriodsQuery
): Promise<ApiResult<PeriodDiscoveryData>> {
  let query: { entryClass?: string; periodType?: string } | undefined
  if (params && (params.entryClass || params.periodType)) {
    query = {}
    if (params.entryClass) query.entryClass = params.entryClass
    if (params.periodType) query.periodType = params.periodType
  }
  return httpClient
    .request<ApiResult<PeriodDiscoveryData>>({
      method: 'GET',
      url: V2_BASE_PATH + '/periods/discover',
      params: query,
      preserveResultError: true,
      showError: false
    })
    .then((response) => response.data)
}

// ===== 个人方案 =====

/**
 * 分页列出个人方案（支持周期/状态过滤）
 * 路径：GET /performance/appraisal/v2/schemes/personal
 * 对照旧 schemeApi.js:81-89。普通读：统一拦截器提示一次，页面不重复提示。
 */
export function listPersonalSchemes(params?: SchemeQuery): Promise<SchemePageData> {
  return http.request<SchemePageData>({
    method: 'GET',
    url: V2_BASE_PATH + '/schemes/personal',
    params
  })
}

/**
 * 个人方案详情；params.version 读取不可变历史版本（只读）
 * 路径：GET /performance/appraisal/v2/schemes/personal/{schemeId}
 * 对照旧 schemeApi.js:109-117。
 */
export function getPersonalScheme(
  schemeId: number | string,
  params?: SchemeDetailQuery
): Promise<SchemeRecord> {
  return http.request<SchemeRecord>({
    method: 'GET',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId,
    params
  })
}

/**
 * 创建个人方案（新建 DRAFT 根）
 * 路径：POST /performance/appraisal/v2/schemes/personal
 * 对照旧 schemeApi.js:136-146。
 * @backend-debt(BD-650) PerformanceV2PersonalSchemeController.java:168-179 原始 byte[] 接收载荷缺体积上限（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function createPersonalScheme(
  body: PersonalSchemeCreateBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/personal',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 更新个人方案（追加新 DRAFT 版本；body.expectedVersion 为根的 rootVersion）
 * 路径：PUT /performance/appraisal/v2/schemes/personal/{schemeId}
 * 对照旧 schemeApi.js:158-168。
 */
export function updatePersonalScheme(
  schemeId: number | string,
  body: PersonalSchemeUpdateBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'PUT',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 启用个人方案草稿（body.confirm 必须为 true）
 * 路径：POST /performance/appraisal/v2/schemes/personal/{schemeId}/enable
 * 对照旧 schemeApi.js:182-192。
 */
export function enablePersonalScheme(
  schemeId: number | string,
  body: SchemeEnableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId + '/enable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 停用个人方案（body.reason 非空）
 * 路径：POST /performance/appraisal/v2/schemes/personal/{schemeId}/disable
 * 对照旧 schemeApi.js:206-216。
 */
export function disablePersonalScheme(
  schemeId: number | string,
  body: SchemeDisableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId + '/disable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 逻辑删除个人方案草稿（DELETE 携带请求体：effectiveFromPeriod/reason/expectedVersion）
 * 路径：DELETE /performance/appraisal/v2/schemes/personal/{schemeId}
 * 对照旧 schemeApi.js:232-242。仅无关联且无快照的草稿可删除。
 * @backend-debt(BD-651) PerformanceV2PersonalSchemeController.java:232-242 DELETE 强制要求 JSON 请求体（BD-006）
 * @security-debt(SEC-650) 原始 byte[] 接收载荷缺体量上限
 */
export function deletePersonalScheme(
  schemeId: number | string,
  body: SchemeDisableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'DELETE',
    url: V2_BASE_PATH + '/schemes/personal/' + schemeId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

// ===== 部门方案 =====

/**
 * 分页列出部门方案（列表行同时携带 schemeId 根身份与 enabledVersionId 内容版本身份）
 * 路径：GET /performance/appraisal/v2/schemes/department
 * 对照旧 schemeApi.js:267-275。
 */
export function listDepartmentSchemes(params?: SchemeQuery): Promise<SchemePageData> {
  return http.request<SchemePageData>({
    method: 'GET',
    url: V2_BASE_PATH + '/schemes/department',
    params
  })
}

/**
 * 部门方案详情；params.version 读取不可变历史版本（只读）
 * 路径：GET /performance/appraisal/v2/schemes/department/{schemeId}
 * 对照旧 schemeApi.js:288-296。
 */
export function getDepartmentScheme(
  schemeId: number | string,
  params?: SchemeDetailQuery
): Promise<SchemeRecord> {
  return http.request<SchemeRecord>({
    method: 'GET',
    url: V2_BASE_PATH + '/schemes/department/' + schemeId,
    params
  })
}

/**
 * 创建部门方案（新建 DRAFT 根；额外携带正整数连续月 threshold）
 * 路径：POST /performance/appraisal/v2/schemes/department
 * 对照旧 schemeApi.js:316-326。
 * @backend-debt(BD-650) PerformanceV2DepartmentSchemeController.java:107-118 原始 byte[] 接收载荷缺体积上限（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function createDepartmentScheme(
  body: DepartmentSchemeCreateBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/department',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 更新部门方案（追加新 DRAFT 版本；body.expectedVersion 为根的 rootVersion）
 * 路径：PUT /performance/appraisal/v2/schemes/department/{schemeId}
 * 对照旧 schemeApi.js:338-348。
 */
export function updateDepartmentScheme(
  schemeId: number | string,
  body: DepartmentSchemeUpdateBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'PUT',
    url: V2_BASE_PATH + '/schemes/department/' + schemeId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 启用部门方案草稿（body.confirm 必须为 true）
 * 路径：POST /performance/appraisal/v2/schemes/department/{schemeId}/enable
 * 对照旧 schemeApi.js:362-372。
 */
export function enableDepartmentScheme(
  schemeId: number | string,
  body: SchemeEnableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/department/' + schemeId + '/enable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 停用部门方案（body.reason 非空）
 * 路径：POST /performance/appraisal/v2/schemes/department/{schemeId}/disable
 * 对照旧 schemeApi.js:386-396。
 */
export function disableDepartmentScheme(
  schemeId: number | string,
  body: SchemeDisableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'POST',
    url: V2_BASE_PATH + '/schemes/department/' + schemeId + '/disable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 逻辑删除部门方案草稿（DELETE 携带请求体）
 * 路径：DELETE /performance/appraisal/v2/schemes/department/{schemeId}
 * 对照旧 schemeApi.js:412-422。仅无关联且无快照的草稿可删除。
 * @backend-debt(BD-651) PerformanceV2DepartmentSchemeController.java:171-181 DELETE 强制要求 JSON 请求体（BD-006）
 * @security-debt(SEC-650) 原始 byte[] 接收载荷缺体量上限
 */
export function deleteDepartmentScheme(
  schemeId: number | string,
  body: SchemeDisableBody,
  idempotencyKey?: string
): Promise<SchemeRecord> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<SchemeRecord>({
    method: 'DELETE',
    url: V2_BASE_PATH + '/schemes/department/' + schemeId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
