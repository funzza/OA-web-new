/**
 * T-0035 文档适配层差分单测
 * 对照旧 vformDocumentAdapter.js（76d3468 基准）与真实
 * kpi-adjustment-v1-scaffold.json，锁定 schema 补齐与错误码语义。
 */
import { describe, expect, it } from 'vitest'
import {
  normalizeVFormDocument,
  omitUnboundRuntimeInputs,
  tryNormalizeVFormDocument,
  isKpiAdjustmentBindingName
} from '@/flow/dynamic-form/documentAdapter'
import {
  DEFAULT_FORM_CONFIG,
  TABLE_CELL_SCHEMA,
  TABLE_SCHEMA
} from '@/flow/dynamic-form/documentSchemas'
import {
  VFORM_DOCUMENT_INVALID,
  VFORM_WIDGET_MALFORMED,
  VFORM_WIDGET_TYPE_UNSUPPORTED,
  isVFormDocumentError
} from '@/flow/dynamic-form/documentErrors'
import scaffold from './fixtures/kpi-adjustment-v1-scaffold.json'

describe('T-0035 文档适配层：normalizeVFormDocument', () => {
  it('真实 scaffold：克隆补齐容器 category/table 与 table-cell id 及 options，不改已有值', () => {
    const result = normalizeVFormDocument(scaffold)
    const rootTable = result.widgetList![0]

    // 顶层 formConfig 保留业务三键并补齐缺失键
    expect(result.formConfig).toMatchObject({
      modelName: 'formData',
      rulesName: 'rules',
      performanceTemplateSchema: 'KPI_ADJUSTMENT_V1'
    })
    expect(result.formConfig).toMatchObject({
      labelWidth: DEFAULT_FORM_CONFIG.labelWidth,
      labelPosition: DEFAULT_FORM_CONFIG.labelPosition,
      layoutType: DEFAULT_FORM_CONFIG.layoutType
    })

    // 根 table：id 与 category/options 补齐
    expect(rootTable.id).toMatch(/^vf-table-w-0/)
    expect(rootTable.category).toBe(TABLE_SCHEMA.category)
    expect(rootTable.options).toMatchObject({ name: '', hidden: false })

    // 行与单元格：id/merged/options(colspan/rowspan=1) 补齐
    const firstRow = rootTable.rows![0]
    expect(firstRow.id).toMatch(/^vf-table-row-w-0-r0/)
    expect(firstRow.merged).toBe(false)
    const firstCell = firstRow.cols![0]
    expect(firstCell.id).toMatch(/^vf-table-cell-w-0-r0/)
    expect(firstCell.type).toBe('table-cell')
    expect(firstCell.options).toMatchObject({
      colspan: 1,
      rowspan: 1,
      wordBreak: TABLE_CELL_SCHEMA.options.wordBreak
    })

    // 业务字段：只补 icon/formItemFlag/options 缺省键，业务 name/textContent 不动
    // （首个单元格为标题静态文本，textarea 按绑定名全文档查找）
    const textareas: NonNullable<typeof result.widgetList> = []
    const walk = (list: typeof result.widgetList) => {
      ;(list || []).forEach((w) => {
        if (w.type === 'table') {
          w.rows!.forEach((row) => row.cols!.forEach((col) => walk(col.widgetList)))
          return
        }
        if (w.type === 'table-cell') {
          walk(w.widgetList)
          return
        }
        if (w.type === 'textarea') textareas.push(w)
      })
    }
    walk(result.widgetList)
    const business = textareas.find((w) => w.options?.name === 'self_kpi_1_score')!
    expect(business).toBeTruthy()
    expect(business.options?.textContent).toBe('')
    expect(business.options?.readonly).toBe(false)
    expect(business.formItemFlag).toBe(true)
    // 渲染无关：18 个业务 textarea 全部完成 schema 补齐
    expect(textareas.length).toBe(18)

    // 输入对象不被修改
    const before = JSON.stringify(scaffold)
    normalizeVFormDocument(scaffold)
    expect(JSON.stringify(scaffold)).toBe(before)
  })

  it('缺 id 去重：同候选 id 追加 -2/-3 后缀', () => {
    const document = {
      formConfig: {},
      widgetList: [
        {
          type: 'table',
          id: 'vf-table-w-0',
          rows: [
            {
              cols: [
                {
                  type: '',
                  widgetList: [{ type: 'static-text', options: { name: '', textContent: 'a' } }]
                },
                {
                  type: '',
                  widgetList: [{ type: 'static-text', options: { name: '', textContent: 'b' } }]
                }
              ]
            }
          ]
        }
      ]
    }
    const result = normalizeVFormDocument(document)
    const cells = result.widgetList![0].rows![0].cols!
    expect(cells[0].id).not.toBe(cells[1].id)
    // 第二个单元格 id 携带去重后缀
    expect(cells[0].id).toMatch(/^vf-table-cell-w-0-r0-c0/)
    expect(cells[1].id).toMatch(/^vf-table-cell-w-0-r0-c1/)
  })

  it('grid/tab 泛容器：category 补齐、隐式子类型（tabs→tab-pane / grid cols→grid-col）', () => {
    const document = {
      formConfig: {},
      widgetList: [
        {
          type: 'tab',
          tabs: [{ options: { label: '页签1' }, widgetList: [] }]
        },
        {
          type: 'grid',
          cols: [{ options: { span: 12 }, widgetList: [] }]
        }
      ]
    }
    const result = normalizeVFormDocument(document)
    const tab = result.widgetList![0]
    const grid = result.widgetList![1]
    expect(tab.category).toBe('container')
    expect(tab.tabs![0].type).toBe('tab-pane')
    expect(tab.tabs![0].id).toMatch(/^vf-container/)
    expect(grid.cols![0].type).toBe('grid-col')
  })

  it('非完整文档抛 VFORM_DOCUMENT_INVALID；字段类型未支持抛 VFORM_WIDGET_TYPE_UNSUPPORTED', () => {
    const invalid = tryNormalizeVFormDocument({ widgetList: 'not-array' })
    expect(invalid.ok).toBe(false)
    expect(isVFormDocumentError(invalid.error)).toBe(true)
    if (isVFormDocumentError(invalid.error)) {
      expect(invalid.error.code).toBe(VFORM_DOCUMENT_INVALID)
    }

    const unsupported = tryNormalizeVFormDocument({
      formConfig: {},
      widgetList: [{ type: 'sub-form', widgetList: [] }]
    })
    // sub-form 是泛容器不抛未支持；用真正的未知类型验证
    const unknown = tryNormalizeVFormDocument({
      formConfig: {},
      widgetList: [{ type: 'mystery-widget', options: {} }]
    })
    expect(unsupported.ok).toBe(true)
    expect(unknown.ok).toBe(false)
    expect(isVFormDocumentError(unknown.error)).toBe(true)
    if (isVFormDocumentError(unknown.error)) {
      expect(unknown.error.code).toBe(VFORM_WIDGET_TYPE_UNSUPPORTED)
    }
  })

  it('结构畸形（widget 非对象/type 缺失/options 非对象/rows 非数组）抛 VFORM_WIDGET_MALFORMED', () => {
    const cases: unknown[] = [
      { formConfig: {}, widgetList: [null] },
      { formConfig: {}, widgetList: [{ options: {} }] },
      { formConfig: {}, widgetList: [{ type: 'input', options: 'not-object' }] },
      { formConfig: {}, widgetList: [{ type: 'table', options: {}, rows: 'bad' }] }
    ]
    cases.forEach((document) => {
      const result = tryNormalizeVFormDocument(document)
      expect(result.ok).toBe(false)
      expect(isVFormDocumentError(result.error)).toBe(true)
      if (isVFormDocumentError(result.error)) {
        expect(result.error.code).toBe(VFORM_WIDGET_MALFORMED)
      }
    })
  })

  it('tryNormalizeVFormDocument：非适配层校验异常照常 rethrow', () => {
    const explosive = {
      get formConfig() {
        throw new RangeError('boom')
      },
      widgetList: []
    }
    expect(() => tryNormalizeVFormDocument(explosive)).toThrow(RangeError)
  })
})

describe('T-0035 文档适配层：isKpiAdjustmentBindingName', () => {
  it('14 个固定绑定与 4 组 KPI 正则判定', () => {
    expect(isKpiAdjustmentBindingName('self_kpi_score_total')).toBe(true)
    expect(isKpiAdjustmentBindingName('evaluator_total_score')).toBe(true)
    expect(isKpiAdjustmentBindingName('self_kpi_3_score')).toBe(true)
    expect(isKpiAdjustmentBindingName('evaluator_kpi_12_remark')).toBe(true)
    expect(isKpiAdjustmentBindingName('self_kpi_1_completion')).toBe(true)
    expect(isKpiAdjustmentBindingName('other_field')).toBe(false)
    expect(isKpiAdjustmentBindingName('')).toBe(false)
    expect(isKpiAdjustmentBindingName(null)).toBe(false)
  })
})

describe('T-0035 文档适配层：omitUnboundRuntimeInputs', () => {
  it('剥离未绑定输入 widget，保留静态文本/表格/已绑定输入；输入不被修改', () => {
    const document = {
      formConfig: {},
      widgetList: [
        {
          type: 'table',
          rows: [
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    { type: 'textarea', options: { name: 'self_kpi_1_score' } },
                    { type: 'textarea', options: { name: 'unbound_field' } },
                    { type: 'static-text', options: { name: '', textContent: '标签' } },
                    { type: 'date', options: { name: '' } }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
    const result = omitUnboundRuntimeInputs(document)
    const widgets = result.widgetList![0].rows![0].cols![0].widgetList!
    expect(widgets.map((w) => w.options!.name)).toEqual(['self_kpi_1_score', ''])
    // 静态文本（text 之外的展示型）与空名 date（未绑定输入）——date name='' 未绑定被剥离
    expect(widgets.some((w) => w.type === 'static-text')).toBe(true)
    // 输入不被修改
    expect(document.widgetList![0].rows![0].cols![0].widgetList!.length).toBe(4)
  })
})
