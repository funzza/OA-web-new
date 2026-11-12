/**
 * T-0039 评分详情只读渲染管线单测
 *
 * 重点断言移植正确性（旧 summaryModel.js:489-527 的 4 个 formView 函数 +
 * evaluatorScoreModel.js 的快照解析/运行时文档/表单数据装配 + 本页降级
 * 管线 personalResultModel.js:759-884）：
 * - parseSnapshotDocument → prepareRuntimeDocument(readOnly=true) 全控件禁用；
 * - formViewSelfFormData / formViewEvaluatorFormData 绑定装配与合计回填；
 * - formViewEvaluatorTitle 永不显示内部 ID；
 * - 本页 number 控件强制两位小数、缺失分数降级为禁用 text 显示 '—'。
 */
import { describe, expect, it } from 'vitest'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import {
  parseMyResultFormViewData,
  personalResultDisplayFormData,
  personalResultEvaluatorScoreDetail,
  personalResultFormViewDocument,
  personalResultFormViewScoreText,
  personalResultScoreDetailView,
  personalResultSelfScoreDetail,
  type MyResultFormView
} from '@/modules/performance-v2-eval/composables/personalResultFormView'
import {
  buildFormData,
  formViewEvaluatorFormData,
  formViewEvaluatorTitle,
  formViewRuntimeDocument,
  formViewSelfFormData,
  mergeSelfReference,
  parseSnapshotDocument,
  prepareRuntimeDocument
} from '@/modules/performance-v2-eval/composables/personalResultFormViewRuntime'

/** 快照文档（fixture 形状 + 本地补一个 number 分数控件便于降级断言） */
function snapshotDocument(): Record<string, unknown> {
  const document = JSON.parse(JSON.stringify(scaffold)) as Record<string, unknown>
  const widgetList = document.widgetList as Array<Record<string, unknown>>
  widgetList.push({
    type: 'table',
    rows: [
      {
        cols: [
          {
            type: 'table-cell',
            widgetList: [
              {
                id: 'biz_eval_total_number',
                type: 'number',
                options: { name: 'evaluator_total_score' }
              },
              {
                id: 'biz_self_total_number',
                type: 'number',
                options: { name: 'self_total_score' }
              }
            ]
          }
        ]
      }
    ]
  })
  return document
}

function formViewOf(overrides: Partial<MyResultFormView> = {}): MyResultFormView {
  return {
    period: { periodType: 'MONTHLY', periodKey: '2026-10' },
    published: true,
    templateSnapshot: {
      templateName: '绩效考核表',
      templateVersion: 3,
      document: JSON.stringify(snapshotDocument())
    },
    selfContent: {
      kpiItems: [{ key: 'self_kpi_1_score', score: 5, completion: '全部完成' }],
      bonus: 2,
      bonusReason: '超额',
      deduction: 1,
      deductionReason: '延期',
      remark: '整体完成良好'
    },
    selfScore: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 6 },
    evaluators: [
      {
        evaluatorId: 11,
        evaluatorName: '王考核',
        score: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 6 },
        content: {
          kpiItems: [{ key: 'evaluator_kpi_1_score', score: 5, remark: '达标' }],
          bonus: 2,
          bonusReason: '超额',
          deduction: 1,
          deductionReason: '延期',
          remark: '负责人评语'
        }
      }
    ],
    ...overrides
  }
}

describe('parseMyResultFormViewData（旧 personalResultModel.js:714-753）', () => {
  it('published 严格布尔校验，畸形载荷抛错', () => {
    expect(() => parseMyResultFormViewData(null)).toThrow('考核表暂时无法显示，请稍后重试')
    expect(() => parseMyResultFormViewData({ published: 1 })).toThrow(
      '考核表暂时无法显示，请稍后重试'
    )
  })

  it('evaluators 仅 published===true 才解析；未发布时即使载荷带也丢弃', () => {
    const published = parseMyResultFormViewData({
      published: true,
      evaluators: [{ evaluatorId: 11, evaluatorName: '王考核' }]
    })
    expect(published.evaluators).toHaveLength(1)
    expect(published.evaluators[0].score).toBeNull()

    const unpublished = parseMyResultFormViewData({
      published: false,
      evaluators: [{ evaluatorId: 11, evaluatorName: '不该出现' }]
    })
    expect(unpublished.published).toBe(false)
    expect(unpublished.evaluators).toEqual([])
  })

  it('快照投影三键、period 身份校验、分数整数严格化', () => {
    const parsed = parseMyResultFormViewData({
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      published: true,
      templateSnapshot: { templateName: '绩效考核表', templateVersion: 3, document: '{}' },
      selfScore: { kpiScore: 5.5 },
      selfContent: {
        kpiItems: [
          { key: '', score: 1 },
          { key: 'self_kpi_1_score', score: 'x', completion: 'ok' }
        ]
      }
    })
    expect(parsed.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(parsed.templateSnapshot).toEqual({
      templateName: '绩效考核表',
      templateVersion: 3,
      document: '{}'
    })
    // 分数字段整数严格化：非整数 → 该字段 null（对象本身仍在，逐字段诚实降级）
    expect(parsed.selfScore).toEqual({
      kpiScore: null,
      bonus: null,
      deduction: null,
      totalScore: null
    })
    expect(parsed.selfContent?.kpiItems).toEqual([
      { key: 'self_kpi_1_score', score: null, completion: 'ok' }
    ])
  })
})

describe('parseSnapshotDocument / prepareRuntimeDocument（旧 evaluatorScoreModel.js:625-640、736-746）', () => {
  it('字符串 JSON 解析 + KPI_ADJUSTMENT_V1 标记校验；不完整或异标记 → null', () => {
    expect(parseSnapshotDocument(JSON.stringify(scaffold))).not.toBeNull()
    expect(parseSnapshotDocument('{not json')).toBeNull()
    expect(parseSnapshotDocument({})).toBeNull()
    expect(
      parseSnapshotDocument({ ...scaffold, formConfig: { performanceTemplateSchema: 'OTHER_V9' } })
    ).toBeNull()
  })

  it('readOnly=true 全部业务控件 disabled，权威快照对象不被改动', () => {
    const source = JSON.parse(JSON.stringify(scaffold))
    const runtime = prepareRuntimeDocument(source, true)
    let disabledCount = 0
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      const record = node as Record<string, unknown>
      if (record.type === 'textarea') {
        const options = record.options as Record<string, unknown>
        expect(options.disabled).toBe(true)
        disabledCount++
      }
      Object.keys(record).forEach((key) => {
        if (key !== 'options') walk(record[key])
      })
    }
    walk(runtime)
    expect(disabledCount).toBe(18) // 14 固定绑定 + 4 KPI 绑定
    // 快照本体不被改写（normalizeVFormDocument 克隆后再置 disabled）
    const firstBizOptions = (
      (
        ((source.widgetList as Array<Record<string, unknown>>)[0] as Record<string, unknown>)
          .rows as Array<Record<string, unknown>>
      )[6].cols as Array<Record<string, unknown>>
    )[0].widgetList as Array<Record<string, unknown>>
    expect((firstBizOptions[0].options as Record<string, unknown>).disabled).toBeUndefined()
  })
})

describe('formView 四函数移植正确性（旧 summaryModel.js:489-527）', () => {
  it('formViewRuntimeDocument：快照可渲染时返回禁用运行时文档；不可渲染返回 null', () => {
    const runtime = formViewRuntimeDocument(formViewOf())
    expect(runtime).not.toBeNull()
    expect(
      formViewRuntimeDocument({
        ...formViewOf(),
        templateSnapshot: { templateName: null, templateVersion: null, document: 'broken' }
      })
    ).toBeNull()
  })

  it('formViewSelfFormData：self_* 绑定 + completion + 服务端自评合计', () => {
    const data = formViewSelfFormData(formViewOf())
    expect(data.self_kpi_1_score).toBe(5)
    expect(data.self_kpi_1_completion).toBe('全部完成')
    expect(data.self_bonus_score).toBe(2)
    expect(data.self_bonus_reason).toBe('超额')
    expect(data.self_deduction_score).toBe(1)
    expect(data.self_deduction_reason).toBe('延期')
    expect(data.self_kpi_score_total).toBe(5)
    expect(data.self_adjustment_score_total).toBe(1) // 2 - 1
    expect(data.self_total_score).toBe(6)
    // 空表单 → {}
    expect(formViewSelfFormData(null)).toEqual({})
  })

  it('formViewEvaluatorFormData：evaluator_* content 绑定 + 服务端合计', () => {
    const view = formViewOf()
    const data = formViewEvaluatorFormData(view.evaluators[0])
    expect(data.evaluator_kpi_1_score).toBe(5)
    expect(data.evaluator_kpi_1_remark).toBe('达标')
    expect(data.evaluator_bonus_score).toBe(2)
    expect(data.evaluator_deduction_score).toBe(1)
    expect(data.evaluator_kpi_score_total).toBe(5)
    expect(data.evaluator_adjustment_score_total).toBe(1)
    expect(data.evaluator_total_score).toBe(6)
    expect(formViewEvaluatorFormData(null)).toEqual({})
  })

  it('formViewEvaluatorTitle：evaluatorName 或「姓名未维护」，永不显示内部 ID', () => {
    expect(formViewEvaluatorTitle({ evaluatorName: '王考核' })).toBe('王考核')
    expect(formViewEvaluatorTitle({ evaluatorName: null, evaluatorId: 11 })).toBe('姓名未维护')
    expect(formViewEvaluatorTitle(null)).toBe('姓名未维护')
  })

  it('mergeSelfReference / buildFormData 装配语义（旧 evaluatorScoreModel.js:769-828）', () => {
    const merged = mergeSelfReference({}, null, {
      kpiScore: 4,
      totalScore: 5,
      bonus: 2,
      deduction: 1
    })
    expect(merged.self_kpi_score_total).toBe(4)
    expect(merged.self_total_score).toBe(5)
    expect(merged.self_adjustment_score_total).toBe(1)
    const built = buildFormData({
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: 5, remark: '达标' }],
      bonus: 2,
      bonusReason: '超额',
      deduction: 1,
      deductionReason: '延期',
      computedScore: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 6 }
    })
    expect(built.evaluator_kpi_1_remark).toBe('达标')
    expect(built.evaluator_adjustment_score_total).toBe(1)
    // 缺合计 → '—' 占位
    const builtEmpty = buildFormData({})
    expect(builtEmpty.evaluator_kpi_score_total).toBe('—')
    expect(builtEmpty.evaluator_total_score).toBe('—')
  })
})

describe('本页降级管线（旧 personalResultModel.js:759-884）', () => {
  it('personalResultFormViewScoreText：两位小数、缺失/占位符 → —', () => {
    expect(personalResultFormViewScoreText(80)).toBe('80.00')
    expect(personalResultFormViewScoreText('90.5')).toBe('90.50')
    expect(personalResultFormViewScoreText(null)).toBe('—')
    expect(personalResultFormViewScoreText('')).toBe('—')
    expect(personalResultFormViewScoreText('—')).toBe('—')
    expect(personalResultFormViewScoreText('abc')).toBe('—')
  })

  it('personalResultDisplayFormData：仅分数键格式化，其余键原样', () => {
    const display = personalResultDisplayFormData({
      self_kpi_1_score: 5,
      self_total_score: 6,
      self_kpi_1_completion: 'ok',
      evaluator_bonus_reason: '超额'
    })
    expect(display.self_kpi_1_score).toBe('5.00')
    expect(display.self_total_score).toBe('6.00')
    expect(display.self_kpi_1_completion).toBe('ok')
    expect(display.evaluator_bonus_reason).toBe('超额')
  })

  it('present 分数保留 number 控件并强制 precision=2，使 0 显示 0.00', () => {
    const view = formViewOf({
      evaluators: [
        {
          evaluatorId: 11,
          evaluatorName: '王考核',
          score: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: 0 },
          content: {
            kpiItems: [],
            bonus: null,
            bonusReason: null,
            deduction: null,
            deductionReason: null,
            remark: null
          }
        }
      ]
    })
    const detail = personalResultEvaluatorScoreDetail(view, view.evaluators[0])
    expect(detail.formData.evaluator_total_score).toBe('0.00') // 0 是 present 值，格式化两位
    expect(detail.formData.self_total_score).toBe('6.00')
    // number 控件保留且 precision=2
    let numberWidgets = 0
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      const record = node as Record<string, unknown>
      if (record.type === 'number') {
        const options = record.options as Record<string, unknown>
        expect(options.precision).toBe(2)
        expect(options.disabled).toBe(true)
        numberWidgets++
      }
      Object.keys(record).forEach((key) => {
        if (key !== 'options') walk(record[key])
      })
    }
    walk(detail.document)
    expect(numberWidgets).toBe(2)
  })

  it('缺失分数降级：改为禁用 text 输入并显示 — 占位符', () => {
    const view = formViewOf({ evaluators: [] })
    const detail = personalResultSelfScoreDetail(view)
    // self_total_score 服务端缺席（selfScore.totalScore 在场，但换一个缺席场景）：
    // 构造 evaluators 区时用空 selfScore 的文档检查占位
    const empty = personalResultScoreDetailView(
      formViewOf({ selfScore: { kpiScore: 5, bonus: 2, deduction: 1, totalScore: null } }),
      { self_total_score: null, self_kpi_1_completion: '全部完成' }
    )
    expect(empty.formData.self_total_score).toBe('—')
    const walk = (node: unknown, hits: { count: number }): void => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach((item) => walk(item, hits))
        return
      }
      const record = node as Record<string, unknown>
      const options = record.options as Record<string, unknown> | undefined
      if (record.type === 'input' && options && options.name === 'self_total_score') {
        expect(options.type).toBe('text')
        expect(options.disabled).toBe(true)
        expect(options.readonly).toBe(true)
        hits.count++
      }
      Object.keys(record).forEach((key) => {
        if (key !== 'options') walk(record[key], hits)
      })
    }
    const hits = { count: 0 }
    walk(empty.document, hits)
    expect(hits.count).toBe(1)
    // 完成情况键非分数键，保持原样
    expect(detail.formData.self_kpi_1_completion).toBe('全部完成')
  })

  it('personalResultFormViewDocument：快照不可渲染 → null', () => {
    expect(
      personalResultFormViewDocument({
        ...formViewOf(),
        templateSnapshot: { templateName: null, templateVersion: null, document: null }
      })
    ).toBeNull()
  })

  it('personalResultScoreDetailView：文档缺失时仍返回格式化后的 formData', () => {
    const detail = personalResultScoreDetailView(null, { self_total_score: 6 })
    expect(detail.document).toBeNull()
    expect(detail.formData.self_total_score).toBe('6.00')
  })
})
