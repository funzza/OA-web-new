/**
 * VForm 文档适配层——归一化递归（T-0035）
 *
 * 忠实移植旧 `frontend/src/views/performance/v2/shared/vformDocumentAdapter.js`
 * （只读参照 76d3468 基准；schema 常量与错误码拆见 documentSchemas.ts /
 * documentErrors.ts，本文件承载递归归一化与运行时剥离，行为零改动）。
 *
 * 背景（LI-047）：KPI_ADJUSTMENT_V1 scaffold 与存储快照缺 vendored widget
 * schema 元数据，适配层克隆输入后仅补缺失的展示元数据，不改动任何已有
 * id / options.name / option 值 / 行列结构 / formConfig 标记；渲染只读不回写。
 */
import {
  CONTAINER_TYPES,
  CONTAINER_CHILD_KEYS,
  DEFAULT_FORM_CONFIG,
  FIELD_SCHEMAS,
  FIXED_KPI_BINDINGS,
  RUNTIME_INPUT_TYPES,
  TABLE_CELL_SCHEMA,
  TABLE_SCHEMA,
  GENERIC_CONTAINER_SCHEMA,
  applySchema,
  fillMissingKeys
} from './documentSchemas'
import {
  VFORM_DOCUMENT_INVALID,
  VFORM_WIDGET_MALFORMED,
  VFORM_WIDGET_TYPE_UNSUPPORTED,
  createVFormDocumentError
} from './documentErrors'
import { cloneTemplateDocument, isCompleteDocument } from './documentModel'
import type { VFormDocument, VFormTableRow, VFormWidget } from './types'

const MALFORMED_MESSAGE = '模板文档组件结构无效，无法渲染'

/**
 * 归一化克隆文档，或返回显式失败（旧 :231-244）。
 * 不修改输入；非适配层校验异常照常 rethrow。
 */
export function tryNormalizeVFormDocument(documentJson: unknown): {
  ok: boolean
  document: VFormDocument | null
  error: Error | null
} {
  try {
    return {
      ok: true,
      document: normalizeVFormDocument(documentJson),
      error: null
    }
  } catch (error) {
    if (error && typeof error === 'object' && (error as Error).name === 'VFormDocumentError') {
      return { ok: false, document: null, error: error as Error }
    }
    throw error
  }
}

/** 克隆并补齐缺失的 vendored 展示元数据（旧 :251-266） */
export function normalizeVFormDocument(documentJson: unknown): VFormDocument {
  if (!isCompleteDocument(documentJson)) {
    throw createVFormDocumentError(VFORM_DOCUMENT_INVALID, '模板文档不是可渲染的表单结构')
  }
  const clone = cloneTemplateDocument(documentJson)
  fillMissingFormConfig(clone)
  const usedIds: Record<string, boolean> = {}
  collectExistingIds(clone, usedIds)
  normalizeWidgetList(clone.widgetList as VFormWidget[], 'w', usedIds)
  return clone
}

/** formConfig 缺失键补齐（DEFAULT_FORM_CONFIG 见 documentSchemas.ts） */
function fillMissingFormConfig(clone: VFormDocument): void {
  if (!clone.formConfig || typeof clone.formConfig !== 'object') {
    clone.formConfig = {}
  }
  fillMissingKeys(clone.formConfig as Record<string, unknown>, DEFAULT_FORM_CONFIG)
}

/** True 当 options.name 是已知 KPI_ADJUSTMENT_V1 绑定（旧 :275-282） */
export function isKpiAdjustmentBindingName(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  if (FIXED_KPI_BINDINGS[name] === true) return true
  return (
    /^self_kpi_\d+_score$/.test(name) ||
    /^self_kpi_\d+_completion$/.test(name) ||
    /^evaluator_kpi_\d+_score$/.test(name) ||
    /^evaluator_kpi_\d+_remark$/.test(name)
  )
}

function isUnboundInputWidget(widget: unknown): boolean {
  if (!widget || typeof widget !== 'object' || Array.isArray(widget)) return false
  const node = widget as VFormWidget
  if (!RUNTIME_INPUT_TYPES[node.type]) return false
  const name = node.options && node.options.name
  return !isKpiAdjustmentBindingName(name)
}

/** 递归剥离数组中未绑定输入 widget（倒序 splice，旧 :291-309） */
function stripUnboundInputWidgets(node: unknown): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach(stripUnboundInputWidgets)
    return
  }
  Object.keys(node as Record<string, unknown>).forEach((key) => {
    const value = (node as Record<string, unknown>)[key]
    if (!Array.isArray(value)) {
      stripUnboundInputWidgets(value)
      return
    }
    const list = value as unknown[]
    for (let index = list.length - 1; index >= 0; index -= 1) {
      if (isUnboundInputWidget(list[index])) list.splice(index, 1)
    }
    list.forEach(stripUnboundInputWidgets)
  })
}

/**
 * 返回移除未绑定输入 widget 的运行时文档克隆（旧 :320-325）。
 * 静态文本、表格、已绑定输入保留；输入不被修改。模板设计与模板详情不得调用。
 */
export function omitUnboundRuntimeInputs<T>(documentJson: T): T {
  const clone = cloneTemplateDocument(documentJson)
  if (!clone || typeof clone !== 'object') return clone
  stripUnboundInputWidgets(clone)
  return clone
}

/** 已用 id 收集：跳过 options 键（旧 :343-354） */
function collectExistingIds(node: unknown, usedIds: Record<string, boolean>): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    node.forEach((item) => collectExistingIds(item, usedIds))
    return
  }
  const record = node as { id?: unknown; [key: string]: unknown }
  if (isPresentId(record.id)) usedIds[String(record.id)] = true
  Object.keys(record).forEach((key) => {
    if (key === 'options') return
    collectExistingIds(record[key], usedIds)
  })
}

function isPresentId(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value !== ''
  return true
}

/** 缺 id 时按候选名补 id，`-2/-3` 后缀去重（旧 :362-374） */
function assignMissingId(
  node: Record<string, unknown>,
  candidate: string,
  usedIds: Record<string, boolean>
): void {
  if (isPresentId(node.id)) return
  let id = candidate
  let suffix = 2
  while (usedIds[id]) {
    id = candidate + '-' + suffix
    suffix += 1
  }
  node.id = id
  usedIds[id] = true
}

/** widgetList 归一（旧 :376-386）：非数组抛 MALFORMED */
function normalizeWidgetList(list: unknown, path: string, usedIds: Record<string, boolean>): void {
  if (!Array.isArray(list)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  list.forEach((widget, index) => {
    normalizeWidget(widget, path + '-' + index, usedIds)
  })
}

/** 单 widget 归一：容器按类型分派，字段按 schema 补齐，未知类型抛 UNSUPPORTED（旧 :388-433） */
function normalizeWidget(widget: unknown, path: string, usedIds: Record<string, boolean>): void {
  if (!widget || typeof widget !== 'object' || Array.isArray(widget)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  const node = widget as VFormWidget & Record<string, unknown>
  if (typeof node.type !== 'string' || node.type === '') {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  if (node.type === 'table') {
    applySchema(node, TABLE_SCHEMA)
    assignMissingId(node, 'vf-table-' + path, usedIds)
    normalizeTableRows(node, path, usedIds)
    return
  }
  if (node.type === 'table-cell') {
    applySchema(node, TABLE_CELL_SCHEMA)
    assignMissingId(node, 'vf-table-cell-' + path, usedIds)
    if (node.widgetList == null) node.widgetList = []
    normalizeWidgetList(node.widgetList, path + '-c', usedIds)
    return
  }
  if (CONTAINER_TYPES[node.type]) {
    applySchema(node, GENERIC_CONTAINER_SCHEMA)
    assignMissingId(node, 'vf-container-' + path, usedIds)
    const childKeys = CONTAINER_CHILD_KEYS[node.type] || []
    childKeys.forEach((key) => {
      normalizeContainerChildren(node, key, path, usedIds)
    })
    return
  }
  const schema = FIELD_SCHEMAS[node.type]
  if (!schema) {
    throw createVFormDocumentError(
      VFORM_WIDGET_TYPE_UNSUPPORTED,
      '模板文档含有不支持的组件类型，无法渲染'
    )
  }
  applySchema(node, schema)
}

/** table rows 归一（旧 :435-446）：rows 非数组抛 MALFORMED */
function normalizeTableRows(
  table: VFormWidget & Record<string, unknown>,
  path: string,
  usedIds: Record<string, boolean>
): void {
  if (table.rows == null) table.rows = []
  if (!Array.isArray(table.rows)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  table.rows.forEach((row, rowIndex) => {
    normalizeTableRow(row, path + '-r' + rowIndex, usedIds)
  })
}

/** 行归一：id/merged/cols 缺省补齐，col 隐式类型补为 table-cell（旧 :448-471） */
function normalizeTableRow(row: unknown, path: string, usedIds: Record<string, boolean>): void {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  const record = row as VFormTableRow & Record<string, unknown>
  assignMissingId(record, 'vf-table-row-' + path, usedIds)
  if (record.merged === undefined) record.merged = false
  if (record.cols == null) record.cols = []
  if (!Array.isArray(record.cols)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  record.cols.forEach((col, colIndex) => {
    if (
      col &&
      typeof col === 'object' &&
      !Array.isArray(col) &&
      ((col as VFormWidget).type == null || (col as VFormWidget).type === '')
    ) {
      ;(col as VFormWidget).type = 'table-cell'
    }
    normalizeWidget(col, path + '-c' + colIndex, usedIds)
  })
}

/** 泛容器子键归一：tabs 子项隐式 tab-pane、grid cols 隐式 grid-col（旧 :473-490） */
function normalizeContainerChildren(
  widget: VFormWidget & Record<string, unknown>,
  key: string,
  path: string,
  usedIds: Record<string, boolean>
): void {
  if (widget[key] == null) widget[key] = []
  if (!Array.isArray(widget[key])) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, MALFORMED_MESSAGE)
  }
  const impliedType =
    key === 'tabs' ? 'tab-pane' : key === 'cols' && widget.type === 'grid' ? 'grid-col' : null
  const list = widget[key] as unknown[]
  list.forEach((child, index) => {
    if (
      impliedType &&
      child &&
      typeof child === 'object' &&
      !Array.isArray(child) &&
      ((child as VFormWidget).type == null || (child as VFormWidget).type === '')
    ) {
      ;(child as VFormWidget).type = impliedType
    }
    normalizeWidget(child, path + '-' + key.charAt(0) + index, usedIds)
  })
}
