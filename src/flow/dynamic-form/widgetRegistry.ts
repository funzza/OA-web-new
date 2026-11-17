/**
 * VForm formJson widget 类型注册表（T-0035）
 *
 * 依据：旧 vendored bundle 的 widget type 清单与 VForm3 schema
 * （POC widgetRegistry.js 忠实移植，35 项覆盖口径不变），外加本卡三项
 * 生产化修正（POC 已知偏差，核对表三/六-11）：
 *  1. `daterange` 为旧版别名残留字面量，与 `date-range` 同分支渲染；
 *  2. `alert/info/error` 由 POC「registry 标 mapped 但模板无分支」收敛为
 *     el-alert 真实分支（severity 映射），registry 与实现一致；
 *  3. `rich-editor` / `file-upload` / `picture-upload` 由 unsupported 升级为
 *     mapped（本卡交付 RichEditorWidget / UploadWidget，复用既有上传链路，
 *     不引入七牛/又拍 SDK）。
 *
 * support 取值（POC :17-21 口径）：
 *  - 'mapped'    : 已实现 Element Plus 等价渲染
 *  - 'gap'       : 有等价能力但语义/交互需适配（渲染醒目占位，不静默吞掉）
 *  - 'unsupported': 旧 bundle 有、未实现（渲染醒目占位）
 */
import type { WidgetSupportStatus, VFormWidgetOptions, VFormRule } from './types'

export const WIDGET_SUPPORT: Record<string, WidgetSupportStatus> = {
  // ---- 容器类 ----
  table: 'mapped',
  'table-cell': 'mapped',
  grid: 'mapped',
  'grid-col': 'mapped',
  tab: 'mapped',
  'tab-pane': 'mapped',
  card: 'mapped',
  'sub-form': 'gap', // Element Plus 无 sub-form 容器，需自研行编辑表格
  // ---- 字段类 ----
  input: 'mapped',
  textarea: 'mapped',
  number: 'mapped',
  radio: 'mapped',
  checkbox: 'mapped',
  select: 'mapped',
  date: 'mapped',
  'date-range': 'mapped',
  daterange: 'mapped', // 旧 bundle 别名字面量，与 date-range 同分支
  time: 'gap', // Element Plus 用 el-time-picker，valueFormat 语义不同
  'time-range': 'gap',
  switch: 'mapped',
  rate: 'mapped',
  slider: 'mapped',
  color: 'mapped',
  cascader: 'mapped',
  divider: 'mapped',
  'static-text': 'mapped',
  'html-text': 'mapped',
  button: 'gap', // 旧 button widget 绑定事件脚本，functions 字符串不执行、仅展示
  // ---- 上传/富文本类（本卡升级为 mapped）----
  'file-upload': 'mapped',
  'picture-upload': 'mapped',
  'rich-editor': 'mapped',
  // ---- 展示增强类（本卡收敛为真实分支）----
  text: 'mapped',
  alert: 'mapped',
  info: 'mapped',
  error: 'mapped',
  // ---- 其他 ----
  slot: 'unsupported' // 设计器插槽，渲染层以醒目占位提示
}

/** 容器类型 → WidgetNode 分支类型（递归分发口径，与 registry mapped 容器一致） */
export const CONTAINER_WIDGET_TYPES: Record<string, boolean> = {
  table: true,
  grid: true,
  tab: true,
  card: true
}

/**
 * 将 VForm options.rules（async-validator 数组）转换为 Element Plus 规则。
 * 旧 VForm 与 Element UI/Plus 同源 async-validator，type/required/message/
 * pattern/min/max/len 语义一致，因此多数规则原样透传；仅处理
 * VForm 特有 validationHint/requiredHint 映射（POC :74-88 行为）。
 */
export function convertRules(vformRules: unknown): VFormRule[] {
  if (!Array.isArray(vformRules) || vformRules.length === 0) return []
  return vformRules.map((r) => {
    const source = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
    const out: VFormRule = { ...source }
    // VForm 的 requiredHint / validationHint 是提示文案，无校验能力，
    // 原规则没有 message 时转换为 message 使用
    if (out.message == null) {
      if (out.requiredHint) out.message = out.requiredHint
      else if (out.validationHint) out.message = out.validationHint
    }
    return out
  })
}

/** optionItems 选项数据（VForm 的 {label,value} 与 Element Plus 一致，浅拷贝透传） */
export function convertOptionItems(items: unknown): Array<Record<string, unknown>> {
  return Array.isArray(items) ? items.map((it) => ({ ...(it as Record<string, unknown>) })) : []
}

/** date widget 的 VForm format/valueFormat → Element Plus value-format（POC :96-100） */
export function convertDateFormat(options: VFormWidgetOptions | undefined): string {
  const fmt = (options && (options.format || options.valueFormat)) || 'yyyy-MM-dd'
  // VForm 用 'yyyy-MM-dd'，Element Plus 同样支持该格式字符串，可透传
  return String(fmt)
}

/**
 * 将 number/rate/slider 控件绑定值安全归一为有限 Number，
 * 空串/null/undefined/NaN 归一为 undefined，消除 Element Plus el-input-number 类型告警
 */
export function parseFiniteRatingNumber(raw: unknown): number | undefined {
  if (raw === '' || raw === null || raw === undefined) return undefined
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return undefined
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

/** 提取 static-text 内联样式 */
export function buildStaticTextStyle(options: VFormWidgetOptions): Record<string, string> {
  const style: Record<string, string> = {}
  if (options.fontSize) style.fontSize = String(options.fontSize)
  if (options.bold) style.fontWeight = 'bold'
  if (options.textAlign) style.textAlign = String(options.textAlign)
  if (options.columnWidth) style.width = String(options.columnWidth)
  return style
}
