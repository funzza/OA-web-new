/**
 * 绩效 V2 考核人评分接口（任务卡 T-0039，页面 /performance/evaluator/score）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/evaluatorScoreApi.js；URL/方法/参数/字段名零改动。
 * 考核人身份完全由服务端从登录态解析，本模块绝不发送 evaluatorId、
 * enterpriseId、推导合计/等级/系数或他人的评分内容。
 * assignmentSetVersion 为不透明十进制文本（unsigned-64-bit），绝不转 Number。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import { V2_REQUEST_OPTIONS, idempotentOptions } from './internal'
import type {
  EvaluatorFormEnvelope,
  EvaluatorScoreSaveBody,
  PerfV2CommandData,
  PerfV2Period,
  RejectScoreBody,
  ScoreAssignmentsData,
  ScoreEnvelope,
  SubmitScoresBody
} from './types'

const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 发现登录考核人在显式周期的评分任务集合
 * 路径：GET /performance/appraisal/v2/scores/assignments
 * 依据：旧 evaluatorScoreApi.js:33-45（getScoreAssignments）——返回
 * data.assignmentSetVersion（十进制文本）、data.assignmentSetHash 与 data.items；
 * 页面据保留 Result 分类 PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED
 */
export function getScoreAssignments(period: PerfV2Period): Promise<ScoreAssignmentsData> {
  return http.get<ScoreAssignmentsData>(
    V2_BASE_PATH + '/scores/assignments',
    {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 经考核人视图读取被分配员工的已提交考核表（staffId 仅来自当期 assignments 列表项）
 * 路径：GET /performance/appraisal/v2/forms/{staffId}?view=EVALUATOR
 * 依据：旧 evaluatorScoreApi.js:59-72（getEvaluatorForm）——页面据保留 Result
 * 分类 PERF_NOT_ASSIGNED_EVALUATOR 与拒绝读取
 */
export function getEvaluatorForm(
  staffId: number | string,
  period: PerfV2Period
): Promise<EvaluatorFormEnvelope> {
  return http.get<EvaluatorFormEnvelope>(
    V2_BASE_PATH + '/forms/' + staffId,
    {
      periodType: period.periodType,
      periodKey: period.periodKey,
      view: 'EVALUATOR'
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 读取登录考核人对一名被分配员工自己的评分副本
 * 路径：GET /performance/appraisal/v2/scores/{staffId}
 * 依据：旧 evaluatorScoreApi.js:84-96（getScore）——scoreVersion（评分副本根
 * row_version）是唯一 PUT expectedVersion 来源
 */
export function getScore(staffId: number | string, period: PerfV2Period): Promise<ScoreEnvelope> {
  return http.get<ScoreEnvelope>(
    V2_BASE_PATH + '/scores/' + staffId,
    {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 保存考核人自己的评分副本草稿
 * 路径：PUT /performance/appraisal/v2/scores/{staffId}
 * 依据：旧 evaluatorScoreApi.js:110-120（saveScoreDraft）——body 为 model 冻结
 * 负载，未知结果重放复用同一 Idempotency-Key
 */
export function saveScoreDraft(
  staffId: number | string,
  body: EvaluatorScoreSaveBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.put<PerfV2CommandData>(
    V2_BASE_PATH + '/scores/' + staffId,
    body,
    idempotentOptions(key)
  )
}

/**
 * 在任何考核人草稿存在前拒绝一份未被改动的员工考核表
 * 路径：POST /performance/appraisal/v2/scores/reject
 * 依据：旧 evaluatorScoreApi.js:130-140（rejectScore）
 */
export function rejectScore(
  body: RejectScoreBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(V2_BASE_PATH + '/scores/reject', body, idempotentOptions(key))
}

/**
 * 原子提交确认后的合法提交子集（body 携带完整任务目录的 assignmentSetVersion
 * 十进制文本与 requiredForCurrentSubmission=true 的确认非空子集，staffId/
 * scoreCopyId/expectedVersion 原样不变；全选亦是合法子集，请求保持原子）
 * 路径：POST /performance/appraisal/v2/scores/submissions
 * 依据：旧 evaluatorScoreApi.js:156-166（submitScores）
 */
export function submitScores(
  body: SubmitScoresBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/scores/submissions',
    body,
    idempotentOptions(key)
  )
}
