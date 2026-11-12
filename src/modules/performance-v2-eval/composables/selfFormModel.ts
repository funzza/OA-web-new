/**
 * 员工自评表模型纯函数（T-0039）
 *
 * 移植自旧 `src/views/performance/v2/selfForm/selfFormModel.js`（只读参照，
 * 行为零改动；旧页未引用的两个生产未用导出 saveBodyHasDerivedField /
 * isSelfContentComplete 不移植，登记于核对表「疑似旧问题」节）。构建冻结的
 * PUT /forms/me/self 与 POST /forms/me/self/submit 负载，仅绑定员工自助
 * KPI_ADJUSTMENT_V1 键，并从权威 GET 判定只读 / 可提交的页面状态。
 *
 * form.version 是唯一 expectedVersion 来源；templateVersion 是不可变快照
 * 引用，绝不挪用作 expectedVersion。总分、等级、系数绝不在此计算或提交。
 */
import {
  collectBusinessWidgets,
  isCompleteDocument,
  normalizeVFormDocument,
  omitUnboundRuntimeInputs
} from '@/flow/dynamic-form'
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'
import { isFrozenError, reasonOf } from '@/modules/performance-shared'
import type {
  PerfV2ComputedScore,
  PerfV2FormRow,
  PerfV2Period,
  PerfV2SelfContent,
  SelfFormSaveBody,
  SelfFormSubmitBody
} from '@/api/performance-v2-eval'
import type { PerfTagType } from './evaluatorScoreModel'

/** 表单状态机 4 态（旧 :19-24） */
export const SELF_FORM_STATES = {
  NOT_STARTED: 'NOT_STARTED',
  DRAFT: 'DRAFT',
  REJECTED: 'REJECTED',
  SUBMITTED: 'SUBMITTED'
} as const

/** PERF_FORM_NOT_FOUND 读失败的展示文案（旧 :26-27） */
export const SELF_FORM_READ_UNAVAILABLE_MESSAGE =
  '本期考核暂不可办理。请刷新重试；若仍失败，请由人资核查本期启用配置。'

/** KPI_ADJUSTMENT_V1 schema 标记（旧 :29） */
export const KPI_ADJUSTMENT_SCHEMA = 'KPI_ADJUSTMENT_V1'

const SELF_SCORE_KEY = /^self_kpi_\d+_score$/
const SELF_COMPLETION_KEY = /^self_kpi_\d+_completion$/

const SELF_FIXED_EDITABLE: Record<string, boolean> = {
  self_bonus_score: true,
  self_bonus_reason: true,
  self_deduction_score: true,
  self_deduction_reason: true
}

/** 解析不可变快照文档：接受 JSON 字符串或已解析对象；双校验失败返回 null（旧 :66-81） */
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
  const parsed = documentJson as VFormDocument
  if (
    !parsed.formConfig ||
    (parsed.formConfig as Record<string, unknown>).performanceTemplateSchema !==
      KPI_ADJUSTMENT_SCHEMA
  ) {
    return null
  }
  return parsed
}

/** options.name 是员工自助可编辑绑定时为 true（旧 :84-88） */
export function isSelfEditableBinding(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  return (
    SELF_SCORE_KEY.test(name) ||
    SELF_COMPLETION_KEY.test(name) ||
    SELF_FIXED_EDITABLE[name] === true
  )
}

/** self_kpi_<k>_score 的成对 completion 绑定（旧 :91-94） */
export function completionKeyOf(scoreKey: string): string | null {
  if (!scoreKey || !SELF_SCORE_KEY.test(scoreKey)) return null
  return scoreKey.replace(/_score$/, '_completion')
}

/** 按文档顺序收集快照的自评分绑定（旧 :97-106） */
export function collectSelfScoreKeys(documentJson: VFormDocument | null): string[] {
  const keys: string[] = []
  collectBusinessWidgets(documentJson).forEach((widget: VFormWidget) => {
    const name = widget.options && widget.options.name
    if (name && SELF_SCORE_KEY.test(name) && keys.indexOf(name) === -1) {
      keys.push(name)
    }
  })
  return keys
}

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
 * 克隆快照文档并禁用全部非自助 widget；权威快照对象绝不被修改（旧 :129-139）。
 * normalizeVFormDocument 已补齐缺失 vendored 元数据并克隆，omitUnboundRuntimeInputs
 * 再剔除未绑定输入，最后逐 widget 按白名单置 options.disabled。
 */
export function prepareRuntimeDocument(
  documentJson: VFormDocument,
  readOnly: boolean
): VFormDocument {
  const clone = omitUnboundRuntimeInputs(normalizeVFormDocument(documentJson))
  walkWidgets(clone, (widget) => {
    const name = widget.options && widget.options.name
    if (!widget.options) widget.options = {}
    if (readOnly || !isSelfEditableBinding(name)) {
      widget.options.disabled = true
    }
  })
  return clone
}

function integerOrEmpty(value: unknown): unknown {
  return value == null ? '' : value
}

function textOrEmpty(value: unknown): string {
  return value == null ? '' : String(value)
}

/** 服务端值缺失时总分行显示的中性标记（旧 :150-152） */
function displayOrDash(value: unknown): unknown {
  return value == null ? '—' : value
}

/**
 * 仅填充员工自助键与服务端合计展示行（旧 :163-187）。考核人绑定保持未设；
 * 三个在文总分行恒在（服务端缺失显示中性 '—'）；合计行仅展示、保存体绝不读。
 */
export function buildFormData(
  selfContent: PerfV2SelfContent | null,
  computedScore: PerfV2ComputedScore | null
): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  if (selfContent && Array.isArray(selfContent.kpiItems)) {
    selfContent.kpiItems.forEach((item) => {
      if (!item || !item.key) return
      data[item.key] = integerOrEmpty(item.score)
      const completionKey = completionKeyOf(item.key)
      if (completionKey) data[completionKey] = textOrEmpty(item.completion)
    })
    data.self_bonus_score = integerOrEmpty(selfContent.bonus)
    data.self_bonus_reason = textOrEmpty(selfContent.bonusReason)
    data.self_deduction_score = integerOrEmpty(selfContent.deduction)
    data.self_deduction_reason = textOrEmpty(selfContent.deductionReason)
  }
  const bonus = computedScore && computedScore.bonus
  const deduction = computedScore && computedScore.deduction
  data.self_kpi_score_total = displayOrDash(computedScore && computedScore.kpiScore)
  data.self_adjustment_score_total = bonus != null && deduction != null ? bonus - deduction : '—'
  data.self_total_score = displayOrDash(computedScore && computedScore.totalScore)
  return data
}

function toIntegerOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number' && isFinite(value) && Math.floor(value) === value) {
    return value
  }
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return parseInt(value.trim(), 10)
  }
  return null
}

function toTextOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null
  const text = String(value)
  return text === '' ? null : text
}

/** 冻结的 PUT /forms/me/self 保存体：仅契约字段，expectedVersion=form.version（旧 :211-234） */
export function buildSaveBody(
  period: PerfV2Period,
  form: PerfV2FormRow | null,
  documentJson: VFormDocument | null,
  formData: Record<string, unknown> | null,
  remark: string
): SelfFormSaveBody {
  const data = formData || {}
  const kpiItems = collectSelfScoreKeys(documentJson).map((key) => ({
    key,
    score: toIntegerOrNull(data[key]),
    completion: toTextOrNull(data[completionKeyOf(key) as string])
  }))
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    templateVersion: (form as PerfV2FormRow).templateVersion,
    kpiItems,
    bonus: toIntegerOrNull(data.self_bonus_score),
    bonusReason: toTextOrNull(data.self_bonus_reason),
    deduction: toIntegerOrNull(data.self_deduction_score),
    deductionReason: toTextOrNull(data.self_deduction_reason),
    remark: toTextOrNull(remark),
    expectedVersion: (form as PerfV2FormRow).version
  }
}

/** 冻结的 POST /forms/me/self/submit 提交体：无表单内容（旧 :237-246） */
export function buildSubmitBody(
  period: PerfV2Period,
  form: { version: number }
): SelfFormSubmitBody {
  return {
    period: { periodType: period.periodType, periodKey: period.periodKey },
    expectedVersion: form.version,
    confirm: true
  }
}

/**
 * 渲染器实时数据的本地完整性门槛：快照每个冻结数字输入（各 self_kpi_*_score、
 * 加分、减分）都必须可解析为整数；文本字段保持选填（旧 :277-292）。
 */
export function isSelfFormComplete(
  formData: Record<string, unknown> | null,
  documentJson: VFormDocument | null
): boolean {
  if (!documentJson) return false
  const keys = collectSelfScoreKeys(documentJson)
  const data = formData || {}
  const bonus = toIntegerOrNull(data.self_bonus_score)
  const deduction = toIntegerOrNull(data.self_deduction_score)
  if (bonus === null || deduction === null) return false
  if (keys.length === 0) return true
  return keys.every((key) => toIntegerOrNull(data[key]) !== null)
}

/** 已提交/无填报权限/空表单一律只读；周期身份绝不取自时钟（旧 :298-303） */
export function isSelfFormReadOnly(
  form: PerfV2FormRow | null,
  // period 参数旧签名原样保留（从未使用，登记于核对表「疑似旧问题」节）
  _period: PerfV2Period | null,
  canReport: boolean
): boolean {
  if (!canReport) return true
  if (!form) return true
  if (form.state === SELF_FORM_STATES.SUBMITTED) return true
  return false
}

/** 提交流程门：NOT_STARTED/DRAFT/REJECTED 才可发起（完整性判定在页面投影，旧 :313-319） */
export function canInvokeSelfSubmit(form: PerfV2FormRow | null, readOnly: boolean): boolean {
  if (readOnly) return false
  if (!form) return false
  return (
    form.state === SELF_FORM_STATES.NOT_STARTED ||
    form.state === SELF_FORM_STATES.DRAFT ||
    form.state === SELF_FORM_STATES.REJECTED
  )
}

/** 内容完整即可提交（脏内容由同动作先保存），与流程门叠加（旧 :329-332） */
export function canSubmitSelfForm(
  form: PerfV2FormRow | null,
  formData: Record<string, unknown> | null,
  documentJson: VFormDocument | null,
  readOnly: boolean
): boolean {
  if (!canInvokeSelfSubmit(form, readOnly)) return false
  return isSelfFormComplete(formData, documentJson)
}

/** 状态标签文案（旧 :334-342） */
export function formStateLabel(state: unknown): string {
  const labels: Record<string, string> = {
    NOT_STARTED: '未开始',
    DRAFT: '草稿',
    REJECTED: '已驳回，可重新填报',
    SUBMITTED: '已提交'
  }
  return labels[String(state)] || String(state || '未知状态')
}

/** 状态 tag 颜色类型（旧 :344-352） */
export function formStateTagType(state: unknown): PerfTagType {
  const types: Record<string, PerfTagType> = {
    NOT_STARTED: 'info',
    DRAFT: 'warning',
    REJECTED: 'danger',
    SUBMITTED: 'success'
  }
  return types[String(state)] || 'info'
}

/** PERF_FORM_NOT_FOUND 读失败是读失败而非空成功：保留屏幕草稿+手动重试（旧 :359-368） */
export function classifySelfFormReadFailure(error: unknown): {
  outcome: string
  retry: string
  diagnosticCode: string
  message: string
  preserveDraft: boolean
} | null {
  if (reasonOf(preservedResultOf(error)) !== 'PERF_FORM_NOT_FOUND') return null
  return {
    outcome: 'read_failure',
    retry: 'manual',
    diagnosticCode: 'PERF_FORM_NOT_FOUND',
    message: SELF_FORM_READ_UNAVAILABLE_MESSAGE,
    preserveDraft: true
  }
}

/* ---------------------------------------------------------------- 失败分类适配 */

/**
 * 新旧传输层差异适配：旧 httpAdapter 业务失败直接以「顶层数值 code 的
 * Result」reject（resultReasons 谓词原样消费）；新 core（preserveResultError）
 * 以 BusinessError{code, message, raw=原始 Result} reject。旧谓词的判定面是
 * 「保留失败 Result」本身，故先解出 raw 再喂给 performance-shared 的
 * reasonOf / isStaleVersionError / isFrozenError / pageErrorText 等。
 * api 层本地守卫错误（自带数值 code 与 .data）无 raw，原样透传，两类一致。
 */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && 'raw' in record) {
    return record.raw
  }
  return error
}

/**
 * 旧 isUnknownResultError 语义（resultReasons.ts:196-198）：凡不是顶层数值
 * code 的 Result 对象的 rejection，业务结果未知（传输层失败），须保留原命令
 * 与同一幂等键仅同键重放。解 raw 后按分支等价：
 * - 业务失败（core preserveResultError 分支，instance.ts:166）：BusinessError
 *   以 resData.code 构造且 raw=同一 resData，故 raw 是数值 code 对象且其 code
 *   与错误对象自身数值 code 相等 → 未知=false（与旧一致）；
 * - 本地守卫错误（api 层 localGuardError，自带数值 code 与 .data）：无 raw
 *   原样返回，数值 code → 未知=false（与旧一致）；
 * - 传输失败 / HTTP 错误（instance.ts 错误拦截分支，code=HTTP 状态码，
 *   raw=axios 错误或非 200 响应体）：raw 非数值 code 对象，或数值 code 与
 *   错误对象 code（HTTP 状态）不等 → 未知=true（旧路径 HTTP 4xx/5xx reject
 *   的 AxiosError 顶层数值 code 恒缺，同样判未知；即使网关在非 200 响应里
 *   回数值 code JSON，也绝不误判为「业务已知」而跳过同键重放）。
 */
export function isUnknownSelfFormResult(error: unknown): boolean {
  const result = preservedResultOf(error)
  if (
    result &&
    typeof result === 'object' &&
    typeof (result as { code?: unknown }).code === 'number'
  ) {
    // raw 携带数值 code：仅当错误对象自身数值 code 与 raw.code 相等
    // （preserveResultError 分支原样复制 resData.code）才认业务已知。
    const wrapper = error as { code?: unknown } | null
    return !(
      typeof wrapper?.code === 'number' && wrapper.code === (result as { code: number }).code
    )
  }
  return true
}

/**
 * 服务端关闭家族（旧 SelfForm.vue:1170-1172/1230-1232 原样承接）：FROZEN
 * 集合之外，本页额外把 PERF_PERIOD_CLOSED / PERF_HARD_LOCKED /
 * PERF_ALREADY_COMPLETED / PERF_STAGE_CLOSED 视为关闭态置 closedByServer。
 */
export function isSelfFormClosedByServer(error: unknown): boolean {
  const result = preservedResultOf(error)
  const reason = reasonOf(result)
  return (
    isFrozenError(result) ||
    reason === 'PERF_PERIOD_CLOSED' ||
    reason === 'PERF_HARD_LOCKED' ||
    reason === 'PERF_ALREADY_COMPLETED' ||
    reason === 'PERF_STAGE_CLOSED'
  )
}
