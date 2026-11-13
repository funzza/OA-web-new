/**
 * KPI_ADJUSTMENT_V1 结构化配置 ⇄ formJson 双向转换（T-0041，D13 路线 A）
 *
 * 本文件是自研轻量结构化设计器的文档层核心：把「KPI 行结构化配置」生成为
 * 完整 VForm JSON 文档，以及把文档反解析回结构化配置，并要求往返无损。
 * 不做自由拖拽画布、不迁旧 UMD、不引入 vform3-builds（任务卡 §5.1）。
 *
 * 结构权威（只读参照，均不修改）：
 * - 旧 scaffold：`src/views/performance/v2/templates/kpi-adjustment-v1-scaffold.json`
 *   （结构等价 TS 字面量见 `kpi-adjustment-scaffold.ts`）——唯一新建外壳
 * - 旧前端：`templateModel.js:190-231`（collectBusinessWidgets /
 *   describeDocumentShape；4n+14 与 14 绑定字段的位置口径）
 * - 后端：`PerformanceV2KpiAdjustmentV1Binding.java`（形状/绑定/组件 id 的最终权威：
 *   标记 :50-53、固定 14 名顺序 :59-70、业务件类型白名单 :79-84、布局件白名单 :91-95、
 *   id 文本非空唯一 :528,543,660-676、4n+14 且 n≥1 :559-573、位置名策略 :585-632）
 *
 * 形状要点（scaffold 实测）：
 * - 顶层仅 `formConfig` + `widgetList`；widgetList 长度 1，唯一 `type=table`
 * - 首表行数 = 18 个固定结构行 + 每个 KPI 2 行（占位描述行 + 4 绑定字段行）；
 *   scaffold（n=1）即 20 行
 * - 固定结构行：标题、员工信息（staffInfo）、节标题 A/B、两级表头、小计/总计标签
 * - 业务字段行：`type=textarea`，全文档业务件 = 4n + 14，n = KPI 行数且 n≥1
 *
 * 文件拆分（D18 单文件 ≤400 行）：
 * - 本文件：结构化类型、常量、**反解析**（formJson → 结构化配置）
 * - `kpi-adjustment-scaffold.ts`：新建脚手架（旧 kpi-adjustment-v1-scaffold.json 的
 *   结构等价 TS 字面量，键序/值/层级逐字承接）
 * - `kpi-adjustment-document.ts`：**生成**（结构化配置 → formJson）与结构自检
 */
import { TEMPLATE_FIXED_BINDINGS } from './template-model'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'
import { BUSINESS_WIDGET_TYPES } from './kpi-adjustment-document'

export {
  KPI_SCHEMA_MARKER,
  KPI_SCHEMA_VALUE,
  BUSINESS_WIDGET_TYPES,
  STAFF_INFO_WIDGET_ID
} from './kpi-adjustment-document'
export {
  buildKpiAdjustmentDocument,
  buildNormalizedKpiAdjustmentDocument,
  createScaffoldDocument,
  validateKpiAdjustmentStructure,
  firstKpiStructureViolationMessage
} from './kpi-adjustment-document'
export type { KpiStructureViolation, KpiStructureValidation } from './kpi-adjustment-document'

/** 单条 KPI 行的结构化配置（序号由位置自动生成，不存储） */
export interface KpiRowConfig {
  /** 指标名称 */
  name: string
  /** 权重（scaffold 中为 static-text 占位文本） */
  weight: string
  /** 考核标准 */
  standard: string
}

/** KPI_ADJUSTMENT_V1 结构化配置 */
export interface KpiAdjustmentStructure {
  kpiRows: KpiRowConfig[]
}

/** 动态 KPI 绑定四条正则（旧 vformDocumentAdapter.js:278-281） */
const KPI_BINDING_PATTERNS = [
  /^self_kpi_\d+_score$/,
  /^self_kpi_\d+_completion$/,
  /^evaluator_kpi_\d+_score$/,
  /^evaluator_kpi_\d+_remark$/
]

/* ============================ 反解析：formJson → 结构化配置 ============================ */

/** 取首个 type=table 的顶层 widget（后端 findFirstTable 同语义） */
function findFirstTable(doc: VFormDocument): VFormWidget | null {
  const list = Array.isArray(doc.widgetList) ? (doc.widgetList as VFormWidget[]) : []
  for (const widget of list) {
    if (widget && widget.type === 'table') return widget
  }
  return null
}

/** 绑定名匹配动态 KPI 四条模式之一（旧 isKpiAdjustmentBindingName 的动态部分） */
export function isKpiBindingName(name: unknown): boolean {
  if (!name || typeof name !== 'string') return false
  return KPI_BINDING_PATTERNS.some((pattern) => pattern.test(name))
}

/** 绑定名是 14 个固定绑定之一 */
export function isFixedBindingName(name: unknown): boolean {
  if (typeof name !== 'string') return false
  return (TEMPLATE_FIXED_BINDINGS as readonly string[]).indexOf(name) !== -1
}

/**
 * 从完整文档反解析 KPI 行结构化配置。
 *
 * 定位策略（结构化、与 id 方案无关）：KPI 绑定字段行 = 首表内**含任一词
 * 匹配动态 KPI 绑定名的 business widget** 的行；其紧邻的上一行即该 KPI 的
 * 占位描述行，该行 4 个 static-text 的 textContent 依次为序号/指标名称/
 * 权重/考核标准。该策略对 scaffold（n=1）与任意 n 的生成文档均成立。
 *
 * @throws 文档不含 KPI 绑定字段行（n=0）时抛出 Error（后端同样要求 n≥1）
 */
export function parseKpiAdjustmentStructure(documentJson: unknown): KpiAdjustmentStructure {
  if (!isCompleteVFormDocument(documentJson)) {
    throw new Error('模板文档不是可解析的表单结构')
  }
  const doc = documentJson as VFormDocument
  const table = findFirstTable(doc)
  if (!table) throw new Error('模板文档缺少考核表表格')
  const rows = Array.isArray(table.rows) ? table.rows : []

  const kpiRows: KpiRowConfig[] = []
  for (let index = 0; index < rows.length; index += 1) {
    const widgets = rowWidgets(rows[index])
    const hasKpiBinding = widgets.some(
      (widget) =>
        BUSINESS_WIDGET_TYPES[String(widget.type)] === true &&
        isKpiBindingName(widget.options && widget.options.name)
    )
    if (!hasKpiBinding) continue
    // 描述行是绑定行的紧邻上一行
    const descWidgets = index > 0 ? rowWidgets(rows[index - 1]) : []
    const texts = descWidgets
      .filter((widget) => widget.type === 'static-text')
      .map((widget) => textOf(widget))
    kpiRows.push({
      name: texts[1] ?? '',
      weight: texts[2] ?? '',
      standard: texts[3] ?? ''
    })
  }
  if (kpiRows.length === 0) {
    throw new Error('模板文档未包含任何 KPI 指标行')
  }
  return { kpiRows }
}

/** 一行的全部 widget（rows[i].cols[*].widgetList[*]） */
function rowWidgets(row: unknown): VFormWidget[] {
  if (!row || typeof row !== 'object') return []
  const cols = (row as { cols?: unknown }).cols
  if (!Array.isArray(cols)) return []
  const out: VFormWidget[] = []
  cols.forEach((col) => {
    if (!col || typeof col !== 'object') return
    const list = (col as { widgetList?: unknown }).widgetList
    if (!Array.isArray(list)) return
    list.forEach((widget) => {
      if (widget && typeof widget === 'object') out.push(widget as VFormWidget)
    })
  })
  return out
}

/** static-text 的设计文本 */
function textOf(widget: VFormWidget): string {
  const content = widget.options && (widget.options as Record<string, unknown>).textContent
  return typeof content === 'string' ? content : ''
}

/** 最小完整文档判定（旧 isCompleteDocument 同语义） */
function isCompleteVFormDocument(documentJson: unknown): boolean {
  if (!documentJson || typeof documentJson !== 'object' || Array.isArray(documentJson)) return false
  const doc = documentJson as { widgetList?: unknown; formConfig?: unknown }
  return (
    Array.isArray(doc.widgetList) && doc.formConfig !== null && typeof doc.formConfig === 'object'
  )
}

/** 归一化入口再导出（供页面/组件统一经本模块拿适配层） */
export { normalizeVFormDocument }
