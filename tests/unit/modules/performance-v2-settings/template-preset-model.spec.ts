/**
 * T-0041 预设（标准母版）模型单测。
 *
 * 对照旧 `src/views/performance/v2/templates/templatePresetModel.js`（238 行，
 * 基准 76d3468）：三体构造、生命周期门、isPresetReusable 与
 * sanitizeSourceDocument 消毒三件套。
 *
 * T-0041 返工补充：嵌套 grid（cols[].widgetList）与 tab（tabs[].widgetList）
 * 递归消毒（G6）。
 */
import { describe, expect, it } from 'vitest'
import {
  PRESET_STAFF_INFO_WIDGET_ID,
  PRESET_STATUS_DISABLED,
  PRESET_STATUS_ENABLED,
  PRESET_STATUS_LABELS,
  buildPresetCreateBody,
  buildPresetDisableBody,
  buildPresetUpdateBody,
  canApplyPresetLifecycle,
  isPresetReusable,
  sanitizeSourceDocument,
  validatePresetFormName
} from '@/modules/performance-v2-settings/models/template-preset-model'

describe('预设常量（旧 :33-45）', () => {
  it('状态常量与文案', () => {
    expect(PRESET_STATUS_ENABLED).toBe('ENABLED')
    expect(PRESET_STATUS_DISABLED).toBe('DISABLED')
    expect(PRESET_STATUS_LABELS).toEqual({ ENABLED: '已启用', DISABLED: '已停用' })
    expect(PRESET_STAFF_INFO_WIDGET_ID).toBe('staffInfo')
  })
})

describe('validatePresetFormName（旧 :53-61）', () => {
  it('空/纯空白/超长拒绝，100 字符通过', () => {
    expect(validatePresetFormName('')).toEqual({
      valid: false,
      message: '请填写标准母版名称'
    })
    expect(validatePresetFormName('  ')).toEqual({
      valid: false,
      message: '请填写标准母版名称'
    })
    expect(validatePresetFormName('a'.repeat(101))).toEqual({
      valid: false,
      message: '标准母版名称不能超过100个字符'
    })
    expect(validatePresetFormName('a'.repeat(100))).toEqual({ valid: true, message: null })
  })
})

describe('三体构造（旧 :71-108）', () => {
  const doc = { formConfig: {}, widgetList: [] }

  it('create 体恰两字段，无 period、无 expectedVersion', () => {
    const body = buildPresetCreateBody('  名称 ', doc)
    expect(body).toEqual({ name: '名称', templateDocument: doc })
    expect('expectedVersion' in body).toBe(false)
    expect('period' in body).toBe(false)
  })

  it('update 体恰三字段，expectedVersion 来自详情 rootVersion', () => {
    expect(buildUpdatePresetShape()).toEqual({
      expectedVersion: 9,
      name: '名称',
      templateDocument: doc
    })
  })

  it('disable 体恰三字段，confirm 恒 true，reason trim', () => {
    expect(buildPresetDisableBody(4, '  原因 ')).toEqual({
      expectedVersion: 4,
      confirm: true,
      reason: '原因'
    })
  })

  function buildUpdatePresetShape() {
    return buildPresetUpdateBody('  名称 ', doc, 9)
  }
})

describe('canApplyPresetLifecycle / isPresetReusable（旧 :122-136）', () => {
  it('edit/disable 均要求 ENABLED', () => {
    expect(canApplyPresetLifecycle('edit', 'ENABLED')).toBe(true)
    expect(canApplyPresetLifecycle('disable', 'ENABLED')).toBe(true)
    expect(canApplyPresetLifecycle('edit', 'DISABLED')).toBe(false)
    expect(canApplyPresetLifecycle('disable', 'DISABLED')).toBe(false)
    expect(canApplyPresetLifecycle('other', 'ENABLED')).toBe(false)
  })

  it('isPresetReusable 仅 ENABLED', () => {
    expect(isPresetReusable({ status: 'ENABLED' })).toBe(true)
    expect(isPresetReusable({ status: 'DISABLED' })).toBe(false)
    expect(isPresetReusable(null)).toBe(false)
    expect(isPresetReusable(undefined)).toBe(false)
  })
})

describe('sanitizeSourceDocument（旧 :162-238）', () => {
  /** 构造一份含 staffInfo + 输入件 + 静态设计文本的文档 */
  function sourceDoc() {
    return {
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
                    {
                      id: 'staffInfo',
                      type: 'static-text',
                      options: { name: 'staffInfo', textContent: '张三' }
                    },
                    {
                      id: 'biz_fixed_1',
                      type: 'textarea',
                      options: {
                        name: 'self_kpi_score_total',
                        defaultValue: '88',
                        value: '99',
                        textContent: '脏值',
                        placeholder: '请输入'
                      }
                    },
                    {
                      id: 'statictext_title',
                      type: 'static-text',
                      options: { name: 'statictext_title', textContent: '绩效考核表' }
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

  it('非文档入参返回 null', () => {
    expect(sanitizeSourceDocument(null)).toBeNull()
    expect(sanitizeSourceDocument([])).toBeNull()
    expect(sanitizeSourceDocument({})).toBeNull()
    expect(sanitizeSourceDocument({ widgetList: 'x' })).toBeNull()
  })

  it('深拷贝不别名源对象', () => {
    const source = sourceDoc()
    const sanitized = sanitizeSourceDocument(source) as Record<string, unknown>
    expect(sanitized).not.toBe(source)
    // 源对象未被修改
    const widget = (
      (source.widgetList[0] as never as { rows: Array<{ cols: Array<{ widgetList: unknown[] }> }> })
        .rows[0].cols[0].widgetList[1] as { options: Record<string, unknown> }
    ).options
    expect(widget.defaultValue).toBe('88')
  })

  it('staffInfo 文本被清空；输入件三处运行值被清除；占位符保留', () => {
    const sanitized = sanitizeSourceDocument(sourceDoc()) as {
      widgetList: Array<{
        rows: Array<{
          cols: Array<{ widgetList: Array<{ id: string; options: Record<string, unknown> }> }>
        }>
      }>
    }
    const widgets = sanitized.widgetList[0].rows[0].cols[0].widgetList
    const staff = widgets.find((w) => w.id === 'staffInfo')
    const input = widgets.find((w) => w.id === 'biz_fixed_1')
    expect(staff?.options.textContent).toBe('')
    expect(input?.options.defaultValue).toBeUndefined()
    expect(input?.options.value).toBeUndefined()
    expect(input?.options.textContent).toBe('')
    // 占位符等设计态 options 保留
    expect(input?.options.placeholder).toBe('请输入')
  })

  it('静态设计文本（除 staffInfo）保留；id 与绑定名不变', () => {
    const sanitized = sanitizeSourceDocument(sourceDoc()) as {
      widgetList: Array<{
        rows: Array<{
          cols: Array<{ widgetList: Array<{ id: string; options: Record<string, unknown> }> }>
        }>
      }>
    }
    const widgets = sanitized.widgetList[0].rows[0].cols[0].widgetList
    const title = widgets.find((w) => w.id === 'statictext_title')
    expect(title?.options.textContent).toBe('绩效考核表')
    expect(widgets.map((w) => w.id)).toEqual(['staffInfo', 'biz_fixed_1', 'statictext_title'])
    expect(widgets[1].options.name).toBe('self_kpi_score_total')
  })

  it('顶层 textContent/value 防御性删除', () => {
    const doc = sourceDoc()
    const table = (
      doc.widgetList[0] as unknown as {
        rows: Array<{ cols: Array<{ widgetList: Array<Record<string, unknown>> }> }>
      }
    ).rows
    table[0].cols[0].widgetList[1].textContent = '顶层脏值'
    table[0].cols[0].widgetList[1].value = '顶层值'
    const sanitized = sanitizeSourceDocument(doc) as {
      widgetList: Array<{
        rows: Array<{ cols: Array<{ widgetList: Array<Record<string, unknown>> }> }>
      }>
    }
    const widget = sanitized.widgetList[0].rows[0].cols[0].widgetList[1]
    expect('textContent' in widget).toBe(false)
    expect('value' in widget).toBe(false)
  })

  /**
   * G6 返工：grid 子节点在 cols[]、tab 子节点在 tabs[]（旧
   * vformDocumentAdapter.js:473-490 的 impliedType 佐证），每项容器自带
   * widgetList；消毒必须继续递归进容器内子控件，不能把容器当叶子。
   * 当前门禁文档只含 static-text 与 textarea，该分支实际不可达，属防御性修正。
   */
  it('嵌套 grid（cols[].widgetList）内输入件的 defaultValue 被清除，静态文本与绑定名保留', () => {
    const doc = {
      widgetList: [
        {
          type: 'grid',
          cols: [
            {
              type: 'grid-col',
              widgetList: [
                {
                  id: 'grid_input',
                  type: 'textarea',
                  options: {
                    name: 'grid_kpi_score',
                    defaultValue: '脏默认值',
                    placeholder: '请输入'
                  }
                },
                {
                  id: 'grid_static',
                  type: 'static-text',
                  options: { name: 'grid_static', textContent: '考核项' }
                }
              ]
            }
          ]
        }
      ]
    }
    const sanitized = sanitizeSourceDocument(doc) as {
      widgetList: Array<{
        cols: Array<{
          widgetList: Array<{
            id: string
            options?: {
              defaultValue?: unknown
              textContent?: string
              name?: string
              placeholder?: string
            }
          }>
        }>
      }>
    }
    const widgets = sanitized.widgetList[0].cols[0].widgetList
    expect(widgets.map((w) => w.id)).toEqual(['grid_input', 'grid_static'])
    expect(widgets[0].options?.defaultValue).toBeUndefined()
    // 静态设计文本保留；绑定名与占位符等设计态 options 不变
    expect(widgets[1].options?.textContent).toBe('考核项')
    expect(widgets[0].options?.name).toBe('grid_kpi_score')
    expect(widgets[0].options?.placeholder).toBe('请输入')
    // 源文档未被修改（消毒只作用于深拷贝）
    const sourceWidget = (
      doc.widgetList[0] as unknown as {
        cols: Array<{ widgetList: Array<{ options?: { defaultValue?: unknown } }> }>
      }
    ).cols[0].widgetList[0]
    expect(sourceWidget.options?.defaultValue).toBe('脏默认值')
  })

  it('嵌套 tab（tabs[].widgetList）内输入件的 defaultValue 被清除，静态文本保留', () => {
    const doc = {
      widgetList: [
        {
          type: 'tab',
          tabs: [
            {
              type: 'tab-pane',
              widgetList: [
                {
                  id: 'tab_input',
                  type: 'input',
                  options: { name: 'tab_kpi_score', defaultValue: '脏默认值', value: '脏值' }
                },
                {
                  id: 'tab_static',
                  type: 'static-text',
                  options: { name: 'tab_static', textContent: '评分标准' }
                }
              ]
            }
          ]
        }
      ]
    }
    const sanitized = sanitizeSourceDocument(doc) as {
      widgetList: Array<{
        tabs: Array<{
          widgetList: Array<{
            id: string
            options?: {
              defaultValue?: unknown
              value?: unknown
              textContent?: string
              name?: string
            }
          }>
        }>
      }>
    }
    const widgets = sanitized.widgetList[0].tabs[0].widgetList
    expect(widgets.map((w) => w.id)).toEqual(['tab_input', 'tab_static'])
    expect(widgets[0].options?.defaultValue).toBeUndefined()
    expect(widgets[0].options?.value).toBeUndefined()
    expect(widgets[1].options?.textContent).toBe('评分标准')
    expect(widgets[0].options?.name).toBe('tab_kpi_score')
  })

  it('嵌套容器内的 staffInfo 文本同样被清空', () => {
    const doc = {
      widgetList: [
        {
          type: 'grid',
          cols: [
            {
              type: 'grid-col',
              widgetList: [
                {
                  id: 'staffInfo',
                  type: 'static-text',
                  options: { name: 'staffInfo', textContent: '张三' }
                }
              ]
            }
          ]
        }
      ]
    }
    const sanitized = sanitizeSourceDocument(doc) as {
      widgetList: Array<{
        cols: Array<{
          widgetList: Array<{
            id: string
            options?: { textContent?: string; name?: string }
          }>
        }>
      }>
    }
    const staff = sanitized.widgetList[0].cols[0].widgetList[0]
    expect(staff.options?.textContent).toBe('')
    expect(staff.id).toBe('staffInfo')
  })
})
