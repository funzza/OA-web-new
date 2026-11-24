/**
 * 绩效 V2 部门最终评定接口（任务卡 T-0039，页面 /performance/department/final）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/finalRatingApi.js（backend#61/#63 冻结面）；
 * URL/方法/参数/字段名零改动。部门最终评定人身份完全由服务端从登录态与
 * 当期快照解析；本模块绝不发送 evaluatorId、staffId、enterpriseId、客户端
 * 推导合计/均值/系数/连胜/建议等级或他人内容。
 * deptPeriod.version 是草稿 PUT 与提交 POST 的 expectedVersion 来源；
 * draftVersion 是提交 POST 的草稿指针。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import {
  V2_REQUEST_OPTIONS,
  idempotentOptions,
  isNonNegativeInteger,
  isPositiveInteger,
  localGuardError
} from './internal'
import type { PerfV2CommandData, PerfV2Period } from './types'
import type {
  FinalDraftData,
  FinalDraftSaveBody,
  FinalSubmitBody,
  FinalTargetsData
} from './deptResultTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** GET /departments/final-targets 可选过滤：orgId 单目标选择器 + 分页 */
export interface FinalTargetsQuery {
  orgId?: number
  page?: number
  pageSize?: number
}

interface FinalTargetsRequestParams {
  periodType?: string
  periodKey?: string
  orgId?: number
  page?: number
  pageSize?: number
}

/** 分页响应无效错误（旧 finalRatingApi.js:77-82 invalidFinalTargetsPageError） */
function invalidFinalTargetsPageError() {
  return localGuardError(
    '',
    '最终评定目标分页响应无效，无法组装完整工作队列',
    'PERF_INTERNAL_ERROR'
  )
}

/** 聚合前逐页校验（旧 finalRatingApi.js:88-107 assertFinalTargetsPage）：拒绝缺漏/畸形/不前进页 */
function assertFinalTargetsPage(
  data: FinalTargetsData | null | undefined,
  requestedPage: number
): void {
  if (!data || typeof data !== 'object') {
    throw invalidFinalTargetsPageError()
  }
  if (!Array.isArray(data.items)) {
    throw invalidFinalTargetsPageError()
  }
  if (!isNonNegativeInteger(data.total)) {
    throw invalidFinalTargetsPageError()
  }
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidFinalTargetsPageError()
  }
  if (typeof data.hasNext !== 'boolean') {
    throw invalidFinalTargetsPageError()
  }
  if (data.hasNext && data.items.length === 0) {
    throw invalidFinalTargetsPageError()
  }
}

/**
 * 列出显式周期已物化的 MUTUAL_CLOSED 最终评定目标部门
 * 路径：GET /performance/appraisal/v2/departments/final-targets
 * 后端定位：PerformanceV2FinalRatingController.java:67-84
 * 依据：旧 finalRatingApi.js:37-67（getFinalTargets）——列工作队列时必须
 * 省略 orgId 才返回全部目标；显式 orgId 仅用于单目标查询；页面据保留 Result
 * 分类拒绝读取并记录 reason code
 * @backend-debt(BD-005) 采用 { items, total, page, pageSize, hasNext } 私有分页结构，与全局 PageInfo / 历史游标协议分裂。
 * @backend-debt(BD-678) 最终评定目标队列采用私有分页结构，迫使客户端通过 getAllFinalTargets 串行翻页并做 fail-closed 逐页一致性校验。
 */
export function getFinalTargets(
  period: PerfV2Period,
  options?: FinalTargetsQuery | number
): Promise<FinalTargetsData> {
  const params: FinalTargetsRequestParams = {
    periodType: period && period.periodType,
    periodKey: period && period.periodKey
  }
  let orgId: number | null = null
  if (typeof options === 'number') {
    orgId = options
  } else if (options && typeof options === 'object') {
    if (options.orgId != null) {
      orgId = options.orgId
    }
    if (options.page != null) {
      params.page = options.page
    }
    if (options.pageSize != null) {
      params.pageSize = options.pageSize
    }
  }
  if (orgId != null) {
    params.orgId = orgId
  }
  return http.get<FinalTargetsData>(
    V2_BASE_PATH + '/departments/final-targets',
    params,
    V2_REQUEST_OPTIONS
  )
}

/**
 * 跨页取回显式周期全部已物化 MUTUAL_CLOSED 最终评定目标部门。恒省略 orgId；
 * 每页 envelope 聚合前先校验，畸形或不前进的页 fail closed，绝不合成空队
 * 列或残缺队列。
 * 路径：GET /performance/appraisal/v2/departments/final-targets
 * 后端定位：PerformanceV2FinalRatingController.java:67-84
 * 依据：旧 finalRatingApi.js:120-160（getAllFinalTargets）。回包口径：新 core
 * 下本模块各读取函数均解包 Result.data，聚合器相应合并 data 负载返回
 * {items,total,page,pageSize,hasNext}，不再拼接旧完整 Result 外壳。
 * @backend-debt(BD-678) 后端缺少全量工作队列接口，前端被迫串行循环翻页并在每页执行 assertFinalTargetsPage 严格防截断校验。
 */
export function getAllFinalTargets(period: PerfV2Period): Promise<FinalTargetsData> {
  let allItems: FinalTargetsData['items'] = []
  function fetchPage(page: number): Promise<FinalTargetsData> {
    return getFinalTargets(period, { page: page, pageSize: 50 }).then((data) => {
      assertFinalTargetsPage(data, page)
      const items = data.items
      const total = data.total as number
      const hasNext = data.hasNext as boolean
      allItems = allItems.concat(items)
      if (allItems.length > total) {
        throw invalidFinalTargetsPageError()
      }
      if (hasNext) {
        if (allItems.length >= total) {
          throw invalidFinalTargetsPageError()
        }
        return fetchPage(page + 1)
      }
      if (allItems.length !== total) {
        throw invalidFinalTargetsPageError()
      }
      return {
        items: allItems,
        total: total,
        page: 1,
        pageSize: allItems.length,
        hasNext: false
      }
    })
  }
  return fetchPage(1)
}

/**
 * 读取目标部门的最终评定草稿详情与具名互评证据
 * 路径：GET /performance/appraisal/v2/departments/{orgId}/final-result/draft
 * 后端定位：PerformanceV2FinalRatingController.java:90-105
 * 依据：旧 finalRatingApi.js:172-185（getFinalDraft）——首次 GET 无副作用，
 * 可能返回 draftRoot.exists=false 且 currentDraft=null；页面据保留 Result
 * 分类抽屉详情加载的拒绝读取
 * @backend-debt(BD-001) 草稿不存在时 officialResult/currentDraft 内可空字段受 Jackson2Object null -> "" 污染。
 * @backend-debt(BD-678) 草稿详情端点同时兼任正式结果更正页的 gradeOptions 字典参考源。
 */
export function getFinalDraft(
  orgId: number | string,
  period: PerfV2Period
): Promise<FinalDraftData> {
  return http.get<FinalDraftData>(
    V2_BASE_PATH + '/departments/' + orgId + '/final-result/draft',
    {
      periodType: period && period.periodType,
      periodKey: period && period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 保存不完整或完整的最终评定草稿（expectedVersion 是 draft.deptPeriod.version，
 * 绝不是 draftVersion）
 * 路径：PUT /performance/appraisal/v2/departments/{orgId}/final-result/draft
 * 后端定位：PerformanceV2FinalRatingController.java:111-126
 * 依据：旧 finalRatingApi.js:198-208（saveFinalDraft）
 * @backend-debt(BD-670) 原始字节流幂等写入口，业务拒绝以 HTTP 200 Result.data.reasonCode 返回。
 * @security-debt(SEC-671) 终评评语跨角色展示于正式结果与历史页，渲染端严禁未净化 HTML 输出。
 */
export function saveFinalDraft(
  orgId: number | string,
  body: FinalDraftSaveBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.put<PerfV2CommandData>(
    V2_BASE_PATH + '/departments/' + orgId + '/final-result/draft',
    body,
    idempotentOptions(key)
  )
}

/**
 * 提交正式部门最终评定结果（需要 currentDraft.draftVersion、deptPeriod.version
 * 作为 expectedVersion 与 confirm: true）
 * 路径：POST /performance/appraisal/v2/departments/{orgId}/final-result/submission
 * 后端定位：PerformanceV2FinalRatingController.java:132-147
 * 依据：旧 finalRatingApi.js:221-231（submitFinalResult）
 * @backend-debt(BD-670) 原始字节流幂等写入口，HTTP 200 承载业务拒绝码。
 * @backend-debt(BD-678) 提交需同时传递 deptPeriod.version（expectedVersion）与草稿版本指针 draftVersion 双重版本标识。
 */
export function submitFinalResult(
  orgId: number | string,
  body: FinalSubmitBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/departments/' + orgId + '/final-result/submission',
    body,
    idempotentOptions(key)
  )
}
