/**
 * 绩效 V2 员工自助个人考核结果接口（任务卡 T-0039，页面 /performance/my/result）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/personalResultApi.js（backend#55/#79/#81 冻结薄面）；
 * URL/方法/参数/字段名零改动。确认/异议的路径 resultId 与 body expectedVersion
 * 均来自同一条 GET /results/me 行（resultRowVersion），绝不发送不可变内容
 * resultVersion，也绝不调用 GET /results 或 GET /results/{resultId}。
 * 旧 discoverAuthorizedPeriods（personalResultApi.js:43-50）无任何页面引用，
 * 9 页周期发现统一经共享 mixin 注入 discoverPeriods，故不承接该死代码面。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import {
  V2_REQUEST_OPTIONS,
  idempotentOptions,
  isPositiveInteger,
  localGuardError
} from './internal'
import type {
  MyObjectionsData,
  PerfV2CommandData,
  PerfV2Period,
  PersonalResultData,
  ResultFormViewData
} from './types'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** 确认命令前置校验失败错误（旧 personalResultApi.js:94-100 invalidConfirmError） */
function invalidConfirmError(message: string, reasonCode: string) {
  return localGuardError('PersonalResultConfirmError', message, reasonCode)
}

/** 异议命令前置校验失败错误（旧 personalResultApi.js:102-108 invalidObjectionError） */
function invalidObjectionError(message: string, reasonCode: string) {
  return localGuardError('PersonalResultObjectionError', message, reasonCode)
}

/** 员工投影异议列表查询过滤参数 */
export interface MyObjectionsQuery {
  status?: string
  page?: number
  pageSize?: number
}

interface MyObjectionsRequestParams {
  periodType: string
  periodKey: string
  status?: string
  page?: number
  pageSize?: number
}

/**
 * 读取登录员工显式周期的当期个人考核结果
 * 路径：GET /performance/appraisal/v2/results/me
 * 后端定位：PerformanceV2PersonalResultReadController.java:59-74
 * 依据：旧 personalResultApi.js:59-70（getMyResult）——返回 staffId、period 与
 * currentResult；页面据保留 Result 分类拒绝读取
 * @backend-debt(BD-001) 空结果/未发布场景下 currentResult 与可空字段易受 Jackson2Object null -> "" 污染。
 * @backend-debt(BD-007) 同一端点按空态/未发布/已发布返回异构投影结构。
 * @backend-debt(BD-676) GET /results/me 同时携带不可变内容版本 resultVersion 与并发控制版本 resultRowVersion，且未发布/已发布响应形状漂移。
 */
export function getMyResult(period: PerfV2Period): Promise<PersonalResultData> {
  return http.get<PersonalResultData>(
    V2_BASE_PATH + '/results/me',
    {
      periodType: period && period.periodType,
      periodKey: period && period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 读取登录员工显式周期的评分详情表单视图
 * 路径：GET /performance/appraisal/v2/results/me/form-view
 * 后端定位：PerformanceV2PersonalResultReadController.java:81-89
 * 依据：旧 personalResultApi.js:72-87（getMyResultFormView）
 * @backend-debt(BD-001) 表单与评分数组在未发布或空内容时可能经 Jackson2Object 序列化为空串 ""，消费侧须显式数组与对象守卫。
 * @backend-debt(BD-676) 评分详情视图随发布态动态显隐 evaluators，且返回非类型化 Map。
 */
export function getMyResultFormView(period: PerfV2Period): Promise<ResultFormViewData> {
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidConfirmError('请选择考核周期后再查看评分详情', 'PERF_PERIOD_REQUIRED')
  }
  return http.get<ResultFormViewData>(
    V2_BASE_PATH + '/results/me/form-view',
    {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 确认登录员工自己已发布的当期考核结果。body 恰为
 * {period,action:"CONFIRM",expectedVersion}；expectedVersion 是同一条
 * GET /results/me 行的根并发字段 resultRowVersion，发送不可变内容
 * resultVersion 属来源违规、发请求前即在客户端拒绝。本命令无预览；
 * idempotencyKey 标识本次逻辑确认，未知传输结果重放时逐字复用。
 * 路径：POST /performance/appraisal/v2/results/{resultId}/confirmation
 * 后端定位：PerformanceV2ConfirmationController.java:52-68
 * 依据：旧 personalResultApi.js:129-161（confirmMyResult，backend#79 冻结命令）
 * @backend-debt(BD-670) 原始字节流幂等写入口，业务拒绝经 HTTP 200 Result.data.reasonCode 返回。
 * @backend-debt(BD-676) 确认命令冗余要求固定常量 action:"CONFIRM" 且 expectedVersion 强依赖 resultRowVersion 而非 resultVersion。
 */
export function confirmMyResult(
  resultId: number,
  period: PerfV2Period,
  expectedVersion: number,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  if (!isPositiveInteger(resultId)) {
    throw invalidConfirmError(
      '无法确认本期考核结果，请刷新后重试',
      'PERF_WITHDRAW_SELECTOR_INVALID'
    )
  }
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidConfirmError('请选择考核周期后再确认', 'PERF_PERIOD_REQUIRED')
  }
  if (!isPositiveInteger(expectedVersion)) {
    throw invalidConfirmError('考核结果已变化，请刷新后再确认', 'PERF_EXPECTED_VERSION_REQUIRED')
  }
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/results/' + resultId + '/confirmation',
    {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      action: 'CONFIRM',
      expectedVersion: expectedVersion
    },
    idempotentOptions(key)
  )
}

/**
 * 读取登录员工显式周期的异议进度（后端#81 员工投影，仅应答本人主记录，
 * 条目处理版本不在此面消费）
 * 路径：GET /performance/appraisal/v2/objections
 * 后端定位：PerformanceV2ObjectionController.java:101-119；PerformanceV2ObjectionService.java:183-195；PerformanceV2ObjectionReadProjection.java:71-145
 * 依据：旧 personalResultApi.js:177-202（getMyObjections）
 * @backend-debt(BD-005) 服务端全量查库后内存 subList 切片，返回私有分页结构。
 * @backend-debt(BD-674) 复用 GET /objections 多态端点按员工事实投影 objections（与考核人 items / HR objectionProgress 结构分裂，LI-175）。
 * @security-debt(SEC-670) 同路径按角色返回异构字段集，前端须做好空投影降级。
 */
export function getMyObjections(
  period: PerfV2Period,
  params?: MyObjectionsQuery
): Promise<MyObjectionsData> {
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidObjectionError('请选择考核周期后再查看异议进度', 'PERF_PERIOD_REQUIRED')
  }
  const query: MyObjectionsRequestParams = {
    periodType: period.periodType,
    periodKey: period.periodKey
  }
  if (params && typeof params.status === 'string' && params.status) {
    query.status = params.status
  }
  if (params && isPositiveInteger(params.page)) {
    query.page = params.page
  }
  if (params && isPositiveInteger(params.pageSize)) {
    query.pageSize = params.pageSize
  }
  return http.get<MyObjectionsData>(V2_BASE_PATH + '/objections', query, V2_REQUEST_OPTIONS)
}

/**
 * 对登录员工自己已发布的当期结果提出异议。body 恰为
 * {period,reason,evaluatorIds,expectedVersion}：expectedVersion 是同一条
 * GET /results/me 行的 resultRowVersion；evaluatorIds 必须非空且只引用该行
 * 当前周期考核人（服务端快照候选），部门部分绝不线上异议。本命令无预览；
 * idempotencyKey 标识本次逻辑异议，未知传输结果重放时逐字复用。
 * 路径：POST /performance/appraisal/v2/results/{resultId}/objections
 * 后端定位：PerformanceV2ObjectionController.java:76-91；PerformanceV2ObjectionService.java:143-148
 * 依据：旧 personalResultApi.js:227-270（submitMyObjection，backend#81 冻结命令）
 * @backend-debt(BD-670) 原始字节流幂等写入口，业务拒绝以 HTTP 200 Result.data.reasonCode 返回。
 * @backend-debt(BD-676) 提交异议强制使用 GET /results/me 行的 resultRowVersion 作为 expectedVersion，并在前端预拦截空原因与非法考核人集合。
 * @security-debt(SEC-671) 员工异议申诉理由跨角色投递至考核人与 HR 视图，渲染侧严禁裸绑 HTML。
 */
export function submitMyObjection(
  resultId: number,
  period: PerfV2Period,
  reason: string,
  evaluatorIds: number[],
  expectedVersion: number,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const normalizedReason = typeof reason === 'string' ? reason.trim() : ''
  if (!isPositiveInteger(resultId)) {
    throw invalidObjectionError('无法提交异议，请刷新后重试', 'PERF_WITHDRAW_SELECTOR_INVALID')
  }
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidObjectionError('请选择考核周期后再提交异议', 'PERF_PERIOD_REQUIRED')
  }
  if (!normalizedReason) {
    throw invalidObjectionError('异议需要非空的异议原因', 'PERF_OBJECTION_REASON_REQUIRED')
  }
  if (
    !Array.isArray(evaluatorIds) ||
    evaluatorIds.length === 0 ||
    !evaluatorIds.every(isPositiveInteger)
  ) {
    throw invalidObjectionError('请至少选择一名本期考核人', 'PERF_EVALUATOR_NOT_IN_SNAPSHOT')
  }
  if (!isPositiveInteger(expectedVersion)) {
    throw invalidObjectionError(
      '考核结果已变化，请刷新后再提交异议',
      'PERF_EXPECTED_VERSION_REQUIRED'
    )
  }
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/results/' + resultId + '/objections',
    {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      reason: normalizedReason,
      evaluatorIds: evaluatorIds.slice(),
      expectedVersion: expectedVersion
    },
    idempotentOptions(key)
  )
}
