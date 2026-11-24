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
 * 后端定位：PerformanceV2EvaluatorScoreController.java:90-106
 * 依据：旧 evaluatorScoreApi.js:33-45（getScoreAssignments）——返回
 * data.assignmentSetVersion（十进制文本）、data.assignmentSetHash 与 data.items；
 * 页面据保留 Result 分类 PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED
 * @backend-debt(BD-001) 响应 Map 中可空分值与时间字段受 Jackson2Object null -> "" 污染，消费侧须执行非空串守卫。
 * @backend-debt(BD-004) 64 位整型主键与无符号 64 位 assignmentSetVersion 混用，assignmentSetVersion 必须按不透明十进制文本透传。
 * @backend-debt(BD-673) 考核人评分读端点统一返回非类型化 Map<String, Object> 且 assignmentSetVersion 采用无符号 64 位文本令牌、form/score 双版本链隔离。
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
 * 后端定位：PerformanceV2EvaluatorScoreController.java:113-135
 * 依据：旧 evaluatorScoreApi.js:59-72（getEvaluatorForm）——页面据保留 Result
 * 分类 PERF_NOT_ASSIGNED_EVALUATOR 与拒绝读取
 * @backend-debt(BD-673) 复用 /forms/{staffId} 路径并通过魔术查询参数 view=EVALUATOR 分流（缺省即抛 PERF_FORM_NOT_FOUND），且返回无 DTO 约束的 Map。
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
 * 后端定位：PerformanceV2EvaluatorScoreController.java:143-160
 * 依据：旧 evaluatorScoreApi.js:84-96（getScore）——scoreVersion（评分副本根
 * row_version）是唯一 PUT expectedVersion 来源
 * @backend-debt(BD-673) 返回非类型化 Map，scoreVersion 独立于考核表 form.version，两套版本链不可混用。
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
 * 后端定位：PerformanceV2EvaluatorScoreController.java:168-187
 * 依据：旧 evaluatorScoreApi.js:110-120（saveScoreDraft）——body 为 model 冻结
 * 负载，未知结果重放复用同一 Idempotency-Key
 * @backend-debt(BD-670) 后端以 @RequestBody byte[] 接收草稿，HTTP 200 返回业务拒绝 reasonCode。
 * @security-debt(SEC-671) 考核人评分评语、加减分原因与备注跨角色可见，渲染端严禁未净化 HTML 输出。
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
 * 后端定位：PerformanceV2EvaluatorScoreController.java:194-212
 * 依据：旧 evaluatorScoreApi.js:130-140（rejectScore）
 * @backend-debt(BD-670) 经 @RequestBody byte[] 与 Idempotency-Key 执行，失败以 HTTP 200 业务码返回。
 * @backend-debt(BD-673) 驳回预期版本取自员工考核表 form.version 而非评分副本 scoreVersion。
 * @security-debt(SEC-671) 驳回理由跨角色回流至员工自评页，须按纯文本展示防脚本注入。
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
 * 后端定位：PerformanceV2ScoreSubmissionController.java:77-95
 * 依据：旧 evaluatorScoreApi.js:156-166（submitScores）
 * @backend-debt(BD-670) 原始字节流写命令，批量校验失败通过 HTTP 200 Result.data.details 返回逐行阻断明细。
 * @backend-debt(BD-673) 提交原子性依赖不透明十进制文本 assignmentSetVersion 与逐项 expectedVersion。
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
