/**
 * 只读考核表（GET /summaries/form-view）模型（T-0040）
 *
 * 忠实移植旧 `summary/summaryModel.js:332-527`（只读参照 76d3468 基准）：
 * 信封级形状严格（畸形负载把弹窗打入中文错误态），冻结 additive 字段诚实降级
 * 为 null/空（部分响应仍渲染其携带的事实，绝不发明）。selfContent 与 selfScore
 * 为并列字段；templateSnapshot 仅读页面依赖的三键
 * （templateName / templateVersion / document）。
 * 文档快照经 evaluatorScoreSubset 的 parse/prepare 子集渲染，模板无法渲染时
 * 弹窗展示警示条（分数与备注仍可见）；该放宽仅限本页（旧 :14-19）。
 */
import type { VFormDocument } from '@/flow/dynamic-form'
import type { ApiResult } from '@/types/api'
import type { SummaryPeriodRef } from './summaryModel'
import {
  buildFormData,
  formStateLabel,
  mergeSelfReference,
  parseSnapshotDocument,
  prepareRuntimeDocument,
  type EvaluatorDraftInput,
  type EvaluatorRuntimeFormData,
  type SelfContentInput,
  type SummaryScoreFact
} from './evaluatorScoreSubset'

/** 评分四项展示形状（KPI 分/加分/减分/总分，均可空） */
export interface FormViewScore {
  kpiScore: number | null
  bonus: number | null
  deduction: number | null
  totalScore: number | null
}

/** 自评内容：条目带完成情况 completion */
export interface FormViewSelfContent extends SelfContentInput {
  kpiItems: Array<{ key: string; score: number | null; completion: string | null }>
  remark: string | null
}

/** 考核人内容：条目带评语 remark（旧 :400-426 独立形状） */
export interface FormViewEvaluatorContent {
  kpiItems: Array<{ key: string; score: number | null; remark: string | null }>
  bonus: number | null
  bonusReason: string | null
  deduction: number | null
  deductionReason: string | null
  remark: string | null
}

export interface FormViewEvaluator {
  evaluatorId: number | null
  evaluatorName: string | null
  submitted: boolean
  score: FormViewScore | null
  content: FormViewEvaluatorContent | null
}

/** 模板快照三键投影 */
export interface FormViewTemplateSnapshot {
  templateName: string | null
  templateVersion: unknown
  document: unknown
}

export interface SummaryFormView {
  period: SummaryPeriodRef | null
  staffId: number
  staffName: string | null
  formState: string | null
  templateSnapshot: FormViewTemplateSnapshot
  selfContent: FormViewSelfContent | null
  selfScore: FormViewScore | null
  evaluators: FormViewEvaluator[]
}

/** 模板快照线结构 */
export interface FormViewTemplateSnapshotWire {
  id?: number | string | null
  templateCode?: string | null
  templateName?: unknown
  templateVersion?: unknown
  document?: unknown
}

/** 内容线结构（自评/考核人共用） */
interface FormViewContentWire {
  kpiItems?: unknown
  bonus?: unknown
  bonusReason?: unknown
  deduction?: unknown
  deductionReason?: unknown
  remark?: unknown
}

/** GET /summaries/form-view 的 data 线结构 */
export interface SummaryFormViewDataWire {
  period?: unknown
  staffId?: unknown
  staffName?: unknown
  formState?: unknown
  templateSnapshot?: unknown
  selfContent?: unknown
  selfScore?: unknown
  evaluators?: unknown
}

export type SummaryFormViewEnvelope = ApiResult<SummaryFormViewDataWire>

function formViewError(message: string): Error {
  const error = new Error(message) as Error & { code: string }
  error.name = 'SummaryResponseError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function nullableText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function nullableIntegerFact(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' && isFinite(value) && Math.floor(value) === value) return value
  return null
}

function isPeriodIdentity(value: unknown): value is SummaryPeriodRef {
  return Boolean(
    value &&
    typeof (value as SummaryPeriodRef).periodType === 'string' &&
    (value as SummaryPeriodRef).periodType &&
    typeof (value as SummaryPeriodRef).periodKey === 'string' &&
    (value as SummaryPeriodRef).periodKey
  )
}

function parseFormViewScore(raw: unknown): FormViewScore | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  return {
    kpiScore: nullableIntegerFact((raw as SummaryScoreFact).kpiScore),
    bonus: nullableIntegerFact((raw as SummaryScoreFact).bonus),
    deduction: nullableIntegerFact((raw as SummaryScoreFact).deduction),
    totalScore: nullableIntegerFact((raw as SummaryScoreFact).totalScore)
  }
}

function parseFormViewSelfContent(raw: unknown): FormViewSelfContent | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const source = raw as FormViewContentWire
  const kpiItems: Array<{ key: string; score: number | null; completion: string | null }> = []
  if (Array.isArray(source.kpiItems)) {
    ;(source.kpiItems as unknown[]).forEach((item) => {
      const entry = item as { key?: unknown; score?: unknown; completion?: unknown } | null
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return
      if (typeof entry.key !== 'string' || entry.key === '') return
      kpiItems.push({
        key: entry.key,
        score: nullableIntegerFact(entry.score),
        completion: nullableText(entry.completion)
      })
    })
  }
  return {
    kpiItems,
    bonus: nullableIntegerFact(source.bonus),
    bonusReason: nullableText(source.bonusReason),
    deduction: nullableIntegerFact(source.deduction),
    deductionReason: nullableText(source.deductionReason),
    remark: nullableText(source.remark)
  }
}

function parseFormViewEvaluatorContent(raw: unknown): FormViewEvaluatorContent | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const source = raw as FormViewContentWire
  const kpiItems: Array<{ key: string; score: number | null; remark: string | null }> = []
  if (Array.isArray(source.kpiItems)) {
    ;(source.kpiItems as unknown[]).forEach((item) => {
      const entry = item as { key?: unknown; score?: unknown; remark?: unknown } | null
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return
      if (typeof entry.key !== 'string' || entry.key === '') return
      kpiItems.push({
        key: entry.key,
        score: nullableIntegerFact(entry.score),
        remark: nullableText(entry.remark)
      })
    })
  }
  return {
    kpiItems,
    bonus: nullableIntegerFact(source.bonus),
    bonusReason: nullableText(source.bonusReason),
    deduction: nullableIntegerFact(source.deduction),
    deductionReason: nullableText(source.deductionReason),
    remark: nullableText(source.remark)
  }
}

function parseFormViewEvaluators(raw: unknown): FormViewEvaluator[] {
  const evaluators: FormViewEvaluator[] = []
  if (!Array.isArray(raw)) return evaluators
  raw.forEach((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return
    evaluators.push({
      evaluatorId:
        typeof item.evaluatorId === 'number' && Number.isFinite(item.evaluatorId)
          ? item.evaluatorId
          : null,
      evaluatorName: nullableText(item.evaluatorName),
      submitted: item.submitted === true,
      score: parseFormViewScore(item.score),
      content: parseFormViewEvaluatorContent(item.content)
    })
  })
  return evaluators
}

/**
 * 解析 GET /summaries/form-view 信封（旧 :456-482）。
 * 信封级严格：无 data / 非正整数 staffId 即抛错（弹窗中文错误态）；兼容完整信封与已剥壳 data。
 */
export function parseSummaryFormViewEnvelope(envelope: unknown): SummaryFormView {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw formViewError('考核表查看响应无效，请稍后重试')
  }
  const candidate = envelope as { data?: unknown; staffId?: unknown }
  const rawData =
    'data' in candidate ? candidate.data : 'staffId' in candidate ? candidate : undefined
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    throw formViewError('考核表查看响应无效，请稍后重试')
  }
  const data = rawData as SummaryFormViewDataWire
  if (
    typeof data.staffId !== 'number' ||
    !isFinite(data.staffId) ||
    Math.floor(data.staffId) !== data.staffId ||
    data.staffId <= 0
  ) {
    throw formViewError('考核表查看响应的员工编号无效')
  }
  const snapshot =
    data.templateSnapshot &&
    typeof data.templateSnapshot === 'object' &&
    !Array.isArray(data.templateSnapshot)
      ? (data.templateSnapshot as FormViewTemplateSnapshotWire)
      : null
  return {
    period: isPeriodIdentity(data.period)
      ? { periodType: data.period.periodType, periodKey: data.period.periodKey }
      : null,
    staffId: data.staffId,
    staffName: nullableText(data.staffName),
    formState: nullableText(data.formState),
    templateSnapshot: {
      templateName: snapshot ? nullableText(snapshot.templateName) : null,
      templateVersion:
        snapshot && snapshot.templateVersion != null && snapshot.templateVersion !== ''
          ? snapshot.templateVersion
          : null,
      document:
        snapshot && snapshot.document !== undefined && snapshot.document !== ''
          ? snapshot.document
          : null
    },
    selfContent: parseFormViewSelfContent(data.selfContent),
    selfScore: parseFormViewScore(data.selfScore),
    evaluators: parseFormViewEvaluators(data.evaluators)
  }
}

/**
 * 只读运行时文档，快照无法渲染时返回 null（弹窗展示警示条，分数与备注仍可见，
 * 旧 :489-495）。内部已含 omitUnboundRuntimeInputs（prepareRuntimeDocument 首步），
 * 与旧页二次 omit 幂等等价。
 */
export function formViewRuntimeDocument(formView: SummaryFormView | null): VFormDocument | null {
  if (!formView || !formView.templateSnapshot) return null
  const documentJson = parseSnapshotDocument(formView.templateSnapshot.document)
  if (!documentJson) return null
  return prepareRuntimeDocument(documentJson, true)
}

/** 员工自评运行时数据：自评绑定 + 服务端参照总分（旧 :498-501） */
export function formViewSelfFormData(formView: SummaryFormView | null): EvaluatorRuntimeFormData {
  if (!formView) return {}
  return mergeSelfReference({}, formView.selfContent, formView.selfScore)
}

/** 考核人运行时数据：其内容绑定 + 服务端评分总分（旧 :504-515） */
export function formViewEvaluatorFormData(evaluator: FormViewEvaluator): EvaluatorRuntimeFormData {
  const content = evaluator && evaluator.content
  if (!content) return {}
  const draft: EvaluatorDraftInput = {
    kpiItems: Array.isArray(content.kpiItems) ? content.kpiItems : [],
    bonus: content.bonus,
    bonusReason: content.bonusReason,
    deduction: content.deduction,
    deductionReason: content.deductionReason,
    computedScore: evaluator.score
  }
  return buildFormData(draft)
}

/** 可空评分整数事实文本，缺失显示「—」（旧 :518-521） */
export function formViewScoreText(value: unknown): string {
  if (value == null || value === '') return '—'
  return String(value)
}

/** 考核人对外名，绝不展示内部编号（旧 :524-527） */
export function formViewEvaluatorTitle(evaluator: unknown): string {
  if (!evaluator || typeof evaluator !== 'object') return '姓名未维护'
  return (evaluator as FormViewEvaluator).evaluatorName || '姓名未维护'
}

/** 考核人分组 key（旧 Summary.vue:543-546） */
export function formViewEvaluatorKey(evaluator: unknown, index: number): string {
  const id = evaluator && (evaluator as { evaluatorId?: unknown }).evaluatorId
  if (id != null && id !== '') {
    return 'form-evaluator-' + id
  }
  return 'form-evaluator-index-' + index
}

/** 模板标签：模板名 +（版本 N）（旧 Summary.vue:448-455） */
export function formViewTemplateLabel(formView: SummaryFormView | null): string {
  const snapshot = formView?.templateSnapshot
  if (!snapshot || !snapshot.templateName) return '暂无'
  if (snapshot.templateVersion != null && snapshot.templateVersion !== '') {
    return snapshot.templateName + '（版本 ' + snapshot.templateVersion + '）'
  }
  return snapshot.templateName
}

/** 考核表状态标签（经 evaluatorScore 子集 formStateLabel，缺省「暂无」） */
export function formViewStateLabel(formView: SummaryFormView | null): string {
  if (!formView || !formView.formState) return '暂无'
  return formStateLabel(formView.formState)
}

/** 员工姓名展示（缺省「暂无」，旧 Summary.vue:438-442） */
export function formViewStaffName(formView: SummaryFormView | null): string {
  if (!formView) return '暂无'
  return formView.staffName || '暂无'
}

/** 员工自评整体备注（旧 Summary.vue:456-459） */
export function formViewSelfRemark(formView: SummaryFormView | null): string {
  return formView?.selfContent?.remark || ''
}

/** 考核人整体评分备注（旧 Summary.vue:547-550） */
export function formViewEvaluatorRemark(evaluator: FormViewEvaluator | null): string {
  return evaluator?.content?.remark || ''
}
