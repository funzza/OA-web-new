/**
 * 绩效 V2 员工配置接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/employeeConfigApi.js`（基准 commit 76d3468）：
 * - GET /employee-configs（服务端分页列表）
 * - GET /employee-configs/{staffId}（完整聚合详情）
 * - PUT /employee-configs/{staffId}（单个保存，expectedVersion 乐观锁）
 * - POST /employee-configs/batch（全有或全无原子批量）
 *
 * 契约要点（旧 employeeConfigApi.js 头注释）：
 * - expectedVersion 来自 GET /employee-configs/{staffId} 的 config version
 * - 所有写命令必须携带 Idempotency-Key
 * - 批量全有或全无：committed=false 即零变更
 * - patch 的 templateId/personalSchemeId 为内容版本行 id（周期
 *   enabledVersionId 语义），绝非根 id
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  EmployeeBatchBody,
  EmployeeBatchData,
  EmployeeConfigAggregate,
  EmployeeConfigListQuery,
  EmployeeConfigPageData,
  EmployeeConfigQuery,
  EmployeeConfigSaveBody
} from './types'

/** V2 设置域公共路径前缀（旧 employeeConfigApi.js:22 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 分页列出员工配置
 * 路径：GET /performance/appraisal/v2/employee-configs
 * 对照旧 employeeConfigApi.js:38-47。读操作由页面分类拒绝态
 * （readPermissionDenied 面板），走 preserveResultError:true + showError:false。
 * @backend-debt(BD-654) PerformanceV2EmployeeConfigController.java:68-90 业务拒绝走 HTTP 200 非 0 code（BD-002）
 */
export function listEmployeeConfigs(
  params: EmployeeConfigListQuery
): Promise<EmployeeConfigPageData> {
  return http.request<EmployeeConfigPageData>({
    method: 'GET',
    url: V2_BASE_PATH + '/employee-configs',
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 读取单个员工的完整配置聚合
 * 路径：GET /performance/appraisal/v2/employee-configs/{staffId}
 * 对照旧 employeeConfigApi.js:66-75。返回的 version 是 PUT 保存的
 * expectedVersion 唯一来源。
 */
export function getEmployeeConfig(
  staffId: number | string,
  params: EmployeeConfigQuery
): Promise<EmployeeConfigAggregate> {
  return http.request<EmployeeConfigAggregate>({
    method: 'GET',
    url: V2_BASE_PATH + '/employee-configs/' + staffId,
    params,
    preserveResultError: true,
    showError: false
  })
}

/**
 * 保存单个员工完整配置
 * 路径：PUT /performance/appraisal/v2/employee-configs/{staffId}
 * 对照旧 employeeConfigApi.js:104-114。expectedVersion 必须来自 GET 详情；
 * 首次创建（无既有配置）不带伪造的 expectedVersion。
 * @backend-debt(BD-650) PerformanceV2EmployeeConfigController.java:116-128 原始 byte[] 接收载荷（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function saveEmployeeConfig(
  staffId: number | string,
  body: EmployeeConfigSaveBody,
  idempotencyKey?: string
): Promise<EmployeeConfigAggregate> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<EmployeeConfigAggregate>({
    method: 'PUT',
    url: V2_BASE_PATH + '/employee-configs/' + staffId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 原子批量保存员工配置（全有或全无：任一员工校验失败则 committed=false 且零变更）
 * 路径：POST /performance/appraisal/v2/employee-configs/batch
 * 对照旧 employeeConfigApi.js:132-142。expectedVersionByStaffId 必须逐个来自
 * GET /employee-configs/{staffId}，严禁推导或借用。
 * @backend-debt(BD-650) PerformanceV2EmployeeConfigController.java:132-144 原始 byte[] 批量接收载荷缺体积上限（BD-002）
 * @backend-debt(BD-654) 逐人失败详情嵌套于 HTTP 200 成功信封内
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function batchEmployeeConfigs(
  body: EmployeeBatchBody,
  idempotencyKey?: string
): Promise<EmployeeBatchData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<EmployeeBatchData>({
    method: 'POST',
    url: V2_BASE_PATH + '/employee-configs/batch',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
