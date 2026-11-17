/**
 * 考核人评分模型（T-0039 移植）——快照文档制备与冻结写体
 *
 * 移植自旧 `src/views/performance/v2/evaluatorScore/evaluatorScoreModel.js`
 * （基准 76d3468578c79a71bf2c14c58f364049fc76109a，行为零改动）。
 *
 * expectedVersion 三来源铁律（旧 model:10-18，后端 §5.9）：
 * - scoreVersion（评分副本根 row_version）是唯一 PUT expectedVersion 来源；
 * - 考核表根 form.version 是唯一驳回 expectedVersion 来源；
 * - 报送无根 expectedVersion，items[] 逐项携带 assignments 目录原样的
 *   expectedVersion；assignmentSetVersion 是不透明无符号 64 位十进制文本，
 *   绝不转 Number、绝不借作任何根 expectedVersion。
 * 合计/等级/系数一律不在浏览器计算或提交。
 */
import {
  collectBusinessWidgets,
  isCompleteDocument,
  normalizeVFormDocument,
  omitUnboundRuntimeInputs
} from '@/flow/dynamic-form'
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'
import type {
  EvaluatorFormEnvelope,
  EvaluatorScoreDraft,
  EvaluatorScoreSaveBody,
  PerfFormPrimitive,
  PerfFormValueMap,
  PerfV2ComputedScore,
  PerfV2Period,
  RejectScoreBody,
  ScoreAssignmentItem,
  ScoreEnvelope,
  SubmitScoresBody
} from '@/api/performance-v2-eval'
import { COPY_STATES } from './evaluatorScoreModel'
import type { ParsedAssignments } from './evaluatorScoreModel'
import { requiredSubmissionItems } from './evaluatorScoreOverview'

export const KPI_ADJUSTMENT_SCHEMA = 'KPI_ADJUSTMENT_V1'

const EVALUATOR_SCORE_KEY = /^evaluator_kpi_\d+_score$/
const EVALUATOR_REMARK_KEY = /^evaluator_kpi_\d+_remark$/

/** 考核人可编辑的固定四键（旧 model:89-94） */
const EVALUATOR_FIXED_EDITABLE: Record<string, boolean> = {
  evaluator_bonus_score: true,
  evaluator_bonus_reason: true,
  evaluator_deduction_score: true,
  evaluator_deduction_reason: true
}

/**
 * 解析不可变快照文档（旧 model:625-640）：接受 JSON 字符串或对象；
 * isCompleteDocument + formConfig.performanceTemplateSchema ===
 * KPI_ADJUSTMENT_V1 双校验，失败返回 null。
 */
export function parseSnapshotDocument(raw: unknown): VFormDocument | null {
  let documentJson = raw
  if (typeof raw === 'string') {
    try {
      documentJson = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isCompleteDocument(documentJson)) return null
  const doc = documentJson as { formConfig?: { performanceTemplateSchema?: unknown } } | null
  if (!doc?.formConfig || doc.formConfig.performanceTemplateSchema !== KPI_ADJUSTMENT_SCHEMA) {
    return null
  }
  return documentJson as VFormDocument
}

/** 绑定名是考核人自有可编辑输入（旧 model:643-647） */
export function isEvaluatorEditableBinding(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  return (
    EVALUATOR_SCORE_KEY.test(name) ||
    EVALUATOR_REMARK_KEY.test(name) ||
    EVALUATOR_FIXED_EDITABLE[name] === true
  )
}

/** 数值型考核人绑定（分数归一整数拼写，说明保持文本）（旧 model:649-653） */
function isEvaluatorNumericBinding(name: string): boolean {
  return (
    EVALUATOR_SCORE_KEY.test(name) ||
    name === 'evaluator_bonus_score' ||
    name === 'evaluator_deduction_score'
  )
}

/**
 * 空值等价；分数绑定折叠整数拼写（80 与 "80" 等价）；说明/原因/页面备注
 * 保持文本，trim 不去前导零（旧 model:663-670）。
 */
function normalizeEditableValue(value: unknown, numeric: boolean): string {
  if (value == null) return ''
  const text = String(value).trim()
  if (text === '') return ''
  if (numeric && /^-?\d+$/.test(text)) return String(parseInt(text, 10))
  return text
}

/**
 * 考核人自有输入 + 页面备注的稳定文本（dirty 基线，旧 model:680-694）。
 * 只读自评回显与总分行投影不计入。
 */
export function editableSignature(
  formData: PerfFormValueMap | null,
  documentJson: VFormDocument | null,
  remark: unknown
): string {
  const data = formData || {}
  const keys: string[] = []
  collectEvaluatorScoreKeys(documentJson).forEach(function (scoreKey) {
    const pairedRemark = remarkKeyOf(scoreKey)
    keys.push(scoreKey)
    if (pairedRemark && keys.indexOf(pairedRemark) === -1) keys.push(pairedRemark)
  })
  Object.keys(EVALUATOR_FIXED_EDITABLE).forEach(function (key) {
    if (keys.indexOf(key) === -1) keys.push(key)
  })
  return (
    keys
      .map(function (key) {
        return key + '=' + normalizeEditableValue(data[key], isEvaluatorNumericBinding(key))
      })
      .join('\n') +
    '\nremark=' +
    normalizeEditableValue(remark, false)
  )
}

/** evaluator_kpi_<k>_score 的配对说明键（旧 model:697-700） */
export function remarkKeyOf(scoreKey: string): string | null {
  if (!scoreKey || !EVALUATOR_SCORE_KEY.test(scoreKey)) return null
  return scoreKey.replace(/_score$/, '_remark')
}

/** 快照中考核人分数绑定，按文档顺序（旧 model:703-712） */
export function collectEvaluatorScoreKeys(documentJson: VFormDocument | null): string[] {
  const keys: string[] = []
  collectBusinessWidgets(documentJson).forEach(function (widget: { options?: { name?: unknown } }) {
    const name = widget.options && widget.options.name
    if (name && EVALUATOR_SCORE_KEY.test(String(name)) && keys.indexOf(String(name)) === -1) {
      keys.push(String(name))
    }
  })
  return keys
}

/** 深度遍历 widget 节点（旧 model:714-726） */
function walkWidgets(node: unknown, visit: (widget: VFormWidget) => void): void {
  if (!node) return
  if (Array.isArray(node)) {
    node.forEach(function (item) {
      walkWidgets(item, visit)
    })
    return
  }
  if (typeof node !== 'object') return
  const record = node as VFormWidget
  if (record.type && record.options) {
    visit(record)
  }
  Object.keys(record).forEach(function (key) {
    if (key === 'options') return
    walkWidgets(record[key as keyof VFormWidget], visit)
  })
}

/**
 * 克隆快照文档并禁用一切非考核人控件（旧 model:736-746）；readOnly 时连
 * 考核人输入一并禁用。员工自评绑定以只读上下文渲染，权威快照对象绝不 mutate。
 */
export function prepareRuntimeDocument(
  documentJson: VFormDocument,
  readOnly: boolean
): VFormDocument {
  const clone = omitUnboundRuntimeInputs(normalizeVFormDocument(documentJson))
  walkWidgets(clone, function (widget) {
    const name = widget.options && (widget.options.name as string | undefined)
    if (!widget.options) widget.options = {}
    if (readOnly || !isEvaluatorEditableBinding(name)) {
      widget.options.disabled = true
    }
  })
  return clone
}

/** null / "" → ''（旧 model:748-750） */
function integerOrEmpty(value: unknown): PerfFormPrimitive {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
    return value
  }
  return String(value)
}

/** null → '' 文本（旧 model:752-754） */
function textOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

/** 服务端缺值（含 Jackson2Object 将 null 序列化出的 ""）的合计行中性显示（旧 model:757-759） */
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
 * 以考核人当前草稿与服务端合计填充运行时数据（旧 model:769-795）。
 * 三个在文合计行恒写入（首渲染即携带）；缺值显示中性 '—'；合计键仅展示，
 * 保存体绝不读取。
 */
export function buildFormData(
  currentDraft: EvaluatorScoreDraft | null | undefined
): PerfFormValueMap {
  const data: PerfFormValueMap = {}
  if (currentDraft && Array.isArray(currentDraft.kpiItems)) {
    currentDraft.kpiItems.forEach(function (item) {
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
  const computed = (currentDraft?.computedScore ?? null) as PerfV2ComputedScore | null
  const bonus = toScoreNumberOrNull(computed ? computed.bonus : null)
  const deduction = toScoreNumberOrNull(computed ? computed.deduction : null)
  data.evaluator_kpi_score_total = displayOrDash(computed ? computed.kpiScore : null)
  data.evaluator_adjustment_score_total =
    bonus !== null && deduction !== null ? bonus - deduction : '—'
  data.evaluator_total_score = displayOrDash(computed ? computed.totalScore : null)
  return data
}

/**
 * 合并员工自评只读参考（旧 model:805-828）：self kpiItems 的 _score/
 * _completion、self_bonus_score/reason、self_deduction_score/reason；参考
 * 合分行（有值才写）；考核人实时投影只覆盖 evaluator_ 前缀、绝不覆写
 * self 合分行。
 */
export function mergeSelfReference(
  formData: PerfFormValueMap | null,
  selfContent: EvaluatorFormEnvelope['selfContent'],
  selfReferenceScore: unknown
): PerfFormValueMap {
  const data: PerfFormValueMap = Object.assign({}, formData || {})
  if (selfContent && Array.isArray(selfContent.kpiItems)) {
    selfContent.kpiItems.forEach(function (item) {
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
  const reference = selfReferenceScore as
    | { kpiScore?: unknown; totalScore?: unknown; bonus?: unknown; deduction?: unknown }
    | null
    | undefined
  if (reference && typeof reference === 'object') {
    if (
      reference.kpiScore !== null &&
      reference.kpiScore !== undefined &&
      reference.kpiScore !== ''
    ) {
      data.self_kpi_score_total = integerOrEmpty(reference.kpiScore)
    }
    if (
      reference.totalScore !== null &&
      reference.totalScore !== undefined &&
      reference.totalScore !== ''
    ) {
      data.self_total_score = integerOrEmpty(reference.totalScore)
    }
    const refBonus = toScoreNumberOrNull(reference.bonus)
    const refDeduction = toScoreNumberOrNull(reference.deduction)
    if (refBonus !== null && refDeduction !== null) {
      data.self_adjustment_score_total = refBonus - refDeduction
    }
  }
  return data
}

/** null/'' → null；整数 number 或 ^-?\d+$ 字符串 → 整数；其余 null（旧 model:830-839） */
export function toIntegerOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' && isFinite(value) && Math.floor(value) === value) {
    return value
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return parseInt(value.trim(), 10)
  }
  return null
}

/** null/undefined → null；trim 后 '' → null（旧 model:841-846） */
export function toTextOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const text = String(value).trim()
  return text === '' ? null : text
}

/**
 * 冻结 PUT /scores/{staffId} 保存体（契约零改动，按快照 scoreKeys 顺序
 * 构造，旧 model:852-874）。expectedVersion = 评分副本根 scoreVersion。
 */
export function buildSaveBody(
  period: PerfV2Period,
  scoreVersion: number,
  documentJson: VFormDocument | null,
  formData: PerfFormValueMap | null,
  remark: unknown
): EvaluatorScoreSaveBody {
  const data = formData || {}
  const kpiItems = collectEvaluatorScoreKeys(documentJson).map(function (key) {
    return {
      key: key,
      score: toIntegerOrNull(data[key]),
      remark: toTextOrNull(data[remarkKeyOf(key) || ''])
    }
  })
  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    kpiItems: kpiItems,
    bonus: toIntegerOrNull(data.evaluator_bonus_score),
    bonusReason: toTextOrNull(data.evaluator_bonus_reason),
    deduction: toIntegerOrNull(data.evaluator_deduction_score),
    deductionReason: toTextOrNull(data.evaluator_deduction_reason),
    remark: toTextOrNull(remark),
    expectedVersion: scoreVersion
  }
}

/** 冻结 POST /scores/reject 驳回体；expectedVersion = 表单根 version（旧 model:877-887） */
export function buildRejectBody(
  period: PerfV2Period,
  staffId: number,
  formVersion: number,
  reason: unknown
): RejectScoreBody {
  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    staffId: staffId,
    // 调用方保证 trim 后非空（confirmReject 门），契约字段类型为 string
    reason: toTextOrNull(reason) as string,
    expectedVersion: formVersion
  }
}

/**
 * 冻结 POST /scores/submissions 报送体（旧 model:898-914）：assignmentSetVersion
 * 为完整目录十进制文本原样；items 为确认合法非空子集，稳定服务端顺序、
 * staffId/scoreCopyId/expectedVersion 原身份不变；confirm 恒 true。
 */
export function buildSubmitBody(
  period: PerfV2Period,
  assignmentSetVersion: string,
  items: ScoreAssignmentItem[]
): SubmitScoresBody {
  return {
    period: {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    assignmentSetVersion: assignmentSetVersion,
    items: items.map(function (item) {
      return {
        staffId: item.staffId,
        scoreCopyId: item.scoreCopyId,
        expectedVersion: item.expectedVersion
      }
    }),
    confirm: true
  }
}

/**
 * 保存门本地完整性提示（旧 model:945-955）：快照每个冻结数值输入（各
 * evaluator_kpi_<k>_score、bonus、deduction）均须可解析为整数；文本说明
 * 不设本地必填；keys 为空视为完整。服务端仍是权威。
 */
export function isScoreFormComplete(
  formData: PerfFormValueMap | null,
  documentJson: VFormDocument | null
): boolean {
  const keys = collectEvaluatorScoreKeys(documentJson)
  const data = formData || {}
  const bonus = toIntegerOrNull(data.evaluator_bonus_score)
  const deduction = toIntegerOrNull(data.evaluator_deduction_score)
  if (bonus === null || deduction === null) return false
  if (keys.length === 0) return true
  return keys.every(function (key) {
    return toIntegerOrNull(data[key]) !== null
  })
}

/** 副本可编辑状态：NOT_STARTED/DRAFT/WITHDRAWN（旧 model:962-966） */
export function isCopyEditableByStatus(status: string | undefined | null): boolean {
  return (
    status === COPY_STATES.NOT_STARTED ||
    status === COPY_STATES.DRAFT ||
    status === COPY_STATES.WITHDRAWN
  )
}

/** 评分面只读判定（旧 model:973-978）：无 canSave / 无副本 / SUBMITTED 即只读 */
export function isScoreReadOnly(
  score: ScoreEnvelope | null,
  _period: unknown,
  canSave: boolean
): boolean {
  if (!canSave) return true
  if (!score || !score.scoreCopy) return true
  if (score.scoreCopy.status === COPY_STATES.SUBMITTED) return true
  return false
}

/** 驳回唯一数据源：assignment.canRejectEmployeeForm === true + perf:score:reject（旧 model:987-991） */
export function canRejectNow(
  evaluatorForm: EvaluatorFormEnvelope | null,
  canReject: boolean
): boolean {
  if (!canReject) return false
  if (!evaluatorForm || !evaluatorForm.assignment) return false
  const assignment = evaluatorForm.assignment as { canRejectEmployeeForm?: unknown } | null
  return assignment?.canRejectEmployeeForm === true
}

/** 报送仅对非空必报集合、无本地编辑与 perf:score:submit 提供（旧 model:996-999） */
export function canSubmitNow(
  assignments: ParsedAssignments | null,
  canSubmit: boolean,
  dirty: boolean,
  reviewRequired: boolean,
  submitting: boolean
): boolean {
  if (!canSubmit || dirty || reviewRequired || submitting) return false
  return requiredSubmissionItems(assignments).length > 0
}
