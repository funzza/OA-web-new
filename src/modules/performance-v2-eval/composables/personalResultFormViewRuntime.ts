/**
 * 评分详情只读渲染管线：快照解析 + 运行时文档 + 表单数据装配（T-0039）
 *
 * 本地移植（本页依赖、不得跨界引用 summary/evaluatorScore 页面，T-0040/
 * T-0037 各自移植自己的那份）：
 * - 旧 `evaluatorScoreModel.js` :86-94 常量、:625-640 parseSnapshotDocument、
 *   :643-647 isEvaluatorEditableBinding、:714-746 walkWidgets/-
 *   prepareRuntimeDocument、:748-795 buildFormData、:805-828 mergeSelfReference；
 * - 旧 `summaryModel.js` :489-527 的 4 个 formView 函数
 *   （formViewRuntimeDocument / formViewSelfFormData / formViewEvaluatorFormData
 *   / formViewEvaluatorTitle）。
 *
 * KPI_ADJUSTMENT_V1 结构校验（isCompleteDocument）与文档归一化
 * （normalizeVFormDocument / omitUnboundRuntimeInputs）复用 @/flow/dynamic-form
 * 既有交付，本文件不重复移植绑定白名单。
 */
import {
  isCompleteDocument,
  normalizeVFormDocument,
  omitUnboundRuntimeInputs,
  type VFormDocument,
  type VFormWidget
} from '@/flow/dynamic-form'
import type { PerfFormPrimitive, PerfFormValueMap } from '@/api/performance-v2-eval'
import type { MyResultFormView, FormViewEvaluator } from './personalResultFormView'

/** 冻结模板 schema 标记（旧 KPI_ADJUSTMENT_SCHEMA，evaluatorScoreModel.js:36） */
export const KPI_ADJUSTMENT_SCHEMA = 'KPI_ADJUSTMENT_V1'

const EVALUATOR_SCORE_KEY = /^evaluator_kpi_\d+_score$/
const EVALUATOR_REMARK_KEY = /^evaluator_kpi_\d+_remark$/

/** 考核人自有可编辑绑定（旧 EVALUATOR_FIXED_EDITABLE，:89-94） */
const EVALUATOR_FIXED_EDITABLE: Record<string, boolean> = {
  evaluator_bonus_score: true,
  evaluator_bonus_reason: true,
  evaluator_deduction_score: true,
  evaluator_deduction_reason: true
}

/** 考核人评分 KPI 绑定的成对备注键（旧 remarkKeyOf，:697-700） */
export function remarkKeyOf(scoreKey: string): string | null {
  if (!scoreKey || !EVALUATOR_SCORE_KEY.test(scoreKey)) return null
  return scoreKey.replace(/_score$/, '_remark')
}

/** True 当 options.name 是考核人自有可编辑绑定（旧 :643-647） */
export function isEvaluatorEditableBinding(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  return (
    EVALUATOR_SCORE_KEY.test(name) ||
    EVALUATOR_REMARK_KEY.test(name) ||
    EVALUATOR_FIXED_EDITABLE[name] === true
  )
}

/** 递归遍历业务 widget（旧 walkWidgets，:714-726） */
function walkWidgets(node: unknown, visit: (widget: VFormWidget) => void): void {
  if (!node) return
  if (Array.isArray(node)) {
    node.forEach((item) => walkWidgets(item, visit))
    return
  }
  if (typeof node !== 'object') return
  const record = node as VFormWidget
  if (record.type && record.options) visit(record)
  Object.keys(record).forEach((key) => {
    if (key === 'options') return
    walkWidgets(record[key as keyof VFormWidget], visit)
  })
}

/**
 * 克隆快照文档并禁用控件（旧 prepareRuntimeDocument，:736-746）：readOnly
 * 为 true 时全部业务输入 disabled；权威快照对象永不改动。
 */
export function prepareRuntimeDocument(documentJson: unknown, readOnly: boolean): VFormDocument {
  const clone = omitUnboundRuntimeInputs(normalizeVFormDocument(documentJson))
  walkWidgets(clone, (widget) => {
    const name = widget.options && widget.options.name
    if (!widget.options) widget.options = {}
    if (readOnly || !isEvaluatorEditableBinding(name)) {
      widget.options.disabled = true
    }
  })
  return clone
}

/**
 * 解析不可变快照文档（旧 parseSnapshotDocument，:625-640）：后端以字符串
 * 返回 JSON，已是对象的直接接受；不完整或非 KPI_ADJUSTMENT_V1 → null。
 * 客户端绝不把文档包进私有 envelope。
 */
export function parseSnapshotDocument(raw: unknown): VFormDocument | null {
  let documentJson: unknown = raw
  if (typeof raw === 'string') {
    try {
      documentJson = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isCompleteDocument(documentJson)) return null
  const formConfig = (documentJson as VFormDocument).formConfig as {
    performanceTemplateSchema?: unknown
  } | null
  if (!formConfig || formConfig.performanceTemplateSchema !== KPI_ADJUSTMENT_SCHEMA) {
    return null
  }
  return documentJson as VFormDocument
}

function integerOrEmpty(value: unknown): PerfFormPrimitive {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
    return value
  }
  return String(value)
}

function textOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

/** 服务端合计缺失（含 Jackson2Object 将 null 序列化出的 ""）时的中性占位（旧 displayOrDash，:757-759） */
function displayOrDash(value: unknown): PerfFormPrimitive {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
    return value
  }
  return String(value)
}

function toScoreNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value)
    if (Number.isFinite(num)) return num
  }
  return null
}

/**
 * 用考核人当前草稿与服务端合计填充运行时数据（旧 buildFormData，:769-795）：
 * 三条在文档合计行恒在（渲染器模型首帧即携带），合计仅展示、保存体绝不
 * 读取这些键。
 */
export function buildFormData(currentDraft: {
  kpiItems?: Array<{ key?: unknown; score?: unknown; remark?: unknown }> | null
  bonus?: unknown
  bonusReason?: unknown
  deduction?: unknown
  deductionReason?: unknown
  computedScore?: {
    kpiScore?: unknown
    bonus?: unknown
    deduction?: unknown
    totalScore?: unknown
  } | null
}): PerfFormValueMap {
  const data: PerfFormValueMap = {}
  if (currentDraft && Array.isArray(currentDraft.kpiItems)) {
    currentDraft.kpiItems.forEach((item) => {
      if (!item || !item.key) return
      data[item.key as string] = integerOrEmpty(item.score)
      const remarkKey = remarkKeyOf(String(item.key))
      if (remarkKey) data[remarkKey] = textOrEmpty(item.remark)
    })
    data.evaluator_bonus_score = integerOrEmpty(currentDraft.bonus)
    data.evaluator_bonus_reason = textOrEmpty(currentDraft.bonusReason)
    data.evaluator_deduction_score = integerOrEmpty(currentDraft.deduction)
    data.evaluator_deduction_reason = textOrEmpty(currentDraft.deductionReason)
  }
  const bonus = toScoreNumberOrNull(
    currentDraft && currentDraft.computedScore && currentDraft.computedScore.bonus
  )
  const deduction = toScoreNumberOrNull(
    currentDraft && currentDraft.computedScore && currentDraft.computedScore.deduction
  )
  data.evaluator_kpi_score_total = displayOrDash(
    currentDraft && currentDraft.computedScore && currentDraft.computedScore.kpiScore
  )
  data.evaluator_adjustment_score_total =
    bonus !== null && deduction !== null ? bonus - deduction : '—'
  data.evaluator_total_score = displayOrDash(
    currentDraft && currentDraft.computedScore && currentDraft.computedScore.totalScore
  )
  return data
}

/**
 * 合并员工自评只读上下文（旧 mergeSelfReference，:805-828）：self 绑定展示
 * 为只读参照；self 合计行携带服务端参照合计（或中性 '—'），绝不被只拥有
 * evaluator_ 前缀的考核人投影覆写。
 */
export function mergeSelfReference(
  formData: PerfFormValueMap | null,
  selfContent: {
    kpiItems?: Array<{ key?: unknown; score?: unknown; completion?: unknown }> | null
    bonus?: unknown
    bonusReason?: unknown
    deduction?: unknown
    deductionReason?: unknown
  } | null,
  selfReferenceScore: {
    kpiScore?: unknown
    bonus?: unknown
    deduction?: unknown
    totalScore?: unknown
  } | null
): PerfFormValueMap {
  const data: PerfFormValueMap = Object.assign({}, formData || {})
  if (selfContent && Array.isArray(selfContent.kpiItems)) {
    selfContent.kpiItems.forEach((item) => {
      if (!item || !item.key) return
      data[item.key as string] = integerOrEmpty(item.score)
      const completionKey = String(item.key).replace(/_score$/, '_completion')
      if (completionKey !== item.key) data[completionKey] = textOrEmpty(item.completion)
    })
    data.self_bonus_score = integerOrEmpty(selfContent.bonus)
    data.self_bonus_reason = textOrEmpty(selfContent.bonusReason)
    data.self_deduction_score = integerOrEmpty(selfContent.deduction)
    data.self_deduction_reason = textOrEmpty(selfContent.deductionReason)
  }
  if (selfReferenceScore && typeof selfReferenceScore === 'object') {
    if (selfReferenceScore.kpiScore != null && selfReferenceScore.kpiScore !== '') {
      data.self_kpi_score_total = integerOrEmpty(selfReferenceScore.kpiScore)
    }
    if (selfReferenceScore.totalScore != null && selfReferenceScore.totalScore !== '') {
      data.self_total_score = integerOrEmpty(selfReferenceScore.totalScore)
    }
    const refBonus = toScoreNumberOrNull(selfReferenceScore.bonus)
    const refDeduction = toScoreNumberOrNull(selfReferenceScore.deduction)
    if (refBonus !== null && refDeduction !== null) {
      data.self_adjustment_score_total = refBonus - refDeduction
    }
  }
  return data
}

/**
 * 单个评分详情的禁用运行时文档（旧 summaryModel formViewRuntimeDocument，
 * :489-495）：快照不可只读渲染时返回 null（弹窗展示中文提示，分数与备注
 * 事实仍可见）。
 */
export function formViewRuntimeDocument(formView: MyResultFormView | null): VFormDocument | null {
  if (!formView || !formView.templateSnapshot) return null
  const documentJson = parseSnapshotDocument(formView.templateSnapshot.document)
  if (!documentJson) return null
  return prepareRuntimeDocument(documentJson, true)
}

/** 自评区 form data：自评绑定 + 服务端自评合计（旧 formViewSelfFormData，:498-501） */
export function formViewSelfFormData(formView: MyResultFormView | null): PerfFormValueMap {
  if (!formView) return {}
  return mergeSelfReference({}, formView.selfContent, formView.selfScore)
}

/** 考核人区 form data：其 content 绑定 + 其服务端合计（旧 formViewEvaluatorFormData，:504-515） */
export function formViewEvaluatorFormData(evaluator: FormViewEvaluator | null): PerfFormValueMap {
  const content = evaluator && evaluator.content
  if (!content) return {}
  return buildFormData({
    kpiItems: Array.isArray(content.kpiItems) ? content.kpiItems : [],
    bonus: content.bonus,
    bonusReason: content.bonusReason,
    deduction: content.deduction,
    deductionReason: content.deductionReason,
    computedScore: evaluator.score
  })
}

/** 考核人区标题：evaluatorName 或「姓名未维护」，永不显示内部 ID（旧 :524-527） */
export function formViewEvaluatorTitle(evaluator: unknown): string {
  const record = evaluator as { evaluatorName?: unknown } | null
  if (!record || typeof record !== 'object') return '姓名未维护'
  return (record.evaluatorName as string) || '姓名未维护'
}
