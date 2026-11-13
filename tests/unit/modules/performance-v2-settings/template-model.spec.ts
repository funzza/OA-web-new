/**
 * T-0041 模板配置模型单测。
 *
 * 对照旧 `src/views/performance/v2/templates/templateModel.js`（基准
 * 76d3468）：常量、名称校验边界、create/update 体、生命周期门真值表、
 * collectBusinessWidgets、describeDocumentShape。全部纯函数，无网络依赖（D19）。
 */
import { describe, expect, it } from 'vitest'
import {
  TEMPLATE_CONTENT_TYPE,
  TEMPLATE_DECLARED_KPI_TOTAL,
  TEMPLATE_EVALUATION_TYPE,
  TEMPLATE_FIXED_BINDINGS,
  TEMPLATE_PATCH_FIELDS,
  buildCreateBody,
  buildUpdateBody,
  buildUpdatePatch,
  canApplyTemplateLifecycle,
  cloneTemplateDocument,
  collectBusinessWidgets,
  describeDocumentShape,
  getCommandDocument,
  isCompleteDocument,
  validateTemplateFormName
} from '@/modules/performance-v2-settings/models/template-model'
import {
  buildPresetCreateBody,
  buildPresetUpdateBody
} from '@/modules/performance-v2-settings/models/template-preset-model'
import { KPI_ADJUSTMENT_V1_SCAFFOLD } from '@/modules/performance-v2-settings/models/kpi-adjustment-scaffold'

describe('模板冻结常量（旧 templateModel.js:28-46）', () => {
  it('contentType/evaluationType/declaredKpiTotal 为冻结值', () => {
    expect(TEMPLATE_CONTENT_TYPE).toBe('SCORE_TABLE')
    expect(TEMPLATE_EVALUATION_TYPE).toBe('SCORE')
    expect(TEMPLATE_DECLARED_KPI_TOTAL).toBe(100)
  })

  it('PUT patch 白名单恰为五个字段', () => {
    expect([...TEMPLATE_PATCH_FIELDS]).toEqual([
      'name',
      'contentType',
      'evaluationType',
      'templateDocument',
      'declaredKpiTotal'
    ])
  })

  it('14 个固定绑定按文档序', () => {
    expect(TEMPLATE_FIXED_BINDINGS).toHaveLength(14)
    expect(TEMPLATE_FIXED_BINDINGS[0]).toBe('self_kpi_score_total')
    expect(TEMPLATE_FIXED_BINDINGS[13]).toBe('evaluator_total_score')
  })
})

describe('validateTemplateFormName（旧 :54-62；文案取旧提交路径的 shared/validation.js:257-259）', () => {
  it('空/纯空白/超长/非字符串分别拒绝', () => {
    // G7：旧 TemplateEditor.vue:291 提交路径 import 的是 shared/validation.js 的
    // validateTemplateName（「模板名称不能为空」），而非 templateModel.js:56 的
    // 死函数「请填写模板名称」
    expect(validateTemplateFormName('')).toEqual({ valid: false, message: '模板名称不能为空' })
    expect(validateTemplateFormName('   ')).toEqual({ valid: false, message: '模板名称不能为空' })
    expect(validateTemplateFormName(null)).toEqual({ valid: false, message: '模板名称不能为空' })
    expect(validateTemplateFormName(undefined)).toEqual({
      valid: false,
      message: '模板名称不能为空'
    })
    expect(validateTemplateFormName('a'.repeat(101))).toEqual({
      valid: false,
      message: '模板名称不能超过100个字符'
    })
  })

  it('100 字符（trim 后）通过', () => {
    expect(validateTemplateFormName('a'.repeat(100))).toEqual({ valid: true, message: null })
  })
})

describe('cloneTemplateDocument / isCompleteDocument（旧 :71-91）', () => {
  it('深拷贝不别名', () => {
    const source = { a: { b: 1 } }
    const clone = cloneTemplateDocument(source)
    expect(clone).not.toBe(source)
    expect(clone).toEqual(source)
    clone.a.b = 2
    expect(source.a.b).toBe(1)
  })

  it('null/undefined 原样返回', () => {
    expect(cloneTemplateDocument(null)).toBeNull()
    expect(cloneTemplateDocument(undefined)).toBeUndefined()
  })

  it('完整文档判定：数组/缺 widgetList/缺 formConfig 均 false', () => {
    expect(isCompleteDocument(KPI_ADJUSTMENT_V1_SCAFFOLD)).toBe(true)
    expect(isCompleteDocument([])).toBe(false)
    expect(isCompleteDocument({ formConfig: {} })).toBe(false)
    expect(isCompleteDocument({ widgetList: [] })).toBe(false)
    expect(isCompleteDocument(null)).toBe(false)
  })
})

describe('buildCreateBody / buildUpdateBody（旧 :102-146）', () => {
  const doc = { formConfig: {}, widgetList: [] }
  const period = { periodType: 'MONTHLY', periodKey: '2026-08' }

  it('create 体：完整文档 + 冻结元数据，无 expectedVersion', () => {
    const body = buildCreateBody('  名称  ', doc, period)
    expect(body).toEqual({
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
      name: '名称',
      contentType: 'SCORE_TABLE',
      evaluationType: 'SCORE',
      templateDocument: doc,
      declaredKpiTotal: 100
    })
    expect('expectedVersion' in body).toBe(false)
  })

  it('update patch 恰五字段', () => {
    const patch = buildUpdatePatch('名称', doc)
    expect(Object.keys(patch).sort()).toEqual([...TEMPLATE_PATCH_FIELDS].sort())
    expect(patch.name).toBe('名称')
    expect(patch.declaredKpiTotal).toBe(100)
  })

  it('update 体 = 五字段 patch + 权威 rootVersion', () => {
    const body = buildUpdateBody('名称', doc, period, 7)
    expect(body.expectedVersion).toBe(7)
    expect(body.patch.name).toBe('名称')
    expect(body.effectiveFromPeriod).toEqual(period)
  })
})

describe('getCommandDocument（旧 TemplateEditor.vue:1240-1247）', () => {
  const doc = { formConfig: {}, widgetList: [] }
  const period = { periodType: 'MONTHLY', periodKey: '2026-08' }

  it('PUT 更新体取 body.patch.templateDocument（母版 PUT 同形）', () => {
    expect(getCommandDocument({ body: buildUpdateBody('名称', doc, period, 7) })).toBe(doc)
    expect(getCommandDocument({ body: buildPresetUpdateBody('母版', doc, 4) })).toBe(doc)
  })

  it('POST 创建体取顶层 body.templateDocument（母版 POST 同形）', () => {
    expect(getCommandDocument({ body: buildCreateBody('名称', doc, period) })).toBe(doc)
    expect(getCommandDocument({ body: buildPresetCreateBody('母版', doc) })).toBe(doc)
  })

  it('命令/体/文档缺失时返回 null（绝不返回空对象冒充文档）', () => {
    expect(getCommandDocument(null)).toBeNull()
    expect(getCommandDocument(undefined)).toBeNull()
    expect(getCommandDocument({})).toBeNull()
    expect(getCommandDocument({ body: {} })).toBeNull()
    expect(getCommandDocument({ body: { patch: {} } })).toBeNull()
  })
})

describe('canApplyTemplateLifecycle 真值表（旧 :171-180）', () => {
  it('enable：DRAFT 恒可；ENABLED 仅在有 currentDraftVersion 时可', () => {
    expect(canApplyTemplateLifecycle('enable', 'DRAFT', 0)).toBe(true)
    expect(canApplyTemplateLifecycle('enable', 'DRAFT', 5)).toBe(true)
    expect(canApplyTemplateLifecycle('enable', 'ENABLED', 0, 3)).toBe(true)
    expect(canApplyTemplateLifecycle('enable', 'ENABLED', 0, null)).toBe(false)
    expect(canApplyTemplateLifecycle('enable', 'ENABLED', 0)).toBe(false)
    expect(canApplyTemplateLifecycle('enable', 'DISABLED', 0, 3)).toBe(false)
    expect(canApplyTemplateLifecycle('enable', 'DELETED', 0, 3)).toBe(false)
  })

  it('disable：仅 ENABLED', () => {
    expect(canApplyTemplateLifecycle('disable', 'ENABLED', 3)).toBe(true)
    expect(canApplyTemplateLifecycle('disable', 'DRAFT', 0)).toBe(false)
    expect(canApplyTemplateLifecycle('disable', 'DISABLED', 0)).toBe(false)
  })

  it('delete：仅未关联 DRAFT', () => {
    expect(canApplyTemplateLifecycle('delete', 'DRAFT', 0)).toBe(true)
    expect(canApplyTemplateLifecycle('delete', 'DRAFT', 1)).toBe(false)
    expect(canApplyTemplateLifecycle('delete', 'ENABLED', 0)).toBe(false)
  })

  it('未知动作恒 false', () => {
    expect(canApplyTemplateLifecycle('unknown', 'DRAFT', 0)).toBe(false)
  })
})

describe('collectBusinessWidgets / describeDocumentShape（旧 :190-231）', () => {
  it('跳过 static-text/table-cell/table，按文档序收集业务件', () => {
    const widgets = collectBusinessWidgets(KPI_ADJUSTMENT_V1_SCAFFOLD)
    // scaffold n=1：4 个动态 + 14 个固定 = 18
    expect(widgets).toHaveLength(18)
    expect(widgets[0].options?.name).toBe('self_kpi_1_score')
    expect(widgets[3].options?.name).toBe('evaluator_kpi_1_remark')
    expect(widgets[4].options?.name).toBe('self_kpi_score_total')
    expect(widgets[17].options?.name).toBe('evaluator_total_score')
  })

  it('无表/无 rows 返回空数组', () => {
    expect(collectBusinessWidgets(null)).toEqual([])
    expect(collectBusinessWidgets({ formConfig: {}, widgetList: [] })).toEqual([])
    expect(collectBusinessWidgets({ formConfig: {}, widgetList: [{ type: 'table' }] })).toEqual([])
  })

  it('形状描述：businessCount/kpiCount/fixedCount/marker', () => {
    const shape = describeDocumentShape(KPI_ADJUSTMENT_V1_SCAFFOLD)
    expect(shape.businessCount).toBe(18)
    expect(shape.kpiCount).toBe(4)
    expect(shape.fixedCount).toBe(14)
    expect(shape.marker).toBe('KPI_ADJUSTMENT_V1')
  })

  it('无 marker 时 marker 为 null', () => {
    const doc = JSON.parse(JSON.stringify(KPI_ADJUSTMENT_V1_SCAFFOLD))
    delete doc.formConfig.performanceTemplateSchema
    expect(describeDocumentShape(doc).marker).toBeNull()
  })
})
