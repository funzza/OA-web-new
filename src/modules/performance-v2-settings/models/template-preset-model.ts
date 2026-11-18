/**
 * 绩效 V2 模板预设（标准母版）模型与来源文档消毒（T-0041 移植）
 *
 * 移植自旧 `src/views/performance/v2/templates/templatePresetModel.js`
 * （只读参照 76d3468578c79a71bf2c14c58f364049fc76109a，238 行），
 * 语义零改动，仅做 TypeScript 类型化与中文 JSDoc。
 *
 * 冻结事实（旧 :1-30 头注释）：
 * - 预设是跨周期标准设计（config_type TEMPLATE_PRESET）：绝不携带
 *   periodType/periodKey/effectiveFromPeriod，绝不绑定员工、绝不推送
 * - 仅 ENABLED 预设可编辑或停用；DISABLED 在管理列表/详情仍可读，
 *   但绝不可选为来源
 * - 创建体恰 `{name, templateDocument}`；更新体恰
 *   `{expectedVersion, name, templateDocument}`（expectedVersion 取详情
 *   rootVersion）；停用体恰 `{expectedVersion, confirm:true, reason}`
 * - 来源文档是服务端消毒过的设计副本，客户端注入前再做一次防御性消毒
 *   （SPEC §5）：证据（vendored UMD `buildDataFromWidget`，
 *   VFormDesigner.umd.js L72566-72640）证明渲染器唯一的可运行值回填源是
 *   表单字段 widget 的 `options.defaultValue`，staffInfo 行是 static-text、
 *   其文本在 `options.textContent`（设计文本）
 * - 门禁（KPI_ADJUSTMENT_V1 + 4n+14 + 固定绑定）保证文档只含 static-text
 *   与 textarea，故「设计态 vs 可运行态」的区分是可靠的，不是启发式
 * - 消毒器保留组件 id、绑定名（options.name）、布局（rows/cols）、静态设计
 *   文本、占位符与展示结构；绝不改绑定名、绝不扁平化文档
 */

import type { VFormDocument } from '@/flow/dynamic-form'

/** 预设状态：可作来源（旧 :33） */
export const PRESET_STATUS_ENABLED = 'ENABLED'

/** 预设状态：不再可选，管理侧仍可读（旧 :36） */
export const PRESET_STATUS_DISABLED = 'DISABLED'

/** 预设状态业务文案（屏幕上不出现技术词）（旧 :39-42） */
export const PRESET_STATUS_LABELS: Record<string, string> = {
  ENABLED: '已启用',
  DISABLED: '已停用'
}

/** 冻结的员工信息行 widget id（旧 :45） */
export const PRESET_STAFF_INFO_WIDGET_ID = 'staffInfo'

/** 预设生命周期动作（旧 :118） */
export type PresetLifecycleAction = 'edit' | 'disable'

/** 预设名称校验结果（旧 :53-61 返回形状） */
export interface PresetNameValidation {
  valid: boolean
  message: string | null
}

/** 预设创建体（旧 buildPresetCreateBody 产物） */
export interface PresetCreateBody {
  name: string
  templateDocument: VFormDocument
}

/** 预设更新体（旧 buildPresetUpdateBody 产物） */
export interface PresetUpdateBody {
  expectedVersion: number
  name: string
  templateDocument: VFormDocument
}

/** 预设停用体（旧 buildPresetDisableBody 产物） */
export interface PresetDisableBody {
  expectedVersion: number
  confirm: boolean
  reason: string
}

/** 最小 widget 节点读取面 */
interface VFormNodeOptions {
  name?: unknown
  label?: unknown
  defaultValue?: unknown
  value?: unknown
  textContent?: unknown
  placeholder?: unknown
  readonly?: unknown
  disabled?: unknown
  hidden?: unknown
}

interface VFormNode {
  id?: unknown
  type?: unknown
  options?: VFormNodeOptions
  rows?: unknown
  cols?: unknown
  widgetList?: unknown
  /** grid 子节点（旧 vformDocumentAdapter.js:473-490 的 cols 键） */
  tabs?: unknown
  textContent?: unknown
  value?: unknown
  formConfig?: unknown
}

/**
 * 校验预设编辑器表单名称（旧 :53-61）。
 * 仅前端即时反馈；后端保存期校验才是最终权威。
 */
export function validatePresetFormName(name: unknown): PresetNameValidation {
  if (!name || String(name).trim() === '') {
    return { valid: false, message: '请填写标准母版名称' }
  }
  if (String(name).trim().length > 100) {
    return { valid: false, message: '标准母版名称不能超过100个字符' }
  }
  return { valid: true, message: null }
}

/**
 * 构造冻结的预设创建体：名称 + 一份完整文档（旧 :71-76）。
 * 无周期、无 expectedVersion——后端一事务建根 + 首个 gated 版本 + active 指针。
 */
export function buildPresetCreateBody(name: unknown, templateDocument: unknown): PresetCreateBody {
  return {
    name: String(name).trim(),
    templateDocument: templateDocument as VFormDocument
  }
}

/**
 * 构造冻结的预设更新体：权威 rootVersion + 名称 + 完整文档（旧 :86-92）。
 * 仅 ENABLED 预设可更新。
 */
export function buildPresetUpdateBody(
  name: unknown,
  templateDocument: unknown,
  rootVersion: number
): PresetUpdateBody {
  return {
    expectedVersion: rootVersion,
    name: String(name).trim(),
    templateDocument: templateDocument as VFormDocument
  }
}

/**
 * 构造冻结的预设停用体：expectedVersion + confirm + reason（旧 :102-108）。
 * 停用仅禁止未来复用；已建普通模板、绑定、运行中表单与结果不受影响。
 */
export function buildPresetDisableBody(rootVersion: number, reason: unknown): PresetDisableBody {
  return {
    expectedVersion: rootVersion,
    confirm: true,
    reason: String(reason).trim()
  }
}

/**
 * 预设生命周期域门（基于权威详情 status）（旧 :122-126）：
 * - edit：预设必须 ENABLED（DISABLED 保持只读）
 * - disable：预设必须 ENABLED
 */
export function canApplyPresetLifecycle(action: string, status: unknown): boolean {
  if (action === 'edit') return status === PRESET_STATUS_ENABLED
  if (action === 'disable') return status === PRESET_STATUS_ENABLED
  return false
}

/**
 * 预设列表行/详情当前是否可选作复用来源（旧 :134-136）。
 * 只提供 ENABLED 预设；DISABLED 是只读历史。
 */
export function isPresetReusable(preset: unknown): boolean {
  if (!preset || typeof preset !== 'object') return false
  return (preset as { status?: unknown }).status === PRESET_STATUS_ENABLED
}

/**
 * 注入前的防御性「仅设计态」消毒（旧 :162-171）。
 *
 * 服务端已发出消毒过的设计副本；本客户端侧通道是 SPEC §5 要求的第二道防线。
 * 工作在深拷贝上，源对象绝不被别名或修改：
 * - staffInfo（id === 'staffInfo'）：清空其文本（options.textContent，另含防御性
 *   顶层 textContent）——该行绝不携带员工姓名
 * - 输入 widget（非 static-text/table/table-cell）：清空可运行回填值——
 *   options.defaultValue（渲染器唯一回填源）、防御性 options.value 与
 *   options.textContent；占位符与其他设计态 options 保留
 * - static-text widget（除 staffInfo）：文本是设计属性（标题行、KPI 名称、权重、
 *   标准、节标签）予以保留；它们没有表单模型、永不被回填
 * - 组件 id、绑定名（options.name）、表格布局与展示结构始终保留
 *
 * @param sourceDocument 服务端消毒过的来源文档
 * @returns 消毒后的深拷贝；入参不是文档对象时返回 null
 */
export function sanitizeSourceDocument(sourceDocument: unknown): VFormDocument | null {
  if (
    !sourceDocument ||
    typeof sourceDocument !== 'object' ||
    Array.isArray(sourceDocument) ||
    !Array.isArray((sourceDocument as VFormNode).widgetList)
  ) {
    return null
  }
  const clone = JSON.parse(JSON.stringify(sourceDocument)) as VFormDocument
  sanitizeWidgetList(clone.widgetList)
  return clone
}

/**
 * 递归消毒一个 widget 列表（旧 :178-184）。容器子键路径：
 * table.rows → cols → widgetList、grid.cols[] → widgetList、
 * tab.tabs[] → widgetList、table-cell.widgetList。
 */
function sanitizeWidgetList(widgets: unknown): void {
  if (!Array.isArray(widgets)) return
  widgets.forEach((widget) => sanitizeWidget(widget))
}

/**
 * 消毒单个 widget 节点（容器递归 + 叶子值清除）（旧 :191-216）。
 *
 * 差异说明（D17.1 口径最小修复，见核对表 ③ #6）：旧实现对 grid/tab 按
 * `widget.widgetList` 递归，而 VForm 真实子键是 grid→`cols[]`、tab→`tabs[]`
 * （同仓 `vformDocumentAdapter.js:473-490` 的 impliedType 逻辑佐证），旧路径
 * 命中不了子节点。本实现按真实子键递归：grid 遍历 `cols[]`、tab 遍历
 * `tabs[]`，对每项（grid-col / tab-pane 容器）递归其 `widgetList`
 * （G6 返工：此前把 col/tab 容器当叶子调 clearWidgetRunValues，嵌套子控件的
 * 运行值仍不被消毒）。
 *
 * 如实说明：当前门禁（KPI_ADJUSTMENT_V1 + 4n+14 + 固定绑定）保证文档只含
 * static-text 与 textarea，grid/tab 容器分支实际不可达，属防御性死路径修正，
 * 行为等价；该口径差异已报主程登记 LI，待 Owner 裁定。
 */
function sanitizeWidget(widget: unknown): void {
  if (!widget || typeof widget !== 'object') return
  const node = widget as VFormNode
  if (node.type === 'table') {
    if (Array.isArray(node.rows)) {
      node.rows.forEach((row) => {
        if (!row || typeof row !== 'object' || !Array.isArray((row as VFormNode).cols)) return
        ;((row as VFormNode).cols as unknown[]).forEach((col) => {
          if (!col || typeof col !== 'object') return
          sanitizeWidgetList((col as VFormNode).widgetList)
        })
      })
    }
    return
  }
  if (node.type === 'table-cell') {
    sanitizeWidgetList(node.widgetList)
    return
  }
  if (node.type === 'grid') {
    // grid 子节点在 cols[]（每项 grid-col 容器自带 widgetList）
    if (Array.isArray(node.cols)) {
      ;(node.cols as unknown[]).forEach((col) => {
        if (!col || typeof col !== 'object') return
        sanitizeWidgetList((col as VFormNode).widgetList)
      })
    }
    return
  }
  if (node.type === 'tab') {
    // tab 子节点在 tabs[]（每项 tab-pane 容器自带 widgetList）
    if (Array.isArray(node.tabs)) {
      ;(node.tabs as unknown[]).forEach((pane) => {
        if (!pane || typeof pane !== 'object') return
        sanitizeWidgetList((pane as VFormNode).widgetList)
      })
    }
    return
  }
  if (node.type === 'static-text') {
    if (node.id === PRESET_STAFF_INFO_WIDGET_ID) {
      clearWidgetRunValues(node)
    }
    return
  }
  clearWidgetRunValues(node)
}

/**
 * 清空单个 widget 上的全部可运行回填值（staffInfo 文本行与输入 widget）
 * （旧 :225-238）。options.defaultValue 是渲染器唯一回填源（上述 UMD 证据）；
 * options.value 与 textContent 为防御性清除。
 */
function clearWidgetRunValues(widget: VFormNode): void {
  if (!widget || typeof widget !== 'object') return
  if (widget.options && typeof widget.options === 'object') {
    delete widget.options.defaultValue
    delete widget.options.value
    widget.options.textContent = ''
  }
  if (Object.prototype.hasOwnProperty.call(widget, 'textContent')) {
    delete widget.textContent
  }
  if (Object.prototype.hasOwnProperty.call(widget, 'value')) {
    delete widget.value
  }
}
