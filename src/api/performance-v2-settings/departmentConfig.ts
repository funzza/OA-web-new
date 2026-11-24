/**
 * 绩效 V2 部门配置接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/departmentConfigApi.js`（基准 commit 76d3468）：
 * - GET /departments/config（显式周期查询）
 * - PUT /departments/{orgId}/participation（部门参与配置保存）
 * - PUT /departments/{orgId}/evaluators（部门未来考评人保存）
 *
 * 契约要点（旧 departmentConfigApi.js）：
 * - 读操作由页面自行分类拒绝态（readPermissionDenied 面板），走
 *   preserveResultError:true + showError:false
 * - 写操作带 Idempotency-Key；orgId 经 encodeURIComponent 原样编码
 * - 参与保存的 schemeId 是启用内容版本 id（enabledVersionId 语义），
 *   expectedVersion 取行上 configRoot.version（未持久化为 0）
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  DepartmentConfigData,
  DepartmentConfigRow,
  DepartmentEvaluatorsBody,
  DepartmentParticipationBody,
  DepartmentPeriodQuery
} from './types'

/** V2 设置域公共路径前缀（旧 departmentConfigApi.js:5 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * period 参数同构函数（旧 departmentConfigApi.js:7-12 periodParams）：
 * period 缺省时以 null 占位（axios 序列化跳过 null，与旧行为一致）。
 */
function periodParams(period: DepartmentPeriodQuery | null): DepartmentPeriodQuery {
  return {
    periodType: period && period.periodType !== undefined ? period.periodType : null,
    periodKey: period && period.periodKey !== undefined ? period.periodKey : null
  }
}

/**
 * 读取显式周期的部门参与/考评人配置
 * 路径：GET /performance/appraisal/v2/departments/config?periodType&periodKey
 * 对照旧 departmentConfigApi.js:15-24。响应 data 直接是企业部门配置行数组。
 * @backend-debt(BD-654) PerformanceV2DepartmentConfigController.java:67-82 业务拒绝走 HTTP 200 非 0 code（BD-002）
 */
export function getDepartmentConfig(
  period: DepartmentPeriodQuery | null
): Promise<DepartmentConfigData> {
  return http.request<DepartmentConfigData>({
    method: 'GET',
    url: V2_BASE_PATH + '/departments/config',
    params: periodParams(period),
    preserveResultError: true,
    showError: false
  })
}

/**
 * 保存部门参与配置（启用态/绑定方案/考评人快照）
 * 路径：PUT /performance/appraisal/v2/departments/{orgId}/participation
 * 对照旧 departmentConfigApi.js:27-37。
 * @backend-debt(BD-650) PerformanceV2DepartmentConfigController.java:85-98 原始 byte[] 载荷接收缺体量上限（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积与嵌套深度上限
 */
export function saveDepartmentParticipation(
  orgId: number | string,
  body: DepartmentParticipationBody,
  idempotencyKey?: string
): Promise<DepartmentConfigRow> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<DepartmentConfigRow>({
    method: 'PUT',
    url: V2_BASE_PATH + '/departments/' + encodeURIComponent(String(orgId)) + '/participation',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 保存部门未来考评人集合
 * 路径：PUT /performance/appraisal/v2/departments/{orgId}/evaluators
 * 对照旧 departmentConfigApi.js:40-50。
 * @backend-debt(BD-650) PerformanceV2DepartmentConfigController.java:102-115 原始 byte[] 载荷接收缺体量上限（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function saveDepartmentEvaluators(
  orgId: number | string,
  body: DepartmentEvaluatorsBody,
  idempotencyKey?: string
): Promise<DepartmentConfigRow> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<DepartmentConfigRow>({
    method: 'PUT',
    url: V2_BASE_PATH + '/departments/' + encodeURIComponent(String(orgId)) + '/evaluators',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
