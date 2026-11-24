/**
 * 绩效 V2 部门正式结果与更正接口（任务卡 T-0039，页面 /performance/department/official）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/officialResultApi.js（backend#62 冻结面）；
 * URL/方法/参数/字段名零改动。列出正式集合时必须省略 orgId；正数 orgId 仅作
 * 单目标选择器，绝不发送 orgId=0 或负值（后端该分支非合法全集请求）。
 * 更正预览为 A 类：仅 JSON commandDraft、绝不携带 Idempotency-Key；执行命令
 * expectedVersion = 预览 deptPeriodVersion、路径 resultVersionId = 正式列表
 * deptResultVersion、previewAuthority.ref，配全新幂等键。执行人身份完全由
 * 服务端解析；本模块绝不发送 evaluatorId、staffId、enterpriseId、客户端推导
 * 系数/连胜/均值/受影响员工清单或哈希。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import {
  V2_REQUEST_OPTIONS,
  idempotentOptions,
  isNonNegativeInteger,
  isPositiveInteger,
  localGuardError,
  resolveOrgId,
  wrapPreviewBody
} from './internal'
import type { PerfV2CommandData, PerfV2Period } from './types'
import type {
  CorrectionCommandDraft,
  CorrectionExecuteBody,
  CorrectionPreviewData,
  OfficialDraftReferenceData,
  OfficialResultsData,
  PreviewBody
} from './deptResultTypes'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** GET /departments/final-results 可选过滤：orgId/status/分页 */
export interface OfficialResultsQuery {
  orgId?: number
  status?: string
  page?: number
  pageSize?: number
}

interface OfficialResultsRequestParams {
  periodType?: string
  periodKey?: string
  orgId?: number
  status?: string
  page?: number
  pageSize?: number
}

/** orgId 非法选择器错误（旧 officialResultApi.js:41-46 refuseNonPositiveOrgIdError） */
function refuseNonPositiveOrgIdError() {
  return localGuardError(
    '',
    '正式结果列表的 orgId 只能是正整数单目标选择器；全集必须省略 orgId，不得发送 orgId=0 或负值',
    'PERF_PERIOD_SELECTOR_INVALID'
  )
}

/** 分页响应无效错误（旧 officialResultApi.js:48-53 invalidOfficialResultsPageError） */
function invalidOfficialResultsPageError() {
  return localGuardError(
    '',
    '正式部门结果分页响应无效，无法组装完整官方列表',
    'PERF_INTERNAL_ERROR'
  )
}

/** 聚合前逐页校验（旧 officialResultApi.js:109-128 assertOfficialResultsPage） */
function assertOfficialResultsPage(
  data: OfficialResultsData | null | undefined,
  requestedPage: number
): void {
  if (!data || typeof data !== 'object') {
    throw invalidOfficialResultsPageError()
  }
  if (!Array.isArray(data.items)) {
    throw invalidOfficialResultsPageError()
  }
  if (!isNonNegativeInteger(data.total)) {
    throw invalidOfficialResultsPageError()
  }
  if (!isPositiveInteger(data.page) || data.page !== requestedPage) {
    throw invalidOfficialResultsPageError()
  }
  if (typeof data.hasNext !== 'boolean') {
    throw invalidOfficialResultsPageError()
  }
  if (data.hasNext && data.items.length === 0) {
    throw invalidOfficialResultsPageError()
  }
}

/**
 * 列出显式周期全部生效（EFFECTIVE）正式部门结果
 * 路径：GET /performance/appraisal/v2/departments/final-results
 * 后端定位：PerformanceV2DepartmentCorrectionController.java:78-98
 * 依据：旧 officialResultApi.js:76-107（getOfficialResults）——列正式集合必须
 * 省略 orgId；orgId=0 或负值在发请求前即拒绝；页面据保留 Result 分类拒绝读取
 * 并记录 reason code
 * @backend-debt(BD-005) 采用 { items, total, page, pageSize, hasNext } 私有分页结构。
 * @backend-debt(BD-678) 正式结果列表依赖省略 orgId 表示全集（orgId<=0 为非法），客户端需前置拦截并通过 getAllOfficialResults 串行聚合全页。
 */
export function getOfficialResults(
  period: PerfV2Period,
  options?: OfficialResultsQuery | number
): Promise<OfficialResultsData> {
  const params: OfficialResultsRequestParams = {
    periodType: period && period.periodType,
    periodKey: period && period.periodKey
  }
  const orgId = resolveOrgId(options)
  if (options && typeof options === 'object') {
    if (options.status != null) {
      params.status = options.status
    }
    if (options.page != null) {
      params.page = options.page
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
  return http.get<OfficialResultsData>(
    V2_BASE_PATH + '/departments/final-results',
    params,
    V2_REQUEST_OPTIONS
  )
}

/**
 * 跨页取回显式周期全部生效正式结果。恒省略 orgId；畸形或不前进的页 fail closed。
 * 路径：GET /performance/appraisal/v2/departments/final-results
 * 后端定位：PerformanceV2DepartmentCorrectionController.java:78-98
 * 依据：旧 officialResultApi.js:137-177（getAllOfficialResults）。回包口径：
 * 新 core 下本模块各读取函数均解包 Result.data，聚合器相应合并 data 负载
 * 返回 {items,total,page,pageSize,hasNext}，不再拼接旧完整 Result 外壳。
 * @backend-debt(BD-678) 正式结果列表无全量读取端点，客户端串行翻页并严格断言页连续性。
 */
export function getAllOfficialResults(period: PerfV2Period): Promise<OfficialResultsData> {
  let allItems: OfficialResultsData['items'] = []
  function fetchPage(page: number): Promise<OfficialResultsData> {
    return getOfficialResults(period, { page: page, pageSize: 50 }).then((data) => {
      assertOfficialResultsPage(data, page)
      const items = data.items
      const total = data.total as number
      const hasNext = data.hasNext as boolean
      allItems = allItems.concat(items)
      if (allItems.length > total) {
        throw invalidOfficialResultsPageError()
      }
      if (hasNext) {
        if (allItems.length >= total) {
          throw invalidOfficialResultsPageError()
        }
        return fetchPage(page + 1)
      }
      if (allItems.length !== total) {
        throw invalidOfficialResultsPageError()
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
 * 打开正式列表条目后的只读草稿 GET：仅作服务端 gradeOptions 参考，绝不保存
 * 或提交首轮草稿
 * 路径：GET /performance/appraisal/v2/departments/{orgId}/final-result/draft
 * 后端定位：PerformanceV2FinalRatingController.java:90-105
 * 依据：旧 officialResultApi.js:187-200（getOfficialDraftReference）
 * @backend-debt(BD-678) 正式结果更正页缺乏独立等级字典端点，只能借道读取最终评定草稿端点提取 gradeOptions。
 */
export function getOfficialDraftReference(
  orgId: number | string,
  period: PerfV2Period
): Promise<OfficialDraftReferenceData> {
  return http.get<OfficialDraftReferenceData>(
    V2_BASE_PATH + '/departments/' + orgId + '/final-result/draft',
    {
      periodType: period && period.periodType,
      periodKey: period && period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 预览一次版本化正式结果更正（A 类预览：body 恰为 {commandDraft}，绝不发送
 * Idempotency-Key；服务端仅写入预览授权安全事实）
 * 路径：POST /performance/appraisal/v2/departments/{orgId}/final-results/{resultVersionId}/correction/preview
 * 后端定位：PerformanceV2DepartmentCorrectionController.java:111-129；PerformanceV2FinalEvaluatorPreviewWriteEntry.java:23-67
 * 依据：旧 officialResultApi.js:220-228（previewCorrection）
 * @backend-debt(BD-006) 预览以原始 byte[] 接收 { commandDraft } 包装体并禁用 Idempotency-Key。
 * @backend-debt(BD-679) 更正预览端点有写库副作用（落盘 perf_v2_preview_authority 凭据）且与 HR 预览拆分为双轨 PreviewWriteEntry。
 */
export function previewCorrection(
  orgId: number | string,
  resultVersionId: number | string,
  commandDraftOrBody: CorrectionCommandDraft | PreviewBody<CorrectionCommandDraft>
): Promise<CorrectionPreviewData> {
  return http.post<CorrectionPreviewData>(
    V2_BASE_PATH +
      '/departments/' +
      orgId +
      '/final-results/' +
      resultVersionId +
      '/correction/preview',
    wrapPreviewBody(commandDraftOrBody),
    V2_REQUEST_OPTIONS
  )
}

/**
 * 执行一次版本化正式结果更正（expectedVersion = 预览 deptPeriodVersion，
 * previewAuthority = {ref}，全新 Idempotency-Key）
 * 路径：POST /performance/appraisal/v2/departments/{orgId}/final-results/{resultVersionId}/correction
 * 后端定位：PerformanceV2DepartmentCorrectionController.java:131-149
 * 依据：旧 officialResultApi.js:240-250（executeCorrection）
 * @backend-debt(BD-670) 原始字节流幂等写入口，HTTP 200 承载业务拒绝码。
 * @backend-debt(BD-679) 更正执行强绑定两阶段预览签发的 previewAuthority.ref 与预览派生的 deptPeriodVersion。
 * @security-debt(SEC-671) 更正评语与更正原因跨角色记录于历史版本，渲染侧仅允许纯文本输出。
 */
export function executeCorrection(
  orgId: number | string,
  resultVersionId: number | string,
  body: CorrectionExecuteBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/departments/' + orgId + '/final-results/' + resultVersionId + '/correction',
    body,
    idempotentOptions(key)
  )
}
