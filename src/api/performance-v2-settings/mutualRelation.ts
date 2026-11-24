/**
 * 绩效 V2 互评关系接口（T-0038）
 *
 * 承接旧 `src/api/performanceV2/mutualRelationApi.js`（基准 commit 76d3468）：
 * - GET /mutual-relations（读取显式周期的完整关系矩阵）
 * - PUT /mutual-relations（关系矩阵全量替换保存）
 *
 * 契约要点（旧 mutualRelationApi.js 头注释，Departments.vue:356 实际消费）：
 * - 关系根是唯一的完整矩阵权威：严禁以可见页/筛选结果/客户端推导子集充当
 *   全量替换
 * - 关系编辑仅使用关系根 version，绝不使用部门配置的 configRoot.version
 * - 无根的首建态是 version=0 而非错误；首建用 0，其后用最新正数根版本
 * - 读操作由页面分类拒绝态（relationPermissionDenied 面板），
 *   走 preserveResultError:true + showError:false
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type { DepartmentPeriodQuery, MutualRelationsData, MutualRelationsSaveBody } from './types'

/** V2 设置域公共路径前缀（旧 mutualRelationApi.js:17 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * period 参数同构函数（旧 mutualRelationApi.js:19-24 periodParams）：
 * period 缺省时以 null 占位（axios 序列化跳过 null，与旧行为一致）。
 */
function periodParams(period: DepartmentPeriodQuery | null): DepartmentPeriodQuery {
  return {
    periodType: period && period.periodType !== undefined ? period.periodType : null,
    periodKey: period && period.periodKey !== undefined ? period.periodKey : null
  }
}

/**
 * 读取显式周期的完整互评关系矩阵
 * 路径：GET /performance/appraisal/v2/mutual-relations?periodType&periodKey
 * 对照旧 mutualRelationApi.js:37-47。响应携带权威参与方集合、完整关系项、
 * 全局完整性与关系根 version（无根首建态 version=0）。
 * @backend-debt(BD-654) PerformanceV2MutualRelationController.java:49-65 业务拒绝走 HTTP 200 非 0 code（BD-002）
 */
export function getMutualRelations(
  period: DepartmentPeriodQuery | null
): Promise<MutualRelationsData> {
  return http.request<MutualRelationsData>({
    method: 'GET',
    url: V2_BASE_PATH + '/mutual-relations',
    params: periodParams(period),
    preserveResultError: true,
    showError: false
  })
}

/**
 * 全量替换保存互评关系矩阵
 * 路径：PUT /performance/appraisal/v2/mutual-relations
 * 对照旧 mutualRelationApi.js:64-74。body 必须含 period/relations（完整
 * 有序对集合）/expectedVersion（关系根版本，首建 0）。
 * @backend-debt(BD-650) PerformanceV2MutualRelationController.java:69-82 原始 byte[] 接收载荷缺体积上限（BD-002）
 * @security-debt(SEC-650) 缺失单端点 JSON 请求体字节体积上限
 */
export function saveMutualRelations(
  body: MutualRelationsSaveBody,
  idempotencyKey?: string
): Promise<MutualRelationsData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<MutualRelationsData>({
    method: 'PUT',
    url: V2_BASE_PATH + '/mutual-relations',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
