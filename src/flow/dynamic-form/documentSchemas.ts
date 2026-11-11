/**
 * VForm vendored widget schema 缺省元数据（T-0035）
 *
 * 忠实移植旧 `vformDocumentAdapter.js`（只读参照 76d3468 基准）中的
 * schema 常量与「只补缺失不改已有值」工具（旧 :25-205、:327-341、:492-518），
 * 拆出本文件以满足 400 行门禁；归一化递归见 documentAdapter.ts。
 *
 * 背景（LI-047）：KPI_ADJUSTMENT_V1 scaffold 与存储快照缺 vendored widget
 * schema 元数据（容器 category、table/table-cell id 与 options、字段 option
 * 默认值），渲染前由适配层按本文件缺省补齐。
 */
import type { VFormWidget, VFormWidgetOptions } from './types'
import { createVFormDocumentError, VFORM_WIDGET_MALFORMED } from './documentErrors'

/** 旧 :25-40 formConfig 缺失键缺省 */
export const DEFAULT_FORM_CONFIG: Record<string, unknown> = {
  modelName: 'formData',
  refName: 'vForm',
  rulesName: 'rules',
  labelWidth: 80,
  labelPosition: 'left',
  size: '',
  labelAlign: 'label-left-align',
  cssCode: '',
  customClass: [],
  functions: '',
  layoutType: 'PC',
  onFormCreated: '',
  onFormMounted: '',
  onFormDataChange: ''
}

/** 旧 :42-49 table 容器 schema */
export const TABLE_SCHEMA = {
  category: 'container',
  icon: 'table',
  options: {
    name: '',
    hidden: false
  }
}

/** 旧 :51-65 table-cell 容器 schema */
export const TABLE_CELL_SCHEMA = {
  category: 'container',
  icon: 'table-cell',
  internal: true,
  merged: false,
  options: {
    name: '',
    cellWidth: '',
    cellHeight: '',
    colspan: 1,
    rowspan: 1,
    wordBreak: false,
    customClass: ''
  }
}

/** 旧 :67-73 泛容器（grid/tab/card/sub-form）schema */
export const GENERIC_CONTAINER_SCHEMA = {
  category: 'container',
  options: {
    name: '',
    hidden: false
  }
}

/** 旧 :75-157 字段 schema（8 种字段类型的 icon/formItemFlag/options 缺省） */
export const FIELD_SCHEMAS: Record<string, Record<string, unknown>> = {
  textarea: {
    icon: 'textarea-field',
    formItemFlag: true,
    options: {
      name: '',
      inputWidth: '',
      readonly: false
    }
  },
  'static-text': {
    icon: 'static-text',
    formItemFlag: false,
    options: {
      name: '',
      columnWidth: '200px',
      hidden: false,
      textAlign: 'left',
      fontSize: '13px',
      preWrap: true,
      bold: false
    }
  },
  radio: {
    icon: 'radio-field',
    formItemFlag: true,
    options: {
      name: '',
      labelAlign: 'left',
      displayStyle: 'inline'
    }
  },
  date: {
    icon: 'date-field',
    formItemFlag: true,
    options: {
      name: '',
      labelAlign: '',
      type: 'date',
      placeholder: '',
      columnWidth: '200px',
      readonly: false,
      hidden: false,
      clearable: true,
      format: 'yyyy-MM-dd',
      valueFormat: 'yyyy-MM-dd'
    }
  },
  input: {
    icon: 'text-field',
    formItemFlag: true,
    options: {
      name: '',
      type: 'text',
      readonly: false,
      hidden: false
    }
  },
  number: {
    icon: 'number-field',
    formItemFlag: true,
    options: {
      name: '',
      hidden: false
    }
  },
  select: {
    icon: 'select-field',
    formItemFlag: true,
    options: {
      name: '',
      hidden: false
    }
  },
  checkbox: {
    icon: 'checkbox-field',
    formItemFlag: true,
    options: {
      name: '',
      hidden: false
    }
  }
}

/** 旧 :159-167 容器子键表 */
export const CONTAINER_CHILD_KEYS: Record<string, string[]> = {
  'table-cell': ['widgetList'],
  grid: ['cols'],
  'grid-col': ['widgetList'],
  tab: ['tabs'],
  'tab-pane': ['widgetList'],
  card: ['widgetList'],
  'sub-form': ['widgetList']
}

/** 旧 :169-178 容器类型集合 */
export const CONTAINER_TYPES: Record<string, boolean> = {
  table: true,
  'table-cell': true,
  grid: true,
  'grid-col': true,
  tab: true,
  'tab-pane': true,
  card: true,
  'sub-form': true
}

/** 旧 :180-188 运行时输入类型（omitUnboundRuntimeInputs 剥离范围） */
export const RUNTIME_INPUT_TYPES: Record<string, boolean> = {
  textarea: true,
  input: true,
  number: true,
  radio: true,
  checkbox: true,
  select: true,
  date: true
}

/** 旧 :190-205 KPI_ADJUSTMENT_V1 的 14 个固定绑定名 */
export const FIXED_KPI_BINDINGS: Record<string, boolean> = {
  self_kpi_score_total: true,
  evaluator_kpi_score_total: true,
  self_bonus_score: true,
  self_bonus_reason: true,
  evaluator_bonus_score: true,
  evaluator_bonus_reason: true,
  self_deduction_score: true,
  self_deduction_reason: true,
  evaluator_deduction_score: true,
  evaluator_deduction_reason: true,
  self_adjustment_score_total: true,
  evaluator_adjustment_score_total: true,
  self_total_score: true,
  evaluator_total_score: true
}

/** 旧 :337-341 值深拷贝（对象走 JSON 往返，其余原样） */
export function cloneValue<T>(value: T): T {
  if (value === null || value === undefined) return value
  if (typeof value !== 'object') return value
  return JSON.parse(JSON.stringify(value)) as T
}

/** 旧 :327-335 只补缺失键：target 中不存在或为 undefined 的键才写缺省 */
export function fillMissingKeys(
  target: unknown,
  defaults: Record<string, unknown> | null | undefined
): void {
  if (!target || typeof target !== 'object' || Array.isArray(target) || !defaults) return
  const record = target as Record<string, unknown>
  Object.keys(defaults).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(record, key) || record[key] === undefined) {
      record[key] = cloneValue(defaults[key])
    }
  })
}

/** 旧 :507-518 options 必须是普通对象，否则抛 MALFORMED */
export function ensureOptionsObject(widget: VFormWidget): VFormWidgetOptions {
  if (widget.options == null) {
    widget.options = {}
    return widget.options
  }
  if (typeof widget.options !== 'object' || Array.isArray(widget.options)) {
    throw createVFormDocumentError(VFORM_WIDGET_MALFORMED, '模板文档组件结构无效，无法渲染')
  }
  return widget.options as VFormWidgetOptions
}

/** 旧 :492-505 按 schema 只补缺失：category/icon/internal/merged/formItemFlag + options 键 */
export function applySchema(
  widget: VFormWidget,
  schema: Record<string, unknown> | undefined
): void {
  if (!schema) return
  if (schema.category != null && (widget.category == null || widget.category === '')) {
    widget.category = schema.category as string
  }
  if (schema.icon != null && widget.icon == null) widget.icon = schema.icon as string
  if (schema.internal != null && widget.internal == null)
    widget.internal = schema.internal as boolean
  if (schema.merged != null && widget.merged == null) widget.merged = schema.merged as boolean
  if (schema.formItemFlag != null && widget.formItemFlag == null) {
    widget.formItemFlag = schema.formItemFlag as boolean
  }
  const options = ensureOptionsObject(widget)
  fillMissingKeys(options, (schema.options as Record<string, unknown>) || {})
}
