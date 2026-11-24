/**
 * 绩效 V2 部门互评接口（任务卡 T-0039，页面 /performance/department/mutual）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/mutualEvaluationApi.js（backend#58 冻结面）；
 * URL/方法/参数/字段名零改动。部门考核人身份完全由服务端从登录态与当期
 * 快照解析；本模块绝不发送 evaluatorId、evaluatingOrgId、enterpriseId、
 * staffId、推导合计/系数/等级或另一考核人的内容。
 * cardVersion 是 PUT expectedVersion 唯一来源；batchVersion 是 POST 提交
 * expectedVersion 唯一来源。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import { V2_REQUEST_OPTIONS, idempotentOptions } from './internal'
import type { PerfV2CommandData, PerfV2Period } from './types'
import type { MutualCardSaveBody, MutualEvaluationsData, MutualSubmitBody } from './deptResultTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** GET /mutual/evaluations 可选过滤：evaluatedOrgId 单目标选择器 */
export interface MutualEvaluationsQuery {
  evaluatedOrgId?: number
}

interface MutualEvaluationsRequestParams {
  periodType?: string
  periodKey?: string
  evaluatedOrgId?: number
}

/**
 * 发现登录考核人在显式周期自己的互评批次
 * 路径：GET /performance/appraisal/v2/mutual/evaluations
 * 后端定位：PerformanceV2MutualEvaluationController.java:72-87
 * 依据：旧 mutualEvaluationApi.js:34-56（getMutualEvaluations）——返回
 * data.batches；页面据保留 Result 分类拒绝读取并记录 reason code
 * @backend-debt(BD-001) 互评批次与卡片可空字段受 Jackson2Object null -> "" 污染，消费侧须显式判空串。
 * @backend-debt(BD-004) 64 位整型批次/部门主键裸返 JSON number。
 * @backend-debt(BD-677) GET /mutual/evaluations 返回非类型化 Map 且与卡片/批次双层乐观锁（cardVersion vs batchVersion）耦合。
 */
export function getMutualEvaluations(
  period: PerfV2Period,
  options?: MutualEvaluationsQuery | number
): Promise<MutualEvaluationsData> {
  const params: MutualEvaluationsRequestParams = {
    periodType: period && period.periodType,
    periodKey: period && period.periodKey
  }
  let evaluatedOrgId: number | null = null
  if (typeof options === 'number') {
    evaluatedOrgId = options
  } else if (options && typeof options === 'object' && options.evaluatedOrgId != null) {
    evaluatedOrgId = options.evaluatedOrgId
  }
  if (evaluatedOrgId != null) {
    params.evaluatedOrgId = evaluatedOrgId
  }
  return http.get<MutualEvaluationsData>(
    V2_BASE_PATH + '/mutual/evaluations',
    params,
    V2_REQUEST_OPTIONS
  )
}

/**
 * 保存考核人自己的互评卡片草稿（expectedVersion 为该卡片 cardVersion）
 * 路径：PUT /performance/appraisal/v2/mutual/evaluations/{evaluatedOrgId}
 * 后端定位：PerformanceV2MutualEvaluationController.java:93-108
 * 依据：旧 mutualEvaluationApi.js:72-82（saveMutualCardDraft）——body 为
 * {period,levelCode,comment,expectedVersion} 冻结负载，未知结果重放复用同一
 * Idempotency-Key
 * @backend-debt(BD-670) 原始字节流幂等写入口，业务拒绝经 HTTP 200 Result.data.reasonCode 下发。
 * @backend-debt(BD-677) 单卡草稿 expectedVersion 必须取自卡片 cardVersion 而非批次 batchVersion。
 * @security-debt(SEC-671) 互评评语跨角色流转至终评证据面板，渲染端严禁未净化 HTML 输出。
 */
export function saveMutualCardDraft(
  evaluatedOrgId: number | string,
  body: MutualCardSaveBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.put<PerfV2CommandData>(
    V2_BASE_PATH + '/mutual/evaluations/' + evaluatedOrgId,
    body,
    idempotentOptions(key)
  )
}

/**
 * 原子提交考核人完整自有批次（body 携带 period、batchId、expectedVersion
 * (batchVersion) 与 confirm: true；不存在部分卡片集合或客户端计算均值）
 * 路径：POST /performance/appraisal/v2/mutual/submissions
 * 后端定位：PerformanceV2MutualEvaluationController.java:114-127
 * 依据：旧 mutualEvaluationApi.js:95-105（submitMutualBatch）
 * @backend-debt(BD-670) 原始字节流幂等写入口，HTTP 200 返回业务拒绝码。
 * @backend-debt(BD-677) 整批提交采用 batchVersion 乐观锁，与单卡草稿 cardVersion 分裂。
 */
export function submitMutualBatch(
  body: MutualSubmitBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/mutual/submissions',
    body,
    idempotentOptions(key)
  )
}
