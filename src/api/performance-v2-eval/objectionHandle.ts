/**
 * 绩效 V2 考核人异议处理接口（任务卡 T-0039，页面 /performance/employee/objections）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/objectionHandleApi.js；URL/方法/参数/字段名零改动。
 * 本模块绝不调用结果查询类读取，也绝不在 body 中发送组织/身份选择器；
 * 写路径唯一的身份是冻结的 evaluatorId 路径段，且必须等于登录考核人。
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
  HandleObjectionData,
  HandlingItemsData,
  LateNoteData,
  ObjectionCorrection,
  PerfV2Period
} from './types'

const V2_BASE_PATH = '/performance/appraisal/v2'

/** 本地前置校验失败错误（旧 objectionHandleApi.js:42-48 invalidHandleError） */
function invalidHandleError(message: string, reasonCode: string) {
  return localGuardError('ObjectionHandleError', message, reasonCode)
}

/** 显式周期守卫（旧 objectionHandleApi.js:50-55 requirePeriod） */
function requirePeriod(period: PerfV2Period | null | undefined): void {
  if (
    !period ||
    typeof period.periodType !== 'string' ||
    !period.periodType ||
    typeof period.periodKey !== 'string' ||
    !period.periodKey
  ) {
    throw invalidHandleError(
      '异议处理需要显式考核周期 (periodType, periodKey)',
      'PERF_PERIOD_REQUIRED'
    )
  }
}

/** 更正评分形状守卫与规范化（旧 objectionHandleApi.js:57-100 requireCorrectionShape） */
function requireCorrectionShape(correction: ObjectionCorrection | null): ObjectionCorrection {
  if (!correction || typeof correction !== 'object' || Array.isArray(correction)) {
    throw invalidHandleError(
      '更正评分必须提供更正内容 (kpiItems/bonus/deduction/remark)',
      'PERF_CORRECTION_FIELD_FORBIDDEN'
    )
  }
  const kpiItems = correction.kpiItems
  if (!Array.isArray(kpiItems) || kpiItems.length === 0) {
    throw invalidHandleError(
      '更正内容必须包含本人 KPI 评分列表，且需完整覆盖考核表冻结的 KPI 键',
      'PERF_CORRECTION_FIELD_FORBIDDEN'
    )
  }
  const normalized = kpiItems.map((kpiItem) => {
    if (!kpiItem || typeof kpiItem !== 'object' || Array.isArray(kpiItem)) {
      throw invalidHandleError('更正的 KPI 评分格式无效', 'PERF_CORRECTION_FIELD_FORBIDDEN')
    }
    if (typeof kpiItem.key !== 'string' || !kpiItem.key.trim()) {
      throw invalidHandleError('更正的 KPI 评分必须填写 KPI 键', 'PERF_CORRECTION_FIELD_FORBIDDEN')
    }
    if (!isPositiveInteger(kpiItem.score) && kpiItem.score !== 0) {
      throw invalidHandleError('更正的 KPI 得分必须为非负整数', 'PERF_KPI_SCORE_INVALID')
    }
    return { key: kpiItem.key.trim(), score: kpiItem.score }
  })
  if (!isPositiveInteger(correction.bonus) && correction.bonus !== 0) {
    throw invalidHandleError('更正的加分必须为 0~20 的整数', 'PERF_BONUS_INVALID')
  }
  if (correction.bonus < 0 || correction.bonus > 20) {
    throw invalidHandleError('更正的加分必须为 0~20 的整数', 'PERF_BONUS_INVALID')
  }
  if (!isPositiveInteger(correction.deduction) && correction.deduction !== 0) {
    throw invalidHandleError('更正的减分必须为非负整数', 'PERF_DEDUCTION_INVALID')
  }
  return {
    kpiItems: normalized,
    bonus: correction.bonus,
    deduction: correction.deduction,
    remark:
      typeof correction.remark === 'string' && correction.remark.trim()
        ? correction.remark.trim()
        : null
  }
}

/** 异议处理列表查询过滤参数 */
export interface HandlingItemsQuery {
  status?: string
  page?: number
  pageSize?: number
}

interface HandlingItemsRequestParams {
  periodType: string
  periodKey: string
  status?: string
  page?: number
  pageSize?: number
}

interface HandleObjectionItemBody {
  period: PerfV2Period
  action: 'MAINTAIN' | 'CORRECT'
  resolutionNote: string
  expectedVersion: number
  correction?: ObjectionCorrection | null
}

/**
 * 读取登录考核人自己在显式周期的异议处理项（后端#81 考核人投影；每行携带
 * itemVersion——条目命令唯一 expectedVersion 来源，异议主记录 version 不在此
 * 面出现也绝不被消费。发现周期 canProcess 绝不是存在处理项的证明）
 * 路径：GET /performance/appraisal/v2/objections
 * 后端定位：PerformanceV2ObjectionController.java:101-119；PerformanceV2ObjectionService.java:183-195；PerformanceV2ObjectionReadProjection.java:71-145
 * 依据：旧 objectionHandleApi.js:118-141（getMyHandlingItems）——页面据保留
 * Result 分类 PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED（拒绝面板）
 * @backend-debt(BD-005) 后端 PerformanceV2ObjectionReadProjection.java:133-145 将全量行查入内存后手工 subList 切片假分页，且返回 { items, page, pageSize, total, hasNext } 私有分页结构。
 * @backend-debt(BD-007) 同一 GET /objections 按调用者业务角色返回 items / objections / objectionProgress 三态异构顶层键。
 * @backend-debt(BD-674) GET /objections 单端点承载员工、考核人、HR 三种不对称投影（LI-175：非考评人角色仅返 objectionProgress 无 items），并混用主记录 version 与条目 itemVersion 两套版本链。
 * @security-debt(SEC-670) 异议读取端点角色投影结构不对称（LI-175），前端须在缺少 items 分支时诚实降级展示横幅而非抛错。
 */
export function getMyHandlingItems(
  period: PerfV2Period,
  params?: HandlingItemsQuery
): Promise<HandlingItemsData> {
  requirePeriod(period)
  const query: HandlingItemsRequestParams = {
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
  return http.get<HandlingItemsData>(V2_BASE_PATH + '/objections', query, V2_REQUEST_OPTIONS)
}

/**
 * 以 MAINTAIN/CORRECT 了结登录考核人自己的异议条目。body 恰为
 * {period,action,resolutionNote,correction?,expectedVersion}；objectionId 与
 * expectedVersion 必须取自同一条 GET /objections 行（expectedVersion 是该行
 * itemVersion，绝不是异议主记录 version）；路径 evaluatorId 必须是登录考核人
 * 本人 staffId。MAINTAIN 绝不携带更正内容；CORRECT 必须携带且仅限本人
 * kpiItems/bonus/deduction/remark（服务端重算合计/等级/系数）。本命令无预览；
 * idempotencyKey 标识本次逻辑了结，未知传输结果重放时逐字复用。
 * 路径：POST /performance/appraisal/v2/objections/{objectionId}/items/{evaluatorId}
 * 后端定位：PerformanceV2ObjectionController.java:127-143；PerformanceV2ObjectionService.java:151-166
 * 依据：旧 objectionHandleApi.js:170-223（handleMyObjectionItem）
 * @backend-debt(BD-006) 写命令通过 @RequestBody byte[] 手工解析且将本人 evaluatorId 暴露于 URL 路径段。
 * @backend-debt(BD-670) 经统一幂等写入口执行，业务拒绝以 HTTP 200 Result(code=-1, data.reasonCode) 下发。
 * @backend-debt(BD-675) 异议处理将当前考核人 evaluatorId 置于路径段、CORRECT 嵌套非强类型 correction Map 且末项在同一 HTTP 事务内同步耦合终结重算。
 * @security-debt(SEC-671) 异议处理说明与更正备注跨角色流转至员工与 HR 视图，须按纯文本安全输出。
 */
export function handleMyObjectionItem(
  objectionId: number,
  evaluatorId: number,
  period: PerfV2Period,
  action: 'MAINTAIN' | 'CORRECT',
  resolutionNote: string,
  correction: ObjectionCorrection | null,
  expectedVersion: number,
  idempotencyKey?: string
): Promise<HandleObjectionData> {
  const normalizedNote = typeof resolutionNote === 'string' ? resolutionNote.trim() : ''
  if (!isPositiveInteger(objectionId)) {
    throw invalidHandleError('异议处理需要有效的异议编号', 'PERF_OBJECTION_NOT_ASSIGNED')
  }
  if (!isPositiveInteger(evaluatorId)) {
    throw invalidHandleError(
      '异议处理路径需要本人（登录考核人）的考核人编号，且仅处理指向本人的处理项',
      'PERF_OBJECTION_NOT_ASSIGNED'
    )
  }
  requirePeriod(period)
  if (action !== 'MAINTAIN' && action !== 'CORRECT') {
    throw invalidHandleError(
      '异议处理动作只允许维持原评分或更正本人评分',
      'PERF_CORRECTION_FIELD_FORBIDDEN'
    )
  }
  if (!normalizedNote) {
    throw invalidHandleError('处理说明必填，不能为空', 'PERF_RESOLUTION_NOTE_REQUIRED')
  }
  if (action === 'MAINTAIN' && correction != null) {
    throw invalidHandleError('维持原评分不携带任何更正内容', 'PERF_CORRECTION_FIELD_FORBIDDEN')
  }
  let normalizedCorrection: ObjectionCorrection | null = null
  if (action === 'CORRECT') {
    normalizedCorrection = requireCorrectionShape(correction)
  }
  if (!isPositiveInteger(expectedVersion)) {
    throw invalidHandleError(
      '异议处理需要该处理项的 itemVersion 作为 expectedVersion，不得借用异议主记录 version',
      'PERF_EXPECTED_VERSION_REQUIRED'
    )
  }
  const key = idempotencyKey || generateIdempotencyKey()
  const body: HandleObjectionItemBody = {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    action: action,
    resolutionNote: normalizedNote,
    expectedVersion: expectedVersion
  }
  if (action === 'CORRECT') {
    body.correction = normalizedCorrection
  }
  return http.post<HandleObjectionData>(
    V2_BASE_PATH + '/objections/' + objectionId + '/items/' + evaluatorId,
    body,
    idempotentOptions(key)
  )
}

/**
 * 对登录考核人自己已转为 OVERDUE_UNRESOLVED 的条目补录不可变说明。body 恰为
 * {period,itemId,resolutionNote,expectedVersion}；objectionId、itemId 与
 * expectedVersion 必须取自同一条 GET /objections 行（expectedVersion 是该行
 * itemVersion）。说明只追加——本路由绝不接受 action 或更正，也不改变任何
 * 评分、锁定或确认状态；idempotencyKey 标识本次逻辑补录，未知传输结果重放
 * 时逐字复用。
 * 路径：POST /performance/appraisal/v2/objections/{objectionId}/late-resolution-note
 * 后端定位：PerformanceV2ObjectionController.java:150-165；PerformanceV2ObjectionService.java:169-180
 * 依据：旧 objectionHandleApi.js:247-283（appendMyLateResolutionNote）
 * @backend-debt(BD-670) 原始字节流幂等写入口，HTTP 200 承载业务拒绝码。
 * @backend-debt(BD-675) 同域两条条目写命令路由定位风格割裂（处理项用路径 evaluatorId，补录说明改用请求体 itemId）。
 * @security-debt(SEC-671) 线下补录说明跨角色回显，消费侧仅作纯文本插值展示。
 */
export function appendMyLateResolutionNote(
  objectionId: number,
  period: PerfV2Period,
  itemId: number,
  resolutionNote: string,
  expectedVersion: number,
  idempotencyKey?: string
): Promise<LateNoteData> {
  const normalizedNote = typeof resolutionNote === 'string' ? resolutionNote.trim() : ''
  if (!isPositiveInteger(objectionId)) {
    throw invalidHandleError('补录说明需要有效的异议编号', 'PERF_OBJECTION_NOT_ASSIGNED')
  }
  requirePeriod(period)
  if (!isPositiveInteger(itemId)) {
    throw invalidHandleError('补录说明需要该处理项的 itemId', 'PERF_OBJECTION_NOT_ASSIGNED')
  }
  if (!normalizedNote) {
    throw invalidHandleError('线下处理说明必填，不能为空', 'PERF_RESOLUTION_NOTE_REQUIRED')
  }
  if (!isPositiveInteger(expectedVersion)) {
    throw invalidHandleError(
      '补录说明需要该处理项的 itemVersion 作为 expectedVersion，不得借用异议主记录 version',
      'PERF_EXPECTED_VERSION_REQUIRED'
    )
  }
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<LateNoteData>(
    V2_BASE_PATH + '/objections/' + objectionId + '/late-resolution-note',
    {
      period: {
        periodType: period.periodType,
        periodKey: period.periodKey
      },
      itemId: itemId,
      resolutionNote: normalizedNote,
      expectedVersion: expectedVersion
    },
    idempotentOptions(key)
  )
}
