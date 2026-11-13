/**
 * KPI_ADJUSTMENT_V1 文档生成与结构自检（T-0041，D13 路线 A）
 *
 * 与 `kpi-adjustment-structure.ts`（反解析）配套：本文件承载**结构化配置 →
 * formJson 生成**与后端不变量镜像的**结构自检**，按 D18 单文件 ≤400 行拆出。
 *
 * 结构权威（只读参照，均不修改）：后端
 * `PerformanceV2KpiAdjustmentV1Binding.java`——
 * - 标记 `formConfig.performanceTemplateSchema === 'KPI_ADJUSTMENT_V1'`（:50-53）
 * - 固定 14 名顺序 FIXED_NAMES_ORDER（:59-70）
 * - 业务件类型白名单 input/textarea/number/select/date/radio/checkbox（:79-84）
 * - 首表内布局件白名单 static-text/table-cell/table，其他类型 fail closed（:91-95）
 * - 组件 id 必须为文本、非空、全局唯一（含 static-text 与 staffInfo）（:528,543,660-676）
 * - 业务件总数 4n+14 且 n≥1（:559-573）
 * - 位置名策略：动态段 k=1..n 依次 self_kpi_k_score / self_kpi_k_completion /
 *   evaluator_kpi_k_score / evaluator_kpi_k_remark，随后 14 固定名严格按序（:585-632）
 *
 * 组件 id 方案：后端只要求「文本、非空、唯一」（无固定 id 集）。KPI 1 逐字复用
 * scaffold id（`statictext_kpi_row_1..4`、`biz_kpi1_score/completion/eval_score/
 * eval_remark`）；k≥2 派生为 `statictext_kpi_row_{k}_{j}`（j=1..4）与
 * `biz_kpi{k}_{role}`（role ∈ score/completion/eval_score/eval_remark）。
 */
import { TEMPLATE_FIXED_BINDINGS, cloneTemplateDocument } from './template-model'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'
import { KPI_ADJUSTMENT_V1_SCAFFOLD } from './kpi-adjustment-scaffold'
import type { KpiAdjustmentStructure, KpiRowConfig } from './kpi-adjustment-structure'

/** 文档标记键与值（后端 SCHEMA_MARKER / SCHEMA_KPI_ADJUSTMENT_V1） */
export const KPI_SCHEMA_MARKER = 'performanceTemplateSchema'
export const KPI_SCHEMA_VALUE = 'KPI_ADJUSTMENT_V1'

/** 员工信息行 widget id（后端固定的注入标记，绝不是业务字段） */
export const STAFF_INFO_WIDGET_ID = 'staffInfo'

/** 业务件类型白名单（后端 BUSINESS_WIDGET_TYPES） */
export const BUSINESS_WIDGET_TYPES: Record<string, boolean> = {
  input: true,
  textarea: true,
  number: true,
  select: true,
  date: true,
  radio: true,
  checkbox: true
}

/** 首表内已知布局件类型（后端 LAYOUT_WIDGET_TYPES） */
const LAYOUT_WIDGET_TYPES: Record<string, boolean> = {
  'static-text': true,
  'table-cell': true,
  table: true
}

/** KPI 1 的描述行 id（scaffold 原值） */
const KPI1_DESC_IDS = [
  'statictext_kpi_row_1',
  'statictext_kpi_row_2',
  'statictext_kpi_row_3',
  'statictext_kpi_row_4'
]
/** KPI 1 的绑定行 id 与角色（scaffold 原值） */
const KPI1_BINDING_IDS = [
  'biz_kpi1_score',
  'biz_kpi1_completion',
  'biz_kpi1_eval_score',
  'biz_kpi1_eval_remark'
]

/** 动态 KPI 绑定名模板（k=1..n，位置契约） */
function dynamicBindingName(k: number, position: number): string {
  const names = [
    `self_kpi_${k}_score`,
    `self_kpi_${k}_completion`,
    `evaluator_kpi_${k}_score`,
    `evaluator_kpi_${k}_remark`
  ]
  return names[position]
}

/** 深拷贝 scaffold（唯一新建外壳；旧 TemplateEditor.vue:651 同语义） */
export function createScaffoldDocument(): VFormDocument {
  return cloneTemplateDocument(KPI_ADJUSTMENT_V1_SCAFFOLD)
}

/** 生成一个 static-text widget */
function staticText(id: string, text: string): VFormWidget {
  return { id, type: 'static-text', options: { name: id, textContent: text } }
}

/** 生成一个业务字段 widget（textarea，绑定名为位置契约名） */
function businessField(id: string, name: string): VFormWidget {
  return { id, type: 'textarea', options: { name, textContent: '' } }
}

/** 生成一行（单单元格） */
type TableRow = { cols: Array<{ type: string; widgetList: VFormWidget[] }> }

function row(widgets: VFormWidget[]): TableRow {
  return { cols: [{ type: 'table-cell', widgetList: widgets }] }
}

/** 一级表头行（A/B 两节同形） */
function headerRow(prefix: string, secondLabel: string): TableRow {
  return row([
    staticText(`${prefix}_1`, '序号'),
    staticText(`${prefix}_2`, secondLabel),
    staticText(`${prefix}_3`, '权重'),
    staticText(`${prefix}_4`, '考核标准'),
    staticText(`${prefix}_5`, '自评'),
    staticText(`${prefix}_6`, '部门负责人')
  ])
}

/** 二级表头行（A/B 两节同形） */
function subHeaderRow(prefix: string): TableRow {
  return row([
    staticText(`${prefix}_1`, '自评分'),
    staticText(`${prefix}_2`, '完成情况'),
    staticText(`${prefix}_3`, '评分'),
    staticText(`${prefix}_4`, '评分说明')
  ])
}

/**
 * 由结构化配置生成完整 KPI_ADJUSTMENT_V1 文档（未经归一化）。
 *
 * 行序严格复刻 scaffold：标题、员工信息、节标题 A、一级表头、二级表头、
 * 每个 KPI 的（描述行 + 绑定行）、小计标签、KPI 小计字段行（绑定 1-2）、
 * 节标题 B、一级表头、二级表头、加分项标签、加分字段行（绑定 3-6）、
 * 减分项标签、减分字段行（绑定 7-10）、小计标签、加减分小计字段行（绑定 11-12）、
 * 总计标签、总计字段行（绑定 13-14）。固定结构行共 18 行，加 2n 行 KPI 行。
 */
export function buildKpiAdjustmentDocument(structure: KpiAdjustmentStructure): VFormDocument {
  const kpiCount = structure.kpiRows.length
  if (kpiCount < 1) {
    throw new Error('至少需要 1 条 KPI 指标行（后端 4n+14 要求 n≥1）')
  }
  const rows: TableRow[] = []

  // 1 标题行 / 2 员工信息行（运行时注入标记，设计文本为空）
  rows.push(row([staticText('statictext_title', '绩效考核表')]))
  rows.push(row([staticText(STAFF_INFO_WIDGET_ID, '')]))
  // 3 节标题 A + 4/5 两级表头
  rows.push(row([staticText('statictext_kpi_section', 'A. 关键指标')]))
  rows.push(headerRow('statictext_hdr', '指标名称'))
  rows.push(subHeaderRow('statictext_hdr2'))
  // 6+ 每个 KPI：描述行 + 绑定行
  structure.kpiRows.forEach((kpi: KpiRowConfig, index: number) => {
    const k = index + 1
    const seq = String(k)
    if (k === 1) {
      rows.push(
        row([
          staticText(KPI1_DESC_IDS[0], seq),
          staticText(KPI1_DESC_IDS[1], kpi.name),
          staticText(KPI1_DESC_IDS[2], kpi.weight),
          staticText(KPI1_DESC_IDS[3], kpi.standard)
        ])
      )
      rows.push(
        row(
          KPI1_BINDING_IDS.map((id, position) => businessField(id, dynamicBindingName(k, position)))
        )
      )
      return
    }
    rows.push(
      row([
        staticText(`statictext_kpi_row_${k}_1`, seq),
        staticText(`statictext_kpi_row_${k}_2`, kpi.name),
        staticText(`statictext_kpi_row_${k}_3`, kpi.weight),
        staticText(`statictext_kpi_row_${k}_4`, kpi.standard)
      ])
    )
    rows.push(
      row([
        businessField(`biz_kpi${k}_score`, dynamicBindingName(k, 0)),
        businessField(`biz_kpi${k}_completion`, dynamicBindingName(k, 1)),
        businessField(`biz_kpi${k}_eval_score`, dynamicBindingName(k, 2)),
        businessField(`biz_kpi${k}_eval_remark`, dynamicBindingName(k, 3))
      ])
    )
  })
  // 小计标签 + KPI 小计字段行（绑定 1-2）
  rows.push(row([staticText('statictext_subtotal_1', '小计')]))
  rows.push(
    row([
      businessField('biz_fixed_1', TEMPLATE_FIXED_BINDINGS[0]),
      businessField('biz_fixed_2', TEMPLATE_FIXED_BINDINGS[1])
    ])
  )
  // 节标题 B + 两级表头
  rows.push(row([staticText('statictext_adj_section', 'B. 加减分项')]))
  rows.push(headerRow('statictext_adj_hdr', '加减分项'))
  rows.push(subHeaderRow('statictext_adj_hdr2'))
  // 加分项（绑定 3-6）
  rows.push(row([staticText('statictext_bonus', '加分项')]))
  rows.push(
    row([
      businessField('biz_fixed_3', TEMPLATE_FIXED_BINDINGS[2]),
      businessField('biz_fixed_4', TEMPLATE_FIXED_BINDINGS[3]),
      businessField('biz_fixed_5', TEMPLATE_FIXED_BINDINGS[4]),
      businessField('biz_fixed_6', TEMPLATE_FIXED_BINDINGS[5])
    ])
  )
  // 减分项（绑定 7-10）
  rows.push(row([staticText('statictext_deduction', '减分项')]))
  rows.push(
    row([
      businessField('biz_fixed_7', TEMPLATE_FIXED_BINDINGS[6]),
      businessField('biz_fixed_8', TEMPLATE_FIXED_BINDINGS[7]),
      businessField('biz_fixed_9', TEMPLATE_FIXED_BINDINGS[8]),
      businessField('biz_fixed_10', TEMPLATE_FIXED_BINDINGS[9])
    ])
  )
  // 加减分小计（绑定 11-12）
  rows.push(row([staticText('statictext_subtotal_2', '小计')]))
  rows.push(
    row([
      businessField('biz_fixed_11', TEMPLATE_FIXED_BINDINGS[10]),
      businessField('biz_fixed_12', TEMPLATE_FIXED_BINDINGS[11])
    ])
  )
  // 总计（绑定 13-14）
  rows.push(row([staticText('statictext_total', '总计')]))
  rows.push(
    row([
      businessField('biz_fixed_13', TEMPLATE_FIXED_BINDINGS[12]),
      businessField('biz_fixed_14', TEMPLATE_FIXED_BINDINGS[13])
    ])
  )

  return {
    formConfig: {
      modelName: 'formData',
      rulesName: 'rules',
      [KPI_SCHEMA_MARKER]: KPI_SCHEMA_VALUE
    },
    widgetList: [{ type: 'table', rows }]
  } as unknown as VFormDocument
}

/**
 * 生成并经 T-0035 适配层归一化的文档（设计/预览/保存统一入口）。
 * 归一化克隆输入并补齐缺失的 vendored 展示元数据，不改任何已有 id /
 * options.name / option 值 / 行列结构 / formConfig 标记（与旧
 * vformDocumentAdapter.js:251-266 行为一致）。
 */
export function buildNormalizedKpiAdjustmentDocument(
  structure: KpiAdjustmentStructure
): VFormDocument {
  return normalizeVFormDocument(buildKpiAdjustmentDocument(structure))
}

/* ============================ 结构自检（后端不变量镜像） ============================ */

/** 结构自检失败项（前端即时反馈；后端仍为最终权威） */
export interface KpiStructureViolation {
  kind:
    | 'SCHEMA_MISSING'
    | 'SCHEMA_UNSUPPORTED'
    | 'TABLE_MISSING'
    | 'COMPONENT_MALFORMED'
    | 'COMPONENT_TYPE_UNSUPPORTED'
    | 'COMPONENT_ID_INVALID'
    | 'SHAPE_INVALID'
    | 'NAME_MISMATCH'
  message: string
}

/** 结构自检结果 */
export interface KpiStructureValidation {
  ok: boolean
  violations: KpiStructureViolation[]
}

/** 首表内全部 widget 的文档序收集（跨 rows→cols→widgetList） */
function collectTableWidgets(table: VFormWidget): VFormWidget[] {
  const out: VFormWidget[] = []
  const rows = Array.isArray(table.rows) ? table.rows : []
  rows.forEach((tableRow) => {
    if (!tableRow || typeof tableRow !== 'object') return
    const cols = (tableRow as { cols?: unknown }).cols
    if (!Array.isArray(cols)) return
    cols.forEach((col) => {
      if (!col || typeof col !== 'object') return
      const list = (col as { widgetList?: unknown }).widgetList
      if (!Array.isArray(list)) return
      list.forEach((widget) => {
        if (widget && typeof widget === 'object') out.push(widget as VFormWidget)
      })
    })
  })
  return out
}

/** 首个 type=table 的顶层 widget（后端 findFirstTable 同语义） */
function findFirstTable(doc: VFormDocument): VFormWidget | null {
  const list = Array.isArray(doc.widgetList) ? (doc.widgetList as VFormWidget[]) : []
  for (const widget of list) {
    if (widget && widget.type === 'table') return widget
  }
  return null
}

/**
 * 按后端 `PerformanceV2KpiAdjustmentV1Binding` 的同一套不变量自检文档。
 * 仅前端即时反馈——后端保存期校验仍是最终权威（旧 templateModel.js:76-79）。
 */
export function validateKpiAdjustmentStructure(documentJson: unknown): KpiStructureValidation {
  const violations: KpiStructureViolation[] = []
  if (!documentJson || typeof documentJson !== 'object' || Array.isArray(documentJson)) {
    return {
      ok: false,
      violations: [{ kind: 'COMPONENT_MALFORMED', message: '模板文档不是可渲染的表单结构' }]
    }
  }
  const doc = documentJson as VFormDocument & { formConfig?: Record<string, unknown> }
  const marker = doc.formConfig ? doc.formConfig[KPI_SCHEMA_MARKER] : undefined
  if (marker == null || marker === '') {
    violations.push({
      kind: 'SCHEMA_MISSING',
      message: '模板文档未声明 KPI_ADJUSTMENT_V1 结构标记'
    })
  } else if (marker !== KPI_SCHEMA_VALUE) {
    violations.push({ kind: 'SCHEMA_UNSUPPORTED', message: '不支持的模板结构标记' })
  }

  const table = findFirstTable(doc)
  if (!table) {
    violations.push({ kind: 'TABLE_MISSING', message: '模板文档缺少考核表表格' })
    return { ok: false, violations }
  }

  const widgets = collectTableWidgets(table)
  const seenIds = new Set<string>()
  let hasStaffInfo = false
  const businessNames: string[] = []
  for (const widget of widgets) {
    const id = (widget as { id?: unknown }).id
    if (typeof id !== 'string') {
      violations.push({ kind: 'COMPONENT_ID_INVALID', message: '组件 id 必须是文本值' })
      continue
    }
    if (id.trim() === '') {
      violations.push({ kind: 'COMPONENT_ID_INVALID', message: '组件 id 不能为空' })
      continue
    }
    if (seenIds.has(id)) {
      violations.push({ kind: 'COMPONENT_ID_INVALID', message: `重复的组件 id: ${id}` })
    }
    seenIds.add(id)
    if (id === STAFF_INFO_WIDGET_ID) {
      hasStaffInfo = true
      continue
    }
    const type = String(widget.type)
    if (BUSINESS_WIDGET_TYPES[type] === true) {
      const options = widget.options as Record<string, unknown> | undefined
      if (!options || typeof options !== 'object') {
        violations.push({ kind: 'COMPONENT_MALFORMED', message: `业务组件缺少 options: id=${id}` })
        continue
      }
      const name = options.name
      businessNames.push(typeof name === 'string' ? name : '')
    } else if (LAYOUT_WIDGET_TYPES[type] !== true) {
      violations.push({
        kind: 'COMPONENT_TYPE_UNSUPPORTED',
        message: `不支持的组件类型: ${type || '(空)'} (id=${id})`
      })
    }
  }
  if (!hasStaffInfo) {
    violations.push({ kind: 'COMPONENT_MALFORMED', message: '模板文档缺少员工信息行' })
  }

  // 4n+14 且 n≥1
  const fixedCount = TEMPLATE_FIXED_BINDINGS.length
  if (businessNames.length < fixedCount + 4) {
    violations.push({
      kind: 'SHAPE_INVALID',
      message: `业务字段数不足，需至少 ${fixedCount + 4} 个（1 项 KPI + 14 固定），实际 ${businessNames.length}`
    })
    return { ok: false, violations }
  }
  const remainder = businessNames.length - fixedCount
  if (remainder % 4 !== 0) {
    violations.push({
      kind: 'SHAPE_INVALID',
      message: `业务字段数不满足 4n+14：总 ${businessNames.length}，KPI 字段 ${remainder} 非 4 的倍数`
    })
    return { ok: false, violations }
  }
  const groupCount = remainder / 4
  if (groupCount < 1) {
    violations.push({ kind: 'SHAPE_INVALID', message: '缺少 KPI 指标项字段' })
    return { ok: false, violations }
  }

  // 位置名精确（后端 requireContractNames 同语义）
  const seenNames = new Set<string>()
  const expected: string[] = []
  for (let k = 1; k <= groupCount; k += 1) {
    expected.push(
      `self_kpi_${k}_score`,
      `self_kpi_${k}_completion`,
      `evaluator_kpi_${k}_score`,
      `evaluator_kpi_${k}_remark`
    )
  }
  TEMPLATE_FIXED_BINDINGS.forEach((name) => expected.push(name))
  for (let index = 0; index < expected.length; index += 1) {
    const actual = businessNames[index]
    if (actual !== expected[index]) {
      violations.push({
        kind: 'NAME_MISMATCH',
        message: `业务字段名不匹配: 期望 ${expected[index]}，实际 ${actual || '(空)'}`
      })
    }
    if (seenNames.has(actual)) {
      violations.push({ kind: 'NAME_MISMATCH', message: `重复的业务字段名: ${actual}` })
    }
    seenNames.add(actual)
  }

  return { ok: violations.length === 0, violations }
}

/** 结构自检的首条失败文案（无失败返回 null） */
export function firstKpiStructureViolationMessage(documentJson: unknown): string | null {
  const result = validateKpiAdjustmentStructure(documentJson)
  return result.ok ? null : result.violations[0].message
}
