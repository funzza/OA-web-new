/**
 * 绩效 V2 部门正式结果历史接口（任务卡 T-0039，页面 /performance/department/history）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/departmentHistoryApi.js（backend#65 冻结面）；
 * URL/方法/参数/字段名零改动。显式 periodSelector：periodMode=MONTH/QUARTER
 * 加所选发现周期的 periodKey（periodType MONTHLY/QUARTERLY）；全集省略
 * orgId，正数 orgId 仅作单部门选择器，绝不发送 orgId=0 或负值；仅
 * cursor/pageSize 分页（无 total）；regime=LEGACY 是合法空页。
 * 本模块绝不调用 GET /departments/final-results、GET /departments/final-targets，
 * 绝不预览或执行更正，也绝不绑定 GET /results。
 */

import { http } from '@/core/http'
import { V2_REQUEST_OPTIONS, isPositiveInteger, localGuardError, resolveOrgId } from './internal'
import type { PerfV2Period } from './types'
import type { DepartmentHistoryData } from './deptResultTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** orgId 非法选择器错误（旧 departmentHistoryApi.js:32-37 refuseNonPositiveOrgIdError） */
function refuseNonPositiveOrgIdError() {
  return localGuardError(
    '',
    '部门正式结果历史的 orgId 只能是正整数单部门选择器；全集必须省略 orgId，不得发送 orgId=0 或负值',
    'PERF_PERIOD_SELECTOR_INVALID'
  )
}

/** 周期选择无效错误（旧 departmentHistoryApi.js:39-44 invalidPeriodSelectorError） */
function invalidPeriodSelectorError(message?: string) {
  return localGuardError('', message || '考核周期选择无效', 'PERF_PERIOD_SELECTOR_INVALID')
}

/** GET /departments/final-results/history 可选过滤：orgId/status/regime/游标分页 */
export interface DepartmentHistoryQuery {
  orgId?: number
  status?: string
  regime?: string
  cursor?: string | number
  pageSize?: number
}

interface DepartmentHistoryRequestParams {
  periodMode: 'MONTH' | 'QUARTER'
  periodKey: string
  orgId?: number
  status?: string
  regime?: string
  cursor?: string | number
  pageSize?: number
}

/**
 * 将发现周期 periodType 映射为历史的 periodMode：MONTHLY→MONTH、
 * QUARTERLY→QUARTER；其余类型 fail closed，绝不由当前日期推断周期
 * 依据：旧 departmentHistoryApi.js:63-67（periodTypeToPeriodMode）
 */
export function periodTypeToPeriodMode(periodType: string): 'MONTH' | 'QUARTER' {
  if (periodType === 'MONTHLY') return 'MONTH'
  if (periodType === 'QUARTERLY') return 'QUARTER'
  throw invalidPeriodSelectorError(
    '历史查询只接受发现周期的 MONTHLY/QUARTERLY，不能用当前日期推断周期'
  )
}

/**
 * 列出已持久化的生效（EFFECTIVE）与已失效（INVALIDATED）正式部门结果版本。
 * 列授权集合必须省略 orgId；orgId=0 或负值被拒绝且绝不发送。
 * 路径：GET /performance/appraisal/v2/departments/final-results/history
 * 后端定位：PerformanceV2DepartmentResultHistoryController.java:49-72；PerformanceV2DepartmentResultHistoryService.java:116-170
 * 依据：旧 departmentHistoryApi.js:82-123（getDepartmentResultHistory）——返回
 * data.items、data.nextCursor、data.hasNext
 * @backend-debt(BD-005) 采用 HMAC 签名游标分页（无 total），且服务层 PerformanceV2DepartmentResultHistoryService.java:140-161 先全量聚合排序再内存切片。
 * @backend-debt(BD-012) 同属 V2 域却将周期参数名由 periodType=MONTHLY|QUARTERLY 分裂为 periodMode=MONTH|QUARTER。
 * @backend-debt(BD-680) 历史端点周期参数名与枚举值与其余 V2 端点分裂，控制器保留静默丢弃的 ignoredStaffId 入参（:66），并采用全量内存排序 + 游标切片。
 */
export function getDepartmentResultHistory(
  period: PerfV2Period,
  options?: DepartmentHistoryQuery | number
): Promise<DepartmentHistoryData> {
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidPeriodSelectorError('历史查询需要显式考核周期 (periodType, periodKey)')
  }
  const periodMode = periodTypeToPeriodMode(period.periodType)
  const params: DepartmentHistoryRequestParams = {
    periodMode: periodMode,
    periodKey: period.periodKey
  }
  const orgId = resolveOrgId(options)
  if (options && typeof options === 'object') {
    if (options.status != null) {
      params.status = options.status
    }
    if (options.regime != null) {
      params.regime = options.regime
    }
    if (options.cursor != null && options.cursor !== '') {
      params.cursor = options.cursor
    }
    if (options.pageSize != null) {
      params.pageSize = options.pageSize
    }
  }
  if (orgId != null) {
    if (!isPositiveInteger(orgId)) {
      throw refuseNonPositiveOrgIdError()
    }
    params.orgId = orgId
  }
  return http.get<DepartmentHistoryData>(
    V2_BASE_PATH + '/departments/final-results/history',
    params,
    V2_REQUEST_OPTIONS
  )
}
