import { describe, expect, it } from 'vitest'
import {
  KPI_ADJUSTMENT_SCHEMA,
  displayOrDash,
  parseSnapshotDocument,
  prepareSnapshotRuntimeDocument,
  walkWidgets,
  type SnapshotDocument
} from '@/modules/performance-shared'

function makeValidSnapshot(): SnapshotDocument {
  return {
    formConfig: {
      modelName: 'formData',
      refName: 'vForm',
      rulesName: 'rules',
      performanceTemplateSchema: KPI_ADJUSTMENT_SCHEMA
    },
    widgetList: [
      {
        id: 'table-1',
        type: 'table',
        options: { name: 'kpi_table' },
        rows: [
          {
            id: 'row-1',
            cols: [
              {
                id: 'cell-1',
                type: 'table-cell',
                options: { name: 'cell_1' },
                widgetList: [
                  {
                    id: 'w-self',
                    type: 'input',
                    options: { name: 'self_kpi_1_score', disabled: false }
                  },
                  {
                    id: 'w-eval',
                    type: 'input',
                    options: { name: 'evaluator_kpi_1_score', disabled: false }
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}

describe('performance-shared 快照文档解析、控件遍历与缺值展示', () => {
  it('parseSnapshotDocument 兼容 JSON 字符串与对象，校验结构与 KPI_ADJUSTMENT_V1 标记', () => {
    const doc = makeValidSnapshot()
    expect(parseSnapshotDocument(doc)).toEqual(doc)
    expect(parseSnapshotDocument(JSON.stringify(doc))).toEqual(doc)

    // 畸形 JSON / 缺结构 / 错误 schema 均返回 null
    expect(parseSnapshotDocument('{broken-json')).toBeNull()
    expect(parseSnapshotDocument(null)).toBeNull()
    expect(parseSnapshotDocument([])).toBeNull()
    expect(parseSnapshotDocument({ formConfig: {} })).toBeNull()
    expect(
      parseSnapshotDocument({
        formConfig: { performanceTemplateSchema: 'OTHER_SCHEMA' },
        widgetList: []
      })
    ).toBeNull()

    // 传 null 允许跳过 schema 锁定
    const customDoc = {
      formConfig: { performanceTemplateSchema: 'CUSTOM_V2' },
      widgetList: []
    }
    expect(parseSnapshotDocument(customDoc, null)).toEqual(customDoc)
  })

  it('walkWidgets 深度遍历 widgetList/rows/cols 且不深入 options 子树', () => {
    const doc = makeValidSnapshot()
    const visitedNames: string[] = []
    walkWidgets(doc, (widget) => {
      if (widget.options?.name) {
        visitedNames.push(widget.options.name)
      }
    })
    expect(visitedNames).toEqual([
      'kpi_table',
      'cell_1',
      'self_kpi_1_score',
      'evaluator_kpi_1_score'
    ])

    // 非对象或空输入安全跳过
    const noopVisited: string[] = []
    walkWidgets(null, () => noopVisited.push('x'))
    walkWidgets('text', () => noopVisited.push('x'))
    expect(noopVisited).toEqual([])
  })

  it('prepareSnapshotRuntimeDocument 克隆文档按角色谓词禁用控件且绝不修改原始快照', () => {
    const original = makeValidSnapshot()
    const editable = prepareSnapshotRuntimeDocument(
      original,
      (name) => name === 'evaluator_kpi_1_score',
      false
    )

    const editableFlags: Record<string, boolean | undefined> = {}
    walkWidgets(editable, (widget) => {
      if (widget.options?.name) {
        editableFlags[widget.options.name] = widget.options.disabled
      }
    })
    expect(editableFlags['self_kpi_1_score']).toBe(true)
    expect(editableFlags['evaluator_kpi_1_score']).toBe(false)

    // 原始权威快照对象零修改
    const origFlags: Record<string, boolean | undefined> = {}
    walkWidgets(original, (widget) => {
      if (widget.options?.name) {
        origFlags[widget.options.name] = widget.options.disabled
      }
    })
    expect(origFlags['self_kpi_1_score']).toBe(false)
    expect(origFlags['evaluator_kpi_1_score']).toBe(false)

    // readOnly=true 全部禁用
    const readonlyDoc = prepareSnapshotRuntimeDocument(
      original,
      (name) => name === 'evaluator_kpi_1_score',
      true
    )
    const readonlyFlags: Record<string, boolean | undefined> = {}
    walkWidgets(readonlyDoc, (widget) => {
      if (widget.options?.name) {
        readonlyFlags[widget.options.name] = widget.options.disabled
      }
    })
    expect(readonlyFlags['evaluator_kpi_1_score']).toBe(true)
  })

  it('displayOrDash 防御 Jackson 空串与 null/undefined/NaN，同时保留数字 0 与布尔 false', () => {
    expect(displayOrDash(null)).toBe('-')
    expect(displayOrDash(undefined)).toBe('-')
    expect(displayOrDash('')).toBe('-')
    expect(displayOrDash(Number.NaN)).toBe('-')
    expect(displayOrDash(Number.POSITIVE_INFINITY)).toBe('-')

    expect(displayOrDash(0)).toBe(0)
    expect(displayOrDash(95.5)).toBe(95.5)
    expect(displayOrDash(false)).toBe(false)
    expect(displayOrDash('优秀')).toBe('优秀')

    // 支持自定义占位符
    expect(displayOrDash('', '—')).toBe('—')
    expect(displayOrDash(null, '暂无')).toBe('暂无')
  })
})
