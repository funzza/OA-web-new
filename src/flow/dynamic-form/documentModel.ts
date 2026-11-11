/**
 * VForm 文档通用纯函数（T-0035）
 *
 * 移植自旧前端 `src/views/performance/v2/templates/templateModel.js` 中
 * 被文档适配层与绩效共享层共用的三个函数（行为零改动，仅补 TS 类型）：
 * - cloneTemplateDocument（旧 :71-74）
 * - isCompleteDocument（旧 :83-91）
 * - collectBusinessWidgets（旧 :190-208）
 *
 * templateModel 其余设计器域函数（buildCreateBody/lifecycle 等，旧 :102-180）
 * 属 D13 路线 A 设计器范围，归 T-0041，本卡不移植。
 */
import type { VFormDocument, VFormWidget } from './types'

/**
 * 深拷贝模板文档，不触碰内部结构（旧 :71-74：JSON.parse(JSON.stringify)）。
 * 输入为 null/undefined 时原样返回。
 */
export function cloneTemplateDocument<T>(documentJson: T): T {
  if (documentJson === null || documentJson === undefined) return documentJson
  return JSON.parse(JSON.stringify(documentJson)) as T
}

/**
 * 结构守卫：文档是普通对象且 widgetList 为数组、formConfig 为对象
 * （旧 :83-91）。仅为结构检查；KPI_ADJUSTMENT_V1 标记、4n+14 形态、
 * 组件 id 与绑定的权威仍在后端。
 */
export function isCompleteDocument(documentJson: unknown): documentJson is VFormDocument {
  return (
    documentJson !== null &&
    typeof documentJson === 'object' &&
    !Array.isArray(documentJson) &&
    typeof (documentJson as VFormDocument).widgetList === 'object' &&
    (documentJson as VFormDocument).widgetList !== null &&
    Array.isArray((documentJson as VFormDocument).widgetList) &&
    (documentJson as VFormDocument).formConfig !== null &&
    typeof (documentJson as VFormDocument).formConfig === 'object'
  )
}

/**
 * 按文档顺序抽取第一个 table 内的业务输入 widget（旧 :190-208）。
 * 第一个 `type=table` 的 rows->cols->widgetList 为权威位置容器（bridge SPEC §2）；
 * static-text/table-cell/table 三类非业务 widget 跳过。
 */
export function collectBusinessWidgets(
  templateDocument: VFormDocument | null | undefined
): VFormWidget[] {
  const widgets: VFormWidget[] = []
  if (!templateDocument || !Array.isArray(templateDocument.widgetList)) return []
  const table = templateDocument.widgetList.find((w) => w && w.type === 'table')
  if (!table || !Array.isArray(table.rows)) return []
  table.rows.forEach((row) => {
    if (!row || !Array.isArray(row.cols)) return
    row.cols.forEach((col) => {
      if (!col || !Array.isArray(col.widgetList)) return
      col.widgetList.forEach((widget) => {
        if (
          widget &&
          widget.type !== 'static-text' &&
          widget.type !== 'table-cell' &&
          widget.type !== 'table'
        ) {
          widgets.push(widget)
        }
      })
    })
  })
  return widgets
}
