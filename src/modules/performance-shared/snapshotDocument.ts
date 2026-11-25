/**
 * 绩效 V2 模板快照解析、控件树遍历与缺值占位展示（无角色耦合底座）
 *
 * 收敛来源（phase0-code-and-type-baseline.md §5.1.1 表 5-1 序号 10）：
 * - `evaluatorScoreDocument.ts:57,154,207`
 * - `personalResultFormViewRuntime.ts:58,94,126`
 * - `selfFormModel.ts:63,112,160`
 * - `evaluatorScoreSubset.ts:78,97,153`
 *
 * 角色可编辑绑定谓词（自评 / 考评人 / HR 只读）由各业务模块自行注入，本文件零角色耦合。
 */
import {
  isCompleteDocument,
  normalizeVFormDocument,
  omitUnboundRuntimeInputs,
  type VFormDocument
} from '@/flow/dynamic-form'

/** KPI 调整考核表冻结模板 Schema 标识 */
export const KPI_ADJUSTMENT_SCHEMA = 'KPI_ADJUSTMENT_V1'

/** 快照表单展示层标量联合 */
export type SnapshotDisplayPrimitive = string | number | boolean

/** 快照控件选项（覆盖绩效动态表单全部已知字段，零弱类型索引签名） */
export interface SnapshotWidgetOptions {
  name?: string
  textContent?: string
  label?: string
  hidden?: boolean
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  placeholder?: string
  defaultValue?: unknown
  colspan?: number
  rowspan?: number
  cellWidth?: string
  cellHeight?: string
  wordBreak?: boolean
  customClass?: string
}

/** 快照表格容器行节点 */
export interface SnapshotTableRow {
  id?: string
  merged?: boolean
  cols?: SnapshotWidgetNode[]
}

/** 无角色耦合的 VForm 快照控件节点 */
export interface SnapshotWidgetNode {
  id?: string
  type: string
  category?: string
  icon?: string
  formItemFlag?: boolean
  internal?: boolean
  merged?: boolean
  options?: SnapshotWidgetOptions
  rows?: SnapshotTableRow[]
  cols?: SnapshotWidgetNode[]
  tabs?: SnapshotWidgetNode[]
  widgetList?: SnapshotWidgetNode[]
}

/** 快照顶层 `formConfig` */
export interface SnapshotFormConfig {
  modelName?: string
  refName?: string
  rulesName?: string
  labelWidth?: number | string
  labelPosition?: 'left' | 'right' | 'top'
  size?: '' | 'default' | 'small' | 'large'
  gutter?: number
  performanceTemplateSchema?: string
}

/** 无角色耦合的 VForm 快照文档 */
export interface SnapshotDocument {
  formConfig: SnapshotFormConfig
  widgetList: SnapshotWidgetNode[]
}

/**
 * 解析不可变模板快照文档：
 * - 接受 JSON 字符串或已解析对象；
 * - 校验 `isCompleteDocument` 结构完整且 `formConfig.performanceTemplateSchema` 匹配
 *   `expectedSchema`（默认 `'KPI_ADJUSTMENT_V1'`；传 `null` 可跳过 schema 核对）；
 * - 任何解析或校验失败均安全返回 `null`。
 */
export function parseSnapshotDocument(
  raw: unknown,
  expectedSchema: string | null = KPI_ADJUSTMENT_SCHEMA
): SnapshotDocument | null {
  let documentJson: unknown = raw
  if (typeof raw === 'string') {
    try {
      documentJson = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isCompleteDocument(documentJson)) {
    return null
  }
  const formConfig: unknown = Reflect.get(documentJson, 'formConfig')
  if (formConfig === null || typeof formConfig !== 'object' || Array.isArray(formConfig)) {
    return null
  }
  if (expectedSchema !== null) {
    const schema: unknown = Reflect.get(formConfig, 'performanceTemplateSchema')
    if (schema !== expectedSchema) {
      return null
    }
  }
  return documentJson as SnapshotDocument
}

/**
 * 递归遍历快照文档中的全部 widget 节点（覆盖 `widgetList` / `rows` / `cols` / `tabs` 等全部子键，
 * 跳过 `options` 防止下探选项元数据），对每个具备 `type` 与对象 `options` 的节点调用 `visit`。
 */
export function walkWidgets(node: unknown, visit: (widget: SnapshotWidgetNode) => void): void {
  if (!node) {
    return
  }
  if (Array.isArray(node)) {
    node.forEach((item) => walkWidgets(item, visit))
    return
  }
  if (typeof node !== 'object') {
    return
  }
  const typeValue: unknown = Reflect.get(node, 'type')
  const optionsValue: unknown = Reflect.get(node, 'options')
  if (
    typeof typeValue === 'string' &&
    typeValue.length > 0 &&
    optionsValue !== null &&
    typeof optionsValue === 'object' &&
    !Array.isArray(optionsValue)
  ) {
    visit(node as SnapshotWidgetNode)
  }
  Object.keys(node).forEach((key) => {
    if (key === 'options') {
      return
    }
    walkWidgets(Reflect.get(node, key), visit)
  })
}

/**
 * 克隆快照文档并按调用方注入的角色可编辑谓词设置控件禁用态；权威快照对象绝不被原地修改。
 */
export function prepareSnapshotRuntimeDocument(
  documentJson: SnapshotDocument | VFormDocument,
  isEditableBinding: (name: string | undefined) => boolean,
  readOnly: boolean
): VFormDocument {
  const clone = omitUnboundRuntimeInputs(normalizeVFormDocument(documentJson))
  walkWidgets(clone, (widget) => {
    const name = widget.options?.name
    if (!widget.options) {
      widget.options = {}
    }
    if (readOnly || !isEditableBinding(name)) {
      widget.options.disabled = true
    }
  })
  return clone
}

/**
 * 缺值占位展示（防御后端 Jackson `null -> ""` 序列化陷阱，同时显式保留数字 `0` 与布尔 `false`）：
 * - `null`、`undefined`、`""`、`NaN`、`Infinity` 返回 `placeholder`（默认 `'-'`，
 *   业务按需可传入 `'—'` 或 `'暂无'`）；
 * - 有限数字（含 `0`）、非空字符串与布尔值原样保留。
 */
export function displayOrDash(value: unknown, placeholder = '-'): SnapshotDisplayPrimitive {
  if (value === null || value === undefined || value === '') {
    return placeholder
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : placeholder
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value
  }
  return String(value)
}
