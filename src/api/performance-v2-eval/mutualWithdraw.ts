/**
 * 绩效 V2 人事互评撤回接口（任务卡 T-0039，页面 /performance/department/mutual-withdraw）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/mutualWithdrawApi.js（backend#64/#59 冻结面）；
 * URL/方法/参数/字段名零改动。授权可撤回集合必须省略全部选择器，绝不发送
 * batchId=0、evaluatingOrgId=0、evaluatorId=0 或负值选择器。
 * 撤回预览为 A 类：仅 JSON commandDraft、绝不携带 Idempotency-Key（服务端仅
 * 写入预览授权安全事实）；执行命令 expectedVersion = 预览
 * sourceVersions.batchVersion、previewAuthority.ref，配全新幂等键。
 * 本模块绝不调用 GET /progress，绝不猜测批次身份；路由/页面标识绝不是授权。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import {
  V2_REQUEST_OPTIONS,
  idempotentOptions,
  isPositiveInteger,
  localGuardError,
  wrapPreviewBody
} from './internal'
import type { PerfV2CommandData, PerfV2Period } from './types'
import type {
  PreviewBody,
  WithdrawCommandDraft,
  WithdrawExecuteBody,
  WithdrawPreviewData,
  WithdrawalTargetsData
} from './deptResultTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** GET /mutual/withdrawal-targets 可选过滤与单目标选择器 */
export interface WithdrawalTargetsQuery {
  page?: number
  pageSize?: number
  batchId?: number
  evaluatingOrgId?: number
  evaluatorId?: number
}

interface WithdrawalTargetsRequestParams {
  periodType?: string
  periodKey?: string
  page?: number
  pageSize?: number
  batchId?: number
  evaluatingOrgId?: number
  evaluatorId?: number
}

/** 选择器非法错误（旧 mutualWithdrawApi.js:32-37 selectorInvalidError） */
function selectorInvalidError() {
  return localGuardError(
    '',
    '互评撤回选择无效：全集必须省略全部选择器，单目标选择器只能是正整数的 batchId 或 evaluatingOrgId+evaluatorId 组合，不得发送 0 或负值',
    'PERF_WITHDRAW_SELECTOR_INVALID'
  )
}

/** 分页响应无效错误（旧 mutualWithdrawApi.js:105-110 invalidWithdrawalTargetsPageError） */
function invalidWithdrawalTargetsPageError() {
  return localGuardError(
    '',
    '互评撤回候选分页响应无效，无法组装完整候选列表',
    'PERF_INTERNAL_ERROR'
  )
}

/** 聚合前逐页校验（旧 mutualWithdrawApi.js:112-131 assertWithdrawalTargetsPage） */
function assertWithdrawalTargetsPage(
  data: WithdrawalTargetsData | null | undefined,
  requestedPage: number
): void {
  if (!data || typeof data !== 'object') {
    throw invalidWithdrawalTargetsPageError()
  }
  if (!Array.isArray(data.items)) {
    throw invalidWithdrawalTargetsPageError()
  }
  if (typeof data.total !== 'number' || data.total < 0) {
    throw invalidWithdrawalTargetsPageError()
  }
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidWithdrawalTargetsPageError()
  }
  if (typeof data.hasNext !== 'boolean') {
    throw invalidWithdrawalTargetsPageError()
  }
  if (data.hasNext && data.items.length === 0) {
    throw invalidWithdrawalTargetsPageError()
  }
}

/**
 * 列出当前可撤回的已提交互评批次
 * 路径：GET /performance/appraisal/v2/mutual/withdrawal-targets
 * 后端定位：PerformanceV2MutualWithdrawController.java:69-86
 * 依据：旧 mutualWithdrawApi.js:52-103（getWithdrawalTargets）——授权页列表必须
 * 省略全部选择器；显式 0 或负选择器被拒绝，绝不作为隐藏全集请求发送；正数
 * batchId（或 evaluatingOrgId+evaluatorId 组合）仅作单目标选择器且必须完整；
 * 页面据保留 Result 分类拒绝读取并记录 reason code
 * @backend-debt(BD-005) 采用私有分页结构 { items, total, page, pageSize, hasNext }。
 * @backend-debt(BD-679) 撤回候选列表强制互斥选择器规则（batchId 与 evaluatingOrgId+evaluatorId 二选一且禁传 0/负值），前端须前置守卫并串行聚合全页。
 */
export function getWithdrawalTargets(
  period: PerfV2Period,
  options?: WithdrawalTargetsQuery
): Promise<WithdrawalTargetsData> {
  const params: WithdrawalTargetsRequestParams = {
    periodType: period && period.periodType,
    periodKey: period && period.periodKey
  }
  let hasBatchSelector = false
  let hasOrgSelector = false
  let hasEvaluatorSelector = false
  if (options && typeof options === 'object') {
    if (options.page != null) {
      params.page = options.page
    }
    if (options.pageSize != null) {
      params.pageSize = options.pageSize
    }
    if (options.batchId != null) {
      hasBatchSelector = true
      if (!isPositiveInteger(options.batchId)) {
        throw selectorInvalidError()
      }
      params.batchId = options.batchId
    }
    if (options.evaluatingOrgId != null) {
      hasOrgSelector = true
      if (!isPositiveInteger(options.evaluatingOrgId)) {
        throw selectorInvalidError()
      }
      params.evaluatingOrgId = options.evaluatingOrgId
    }
    if (options.evaluatorId != null) {
      hasEvaluatorSelector = true
      if (!isPositiveInteger(options.evaluatorId)) {
        throw selectorInvalidError()
      }
      params.evaluatorId = options.evaluatorId
    }
  }
  if (hasBatchSelector && (hasOrgSelector || hasEvaluatorSelector)) {
    throw selectorInvalidError()
  }
  if (hasOrgSelector !== hasEvaluatorSelector) {
    throw selectorInvalidError()
  }
  return http.get<WithdrawalTargetsData>(
    V2_BASE_PATH + '/mutual/withdrawal-targets',
    params,
    V2_REQUEST_OPTIONS
  )
}

/**
 * 跨页取回全部可撤回候选。恒省略全部选择器；畸形或不前进的页 fail closed。
 * 路径：GET /performance/appraisal/v2/mutual/withdrawal-targets
 * 后端定位：PerformanceV2MutualWithdrawController.java:69-86
 * 依据：旧 mutualWithdrawApi.js:140-180（getAllWithdrawalTargets）。回包口径：
 * 新 core 下本模块各读取函数均解包 Result.data，聚合器相应合并 data 负载
 * 返回 {items,total,page,pageSize,hasNext}，不再拼接旧完整 Result 外壳。
 * @backend-debt(BD-679) 缺乏全量候选返回端点，前端串行翻页并严格校验页推进完整性。
 */
export function getAllWithdrawalTargets(period: PerfV2Period): Promise<WithdrawalTargetsData> {
  let allItems: WithdrawalTargetsData['items'] = []
  function fetchPage(page: number): Promise<WithdrawalTargetsData> {
    return getWithdrawalTargets(period, { page: page, pageSize: 50 }).then((data) => {
      assertWithdrawalTargetsPage(data, page)
      const items = data.items
      const total = data.total as number
      const hasNext = data.hasNext as boolean
      allItems = allItems.concat(items)
      if (allItems.length > total) {
        throw invalidWithdrawalTargetsPageError()
      }
      if (hasNext) {
        if (allItems.length >= total) {
          throw invalidWithdrawalTargetsPageError()
        }
        return fetchPage(page + 1)
      }
      if (allItems.length !== total) {
        throw invalidWithdrawalTargetsPageError()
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
 * 预览一次版本化人事互评撤回（A 类预览：body 恰为 {commandDraft}，绝不发送
 * Idempotency-Key；服务端仅写入预览授权安全事实）
 * 路径：POST /performance/appraisal/v2/mutual/withdraw/preview
 * 后端定位：PerformanceV2MutualWithdrawController.java:88-99；PerformanceV2PreviewWriteEntry.java:23-67
 * 依据：旧 mutualWithdrawApi.js:199-207（previewMutualWithdraw）
 * @backend-debt(BD-006) 预览以原始 byte[] 接收 { commandDraft } 包装体并禁带 Idempotency-Key。
 * @backend-debt(BD-679) 互评撤回预览落库 perf_v2_preview_authority 凭据，与部门更正预览并存两套独立 PreviewWriteEntry。
 */
export function previewMutualWithdraw(
  commandDraftOrBody: WithdrawCommandDraft | PreviewBody<WithdrawCommandDraft>
): Promise<WithdrawPreviewData> {
  return http.post<WithdrawPreviewData>(
    V2_BASE_PATH + '/mutual/withdraw/preview',
    wrapPreviewBody(commandDraftOrBody),
    V2_REQUEST_OPTIONS
  )
}

/**
 * 执行一次版本化人事互评撤回（expectedVersion = 预览 sourceVersions.batchVersion，
 * previewAuthority.ref，全新 Idempotency-Key）
 * 路径：POST /performance/appraisal/v2/mutual/withdraw
 * 后端定位：PerformanceV2MutualWithdrawController.java:101-114
 * 依据：旧 mutualWithdrawApi.js:217-227（executeMutualWithdraw）
 * @backend-debt(BD-670) 原始字节流幂等写入口，HTTP 200 返回业务拒绝 reasonCode。
 * @backend-debt(BD-679) 执行命令强依赖两阶段预览签发的 previewAuthority.ref 与预览派生的 batchVersion。
 * @security-debt(SEC-671) 撤回理由留痕展示于审计与历史界面，渲染侧须防脚本注入。
 */
export function executeMutualWithdraw(
  body: WithdrawExecuteBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/mutual/withdraw',
    body,
    idempotentOptions(key)
  )
}
