/**
 * 绩效 V2 部门互评模型纯函数（任务卡 T-0039）
 *
 * 移植自旧 src/views/performance/v2/mutualEvaluation/mutualEvaluationModel.js
 * （只读参照，358 行，行为零改动）。
 *
 * 构建冻结的 GET /mutual/evaluations 解析、PUT /mutual/evaluations/{evaluatedOrgId}
 * 保存体与 POST /mutual/submissions 报送体，校验自有卡片草稿与自有批次报送
 * 完整性，并从服务端权威投影判定只读与操作门状态。
 *
 * 版本来源（后端 §5.4，不可变量）：
 * - cardVersion（自有互评卡片行 row_version）是 PUT expectedVersion 唯一来源。
 * - batchVersion（自有互评批次 row_version）是 POST 提交 expectedVersion 唯一来源。
 *
 * 客户端绝不发明或提交计算值、均值、完成度或影响集；服务端
 * gradeOptions[].coefficient（string）与 departmentCompletionState 原样展示。
 */

import type { MutualCardSaveBody, MutualSubmitBody } from '@/api/performance-v2-eval'
import type { PeriodIdentity } from '@/modules/performance-shared'
import type { PerfTagType } from './evaluatorScoreModel'
import type {
  MutualBatchView,
  MutualCardEdit,
  MutualCardEditMap,
  MutualCardView
} from '../types/mutualEvaluation'

/** 批次状态（服务端投影取值，不本地派生） */
export const BATCH_STATES = {
  NOT_STARTED: 'NOT_STARTED',
  SUBMITTED: 'SUBMITTED',
  OVERDUE_NOT_SUBMITTED: 'OVERDUE_NOT_SUBMITTED'
} as const

/** 卡片状态（服务端投影取值） */
export const CARD_STATES = {
  NOT_STARTED: 'NOT_STARTED',
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED'
} as const

/** 阶段状态：仅 MUTUAL_OPEN 可写（旧模型 STAGE_STATES，页面经门函数消费） */
export const STAGE_STATES = {
  MUTUAL_OPEN: 'MUTUAL_OPEN'
} as const

/** 部门完成度（服务端投影取值，原样展示） */
export const COMPLETION_STATES = {
  NONE_SUBMITTED: 'NONE_SUBMITTED',
  AT_LEAST_ONE_SUBMITTED: 'AT_LEAST_ONE_SUBMITTED',
  ALL_SUBMITTED: 'ALL_SUBMITTED'
} as const

/** 提交体严禁携带的前端推导字段清单（旧模型 DERIVED_FIELDS，模型自测面） */
const DERIVED_FIELDS: Record<string, boolean> = {
  coefficient: true,
  category: true,
  itemVersion: true,
  batchVersion: true,
  cardVersion: true,
  evaluatorId: true,
  evaluatingOrgId: true,
  enterpriseId: true,
  staffId: true,
  state: true,
  submittedAt: true,
  version: true,
  missingCardCount: true
}

/** 周期身份宽松口径（selectedPeriod 双键可为 null，由门函数先行判定） */
export interface PeriodIdentityLike {
  periodType?: string | null
  periodKey?: string | null
}

/** 互评响应结构校验失败（旧 invalidMutualResponse 工厂语义，code 为字符串） */
export class MutualEvaluationResponseError extends Error {
  code: string
  constructor(message: string) {
    super(message)
    this.name = 'MutualEvaluationResponseError'
    this.code = 'PERF_INTERNAL_ERROR'
  }
}

/** 周期身份判定（宽松入参口径，旧模型 isPeriodIdentity） */
function isPeriodIdentityValue(value: unknown): value is PeriodIdentity {
  const record = value as { periodType?: unknown; periodKey?: unknown } | null
  return Boolean(
    record &&
    typeof record === 'object' &&
    typeof record.periodType === 'string' &&
    record.periodType &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

/**
 * 解析 GET /mutual/evaluations 权威投影（旧 parseMutualEvaluationsEnvelope）。
 * 入参口径适配：新 core http 成功路径解包 Result.data，本函数直接消费
 * `{ period, batches }` 载荷（等价旧 httpAdapter 的 envelope.data；失败
 * Result 走 reject 分支，不会进入本函数）。结构不符抛
 * MutualEvaluationResponseError，由页面 loadEvaluations catch 展示。
 */
export function parseMutualEvaluationsData(envelope: unknown): MutualEvaluationsParsedLike {
  const data = envelope as { period?: unknown; batches?: unknown } | null | undefined
  if (!data || typeof data !== 'object') {
    throw new MutualEvaluationResponseError('互评任务响应无效，请稍后重试')
  }
  if (!Array.isArray(data.batches)) {
    throw new MutualEvaluationResponseError('互评批次列表无效，请稍后重试')
  }
  if (data.period != null && !isPeriodIdentityValue(data.period)) {
    throw new MutualEvaluationResponseError('互评响应周期标识无效')
  }

  const batches = (data.batches as unknown[]).map(function (batchRaw): MutualBatchView {
    const batch = batchRaw as Record<string, unknown> | null
    if (
      !batch ||
      typeof batch.batchId !== 'number' ||
      typeof batch.batchVersion !== 'number' ||
      typeof batch.batchState !== 'string' ||
      !Array.isArray(batch.cards)
    ) {
      throw new MutualEvaluationResponseError('互评批次数据无效，请稍后重试')
    }

    const cards = (batch.cards as unknown[]).map(function (cardRaw): MutualCardView {
      const card = cardRaw as Record<string, unknown> | null
      if (
        !card ||
        typeof card.evaluatedOrgId !== 'number' ||
        typeof card.itemId !== 'number' ||
        typeof card.cardVersion !== 'number' ||
        typeof card.state !== 'string' ||
        !Array.isArray(card.gradeOptions)
      ) {
        throw new MutualEvaluationResponseError('互评卡片数据无效，请稍后重试')
      }

      const gradeOptions = (card.gradeOptions as unknown[]).map(function (optRaw) {
        const opt = optRaw as Record<string, unknown> | null
        if (
          !opt ||
          typeof opt.code !== 'string' ||
          !opt.code ||
          typeof opt.name !== 'string' ||
          opt.coefficient == null
        ) {
          throw new MutualEvaluationResponseError('互评等级选项无效，请稍后重试')
        }
        return {
          code: opt.code,
          name: opt.name,
          coefficient: String(opt.coefficient),
          description: (opt.description as string) || ''
        }
      })

      const currentDraftRaw = card.currentDraft as Record<string, unknown> | null | undefined
      return {
        evaluatedOrgId: card.evaluatedOrgId,
        evaluatedOrgName: (card.evaluatedOrgName as string) || '部门 ' + card.evaluatedOrgId,
        itemId: card.itemId,
        cardVersion: card.cardVersion,
        itemVersion: card.itemVersion != null ? (card.itemVersion as number) : null,
        state: card.state,
        currentDraft:
          currentDraftRaw && typeof currentDraftRaw === 'object'
            ? {
                levelCode: (currentDraftRaw.levelCode as string) || '',
                comment: (currentDraftRaw.comment as string) || ''
              }
            : null,
        gradeOptions: gradeOptions
      }
    })

    return {
      evaluatingOrgId: batch.evaluatingOrgId as number,
      evaluatingOrgName: (batch.evaluatingOrgName as string) || '部门 ' + batch.evaluatingOrgId,
      batchId: batch.batchId,
      batchVersion: batch.batchVersion,
      batchState: batch.batchState,
      stageState: (batch.stageState as string) || '',
      departmentCompletionState:
        (batch.departmentCompletionState as string) || COMPLETION_STATES.NONE_SUBMITTED,
      cards: cards
    }
  })

  return {
    period: (data.period as PeriodIdentity) || null,
    batches: batches
  }
}

/** 解析结果类型（供 composable 消费） */
export interface MutualEvaluationsParsedLike {
  period: PeriodIdentity | null
  batches: MutualBatchView[]
}

/**
 * 构建冻结的 PUT /mutual/evaluations/{evaluatedOrgId} 保存体。
 * expectedVersion 是目标卡片的 cardVersion（唯一来源，禁止转数字/换源）。
 * 门逻辑（canSaveCardNow）保证 period 双键非空；保留旧 `period && period.x`
 * 短路形态，仅以类型断言满足接口类型（运行时行为与旧实现一致）。
 */
export function buildSaveCardBody(
  period: PeriodIdentityLike | null,
  cardVersion: number,
  levelCode: string | null,
  comment: string | null
): MutualCardSaveBody {
  const trimmedCode = levelCode != null ? String(levelCode).trim() : ''
  const trimmedComment = comment != null ? String(comment).trim() : ''
  return {
    period: {
      periodType: (period && period.periodType) as string,
      periodKey: (period && period.periodKey) as string
    },
    levelCode: trimmedCode,
    comment: trimmedComment,
    expectedVersion: cardVersion
  }
}

/**
 * 构建冻结的 POST /mutual/submissions 报送体。
 * expectedVersion 是批次的 batchVersion（唯一来源）；confirm 恒为 true。
 */
export function buildSubmitBatchBody(
  period: PeriodIdentityLike | null,
  batchId: number,
  batchVersion: number
): MutualSubmitBody {
  return {
    period: {
      periodType: (period && period.periodType) as string,
      periodKey: (period && period.periodKey) as string
    },
    batchId: batchId,
    expectedVersion: batchVersion,
    confirm: true
  }
}

/** 保存体是否携带禁止的前端推导字段（模型自测面，旧 :197-202） */
export function saveBodyHasDerivedField(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false
  return Object.keys(body).some(function (key) {
    return DERIVED_FIELDS[key] === true
  })
}

/** 报送体是否携带禁止的前端推导字段（模型自测面，旧 :205-210） */
export function submitBodyHasDerivedField(body: unknown): boolean {
  return saveBodyHasDerivedField(body)
}

/** 卡片输入完整性：levelCode 与 comment trim 后均非空（旧 :213-217） */
export function isCardInputComplete(levelCode: string | null, comment: string | null): boolean {
  const code = levelCode != null ? String(levelCode).trim() : ''
  const cmt = comment != null ? String(comment).trim() : ''
  return code.length > 0 && cmt.length > 0
}

/** 卡片草稿完整性：活跃编辑优先于 currentDraft（旧 :220-229） */
export function isCardDraftComplete(
  card: MutualCardView | null,
  activeEdits?: MutualCardEdit
): boolean {
  if (!card) return false
  if (activeEdits) {
    return isCardInputComplete(activeEdits.levelCode, activeEdits.comment)
  }
  if (card.currentDraft) {
    return isCardInputComplete(card.currentDraft.levelCode, card.currentDraft.comment)
  }
  return false
}

/** 批次报送完整性：每张卡都完整；无卡或空数组返回 false（旧 :232-240） */
export function isBatchComplete(
  batch: MutualBatchView | null,
  activeEditsMap?: MutualCardEditMap
): boolean {
  if (!batch || !Array.isArray(batch.cards) || batch.cards.length === 0) {
    return false
  }
  return batch.cards.every(function (card) {
    const edits = activeEditsMap && activeEditsMap[card.evaluatedOrgId]
    return isCardDraftComplete(card, edits)
  })
}

/** 批次已报送判定（旧 :243-245） */
export function isBatchSubmitted(batch: MutualBatchView | null): boolean {
  return Boolean(batch && batch.batchState === BATCH_STATES.SUBMITTED)
}

/**
 * 批次只读判定（旧 :251-262）：无 save 权限、已报送、逾期未报送或阶段非
 * MUTUAL_OPEN 即只读；已报送批次即使阶段仍开放也只读。旧签名的 period
 * 参数从未参与判定，移植后省略（调用面行为一致）。
 */
export function isBatchReadOnly(batch: MutualBatchView | null, canSave: boolean): boolean {
  if (!canSave) return true
  if (!batch) return true
  if (
    batch.batchState === BATCH_STATES.SUBMITTED ||
    batch.batchState === BATCH_STATES.OVERDUE_NOT_SUBMITTED
  ) {
    return true
  }
  if (batch.stageState && batch.stageState !== STAGE_STATES.MUTUAL_OPEN) {
    return true
  }
  return false
}

/** 单卡保存门（旧 :265-270） */
export function canSaveCardNow(
  batch: MutualBatchView | null,
  card: MutualCardView | null,
  canSave: boolean,
  period: PeriodIdentityLike | null,
  busy: boolean
): boolean {
  if (!canSave || busy) return false
  if (isBatchReadOnly(batch, canSave)) return false
  if (!period || !period.periodType || !period.periodKey) return false
  return Boolean(card)
}

/** 批次整体报送门（旧 :273-278） */
export function canSubmitBatchNow(
  batch: MutualBatchView | null,
  canSubmit: boolean,
  period: PeriodIdentityLike | null,
  dirty: boolean,
  busy: boolean,
  activeEditsMap?: MutualCardEditMap
): boolean {
  if (!canSubmit || dirty || busy) return false
  if (!period || !period.periodType || !period.periodKey) return false
  if (isBatchReadOnly(batch, true)) return false
  return isBatchComplete(batch, activeEditsMap)
}

/** 批次状态文案（旧 :280-287） */
export function batchStatusLabel(state: string): string {
  const labels: Record<string, string> = {
    NOT_STARTED: '未开始',
    SUBMITTED: '已报送',
    OVERDUE_NOT_SUBMITTED: '逾期未报送'
  }
  return labels[state] || state || '未知状态'
}

/** 批次状态标签类型（旧 :289-296） */
export function batchStatusTagType(state: string): PerfTagType {
  const types: Record<string, PerfTagType> = {
    NOT_STARTED: 'info',
    SUBMITTED: 'success',
    OVERDUE_NOT_SUBMITTED: 'danger'
  }
  return types[state] || 'info'
}

/** 卡片状态文案（旧 :298-305） */
export function cardStatusLabel(state: string): string {
  const labels: Record<string, string> = {
    NOT_STARTED: '未填写',
    DRAFT: '草稿',
    SUBMITTED: '已报送'
  }
  return labels[state] || state || '未填写'
}

/** 卡片状态标签类型（旧 :307-314） */
export function cardStatusTagType(state: string): PerfTagType {
  const types: Record<string, PerfTagType> = {
    NOT_STARTED: 'info',
    DRAFT: 'warning',
    SUBMITTED: 'success'
  }
  return types[state] || 'info'
}

/** 部门完成度文案（旧 :316-323） */
export function completionStatusLabel(state: string): string {
  const labels: Record<string, string> = {
    NONE_SUBMITTED: '待报送',
    AT_LEAST_ONE_SUBMITTED: '部分报送',
    ALL_SUBMITTED: '全部报送'
  }
  return labels[state] || state || '待报送'
}

/** 部门完成度标签类型（旧 :325-332） */
export function completionStatusTagType(state: string): PerfTagType {
  const types: Record<string, PerfTagType> = {
    NONE_SUBMITTED: 'info',
    AT_LEAST_ONE_SUBMITTED: 'warning',
    ALL_SUBMITTED: 'success'
  }
  return types[state] || 'info'
}

/* ------------------------------------------------------------ 底部文案链 */

/** 批次底部状态文案六分支（优先级与旧页面 :204-211 逐一对应） */
export type MutualBatchFooterKind =
  'submitted' | 'no-permission' | 'period-denied' | 'incomplete' | 'dirty' | 'ready'

/** 按序判定底部文案分支：已报送→无权限→周期不可报送→未完整→脏→可报送 */
export function resolveBatchFooterKind(input: {
  submitted: boolean
  canSubmit: boolean
  periodAllowsSubmit: boolean
  complete: boolean
  dirty: boolean
}): MutualBatchFooterKind {
  if (input.submitted) return 'submitted'
  if (!input.canSubmit) return 'no-permission'
  if (!input.periodAllowsSubmit) return 'period-denied'
  if (!input.complete) return 'incomplete'
  if (input.dirty) return 'dirty'
  return 'ready'
}

/** 各分支展示文案（旧页面逐字承接） */
export const MUTUAL_BATCH_FOOTER_TEXT: Record<MutualBatchFooterKind, string> = {
  submitted: '该批次互评已完成报送',
  'no-permission': '无报送权限',
  'period-denied': '当前周期不可报送',
  incomplete: '需完成所有互评部门的等级选择和评语填写后方可报送',
  dirty: '本批次存在未保存的修改，请先保存草稿',
  ready: '所有互评卡片已填写完成，可以整体报送'
}

/** 各分支文案配色（新实现走设计令牌类，见组件样式） */
export const MUTUAL_BATCH_FOOTER_CLASS: Record<MutualBatchFooterKind, string> = {
  submitted: 'text-success',
  'no-permission': 'text-muted',
  'period-denied': 'text-warning',
  incomplete: 'text-warning',
  dirty: 'text-warning',
  ready: 'text-info'
}

/**
 * 把新 core 请求路径下发的 rejection 归一化为旧语义的保留失败 Result
 * （适配范式与 selfFormModel.preservedResultOf 一致，复核采纳）。
 * 新 core（preserveResultError）业务失败 reject 为
 * BusinessError{code,message,raw=Result}，传输/HTTP 失败 reject 为
 * BusinessError{code:status??-1,raw=response.data??axios错误}
 * （src/core/http/instance.ts:206-211）——BusinessError.code 恒为数值，
 * 不能直接喂「按顶层数值 code 判已知」的旧谓词。故无条件解 raw：
 * - 业务失败：raw 是原始 Result → reasonCode 分类与 messageOf 与旧等价；
 * - 本地守卫错误：无 raw 原样透传（自带数值 code 与 .data）；
 * - 传输/HTTP 失败：raw 为 axios 错误等非 Result 对象 → 旧谓词判未知。
 * 鸭子判定，不在模块层 import @/core/http。
 */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && 'raw' in record) {
    return record.raw
  }
  return error
}

/**
 * 本页旧 isUnknownResultError 语义（resultReasons:196-198，经解 raw 适配）：
 * 凡解包后不是「顶层数值 code 的 Result 对象」的 rejection，业务结果未知
 * （传输层失败），必须冻结 {action, body, key} 并以同一 Idempotency-Key
 * 重放。逐分支与旧链路等价：业务失败 raw 为数值 code Result → false；
 * 本地守卫错误自带数值 code → false；传输/HTTP 失败 raw 为 axios 错误等
 * 非数值 code 对象 → true（旧路径 reject 的正是原始 axios 错误，同样判
 * 未知）。注意：新 core 的 BusinessError.code 恒为数值，严禁直接对本层
 * rejection 调 performance-shared 的 isUnknownResultError。
 */
export function isUnknownMutualResult(error: unknown): boolean {
  const result = preservedResultOf(error)
  return Boolean(
    !(
      result &&
      typeof result === 'object' &&
      typeof (result as { code?: unknown }).code === 'number'
    )
  )
}
