/**
 * 个人考核结果评分详情：form-view 载荷解析与本页只读降级管线（T-0039）
 *
 * 移植自旧 `personalResultModel.js`（只读参照 76d3468 基准）：
 * - 载荷解析 parseMyResultFormViewEnvelope（:714-753）——员工载荷无 staffId、
 *   考核人行无 submitted 标记；未发布结果绝不把考核人分数带进弹窗，即使
 *   载荷带了也丢弃；
 * - 本页分数文本与降级管线（:759-884）——present 分数保留 number 控件并
 *   强制两位小数；缺失分数改为禁用 text 输入显示中性占位符（防止 vendored
 *   number 控件把空值显示为 0）。
 *
 * 适配说明：新 core http 成功路径已解包 Result.data，旧 parseMyResultFormView-
 * Envelope(envelope) 在此承接为 parseMyResultFormViewData(data)。
 */
import type { VFormDocument, VFormWidget, VFormWidgetOptions } from '@/flow/dynamic-form'
import type { PerfFormValueMap } from '@/api/performance-v2-eval'
import {
  formViewEvaluatorFormData,
  formViewRuntimeDocument,
  formViewSelfFormData
} from './personalResultFormViewRuntime'

/** form-view 分数四元组（旧 parseMyFormViewScore，:648-657：非法整数 → null） */
export interface FormViewScore {
  kpiScore: number | null
  bonus: number | null
  deduction: number | null
  totalScore: number | null
}

/** 自评内容（旧 parseMyFormViewSelfContent，:659-682） */
export interface FormViewSelfContent {
  kpiItems: Array<{ key: string; score: number | null; completion: string | null }>
  bonus: number | null
  bonusReason: string | null
  deduction: number | null
  deductionReason: string | null
  remark: string | null
}

/** 考核人内容（旧 parseMyFormViewEvaluatorContent，:684-707） */
export interface FormViewEvaluatorContent {
  kpiItems: Array<{ key: string; score: number | null; remark: string | null }>
  bonus: number | null
  bonusReason: string | null
  deduction: number | null
  deductionReason: string | null
  remark: string | null
}

/** 解析后的考核人行（旧 :729-737：无 submitted 标记） */
export interface FormViewEvaluator {
  evaluatorId: number | null
  evaluatorName: string | null
  score: FormViewScore | null
  content: FormViewEvaluatorContent | null
}

/** 解析后的 form-view 载荷（旧 parseMyResultFormViewEnvelope 返回面，:739-752） */
export interface MyResultFormView {
  period: { periodType: string; periodKey: string } | null
  published: boolean
  templateSnapshot: {
    templateName: string | null
    templateVersion: unknown
    document: unknown
  }
  selfContent: FormViewSelfContent | null
  selfScore: FormViewScore | null
  evaluators: FormViewEvaluator[]
}

/** 本页分数键正则（旧 DISPLAY_SCORE_KEY，:163） */
const DISPLAY_SCORE_KEY = /(?:^|_)score(?:_total)?$/
/** 缺失分数占位符（旧 FORM_SCORE_PLACEHOLDER，:164） */
const FORM_SCORE_PLACEHOLDER = '—'

/** envelope 级解析失败错误（旧 myFormViewError，:631-636；code 为稳定字符串标记） */
function myFormViewError(message: string): Error & { code: string } {
  const error = new Error(message) as Error & { code: string }
  error.name = 'PersonalResultFormViewError'
  error.code = 'PERF_INTERNAL_ERROR'
  return error
}

function nullableFormText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function nullableFormInteger(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number' && isFinite(value) && Math.floor(value) === value) return value
  return null
}

interface FormViewScoreRaw {
  kpiScore?: unknown
  bonus?: unknown
  deduction?: unknown
  totalScore?: unknown
}

interface FormViewKpiItemRaw {
  key?: unknown
  score?: unknown
  completion?: unknown
  remark?: unknown
}

interface FormViewContentRaw {
  kpiItems?: unknown
  bonus?: unknown
  bonusReason?: unknown
  deduction?: unknown
  deductionReason?: unknown
  remark?: unknown
}

interface FormViewEvaluatorRaw {
  evaluatorId?: unknown
  evaluatorName?: unknown
  score?: unknown
  content?: unknown
}

interface FormViewDataRaw {
  period?: unknown
  published?: unknown
  templateSnapshot?: {
    templateName?: unknown
    templateVersion?: unknown
    document?: unknown
  } | null
  selfContent?: unknown
  selfScore?: unknown
  evaluators?: unknown
}

function parseMyFormViewScore(raw: unknown): FormViewScore | null {
  if (raw === null || raw === undefined) return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as FormViewScoreRaw
  return {
    kpiScore: nullableFormInteger(record.kpiScore),
    bonus: nullableFormInteger(record.bonus),
    deduction: nullableFormInteger(record.deduction),
    totalScore: nullableFormInteger(record.totalScore)
  }
}

function parseMyFormViewSelfContent(raw: unknown): FormViewSelfContent | null {
  const kpiItems: Array<{ key: string; score: number | null; completion: string | null }> = []
  if (raw === null || raw === undefined) return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as FormViewContentRaw
  if (Array.isArray(record.kpiItems)) {
    record.kpiItems.forEach((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return
      const entry = item as FormViewKpiItemRaw
      if (typeof entry.key !== 'string' || entry.key === '') return
      kpiItems.push({
        key: entry.key,
        score: nullableFormInteger(entry.score),
        completion: nullableFormText(entry.completion)
      })
    })
  }
  return {
    kpiItems,
    bonus: nullableFormInteger(record.bonus),
    bonusReason: nullableFormText(record.bonusReason),
    deduction: nullableFormInteger(record.deduction),
    deductionReason: nullableFormText(record.deductionReason),
    remark: nullableFormText(record.remark)
  }
}

function parseMyFormViewEvaluatorContent(raw: unknown): FormViewEvaluatorContent | null {
  const kpiItems: Array<{ key: string; score: number | null; remark: string | null }> = []
  if (raw === null || raw === undefined) return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const record = raw as FormViewContentRaw
  if (Array.isArray(record.kpiItems)) {
    record.kpiItems.forEach((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return
      const entry = item as FormViewKpiItemRaw
      if (typeof entry.key !== 'string' || entry.key === '') return
      kpiItems.push({
        key: entry.key,
        score: nullableFormInteger(entry.score),
        remark: nullableFormText(entry.remark)
      })
    })
  }
  return {
    kpiItems,
    bonus: nullableFormInteger(record.bonus),
    bonusReason: nullableFormText(record.bonusReason),
    deduction: nullableFormInteger(record.deduction),
    deductionReason: nullableFormText(record.deductionReason),
    remark: nullableFormText(record.remark)
  }
}

/**
 * 解析 GET /results/me/form-view 解包 data（旧 parseMyResultFormViewEnvelope，
 * :714-753）。envelope 级形状严格（畸形载荷使弹窗进入中文错误态）；
 * published 严格布尔校验；evaluators 仅 published===true 才解析。
 */
export function parseMyResultFormViewData(data: unknown): MyResultFormView {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw myFormViewError('考核表暂时无法显示，请稍后重试')
  }
  const record = data as FormViewDataRaw
  if (record.published !== true && record.published !== false) {
    throw myFormViewError('考核表暂时无法显示，请稍后重试')
  }
  const snapshot =
    record.templateSnapshot &&
    typeof record.templateSnapshot === 'object' &&
    !Array.isArray(record.templateSnapshot)
      ? record.templateSnapshot
      : null
  const evaluators: FormViewEvaluator[] = []
  if (record.published === true && Array.isArray(record.evaluators)) {
    record.evaluators.forEach((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return
      const entry = item as FormViewEvaluatorRaw
      evaluators.push({
        evaluatorId: typeof entry.evaluatorId === 'number' ? entry.evaluatorId : null,
        evaluatorName: nullableFormText(entry.evaluatorName),
        score: parseMyFormViewScore(entry.score),
        content: parseMyFormViewEvaluatorContent(entry.content)
      })
    })
  }
  const period = record.period as { periodType?: unknown; periodKey?: unknown } | null
  const periodIdentity =
    period &&
    typeof period.periodType === 'string' &&
    period.periodType &&
    typeof period.periodKey === 'string' &&
    period.periodKey
      ? { periodType: period.periodType, periodKey: period.periodKey }
      : null
  return {
    period: periodIdentity,
    published: record.published === true,
    templateSnapshot: {
      templateName: snapshot ? nullableFormText(snapshot.templateName) : null,
      templateVersion:
        snapshot && snapshot.templateVersion != null && snapshot.templateVersion !== ''
          ? snapshot.templateVersion
          : null,
      document:
        snapshot && snapshot.document !== undefined && snapshot.document !== ''
          ? snapshot.document
          : null
    },
    selfContent: parseMyFormViewSelfContent(record.selfContent),
    selfScore: parseMyFormViewScore(record.selfScore),
    evaluators
  }
}

/**
 * 本页只读分数文本（旧 personalResultFormViewScoreText，:759-768）：
 * present 数值/数字串两位小数；缺失/占位符保持 '—'。
 */
export function personalResultFormViewScoreText(value: unknown): string {
  if (value == null || value === '' || value === FORM_SCORE_PLACEHOLDER) {
    return FORM_SCORE_PLACEHOLDER
  }
  if (typeof value === 'number' && isFinite(value)) return value.toFixed(2)
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    return Number(value.trim()).toFixed(2)
  }
  return FORM_SCORE_PLACEHOLDER
}

function displayScoreField(value: unknown): string {
  if (value == null || value === '' || value === FORM_SCORE_PLACEHOLDER) {
    return FORM_SCORE_PLACEHOLDER
  }
  return personalResultFormViewScoreText(value)
}

/** 复制一份运行时 form data，仅格式化其中的分数键（旧 :778-785） */
export function personalResultDisplayFormData(formData: PerfFormValueMap | null): PerfFormValueMap {
  const display: PerfFormValueMap = {}
  const source = formData || {}
  Object.keys(source).forEach((key) => {
    const value = source[key]
    display[key] = DISPLAY_SCORE_KEY.test(key) ? displayScoreField(value) : value
  })
  return display
}

type ReadOnlyWidgetOptions = VFormWidgetOptions & {
  precision?: number
  type?: string
}

/** number 控件强制两位小数精度（旧 applyReadOnlyScorePrecision，:819-835） */
function applyReadOnlyScorePrecision(node: unknown): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach(applyReadOnlyScorePrecision)
    return
  }
  const record = node as VFormWidget
  if (record.type === 'number') {
    if (!record.options || typeof record.options !== 'object' || Array.isArray(record.options)) {
      record.options = {}
    }
    ;(record.options as ReadOnlyWidgetOptions).precision = 2
  }
  Object.keys(record).forEach((key) => {
    if (key === 'options') return
    applyReadOnlyScorePrecision(record[key as keyof VFormWidget])
  })
}

/** 本页只读运行时文档：present 分数字段保持两位小数（旧 :838-843） */
export function personalResultFormViewDocument(
  formView: MyResultFormView | null
): VFormDocument | null {
  const document = formViewRuntimeDocument(formView)
  if (!document) return null
  applyReadOnlyScorePrecision(document)
  return document
}

/** 缺失分数键的控件降级：改为禁用 text 显示占位符（旧 markMissingScoreInputs，:845-870） */
function markMissingScoreInputs(node: unknown, formData: PerfFormValueMap): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach((item) => markMissingScoreInputs(item, formData))
    return
  }
  const record = node as VFormWidget
  const options = record.options as ReadOnlyWidgetOptions | undefined
  const name = options && options.name
  if (
    record.type === 'number' &&
    typeof name === 'string' &&
    DISPLAY_SCORE_KEY.test(name) &&
    (formData[name] == null || formData[name] === '' || formData[name] === FORM_SCORE_PLACEHOLDER)
  ) {
    formData[name] = FORM_SCORE_PLACEHOLDER
    record.type = 'input'
    if (!record.options || typeof record.options !== 'object' || Array.isArray(record.options)) {
      record.options = {}
    }
    const targetOptions = record.options as ReadOnlyWidgetOptions
    targetOptions.name = name
    targetOptions.type = 'text'
    targetOptions.disabled = true
    targetOptions.readonly = true
    record.formItemFlag = true
  }
  Object.keys(record).forEach((key) => {
    if (key === 'options') return
    markMissingScoreInputs(record[key as keyof VFormWidget], formData)
  })
}

/**
 * 本页单区块只读文档与 form data（旧 personalResultScoreDetailView，:878-884）：
 * present 分数保留 number 控件使 0 显示 0.00；缺失分数改为禁用 text 显示
 * 中性占位符。
 */
export function personalResultScoreDetailView(
  formView: MyResultFormView | null,
  rawFormData: PerfFormValueMap | null
): { document: VFormDocument | null; formData: PerfFormValueMap } {
  const formData = personalResultDisplayFormData(rawFormData)
  const document = personalResultFormViewDocument(formView)
  if (!document) return { document: null, formData }
  markMissingScoreInputs(document, formData)
  return { document, formData }
}

/** 自评区块（旧 personalResultSelfScoreDetail，:806-808） */
export function personalResultSelfScoreDetail(formView: MyResultFormView | null): {
  document: VFormDocument | null
  formData: PerfFormValueMap
} {
  return personalResultScoreDetailView(formView, formViewSelfFormData(formView))
}

/** 单考核人区块，含共享自评对照（旧 personalResultEvaluatorScoreDetail，:811-817） */
export function personalResultEvaluatorScoreDetail(
  formView: MyResultFormView | null,
  evaluator: FormViewEvaluator | null
): { document: VFormDocument | null; formData: PerfFormValueMap } {
  return personalResultScoreDetailView(
    formView,
    Object.assign({}, formViewSelfFormData(formView), formViewEvaluatorFormData(evaluator))
  )
}
