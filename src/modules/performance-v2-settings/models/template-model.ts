/**
 * 绩效 V2 模板配置模型与文档纯函数（T-0041 移植）
 *
 * 移植自旧 `src/views/performance/v2/templates/templateModel.js`
 * （只读参照 76d3468578c79a71bf2c14c58f364049fc76109a，231 行），
 * 语义零改动，仅做 TypeScript 类型化与中文 JSDoc。
 *
 * 冻结事实（旧 :9-25 头注释）：
 * - contentType 恒 'SCORE_TABLE'，evaluationType 恒 'SCORE'，
 *   declaredKpiTotal 恒 100
 * - templateDocument 是完整持久化的 VForm JSON 对象：客户端绝不另建 schema、
 *   不改组件 id/绑定名、不扁平化文档、不只取第一个表
 * - create 提交一份完整文档 + 冻结元数据（无 expectedVersion）
 * - update 提交限于冻结五字段的对象 patch + 详情 rootVersion 作 expectedVersion
 * - 复制 = 权威详情 GET + POST 新根（用户自选目标周期），绝不是客户端版本克隆
 * - 已启用模板不原地编辑：PUT 只由后端草稿变迁追加 DRAFT，历史不可变
 * - 前端 fixture 是唯一新建外壳，不含正式 KPI 业务内容（UI-U18/OD-02）
 */

import type { VFormDocument } from '@/flow/dynamic-form'

/** 冻结的模板内容类型（旧 :28） */
export const TEMPLATE_CONTENT_TYPE = 'SCORE_TABLE'

/** 冻结的模板评价方式（旧 :31） */
export const TEMPLATE_EVALUATION_TYPE = 'SCORE'

/** 冻结的 KPI 总分声明（旧 :34） */
export const TEMPLATE_DECLARED_KPI_TOTAL = 100

/** 冻结的 PUT patch 白名单（旧 :37；多余字段后端拒收，绝不发送） */
export const TEMPLATE_PATCH_FIELDS = [
  'name',
  'contentType',
  'evaluationType',
  'templateDocument',
  'declaredKpiTotal'
] as const

/**
 * 14 个固定业务绑定名，按文档顺序（旧 :40-46；与后端
 * `PerformanceV2KpiAdjustmentV1Binding.FIXED_NAMES_ORDER` 同序）。
 */
export const TEMPLATE_FIXED_BINDINGS = [
  'self_kpi_score_total',
  'evaluator_kpi_score_total',
  'self_bonus_score',
  'self_bonus_reason',
  'evaluator_bonus_score',
  'evaluator_bonus_reason',
  'self_deduction_score',
  'self_deduction_reason',
  'evaluator_deduction_score',
  'evaluator_deduction_reason',
  'self_adjustment_score_total',
  'evaluator_adjustment_score_total',
  'self_total_score',
  'evaluator_total_score'
] as const

/** 固定绑定名集合（查找用） */
const FIXED_BINDING_SET: Record<string, boolean> = TEMPLATE_FIXED_BINDINGS.reduce(
  (acc, name) => {
    acc[name] = true
    return acc
  },
  {} as Record<string, boolean>
)

/** 名称校验结果（旧 :54-62 的返回形状） */
export interface TemplateNameValidation {
  valid: boolean
  message: string | null
}

/** 周期定位（旧 effectiveFromPeriod 形状） */
export interface TemplatePeriodRef {
  periodType: string
  periodKey: string
}

/** 模板创建体（旧 buildCreateBody 产物） */
export interface TemplateCreateBody {
  effectiveFromPeriod: TemplatePeriodRef
  name: string
  contentType: string
  evaluationType: string
  templateDocument: VFormDocument
  declaredKpiTotal: number
}

/** 五字段白名单 patch（旧 buildUpdatePatch 产物） */
export interface TemplateUpdatePatch {
  name: string
  contentType: string
  evaluationType: string
  templateDocument: VFormDocument
  declaredKpiTotal: number
}

/** 模板更新体（旧 buildUpdateBody 产物） */
export interface TemplateUpdateBody {
  effectiveFromPeriod: TemplatePeriodRef
  patch: TemplateUpdatePatch
  expectedVersion: number
}

/** 生命周期动作（旧 :164） */
export type TemplateLifecycleAction = 'enable' | 'disable' | 'delete'

/** 文档形状描述（旧 describeDocumentShape 产物） */
export interface DocumentShapeDescription {
  businessCount: number
  kpiCount: number
  fixedCount: number
  marker: string | null
}

/** 任意 VForm widget 节点的最小读取面 */
interface VFormNode {
  id?: unknown
  type?: unknown
  options?: {
    name?: unknown
    textContent?: unknown
    defaultValue?: unknown
    label?: unknown
  }
  rows?: unknown
  cols?: unknown
  widgetList?: unknown
}

/**
 * 校验模板编辑器表单名称（旧 :54-62 的形状；文案取旧提交路径实际使用的
 * `shared/validation.js:257-259` validateTemplateName：旧 TemplateEditor.vue:291
 * import 的是它而非本文件旧同名死函数，故空名文案为「模板名称不能为空」）。
 * 仅前端即时反馈；后端保存期校验才是最终权威。
 */
export function validateTemplateFormName(name: unknown): TemplateNameValidation {
  if (!name || String(name).trim() === '') {
    return { valid: false, message: '模板名称不能为空' }
  }
  if (String(name).trim().length > 100) {
    return { valid: false, message: '模板名称不能超过100个字符' }
  }
  return { valid: true, message: null }
}

/** 已装配命令的最小读取面（旧 getCommandDocument 的 command） */
export interface TemplateCommandLike {
  body?: unknown
}

/**
 * 读取一条已装配命令的提交文档（旧 TemplateEditor.vue:1240-1247 getCommandDocument）。
 *
 * PUT 更新体的文档在 `body.patch.templateDocument`（五字段白名单 patch，旧
 * buildUpdateBody :140-146，母版 PUT 同形）；POST 创建体与母版创建/更新体在
 * 顶层 `body.templateDocument`（旧 buildCreateBody :102-111 /
 * templatePresetModel.js:71-92）。两者皆无时返回 null。
 */
export function getCommandDocument(command: TemplateCommandLike | null | undefined): unknown {
  if (!command || !command.body) return null
  const body = command.body as {
    patch?: { templateDocument?: unknown }
    templateDocument?: unknown
  }
  if (body.patch && body.patch.templateDocument) {
    return body.patch.templateDocument
  }
  if (body.templateDocument) return body.templateDocument
  return null
}

/**
 * 深拷贝模板文档，不触碰其内部结构（旧 :71-74）。
 * 用于把新建外壳或权威详情文档交给设计器时不别名源对象。
 */
export function cloneTemplateDocument<T>(documentJson: T): T {
  if (documentJson === null || documentJson === undefined) return documentJson
  return JSON.parse(JSON.stringify(documentJson)) as T
}

/**
 * 校验文档是普通对象（完整 VForm JSON 信封）（旧 :83-91）。
 * 仅是结构性守卫；后端才是 KPI_ADJUSTMENT_V1 标记、4n+14 形状、组件 id 与
 * 绑定名的权威。
 */
export function isCompleteDocument(documentJson: unknown): boolean {
  if (documentJson === null || typeof documentJson !== 'object') return false
  if (Array.isArray(documentJson)) return false
  const doc = documentJson as { widgetList?: unknown; formConfig?: unknown }
  return (
    typeof doc.widgetList === 'object' &&
    doc.widgetList !== null &&
    Array.isArray(doc.widgetList) &&
    doc.formConfig !== null &&
    typeof doc.formConfig === 'object'
  )
}

/**
 * 构造冻结的模板创建体（旧 :102-111）。
 * create 提交一份完整文档与冻结元数据，绝不携带 expectedVersion（纯创建）。
 */
export function buildCreateBody(
  name: unknown,
  templateDocument: unknown,
  period: TemplatePeriodRef
): TemplateCreateBody {
  return {
    effectiveFromPeriod: { periodType: period.periodType, periodKey: period.periodKey },
    name: String(name).trim(),
    contentType: TEMPLATE_CONTENT_TYPE,
    evaluationType: TEMPLATE_EVALUATION_TYPE,
    templateDocument: templateDocument as VFormDocument,
    declaredKpiTotal: TEMPLATE_DECLARED_KPI_TOTAL
  }
}

/**
 * 构造冻结五字段更新 patch（旧 :121-130）。
 * 只允许白名单字段；未知字段由服务端拒绝，绝不发送。文档整体提交。
 */
export function buildUpdatePatch(name: unknown, templateDocument: unknown): TemplateUpdatePatch {
  return {
    name: String(name).trim(),
    contentType: TEMPLATE_CONTENT_TYPE,
    evaluationType: TEMPLATE_EVALUATION_TYPE,
    templateDocument: templateDocument as VFormDocument,
    declaredKpiTotal: TEMPLATE_DECLARED_KPI_TOTAL
  }
}

/**
 * 构造模板更新请求体：五字段 patch + 权威 rootVersion（旧 :140-146）。
 */
export function buildUpdateBody(
  name: unknown,
  templateDocument: unknown,
  period: TemplatePeriodRef,
  rootVersion: number
): TemplateUpdateBody {
  return {
    effectiveFromPeriod: { periodType: period.periodType, periodKey: period.periodKey },
    patch: buildUpdatePatch(name, templateDocument),
    expectedVersion: rootVersion
  }
}

/**
 * 操作级生命周期域门（状态 + 关联事实 + 新版本启用所需的当前草稿存在性）（旧 :171-180）。
 *
 * 权威 GET /templates/{templateId} 详情是 status、associatedCount 与
 * currentDraftVersion 的来源；只有当前事实允许时才可确认：
 * - enable：DRAFT 根保留首次启用；ENABLED 根仅当权威详情报告 currentDraftVersion
 *   时才能把当前草稿启用为新版本（四参判定）；三参 ENABLED 判定恒 false，
 *   永不让过期或无草稿的 ENABLED 行重新打开启用槽
 * - disable：根必须 ENABLED
 * - delete：根必须是未关联的 DRAFT（associatedCount === 0）
 */
export function canApplyTemplateLifecycle(
  action: string,
  status: unknown,
  associatedCount: unknown,
  currentDraftVersion?: unknown
): boolean {
  if (action === 'enable') {
    if (status === 'DRAFT') return true
    if (status === 'ENABLED') return Boolean(currentDraftVersion)
    return false
  }
  if (action === 'disable') return status === 'ENABLED'
  if (action === 'delete') return status === 'DRAFT' && associatedCount === 0
  return false
}

/**
 * 按文档顺序从首个表提取业务输入 widget（旧 :190-208）。
 * 首个 `type=table` widget 的 rows→cols→widgetList 是权威位置容器；
 * 非业务 widget（static-text、table-cell、table）在此保留并跳过。
 */
export function collectBusinessWidgets(templateDocument: unknown): VFormNode[] {
  const widgets: VFormNode[] = []
  if (!templateDocument || !Array.isArray((templateDocument as VFormNode).widgetList)) {
    return widgets
  }
  const table = ((templateDocument as VFormNode).widgetList as VFormNode[]).find(
    (w) => w && w.type === 'table'
  )
  if (!table || !Array.isArray(table.rows)) return widgets
  ;(table.rows as VFormNode[]).forEach((row) => {
    if (!row || !Array.isArray(row.cols)) return
    ;(row.cols as VFormNode[]).forEach((col) => {
      if (!col || !Array.isArray(col.widgetList)) return
      ;(col.widgetList as VFormNode[]).forEach((widget) => {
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

/**
 * 描述位置业务结构，供展示/校验反馈（旧 :217-231）。
 * 后端仍是 4n+14 形状的权威；本 helper 只报告当前计数，让编辑器能给出即时反馈。
 */
export function describeDocumentShape(templateDocument: unknown): DocumentShapeDescription {
  const business = collectBusinessWidgets(templateDocument)
  const fixed = business.filter((w) => {
    const name = w.options && w.options.name
    return typeof name === 'string' && FIXED_BINDING_SET[name] === true
  })
  const doc = templateDocument as { formConfig?: { performanceTemplateSchema?: unknown } } | null
  const marker =
    doc && doc.formConfig && typeof doc.formConfig.performanceTemplateSchema === 'string'
      ? doc.formConfig.performanceTemplateSchema
      : null
  return {
    businessCount: business.length,
    kpiCount: business.length - fixed.length,
    fixedCount: fixed.length,
    marker: marker || null
  }
}
