/**
 * KPI_ADJUSTMENT_V1 冻结页面的可复用评分表校验与合计行投影（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/scoreFormValidation.js`（只读参照
 * 76d3468 基准，399 行，行为零改动；`collectBusinessWidgets` 改从公共层
 * `@/flow/dynamic-form` 的 documentModel 导入，D13 口径留在绩效侧）。
 *
 * 分类与 `scorePreview.ts` 的冻结算式完全一致（computeLiveScoreTotal +
 * parseScoreInteger），页面门禁、即时预览带与本行级清单对边界永不分歧。
 * 绑定映射为可见 KPI 行号（`考核项<n>`）或固定 加分/减分 标签；缺失绑定
 * 绝不泄露内部键。
 *
 * 合计行投影把预览数字写入快照的只读在文合计行（仅展示投影：行值永不是
 * 可序列化负载字段，两页的保存体由固定字段白名单构建，服务端合计仍是唯一
 * 权威数字）。整表 setFormData 只改渲染器内部 model 且可能不广播到嵌套
 * textarea 的本地 fieldModel，因此写入走 setFieldValue/getWidgetRef——
 * 与 locateScoreField 相同的 refList 路径。
 */
import { collectBusinessWidgets } from '@/flow/dynamic-form'
import { computeLiveScoreTotal, parseScoreInteger } from './scorePreview'
import type { ScoreFormDataMap, ScoreFormFieldValue } from './scorePreview'
import type { VFormDocument } from '@/flow/dynamic-form'

export type { ScoreFormDataMap, ScoreFormFieldValue }

const KPI_TOTAL_MAX = 100
const BONUS_MAX = 20

/** 员工名无法解析时的中性非数值占位（旧 :34） */
export const UNRESOLVED_NAME_PLACEHOLDER = '未命名员工'

/** 在文合计未知/未推导时的面板标记（旧 :37） */
export const UNKNOWN_TOTAL_DISPLAY = '—'

/** locateScoreField 施加的持久定位环 DOM class（旧 :40） */
export const LOCATE_HIGHLIGHT_CLASS = 'perf-locate-highlight'

/** 渲染器弱契约（与本仓 VFormJsonRenderer expose 形状对应，旧代码按防御式访问） */
export interface ScoreRendererLike {
  getWidgetRef?(name: string): {
    $el?: HTMLElement
    focus?: () => void
    fieldModel?: unknown
    setValue?: (v: unknown) => void
  } | null
  setFieldValue?(name: string, value: unknown): void
  setFormData?(data: ScoreFormDataMap): void
  getFormData?(needValidation: boolean): unknown
}

/** locateScoreField 返回 */
export interface LocateScoreFieldResult {
  focused: boolean
  located: boolean
}

/** classifyScoreForm 行级问题项 */
export interface ScoreIssueItem {
  binding: string | null
  label: string
  kind: 'missing' | 'invalid'
  message: string
}

/** classifyScoreForm 返回 */
export interface ClassifyScoreFormResult {
  status: 'OK' | 'INCOMPLETE' | 'INVALID'
  valid: boolean
  items: ScoreIssueItem[]
}

/** classifyScoreForm / projectDocumentTotals 公共入参 */
export interface ScoreFormInput {
  scoreKeys?: string[]
  keyPrefix?: string
  formData?: ScoreFormDataMap | null
  documentJson?: VFormDocument | null
}

function clearLocateHighlights(root: ParentNode | null): void {
  let index: number
  if (!root || typeof root.querySelectorAll !== 'function') return
  const previous = root.querySelectorAll('.' + LOCATE_HIGHLIGHT_CLASS)
  for (index = 0; index < previous.length; index++) {
    previous[index].classList.remove(LOCATE_HIGHLIGHT_CLASS)
  }
}

/**
 * 在已挂载渲染器面上定位一个分数绑定，不触碰 vendored bundle（旧 :69-107）。
 * 先取 widget ref；无法聚焦时仍滚动进视野并保留持久高亮，报告 focused=false，
 * 页面绝不虚报未执行的聚焦。
 */
export function locateScoreField(options: {
  renderer?: ScoreRendererLike | null
  binding?: string
  highlightRoot?: ParentNode | null
}): LocateScoreFieldResult {
  const renderer = options && options.renderer
  const binding = options && options.binding
  let widgetRef: { $el?: HTMLElement; focus?: () => void } | null = null
  let element: HTMLElement | undefined | null = null
  let focused = false
  const root = (options && options.highlightRoot) || null
  if (!renderer || !binding || typeof binding !== 'string') {
    return { focused: false, located: false }
  }
  if (typeof renderer.getWidgetRef === 'function') {
    try {
      widgetRef = renderer.getWidgetRef(binding)
    } catch {
      widgetRef = null
    }
  }
  if (widgetRef && widgetRef.$el) element = widgetRef.$el
  if (root) clearLocateHighlights(root)
  if (element && typeof element.scrollIntoView === 'function') {
    try {
      element.scrollIntoView({ block: 'center' })
    } catch {
      element.scrollIntoView()
    }
  }
  if (element && typeof element.classList !== 'undefined' && element.classList.add) {
    element.classList.add(LOCATE_HIGHLIGHT_CLASS)
  }
  if (widgetRef && typeof widgetRef.focus === 'function') {
    try {
      widgetRef.focus()
      focused = true
    } catch {
      focused = false
    }
  }
  return { focused, located: Boolean(element || focused) }
}

/**
 * 分数绑定的可见标签：稳定 KPI 行序号或固定 加分/减分（旧 :115-123）。
 * 原始绑定键绝不面向用户。
 */
export function scoreFieldLabel(binding: unknown): string {
  if (!binding || typeof binding !== 'string') return ''
  const match = /^[a-z]+_kpi_(\d+)_score$/.exec(binding)
  if (match) return '考核项' + match[1]
  if (/^[a-z]+_bonus_score$/.test(binding)) return '加分'
  if (/^[a-z]+_deduction_score$/.test(binding)) return '减分'
  return binding
}

/**
 * 用与 computeLiveScoreTotal 相同的冻结预览规则，把实时分数输入分类为
 * 简洁的缺失/无效行级清单（旧 :139-210）。不完整/无效表单本地零请求
 * 阻断保存/提交。
 */
export function classifyScoreForm(options: ScoreFormInput): ClassifyScoreFormResult {
  const scoreKeys = (options && options.scoreKeys) || []
  const keyPrefix = (options && options.keyPrefix) || 'self_'
  const data = (options && options.formData) || {}
  const items: ScoreIssueItem[] = []
  let kpiTotal = 0
  let hasInvalid = false
  let index: number
  let key: string
  let label: string
  let value: unknown
  let parsed: number | null

  function issue(
    kind: 'missing' | 'invalid',
    binding: string | null,
    entryLabel: string,
    message: string
  ) {
    items.push({
      binding: binding || null,
      label: entryLabel || label || '',
      kind,
      message
    })
    if (kind === 'invalid') hasInvalid = true
  }

  for (index = 0; index < scoreKeys.length; index++) {
    key = scoreKeys[index]
    label = scoreFieldLabel(key)
    value = data[key]
    parsed = parseScoreInteger(value)
    if (parsed === null) {
      if (value === null || value === undefined || value === '' || String(value).trim() === '') {
        issue('missing', key, label, label + '分数未填写')
      } else {
        issue('invalid', key, label, label + '分数需填写整数')
      }
      continue
    }
    if (parsed < 0) {
      issue('invalid', key, label, label + '分数不能为负数')
    }
    kpiTotal += parsed
  }
  if (kpiTotal > KPI_TOTAL_MAX) {
    issue('invalid', null, '各项分数合计', '各项分数合计不能超过 ' + KPI_TOTAL_MAX)
  }

  const bonus = parseScoreInteger(data[keyPrefix + 'bonus_score'])
  const deduction = parseScoreInteger(data[keyPrefix + 'deduction_score'])
  if (bonus === null) {
    issue('missing', keyPrefix + 'bonus_score', '加分', '加分未填写')
  } else if (bonus < 0 || bonus > BONUS_MAX) {
    issue('invalid', keyPrefix + 'bonus_score', '加分', '加分需为 0 ~ ' + BONUS_MAX + ' 的整数')
  }
  if (deduction === null) {
    issue('missing', keyPrefix + 'deduction_score', '减分', '减分未填写')
  } else if (deduction < 0) {
    issue('invalid', keyPrefix + 'deduction_score', '减分', '减分不能为负数')
  }

  return {
    status: items.length === 0 ? 'OK' : hasInvalid ? 'INVALID' : 'INCOMPLETE',
    valid: items.length === 0,
    items
  }
}

/**
 * 快照实际携带的在文只读合计行绑定（旧 :219-232），按文档顺序返回。
 */
export function documentTotalKeys(documentJson: unknown, keyPrefix: string): string[] {
  const keys: string[] = []
  if (!documentJson || typeof documentJson !== 'object') return keys
  collectBusinessWidgets(documentJson as VFormDocument).forEach(function (widget) {
    const name = widget.options && widget.options.name
    if (!name) return
    if (
      name === keyPrefix + 'kpi_score_total' ||
      name === keyPrefix + 'adjustment_score_total' ||
      name === keyPrefix + 'total_score'
    ) {
      keys.push(name)
    }
  })
  return keys
}

/**
 * 把实时预览投影进快照只读合计行（旧 :248-275）。仅修补文档实际携带的行；
 * 预览非 OK 时每个携带行变为中性 '—'，不完整/无效表单绝不在文档内显示
 * 陈旧或半推导数字。返回 binding → 展示值 patch（可能为空）。
 */
export function projectDocumentTotals(options: ScoreFormInput): ScoreFormDataMap {
  const scoreKeys = (options && options.scoreKeys) || []
  const keyPrefix = (options && options.keyPrefix) || 'self_'
  const data = (options && options.formData) || {}
  const documentJson = options && options.documentJson
  const patch: ScoreFormDataMap = {}
  const kpiKey = keyPrefix + 'kpi_score_total'
  const adjustmentKey = keyPrefix + 'adjustment_score_total'
  const totalKey = keyPrefix + 'total_score'
  const totals = documentTotalKeys(documentJson, keyPrefix)

  const preview = computeLiveScoreTotal({ scoreKeys, keyPrefix, formData: data })
  if (totals.indexOf(kpiKey) !== -1) {
    patch[kpiKey] = preview.status === 'OK' ? preview.kpiTotal : UNKNOWN_TOTAL_DISPLAY
  }
  if (totals.indexOf(adjustmentKey) !== -1) {
    patch[adjustmentKey] = preview.status === 'OK' ? preview.adjustment : UNKNOWN_TOTAL_DISPLAY
  }
  if (totals.indexOf(totalKey) !== -1) {
    patch[totalKey] = preview.status === 'OK' ? preview.total : UNKNOWN_TOTAL_DISPLAY
  }
  return patch
}

/**
 * 合计行 patch 合入工作表单数据（旧 :285-295）。至少一个投影值变化时返回
 * 新对象；无变化返回 null，调用方可跳过渲染器写入，保持编辑反馈环有界。
 */
export function applyTotalPatch(
  formData: ScoreFormDataMap | null | undefined,
  patch: ScoreFormDataMap | null
): ScoreFormDataMap | null {
  let changed = false
  const next: ScoreFormDataMap = Object.assign({}, formData || {})
  if (patch) {
    Object.keys(patch).forEach(function (key) {
      if (next[key] !== patch[key]) {
        next[key] = patch[key]
        changed = true
      }
    })
  }
  return changed ? next : null
}

function displayText(value: unknown): string {
  return value == null ? '' : String(value)
}

function widgetRefOf(
  renderer: ScoreRendererLike | null,
  binding: string
): ReturnType<NonNullable<ScoreRendererLike['getWidgetRef']>> {
  if (!renderer || typeof renderer.getWidgetRef !== 'function') return null
  try {
    return renderer.getWidgetRef(binding)
  } catch {
    return null
  }
}

function nativeEditorOf(
  element: HTMLElement | undefined | null
): HTMLTextAreaElement | HTMLInputElement | null {
  if (!element) return null
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement) {
    return element
  }
  if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT')
    return element as HTMLTextAreaElement | HTMLInputElement
  if (typeof element.querySelector !== 'function') return null
  return (element.querySelector('textarea') || element.querySelector('input')) as
    HTMLTextAreaElement | HTMLInputElement | null
}

/**
 * 把一个仅展示合计写进用户实际看到的已挂载 widget（旧 :328-346）。
 * 优先逐字段 API；回退本地 fieldModel 与原生 textarea，避免 `$children`
 * 广播丢失留下陈旧单元格。原生直赋不触发 input/change，formChange 环保持有界。
 * 返回 true 表示至少执行了一次字段级写入（旧实现只要 ref 存在即置 true，
 * 该口径原样保留并登记于核对表六-10）。
 */
function writeOneDocumentTotal(
  renderer: ScoreRendererLike,
  binding: string,
  value: unknown
): boolean {
  const widgetRef = widgetRefOf(renderer, binding)
  let native: HTMLTextAreaElement | HTMLInputElement | null
  let wrote = false
  if (typeof renderer.setFieldValue === 'function') {
    renderer.setFieldValue(binding, value)
    wrote = true
  } else if (widgetRef && typeof widgetRef.setValue === 'function') {
    widgetRef.setValue(value)
    wrote = true
  }
  if (widgetRef) {
    if (widgetRef.fieldModel !== value) widgetRef.fieldModel = value
    native = nativeEditorOf(widgetRef.$el)
    if (native && native.value !== displayText(value)) native.value = displayText(value)
    wrote = true
  }
  return wrote
}

/**
 * 把合计行 patch 写入实时渲染器，不经整表 setFormData（旧 :355-385）。
 * 调用方须持有 applyingForm（或等价物），防止字段 formChange 在写入中途
 * 重入页面处理器。
 */
export function writeDocumentTotals(
  renderer: ScoreRendererLike | null,
  patch: ScoreFormDataMap | null
): void {
  let wroteViaField = false
  let current: unknown
  if (!renderer || !patch) return
  const keys = Object.keys(patch)
  if (keys.length === 0) return
  keys.forEach(function (binding) {
    if (writeOneDocumentTotal(renderer, binding, patch[binding])) wroteViaField = true
  })
  if (wroteViaField) return
  if (typeof renderer.setFormData !== 'function') return
  const data: ScoreFormDataMap = {}
  if (typeof renderer.getFormData === 'function') {
    try {
      current = renderer.getFormData(false)
    } catch {
      current = null
    }
    if (
      current &&
      typeof current === 'object' &&
      typeof (current as Promise<unknown>).then !== 'function'
    ) {
      const currentMap = current as ScoreFormDataMap
      Object.keys(currentMap).forEach(function (key) {
        data[key] = currentMap[key]
      })
    }
  }
  keys.forEach(function (binding) {
    data[binding] = patch[binding]
  })
  renderer.setFormData(data)
}

/** 旧 default 汇总导出对象（保形） */
export const scoreFormValidation = {
  UNRESOLVED_NAME_PLACEHOLDER,
  UNKNOWN_TOTAL_DISPLAY,
  LOCATE_HIGHLIGHT_CLASS,
  scoreFieldLabel,
  classifyScoreForm,
  documentTotalKeys,
  projectDocumentTotals,
  applyTotalPatch,
  writeDocumentTotals,
  locateScoreField
}
