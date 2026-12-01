/**
 * 流程表单字段展示净化与控件辅助纯函数（T-0104）
 * - 为 FlowFieldGrid.vue 与 FieldWidget.vue 共享纯逻辑减负，确保各组件有效行远低于 400 行红线；
 * - 严禁篡改源表单对象提交值：wfTitle 下划线净化与尾部括号单位剥离仅作用于只读展示态与 placeholder。
 */

import type { DatePickerType } from 'element-plus'
import type { SensitiveFieldType } from '@/components/sensitive/OaSensitiveText.vue'
import type { FlowFieldSchema } from '../types'
import type { VFormWidgetOptions } from '../dynamic-form/types'
import { formatDisplayWfTitle } from './flowProgress'

const UNIT_ATOM =
  '(?:万元|亿元|千元|元|‰|%|工作日|小时|分钟|天|日|时|分|秒|周|月|年|人次|人|次|件|套|台|辆|个|项|份|页|张|条|块|根|平方公里|平方米|立方米|公里|公顷|km|cm|mm|m²|m³|㎡|m2|m3|m|米|亩|吨|kg|t|g|ml|l|升|kwh|kw|h|度)'

const TRAILING_UNIT_PATTERN = new RegExp(
  `\\s*[（(]\\s*${UNIT_ATOM}(?:\\s*\\/\\s*${UNIT_ATOM})?\\s*[)）]\\s*$`,
  'i'
)

/**
 * 仅剥离字段标签尾部的常见计量/货币/时间/数量/比例括号单位（含 `/` 复合单位），用于默认 placeholder 去重。
 * 示例：「项目造价（万元）」->「项目造价」、「单价(元/吨)」->「单价」；
 * 非单位业务说明如「签约方(全称)」「合同类型（分类）」「银行账号（对公）」严禁误删。
 * 若剥离后主标签为空（如标签本身为「（万元）」），则保留原文。
 */
export function stripTrailingUnitFromLabel(label: string): string {
  const trimmed = label.trim()
  if (!trimmed) return ''
  const stripped = trimmed.replace(TRAILING_UNIT_PATTERN, '').trim()
  return stripped || trimmed
}

export interface FieldPlaceholderOptions {
  key?: string
  label?: string
  placeholder?: string
  type?: string
  /** 是否剥离 label 尾部括号单位（默认 true；FlowFieldGrid 仅在存在独立 unit 后缀时剥离，避免误删无后缀字段的单位提示） */
  stripUnit?: boolean
}

/**
 * 生成净化后的字段输入占位符：
 * - 若显式提供 placeholder：对 wfTitle 净化尾随 `_` / `__`，其余原样返回；
 * - 未显式提供 placeholder 时：按 stripUnit（默认 true）剥离 label 尾部括号单位后拼接默认引导词，根治单位三连重复。
 */
export function buildFieldPlaceholder(options: FieldPlaceholderOptions): string {
  const explicit = typeof options.placeholder === 'string' ? options.placeholder.trim() : ''
  if (explicit) {
    if (options.key === 'wfTitle') {
      return formatDisplayWfTitle(explicit, explicit)
    }
    return explicit
  }

  const rawLabel = typeof options.label === 'string' ? options.label.trim() : ''
  const shouldStripUnit = options.stripUnit ?? true
  const cleanLabel = shouldStripUnit ? stripTrailingUnitFromLabel(rawLabel) : rawLabel
  const type = options.type || 'text'

  if (type === 'date' || type === 'date-range' || type === 'daterange') {
    return '选择日期'
  }

  if (!cleanLabel) {
    return ''
  }

  if (type === 'select' || type === 'dict-select' || type === 'cascader') {
    return `请选择${cleanLabel}`
  }

  return `请输入${cleanLabel}`
}

export function readModelField(model: object, key: string): unknown {
  return Reflect.get(model, key)
}

export function getFieldStringValue(model: object, field: FlowFieldSchema): string {
  const val = readModelField(model, field.key)
  return val === undefined || val === null ? '' : String(val)
}

export function getFieldNumberOrStringValue(
  model: object,
  field: FlowFieldSchema
): string | number {
  const val = readModelField(model, field.key)
  if (typeof val === 'number' || typeof val === 'string') {
    return val
  }
  return ''
}

export function getFieldSelectValue(
  model: object,
  field: FlowFieldSchema
): string | number | boolean | undefined {
  const val = readModelField(model, field.key)
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val
  }
  return undefined
}

export function getFieldDictValue(model: object, field: FlowFieldSchema): string | number | null {
  const val = readModelField(model, field.key)
  if (typeof val === 'string' || typeof val === 'number') {
    return val
  }
  return null
}

export function getFieldSensitiveType(field: FlowFieldSchema): SensitiveFieldType | null {
  const candidate = field.sensitiveType
  if (
    candidate === 'idCard' ||
    candidate === 'bankCard' ||
    candidate === 'phone' ||
    candidate === 'salary'
  ) {
    return candidate
  }
  return null
}

export function getFieldReadonlyRawValue(
  model: object,
  field: FlowFieldSchema
): string | number | null {
  const displayVal = field.displayKey ? readModelField(model, field.displayKey) : undefined
  const source = displayVal !== undefined ? displayVal : readModelField(model, field.key)
  if (source === undefined || source === null || source === '') {
    return null
  }
  if (typeof source === 'number' || typeof source === 'string') {
    return source
  }
  return String(source)
}

/**
 * 计算 FlowFieldGrid 只读态展示文本：
 * - 对 field.key === 'wfTitle' 自动经 formatDisplayWfTitle 清理尾随 `_` / `__`，绝不改动源 modelValue；
 * - 防御后端 Jackson2Object 全局 `null -> ""` 陷阱，空值统一回退破折号 `—`。
 */
export function getFieldReadonlyDisplayValue(model: object, field: FlowFieldSchema): string {
  if (field.displayKey) {
    const val = readModelField(model, field.displayKey)
    if (val !== undefined) {
      if (val === null || val === '') return '—'
      const text = field.key === 'wfTitle' ? formatDisplayWfTitle(String(val), '—') : String(val)
      if (text === '—') return '—'
      return field.unit ? `${text} ${field.unit}` : text
    }
  }

  const rawVal = readModelField(model, field.key)
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return '—'
  }

  // 若为 select 且配置了 options，但未配单独 displayKey，回退匹配 options 的 label
  if (field.type === 'select' && Array.isArray(field.options)) {
    const match = field.options.find((opt) => String(opt.value) === String(rawVal))
    if (match) {
      return field.unit ? `${match.label} ${field.unit}` : match.label
    }
  }

  const displayText =
    field.key === 'wfTitle' ? formatDisplayWfTitle(String(rawVal), '—') : String(rawVal)
  if (displayText === '—') {
    return '—'
  }

  return field.unit ? `${displayText} ${field.unit}` : displayText
}

/** VForm FieldWidget 辅助：解析 alert/info/error 级别 */
export function resolveVFormAlertSeverity(type: string): 'info' | 'warning' | 'error' | null {
  if (type === 'alert') return 'warning'
  if (type === 'info') return 'info'
  if (type === 'error') return 'error'
  return null
}

/** VForm FieldWidget 辅助：解析日期选择器类型（含旧别名 daterange） */
export function resolveVFormDatePickerType(
  widgetType: string,
  options: VFormWidgetOptions
): DatePickerType {
  if (widgetType === 'date-range' || widgetType === 'daterange') {
    return 'daterange'
  }
  return ((options.type as string) || 'date') as DatePickerType
}

/** VForm FieldWidget 辅助：解析静态文本内容 */
export function resolveVFormStaticText(options: VFormWidgetOptions): string {
  return (
    (options.textContent as string) || (options.title as string) || (options.label as string) || ''
  )
}
