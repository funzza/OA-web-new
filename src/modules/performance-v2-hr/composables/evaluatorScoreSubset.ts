/**
 * 考核表快照渲染子集（T-0040 本地移植）
 *
 * 旧 `summary/summaryModel.js:22-27,346` 复用兄弟模块
 * `../evaluatorScore/evaluatorScoreModel.js` 的五个纯函数：
 * parseSnapshotDocument(:625) / prepareRuntimeDocument(:736) /
 * mergeSelfReference(:805) / buildFormData(:769) / formStateLabel(:1023)。
 * 兄弟模块归 T-0039，本卡严禁 import，故在此本地移植保持行为一致
 * （**共享层候选**：与 T-0039 汇合时建议上提 performance-shared，已上报主控）。
 * 文档递归工具改自旧 vformDocumentAdapter，本仓已由
 * `@/flow/dynamic-form` 承接（normalizeVFormDocument / omitUnboundRuntimeInputs /
 * isCompleteDocument），此处只读复用、不重复实现。
 */
import type { VFormDocument } from '@/flow/dynamic-form'
import {
  KPI_ADJUSTMENT_SCHEMA,
  displayOrDash as sharedDisplayOrDash,
  parseSnapshotDocument as sharedParseSnapshotDocument,
  prepareSnapshotRuntimeDocument
} from '@/modules/performance-shared'

export { KPI_ADJUSTMENT_SCHEMA }

const EVALUATOR_SCORE_KEY = /^evaluator_kpi_\d+_score$/
const EVALUATOR_REMARK_KEY = /^evaluator_kpi_\d+_remark$/

const EVALUATOR_FIXED_EDITABLE: Record<string, boolean> = {
  evaluator_bonus_score: true,
  evaluator_bonus_reason: true,
  evaluator_deduction_score: true,
  evaluator_deduction_reason: true
}

/** 服务端评分四项（KPI 分/加分/减分/总分） */
export interface SummaryScoreFact {
  kpiScore?: number | string | null
  bonus?: number | string | null
  deduction?: number | string | null
  totalScore?: number | string | null
}

/** 考核人草稿输入（buildFormData 入参形状） */
export interface EvaluatorDraftInput {
  kpiItems?: Array<{ key: string; score?: number | string | null; remark?: string | null }>
  bonus?: number | string | null
  bonusReason?: string | null
  deduction?: number | string | null
  deductionReason?: string | null
  computedScore?: SummaryScoreFact | null
}

/** 员工自评内容（mergeSelfReference 入参形状） */
export interface SelfContentInput {
  kpiItems?: Array<{ key: string; score?: number | string | null; completion?: string | null }>
  bonus?: number | string | null
  bonusReason?: string | null
  deduction?: number | string | null
  deductionReason?: string | null
  remark?: string | null
}

/** True 当 options.name 是考核人拥有的可编辑绑定（旧 :643-647） */
export function isEvaluatorEditableBinding(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  return (
    EVALUATOR_SCORE_KEY.test(name) ||
    EVALUATOR_REMARK_KEY.test(name) ||
    EVALUATOR_FIXED_EDITABLE[name] === true
  )
}

/** 配对备注绑定：evaluator_kpi_<k>_score → evaluator_kpi_<k>_remark（旧 :697-700） */
export function remarkKeyOf(scoreKey: unknown): string | null {
  if (!scoreKey || typeof scoreKey !== 'string' || !EVALUATOR_SCORE_KEY.test(scoreKey)) return null
  return scoreKey.replace(/_score$/, '_remark')
}

/**
 * 解析不可变模板快照文档（委托共享 snapshotDocument）：非完整 KPI_ADJUSTMENT_V1 返回 null。
 */
export function parseSnapshotDocument(raw: unknown): VFormDocument | null {
  return sharedParseSnapshotDocument(raw, KPI_ADJUSTMENT_SCHEMA) as VFormDocument | null
}

/**
 * 克隆快照并禁用全部业务输入；权威快照对象绝不被修改。
 */
export function prepareRuntimeDocument(
  documentJson: VFormDocument,
  readOnly: boolean
): VFormDocument {
  return prepareSnapshotRuntimeDocument(documentJson, isEvaluatorEditableBinding, readOnly)
}

/** 运行时只读表单数据映射（键值均为文本或数值展示值） */
export type EvaluatorRuntimeFormData = Record<string, string | number>

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function integerOrEmpty(value: unknown): number | '' {
  return isFiniteNumber(value) ? value : ''
}

function textOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

function displayOrDash(value: unknown): string | number {
  const rendered = sharedDisplayOrDash(value, '—')
  return typeof rendered === 'boolean' ? String(rendered) : rendered
}

/**
 * 考核人运行时表单数据（旧 :769-795）：自评绑定留空，三行总分常驻（缺失服务端
 * 总分显示「—」）；总分为纯展示，保存体从不读取这些键（本页只读展示）。
 */
export function buildFormData(currentDraft: EvaluatorDraftInput | null): EvaluatorRuntimeFormData {
  const data: EvaluatorRuntimeFormData = {}
  if (currentDraft && Array.isArray(currentDraft.kpiItems)) {
    currentDraft.kpiItems.forEach((item) => {
      if (!item || !item.key) return
      data[item.key] = integerOrEmpty(item.score)
      const remarkKey = remarkKeyOf(item.key)
      if (remarkKey) data[remarkKey] = textOrEmpty(item.remark)
    })
    data.evaluator_bonus_score = integerOrEmpty(currentDraft.bonus)
    data.evaluator_bonus_reason = textOrEmpty(currentDraft.bonusReason)
    data.evaluator_deduction_score = integerOrEmpty(currentDraft.deduction)
    data.evaluator_deduction_reason = textOrEmpty(currentDraft.deductionReason)
  }
  const bonus = currentDraft?.computedScore?.bonus
  const deduction = currentDraft?.computedScore?.deduction
  data.evaluator_kpi_score_total = displayOrDash(currentDraft?.computedScore?.kpiScore)
  data.evaluator_adjustment_score_total =
    isFiniteNumber(bonus) && isFiniteNumber(deduction) ? bonus - deduction : '—'
  data.evaluator_total_score = displayOrDash(currentDraft?.computedScore?.totalScore)
  return data
}

/**
 * 员工自评内容合并为只读参照（旧 :805-828）：自评绑定 + 服务端参照总分；
 * 缺失事实不写入键，绝不以本地推算覆盖。
 */
export function mergeSelfReference(
  formData: EvaluatorRuntimeFormData | null,
  selfContent: SelfContentInput | null,
  selfReferenceScore: SummaryScoreFact | null
): EvaluatorRuntimeFormData {
  const data: EvaluatorRuntimeFormData = { ...(formData || {}) }
  if (selfContent && Array.isArray(selfContent.kpiItems)) {
    selfContent.kpiItems.forEach((item) => {
      if (!item || !item.key) return
      data[item.key] = integerOrEmpty(item.score)
      const completionKey = item.key.replace(/_score$/, '_completion')
      if (completionKey !== item.key) data[completionKey] = textOrEmpty(item.completion)
    })
    data.self_bonus_score = integerOrEmpty(selfContent.bonus)
    data.self_bonus_reason = textOrEmpty(selfContent.bonusReason)
    data.self_deduction_score = integerOrEmpty(selfContent.deduction)
    data.self_deduction_reason = textOrEmpty(selfContent.deductionReason)
  }
  if (selfReferenceScore && typeof selfReferenceScore === 'object') {
    if (isFiniteNumber(selfReferenceScore.kpiScore)) {
      data.self_kpi_score_total = selfReferenceScore.kpiScore
    }
    if (isFiniteNumber(selfReferenceScore.totalScore)) {
      data.self_total_score = selfReferenceScore.totalScore
    }
    if (isFiniteNumber(selfReferenceScore.bonus) && isFiniteNumber(selfReferenceScore.deduction)) {
      data.self_adjustment_score_total = selfReferenceScore.bonus - selfReferenceScore.deduction
    }
  }
  return data
}

/** 考核表状态标签（旧 :1023-1033，未知态 fail closed） */
export function formStateLabel(state: unknown): string {
  const labels: Record<string, string> = {
    NOT_STARTED: '未开始',
    DRAFT: '草稿',
    SUBMITTED: '已提交',
    WAITING_EVALUATORS: '等待考核人评分',
    REJECTED: '已驳回',
    COMPLETED: '已完成'
  }
  return labels[state as string] || '状态暂无法确认'
}
