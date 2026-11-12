/**
 * T-0037 designer 组 —— 设计器文档层纯函数单元测试
 * 覆盖：saveForm payload 清理三态（null/''/0 与 templateType/formId 组合，对齐
 * 旧 FormDesigner.vue:109-117）、模板 URL 选择映射（UMD formTemplatesConfigs，
 * templateType=1/2/3）、结构树收敛、widget 工厂、行/字段增删、formJson 生成
 * 往返（fixture → 编辑 → 生成 → 再归一可解析且未编辑字段保真）、formId 复用链路。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - setting/FormDesigner.vue:109-117（payload 清理）
 * - lib/vform/VFormDesigner.umd.js:71010/71944-71966/72283-72286/72254-72258/74410-74435
 * 依赖说明：无真实后端（D19），fixture 为 POC/旧 spec 静态结构。
 */
import { describe, expect, it } from 'vitest'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import scaffold from '../../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import mixed from '../../../flow/dynamic-form/fixtures/mixed-v1-style.json'
import {
  BUILTIN_FORM_TEMPLATES,
  FIELD_WIDGET_TYPES,
  FORM_JSON_BY_FORM_ID_URL,
  buildStructureTree,
  cleanSaveFormPayload,
  getByPath,
  makeEmptyFormDocument,
  makeFieldWidget,
  makeTableRow,
  parsePathKey,
  pathKey,
  removeByPath,
  resolveTemplateLoadRequest,
  serializeFormJsonContent,
  updateWidgetOptions,
  type SaveFormPayload,
  type TemplateDropdownItem
} from '@/modules/performance-v1/composables/form-editor/designerDocument'

const QUERY = { staffId: '101', createMan: '张三', entId: '9', orgId: '7', curPage: '3' }

describe('saveForm payload 清理（FormDesigner.vue:109-117）', () => {
  it('templateType/formId 数值 0 为合法值，不得误删', () => {
    const payload: SaveFormPayload = {
      jsonContent: '{}',
      staffId: '101',
      templateType: 0,
      formId: 0
    }
    const clean = cleanSaveFormPayload(payload)
    expect(clean.templateType).toBe(0)
    expect(clean.formId).toBe(0)
  })

  it("templateType/formId 为 '' 时删除键", () => {
    const clean = cleanSaveFormPayload<SaveFormPayload>({
      jsonContent: '{}',
      staffId: '101',
      templateType: '',
      formId: ''
    })
    expect('templateType' in clean).toBe(false)
    expect('formId' in clean).toBe(false)
  })

  it('templateType/formId 为 null/undefined 时删除键', () => {
    const clean = cleanSaveFormPayload<SaveFormPayload>({
      jsonContent: '{}',
      staffId: '101',
      templateType: null,
      formId: undefined
    })
    expect('templateType' in clean).toBe(false)
    expect('formId' in clean).toBe(false)
  })

  it('正常值与基础五键原样保留', () => {
    const clean = cleanSaveFormPayload<SaveFormPayload>({
      jsonContent: '{"widgetList":[]}',
      staffId: '101',
      createMan: '张三',
      entId: '9',
      templateType: 2,
      formId: '55'
    })
    expect(clean).toEqual({
      jsonContent: '{"widgetList":[]}',
      staffId: '101',
      createMan: '张三',
      entId: '9',
      templateType: 2,
      formId: '55'
    })
  })

  it('原 payload 不被就地修改（拷贝后清理）', () => {
    const payload: SaveFormPayload = { jsonContent: '{}', staffId: '101', formId: '' }
    cleanSaveFormPayload(payload)
    expect('formId' in payload).toBe(true)
  })
})

describe('jsonContent 序列化（UMD:74413-74417）', () => {
  it('JSON.stringify({widgetList, formConfig}, null, 2) 两空格缩进且内容保真', () => {
    const doc = normalizeVFormDocument(scaffold)
    const content = serializeFormJsonContent(doc)
    expect(content).toContain('\n  "widgetList"')
    const parsed = JSON.parse(content) as Record<string, unknown>
    expect(parsed.widgetList).toEqual(doc.widgetList)
    expect(parsed.formConfig).toEqual(doc.formConfig)
  })
})

describe('模板 URL 选择映射（UMD formTemplatesConfigs）', () => {
  it('内置模板 3 项，templateType=1/2/3，URL 与 UMD 逐一一致', () => {
    expect(BUILTIN_FORM_TEMPLATES).toHaveLength(3)
    expect(BUILTIN_FORM_TEMPLATES.map((item) => item.templateType)).toEqual([1, 2, 3])
    expect(BUILTIN_FORM_TEMPLATES.map((item) => item.url)).toEqual([
      '/performance/template/getNonOwnedGrassrootsEmployeeTemplate',
      '/performance/template/getNonOwnedManagementEmployeeTemplate',
      '/performance/template/getOwnedSupervisorEngineerTemplate'
    ])
  })

  it('催收小组模板 getCollectionGroupTemplate 旧已注释停用，不在映射中', () => {
    expect(FORM_JSON_BY_FORM_ID_URL).not.toContain('getCollectionGroupTemplate')
    BUILTIN_FORM_TEMPLATES.forEach((item) => {
      expect(item.url).not.toContain('getCollectionGroupTemplate')
    })
  })

  it('内置模板入口：params 统一 {staffId, toStaffId: staffId, entId, templateType}（UMD:72254-72258）', () => {
    const item: TemplateDropdownItem = { kind: 'builtin', entry: BUILTIN_FORM_TEMPLATES[0] }
    const request = resolveTemplateLoadRequest(item, QUERY)
    expect(request.url).toBe('/performance/template/getNonOwnedGrassrootsEmployeeTemplate')
    expect(request.params).toEqual({
      staffId: '101',
      toStaffId: '101',
      entId: '9',
      templateType: 1
    })
  })

  it('formId 复用链路：固定走 getFormJsonByFormId 并携带 formId（UMD:72283-72286）', () => {
    const item: TemplateDropdownItem = { kind: 'form', formId: '66', title: '#1 岗位-姓名' }
    const request = resolveTemplateLoadRequest(item, QUERY)
    expect(request.url).toBe('/performance/template/getFormJsonByFormId')
    expect(request.params).toEqual({
      staffId: '101',
      toStaffId: '101',
      entId: '9',
      formId: '66'
    })
  })
})

describe('结构树收敛与路径定位', () => {
  it('kpi scaffold：1 table / 20 行 / 20 单元格 / 51 字段（33 static-text + 18 textarea）', () => {
    const tree = buildStructureTree(normalizeVFormDocument(scaffold))
    expect(tree).toHaveLength(1)
    const table = tree[0]
    const rows = table.children ?? []
    expect(rows).toHaveLength(20)
    const cells = rows.flatMap((row) => row.children ?? [])
    expect(cells).toHaveLength(20)
    const fields = cells.flatMap((cell) => cell.children ?? [])
    expect(fields).toHaveLength(51)
    expect(fields.filter((field) => field.type === 'static-text')).toHaveLength(33)
    expect(fields.filter((field) => field.type === 'textarea')).toHaveLength(18)
  })

  it('mixed fixture：树字段标签携带类型（radio/number/select/date/checkbox）', () => {
    const tree = buildStructureTree(normalizeVFormDocument(mixed))
    const fields = tree
      .flatMap((table) => table.children ?? []) // 行
      .flatMap((row) => row.children ?? []) // 单元格
      .flatMap((cell) => cell.children ?? []) // 字段
    const types = fields.map((field) => field.type)
    expect(types).toContain('radio')
    expect(types).toContain('number')
    expect(types).toContain('select')
    expect(types).toContain('date')
    expect(types).toContain('checkbox')
  })

  it('pathKey/parsePathKey 往返一致', () => {
    const key = pathKey([0, 'rows', 2, 'cols', 1, 'widgetList', 3])
    expect(parsePathKey(key)).toEqual([0, 'rows', 2, 'cols', 1, 'widgetList', 3])
  })

  it('removeByPath 删字段/删行（按路径 splice）', () => {
    const doc = normalizeVFormDocument(scaffold)
    removeByPath(doc, parsePathKey(pathKey([0, 'rows', 0, 'cols', 0, 'widgetList', 0])))
    const cellAfterField = getByPath(doc, [0, 'rows', 0, 'cols', 0]) as { widgetList: unknown[] }
    expect(cellAfterField.widgetList).toHaveLength(0)
    removeByPath(doc, parsePathKey(pathKey([0, 'rows', 0])))
    expect((getByPath(doc, [0, 'rows']) as unknown[]).length).toBe(19)
  })
})

describe('收敛 widget 工厂与文档工厂', () => {
  it('8 类型全集与 documentSchemas FIELD_SCHEMAS 键一致', () => {
    expect(FIELD_WIDGET_TYPES).toEqual([
      'static-text',
      'textarea',
      'input',
      'number',
      'radio',
      'checkbox',
      'select',
      'date'
    ])
  })

  it('makeFieldWidget：options 补齐 schema 缺省 + label/required 默认，name 唯一非空', () => {
    const widgets = FIELD_WIDGET_TYPES.map((type) => makeFieldWidget(type))
    widgets.forEach((widget) => {
      const options = widget.options as Record<string, unknown>
      expect(widget.id).toBeTruthy()
      expect(String(options.name)).not.toBe('')
      expect(options.label).toBe('')
      expect(options.required).toBe(false)
    })
    // schema 缺省补齐示例：static-text 的 preWrap、date 的 valueFormat
    const staticText = widgets[0].options as Record<string, unknown>
    expect(staticText.preWrap).toBe(true)
    const date = widgets[7].options as Record<string, unknown>
    expect(date.valueFormat).toBe('yyyy-MM-dd')
    // id/name 唯一
    const ids = new Set(widgets.map((widget) => widget.id))
    const names = new Set(
      widgets.map((widget) => String((widget.options as Record<string, unknown>).name))
    )
    expect(ids.size).toBe(8)
    expect(names.size).toBe(8)
  })

  it('checkbox 默认值为数组模型，其余非静态文本为空串', () => {
    const checkbox = makeFieldWidget('checkbox')
    expect((checkbox.options as Record<string, unknown>).defaultValue).toEqual([])
    const input = makeFieldWidget('input')
    expect((input.options as Record<string, unknown>).defaultValue).toBe('')
    const staticText = makeFieldWidget('static-text')
    expect('defaultValue' in (staticText.options as Record<string, unknown>)).toBe(false)
  })

  it('makeEmptyFormDocument：归一可解析，单表格单行单单元格（code=-1 空结构）', () => {
    const doc = makeEmptyFormDocument()
    const tree = buildStructureTree(doc)
    expect(tree).toHaveLength(1)
    expect(tree[0].children ?? []).toHaveLength(1)
    expect(formConfigOf(doc).modelName).toBe('formData')
  })

  it('updateWidgetOptions：patch 合并，未编辑键原样保留', () => {
    const doc = normalizeVFormDocument(scaffold)
    const widget = getByPath(doc, [0, 'rows', 6, 'cols', 0, 'widgetList', 0]) as {
      options: Record<string, unknown>
    }
    const beforeName = widget.options.name
    updateWidgetOptions(widget as never, { label: '完成情况', required: true })
    expect(widget.options.name).toBe(beforeName)
    expect(widget.options.label).toBe('完成情况')
    expect(widget.options.required).toBe(true)
  })
})

describe('formJson 生成往返（load → 编辑 → 生成 → 再归一）', () => {
  it('结构编辑后生成 jsonContent 可再归一，且未编辑字段保真', () => {
    const loaded = normalizeVFormDocument(scaffold)
    const baselineWidgets = collectFields(loaded)

    // 结构编辑：新增字段（落行 7 单元格 0）+ 新增行 + 修改既有字段属性
    const targetCell = getByPath(loaded, [0, 'rows', 6, 'cols', 0]) as {
      widgetList: Array<Record<string, unknown>>
    }
    const added = makeFieldWidget('number') as unknown as Record<string, unknown> & { id: string }
    targetCell.widgetList.push(added)
    const edited = getByPath(loaded, [0, 'rows', 1, 'cols', 0, 'widgetList', 0]) as {
      options: Record<string, unknown>
    }
    updateWidgetOptions(edited as never, { textContent: '员工：张三' })
    const rows = getByPath(loaded, [0, 'rows']) as unknown[]
    rows.push(makeTableRow())

    // 生成 → parse → 再归一：可解析
    const content = serializeFormJsonContent(loaded)
    const regenerated = normalizeVFormDocument(JSON.parse(content))

    // 结构计数：字段 51+1=52，行 20+1=21
    const afterAll = collectFields(regenerated)
    expect(afterAll).toHaveLength(52)
    expect((getByPath(regenerated, [0, 'rows']) as unknown[]).length).toBe(21)
    expect(
      (getByPath(regenerated, [0, 'rows', 6, 'cols', 0]) as { widgetList: unknown[] }).widgetList
    ).toHaveLength(5)

    // 未编辑字段保真：剔除新增字段后与基线 51 字段逐索引对比
    // id/type/options.name/textContent 逐一不变（被显式编辑的字段 index 1 跳过，单独断言更新值）
    const EDITED_IDX = 1
    const afterWidgets = afterAll.filter((widget) => widget.id !== added.id)
    expect(afterWidgets).toHaveLength(51)
    baselineWidgets.forEach((before, idx) => {
      if (idx === EDITED_IDX) return
      const after = afterWidgets[idx]
      expect(after.id).toBe(before.id)
      expect(after.type).toBe(before.type)
      expect(after.options.name).toBe(before.options.name)
      expect(after.options.textContent).toBe(before.options.textContent)
    })
    // 显式编辑的字段已更新
    expect(afterWidgets[EDITED_IDX].options.textContent).toBe('员工：张三')
    // 新增字段在目标单元格尾部
    const cellWidgets = (
      getByPath(regenerated, [0, 'rows', 6, 'cols', 0]) as { widgetList: Array<{ type: string }> }
    ).widgetList
    expect(cellWidgets[cellWidgets.length - 1].type).toBe('number')
  })
})

/** 递归收集文档全部字段 widget（static-text 等 options 载体；table 经 rows→cols 下钻） */
function collectFields(doc: unknown): Array<{
  id: unknown
  type: string
  options: Record<string, unknown>
}> {
  const result: Array<{ id: unknown; type: string; options: Record<string, unknown> }> = []
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (!node || typeof node !== 'object') return
    const record = node as Record<string, unknown>
    if (
      typeof record.type === 'string' &&
      record.type !== 'table' &&
      record.type !== 'table-cell'
    ) {
      result.push({
        id: record.id,
        type: record.type,
        options: (record.options ?? {}) as Record<string, unknown>
      })
    }
    if (record.type === 'table' && Array.isArray(record.rows)) {
      record.rows.forEach((row) => {
        const cols = (row as Record<string, unknown>)?.cols
        if (Array.isArray(cols)) visit(cols)
      })
    }
    if (Array.isArray(record.widgetList)) visit(record.widgetList)
  }
  visit((doc as { widgetList?: unknown }).widgetList)
  return result
}

function formConfigOf(doc: { formConfig?: unknown }): Record<string, unknown> {
  return (doc.formConfig ?? {}) as Record<string, unknown>
}
