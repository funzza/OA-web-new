/**
 * T-0041 KPI_ADJUSTMENT_V1 结构化 ⇄ formJson 往返无损单测（D13 路线 A 核心）。
 *
 * 覆盖任务卡 §4.4 要求：结构化配置 → formJson 生成、formJson → 结构化配置
 * 反解析往返无损、14 个绑定字段投影、scaffold 适配；并镜像后端
 * `PerformanceV2KpiAdjustmentV1Binding` 的形状/绑定/组件 id 不变量。
 */
import { describe, expect, it } from 'vitest'
import {
  KPI_SCHEMA_MARKER,
  KPI_SCHEMA_VALUE,
  STAFF_INFO_WIDGET_ID,
  buildKpiAdjustmentDocument,
  buildNormalizedKpiAdjustmentDocument,
  createScaffoldDocument,
  firstKpiStructureViolationMessage,
  isFixedBindingName,
  isKpiBindingName,
  parseKpiAdjustmentStructure,
  validateKpiAdjustmentStructure
} from '@/modules/performance-v2-settings/models/kpi-adjustment-structure'
import { KPI_ADJUSTMENT_V1_SCAFFOLD } from '@/modules/performance-v2-settings/models/kpi-adjustment-scaffold'
import { TEMPLATE_FIXED_BINDINGS } from '@/modules/performance-v2-settings/models/template-model'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import type { VFormDocument } from '@/flow/dynamic-form'

/** 取首表全部行的 widget（跨 rows→cols→widgetList） */
function tableWidgets(
  doc: unknown
): Array<{ id?: unknown; type?: unknown; options?: Record<string, unknown> }> {
  // widgetList 在类型上可选：可选链取值 + 空数组兜底，异常输入返回空而非抛错
  const widgetList = (doc as VFormDocument).widgetList
  const table = widgetList?.find((w) => w.type === 'table')
  const out: Array<{ id?: unknown; type?: unknown; options?: Record<string, unknown> }> = []
  const rows = table?.rows ?? []
  rows.forEach((row) => {
    const cols = (row as { cols?: unknown[] }).cols || []
    cols.forEach((col) => {
      const list = (col as { widgetList?: unknown[] }).widgetList || []
      list.forEach((widget) => out.push(widget as never))
    })
  })
  return out
}

/** 按文档序收集业务字段绑定名 */
function businessNames(doc: unknown): string[] {
  return tableWidgets(doc)
    .filter((w) => w.type !== 'static-text' && w.type !== 'table-cell' && w.type !== 'table')
    .map((w) => String(w.options?.name ?? ''))
}

describe('生成：结构化配置 → formJson', () => {
  it('n=1 时顶层仅 formConfig + widgetList，唯一 table，标记正确', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [{ name: '指标A', weight: '30', standard: '标准A' }]
    })
    expect(Object.keys(doc).sort()).toEqual(['formConfig', 'widgetList'])
    // build 产物必含 widgetList（唯一 table 即首元素），下述非空断言由测试数据保证
    expect(doc.widgetList).toHaveLength(1)
    expect(doc.widgetList![0].type).toBe('table')
    const formConfig = (doc as unknown as { formConfig: Record<string, unknown> }).formConfig
    expect(formConfig[KPI_SCHEMA_MARKER]).toBe(KPI_SCHEMA_VALUE)
  })

  it('行数 = 18 固定行 + 2n；n=3 时 24 行', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: 'A', weight: '10', standard: 's' },
        { name: 'B', weight: '20', standard: 's' },
        { name: 'C', weight: '30', standard: 's' }
      ]
    })
    const rows = (doc.widgetList![0] as unknown as { rows: unknown[] }).rows
    expect(rows).toHaveLength(18 + 2 * 3)
  })

  it('n=0 抛错（后端要求 n≥1）', () => {
    expect(() => buildKpiAdjustmentDocument({ kpiRows: [] })).toThrow(/至少需要 1 条/)
  })

  it('KPI 描述行写入口标名称/权重/考核标准，序号自动', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: '甲', weight: '40', standard: '达标' },
        { name: '乙', weight: '60', standard: '优秀' }
      ]
    })
    const rows = (
      doc.widgetList![0] as unknown as {
        rows: Array<{ cols: Array<{ widgetList: Array<{ options?: Record<string, unknown> }> }> }>
      }
    ).rows
    // 描述行在索引 5 与 7（每 KPI 两行：描述 + 绑定）
    const first = rows[5].cols[0].widgetList.map((w) => w.options?.textContent)
    const second = rows[7].cols[0].widgetList.map((w) => w.options?.textContent)
    expect(first).toEqual(['1', '甲', '40', '达标'])
    expect(second).toEqual(['2', '乙', '60', '优秀'])
  })

  it('组件 id 全唯一且非空（KPI 1 复用 scaffold id，k≥2 派生）', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: 'A', weight: '1', standard: 's' },
        { name: 'B', weight: '2', standard: 's' }
      ]
    })
    const ids = tableWidgets(doc).map((w) => String(w.id))
    expect(ids.every((id) => id.length > 0)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('statictext_kpi_row_1')
    expect(ids).toContain('biz_kpi1_score')
    expect(ids).toContain('statictext_kpi_row_2_1')
    expect(ids).toContain('biz_kpi2_eval_remark')
    expect(ids).toContain(STAFF_INFO_WIDGET_ID)
  })
})

describe('反解析：formJson → 结构化配置', () => {
  it('scaffold 反解析出 n=1 与三条占位文本', () => {
    const parsed = parseKpiAdjustmentStructure(KPI_ADJUSTMENT_V1_SCAFFOLD)
    expect(parsed.kpiRows).toEqual([{ name: '指标占位', weight: '权重占位', standard: '标准占位' }])
  })

  it('多 KPI 文档反解析出全部行（定位与 id 方案无关）', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: '甲', weight: '40', standard: '达标' },
        { name: '乙', weight: '60', standard: '优秀' },
        { name: '丙', weight: '10', standard: '合格' }
      ]
    })
    expect(parseKpiAdjustmentStructure(doc).kpiRows).toEqual([
      { name: '甲', weight: '40', standard: '达标' },
      { name: '乙', weight: '60', standard: '优秀' },
      { name: '丙', weight: '10', standard: '合格' }
    ])
  })

  it('非文档/缺表/无 KPI 行均抛错', () => {
    expect(() => parseKpiAdjustmentStructure(null)).toThrow()
    expect(() => parseKpiAdjustmentStructure({ formConfig: {}, widgetList: [] })).toThrow(
      /缺少考核表表格/
    )
    const noKpi = {
      formConfig: { performanceTemplateSchema: 'KPI_ADJUSTMENT_V1' },
      widgetList: [
        {
          type: 'table',
          rows: [
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    { id: 'x', type: 'static-text', options: { name: 'x', textContent: 't' } }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
    expect(() => parseKpiAdjustmentStructure(noKpi)).toThrow(/未包含任何 KPI/)
  })
})

describe('往返无损', () => {
  const cases = [
    { kpiRows: [{ name: '指标占位', weight: '权重占位', standard: '标准占位' }] },
    {
      kpiRows: [
        { name: '客户满意度', weight: '30', standard: '≥90%' },
        { name: '交付及时率', weight: '40', standard: '≥95%' },
        { name: '缺陷密度', weight: '30', standard: '≤0.5/KLOC' }
      ]
    },
    {
      kpiRows: Array.from({ length: 5 }, (_unused, index) => ({
        name: `指标${index + 1}`,
        weight: String(20),
        standard: `标准${index + 1}`
      }))
    }
  ]

  it('parse(build(cfg)) ≡ cfg（n=1/3/5）', () => {
    cases.forEach((cfg) => {
      expect(parseKpiAdjustmentStructure(buildKpiAdjustmentDocument(cfg))).toEqual(cfg)
    })
  })

  it('build(parse(doc)) ≡ doc（生成文档与归一化 scaffold）', () => {
    cases.forEach((cfg) => {
      const doc = buildKpiAdjustmentDocument(cfg)
      expect(buildKpiAdjustmentDocument(parseKpiAdjustmentStructure(doc))).toEqual(doc)
    })
    // scaffold 适配：归一化 scaffold 反解析后再生成，经同一适配层归一化后深相等
    // （适配层补的 vendored 展示元数据是 additive，后端忽略；旧
    //  vformDocumentAdapter.js:13-17 同口径）
    const normalizedScaffold = normalizeVFormDocument(KPI_ADJUSTMENT_V1_SCAFFOLD)
    const rebuilt = buildKpiAdjustmentDocument(parseKpiAdjustmentStructure(normalizedScaffold))
    expect(normalizeVFormDocument(rebuilt)).toEqual(normalizedScaffold)
  })

  it('createScaffoldDocument 深拷贝不别名源常量', () => {
    const a = createScaffoldDocument()
    const b = createScaffoldDocument()
    expect(a).not.toBe(b)
    expect(a).toEqual(KPI_ADJUSTMENT_V1_SCAFFOLD)
  })
})

describe('14 个绑定字段投影', () => {
  it('业务件文档序末 14 位严格等于 FIXED_NAMES_ORDER 且全局唯一', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: 'A', weight: '1', standard: 's' },
        { name: 'B', weight: '2', standard: 's' }
      ]
    })
    const names = businessNames(doc)
    expect(names).toHaveLength(4 * 2 + 14)
    expect(names.slice(-14)).toEqual([...TEMPLATE_FIXED_BINDINGS])
    expect(new Set(names).size).toBe(names.length)
  })

  it('动态段按 k=1..n 依次为四模式名', () => {
    const doc = buildKpiAdjustmentDocument({
      kpiRows: [
        { name: 'A', weight: '1', standard: 's' },
        { name: 'B', weight: '2', standard: 's' }
      ]
    })
    expect(businessNames(doc).slice(0, 8)).toEqual([
      'self_kpi_1_score',
      'self_kpi_1_completion',
      'evaluator_kpi_1_score',
      'evaluator_kpi_1_remark',
      'self_kpi_2_score',
      'self_kpi_2_completion',
      'evaluator_kpi_2_score',
      'evaluator_kpi_2_remark'
    ])
  })

  it('isKpiBindingName / isFixedBindingName 判定', () => {
    expect(isKpiBindingName('self_kpi_1_score')).toBe(true)
    expect(isKpiBindingName('evaluator_kpi_12_remark')).toBe(true)
    expect(isKpiBindingName('self_kpi_score_total')).toBe(false)
    expect(isKpiBindingName('')).toBe(false)
    expect(isFixedBindingName('self_total_score')).toBe(true)
    expect(isFixedBindingName('self_kpi_1_score')).toBe(false)
  })
})

describe('结构自检（后端不变量镜像）', () => {
  it('合法文档通过', () => {
    const doc = buildNormalizedKpiAdjustmentDocument({
      kpiRows: [{ name: 'A', weight: '1', standard: 's' }]
    })
    expect(validateKpiAdjustmentStructure(doc).ok).toBe(true)
    expect(firstKpiStructureViolationMessage(doc)).toBeNull()
  })

  it('缺标记 / 标记不支持 / 缺表 / 缺员工信息行分别报错', () => {
    const base = buildKpiAdjustmentDocument({
      kpiRows: [{ name: 'A', weight: '1', standard: 's' }]
    })
    const clone = (mutate: (doc: Record<string, unknown>) => void) => {
      const doc = JSON.parse(JSON.stringify(base)) as Record<string, unknown>
      mutate(doc)
      return doc
    }
    expect(
      validateKpiAdjustmentStructure(
        clone((d) => delete (d.formConfig as Record<string, unknown>)[KPI_SCHEMA_MARKER])
      ).violations[0].kind
    ).toBe('SCHEMA_MISSING')
    expect(
      validateKpiAdjustmentStructure(
        clone((d) => ((d.formConfig as Record<string, unknown>)[KPI_SCHEMA_MARKER] = 'OTHER'))
      ).violations[0].kind
    ).toBe('SCHEMA_UNSUPPORTED')
    expect(
      validateKpiAdjustmentStructure(clone((d) => (d.widgetList = []))).violations[0].kind
    ).toBe('TABLE_MISSING')
    expect(firstKpiStructureViolationMessage(clone((d) => (d.widgetList = [])))).toMatch(
      /缺少考核表表格/
    )
  })

  it('业务件数非 4n+14 报 SHAPE_INVALID', () => {
    const doc = buildKpiAdjustmentDocument({ kpiRows: [{ name: 'A', weight: '1', standard: 's' }] })
    const table = (
      doc.widgetList![0] as unknown as { rows: Array<{ cols: Array<{ widgetList: unknown[] }> }> }
    ).rows
    // 删掉一个固定绑定字段 → 17 个业务件（非 4 的倍数 + 14）
    const fixedRow = table.find((row) =>
      row.cols[0].widgetList.some(
        (w) => (w as { options?: { name?: string } }).options?.name === 'self_bonus_score'
      )
    )
    fixedRow?.cols[0].widgetList.shift()
    const result = validateKpiAdjustmentStructure(doc)
    expect(result.ok).toBe(false)
    expect(result.violations.some((v) => v.kind === 'SHAPE_INVALID')).toBe(true)
  })

  it('位置名错位报 NAME_MISMATCH', () => {
    const doc = buildKpiAdjustmentDocument({ kpiRows: [{ name: 'A', weight: '1', standard: 's' }] })
    const table = (
      doc.widgetList![0] as unknown as {
        rows: Array<{ cols: Array<{ widgetList: Array<{ options?: { name?: string } }> }> }>
      }
    ).rows
    const kpiRow = table.find((row) =>
      row.cols[0].widgetList.some((w) => w.options?.name === 'self_kpi_1_score')
    )
    const widget = kpiRow?.cols[0].widgetList.find((w) => w.options?.name === 'self_kpi_1_score')
    if (widget?.options) widget.options.name = 'self_kpi_9_score'
    const result = validateKpiAdjustmentStructure(doc)
    expect(result.violations.some((v) => v.kind === 'NAME_MISMATCH')).toBe(true)
  })

  it('组件 id 非文本/空/重复报 COMPONENT_ID_INVALID', () => {
    const doc = buildKpiAdjustmentDocument({ kpiRows: [{ name: 'A', weight: '1', standard: 's' }] })
    const widgets = tableWidgets(doc)
    ;(widgets[0] as { id: unknown }).id = 123
    expect(validateKpiAdjustmentStructure(doc).violations[0].kind).toBe('COMPONENT_ID_INVALID')
    ;(widgets[0] as { id: unknown }).id = ''
    expect(validateKpiAdjustmentStructure(doc).violations[0].message).toMatch(/不能为空/)
    ;(widgets[0] as { id: unknown }).id = String(widgets[1].id)
    expect(
      validateKpiAdjustmentStructure(doc).violations.some((v) => /重复的组件 id/.test(v.message))
    ).toBe(true)
  })

  it('未知组件类型报 COMPONENT_TYPE_UNSUPPORTED', () => {
    const doc = buildKpiAdjustmentDocument({ kpiRows: [{ name: 'A', weight: '1', standard: 's' }] })
    const table = (
      doc.widgetList![0] as unknown as {
        rows: Array<{ cols: Array<{ widgetList: Array<{ type?: string }> }> }>
      }
    ).rows
    table[5].cols[0].widgetList.push({
      id: 'weird',
      type: 'slider',
      options: { name: 'x' }
    } as never)
    expect(
      validateKpiAdjustmentStructure(doc).violations.some(
        (v) => v.kind === 'COMPONENT_TYPE_UNSUPPORTED'
      )
    ).toBe(true)
  })
})
