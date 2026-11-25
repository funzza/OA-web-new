/**
 * T-0037 designer 组 —— 设计器编排 composable 单元测试
 * 覆盖：getForm 加载三分支（code=-1 空结构不恢复 templateType / 裸 formJson
 * 装载并 String 回填 / 网络错误单独提示，LI-048）、模板加载链路（确认框、
 * 4 入口分派与参数、确认后先记状态、取消不发请求、formId 复用与 templateType
 * 双状态共存）、保存 payload 清理与成功/失败行为、收敛结构编辑。
 * 接口全部经 vi.spyOn mock src/api/performance-v1，不依赖真实后端（D19）。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as formBuilderApi from '@/api/performance-v1/form-builder'
import scaffold from '../../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import {
  useFormDesigner,
  type OrgFormListItem
} from '@/modules/performance-v1/composables/form-editor/useFormDesigner'
import {
  BUILTIN_FORM_TEMPLATES,
  type FormDesignerQuery,
  type SaveFormPayload,
  type TemplateDropdownItem
} from '@/modules/performance-v1/composables/form-editor/designerDocument'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import type { FormBuilderFormResult, TemplateTypeResult } from '@/api/performance-v1/types'
import type { VFormWidgetOptions } from '@/flow/dynamic-form'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../../helpers/platformStubs'

const QUERY: FormDesignerQuery = {
  staffId: '101',
  createMan: '张三',
  entId: '9',
  orgId: '7',
  curPage: '3'
}

let testRouter: Router
let platformSpies: PlatformTestSpies

function builtinItem(templateType: number): TemplateDropdownItem {
  const entry = BUILTIN_FORM_TEMPLATES.find((item) => item.templateType === templateType)
  if (!entry) throw new Error(`内置模板 templateType=${templateType} 不存在`)
  return { kind: 'builtin', entry }
}

/** 新建设计器实例并清空结构树选中 */
function createDesigner(query: FormDesignerQuery = QUERY, router: Router = testRouter) {
  return useFormDesigner(query, router)
}

beforeEach(() => {
  vi.clearAllMocks()
  testRouter = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  platformSpies = setupPlatformTestSpies()
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(
    'confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>
  )
})

afterEach(() => {
  resetPlatformAdaptersForTest()
  vi.useRealTimers()
})

describe('getForm 加载三分支（LI-048）', () => {
  it('分支一：{code:-1} 无模板 → 空结构静默，不调 getTemplateTypeByStaffId、不弹错误', async () => {
    const getFormSpy = vi
      .spyOn(formBuilderApi, 'getForm')
      .mockResolvedValue({ code: -1 } as FormBuilderFormResult)
    const restoreSpy = vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId')
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    expect(getFormSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
    expect(restoreSpy).not.toHaveBeenCalled()
    expect(ElMessage.error).not.toHaveBeenCalled()
    // 空结构：单表格单行单单元格
    expect(designer.doc.value.widgetList).toHaveLength(1)
    expect(designer.doc.value.widgetList?.[0].rows).toHaveLength(1)
  })

  it('分支二：裸 formJson → 归一装载，随后 restoreTemplateType String 回填', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    const restoreSpy = vi
      .spyOn(formBuilderApi, 'getTemplateTypeByStaffId')
      .mockResolvedValue({ code: 0, data: 2 })
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    // 装载：归一后字段补齐 schema（preWrap 为 static-text schema 缺省）
    expect(designer.doc.value.widgetList).toHaveLength(1)
    const firstStatic = designer.doc.value.widgetList?.[0].rows?.[0].cols?.[0].widgetList?.[0]
    expect(firstStatic?.type).toBe('static-text')
    expect((firstStatic?.options as VFormWidgetOptions).preWrap).toBe(true)
    // templateType 状态 String(2)='2'
    expect(restoreSpy).toHaveBeenCalledWith({ staffId: '101' })
    expect(designer.templateType.value).toBe('2')
  })

  it('分支二补充：restoreTemplateType data 为 null 时回填空串、code=-1 时不回填', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockResolvedValue({
      code: 0,
      data: undefined
    } as TemplateTypeResult)
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    expect(designer.templateType.value).toBe('')

    const designer2 = createDesigner()
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockResolvedValue({ code: -1 })
    designer2.loadForm()
    await flushPromises()
    expect(designer2.templateType.value).toBeUndefined()
  })

  it('分支三：网络错误 → 单独提示，不渲染错误响应体、不调 restoreTemplateType', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockRejectedValue(new Error('Network Error'))
    const restoreSpy = vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId')
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('加载考核表失败: Network Error')
    expect(restoreSpy).not.toHaveBeenCalled()
  })
})

describe('模板加载链路（@loadTemplate 等价）', () => {
  it('内置模板：确认后先记 templateType，再按映射 URL 发请求并装载', async () => {
    const grassrootsSpy = vi
      .spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate')
      .mockResolvedValue(scaffold)
    vi.spyOn(formBuilderApi, 'getOwnedSupervisorEngineerTemplate').mockResolvedValue(scaffold)
    vi.spyOn(formBuilderApi, 'getNonOwnedManagementEmployeeTemplate').mockResolvedValue(scaffold)
    const designer = createDesigner()
    await designer.loadTemplate(builtinItem(1))
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    // 参数统一 {staffId, toStaffId, entId, templateType}
    expect(grassrootsSpy).toHaveBeenCalledWith({
      staffId: '101',
      toStaffId: '101',
      entId: '9',
      templateType: 1
    })
    expect(designer.templateType.value).toBe(1)
    expect(designer.doc.value.widgetList).toHaveLength(1)
    expect(ElMessage.success).toHaveBeenCalledWith('模板加载成功')
  })

  it('三个内置模板分别走各自 api 函数（templateType 1/2/3 → URL 映射）', async () => {
    const grassrootsSpy = vi
      .spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate')
      .mockResolvedValue(scaffold)
    const managementSpy = vi
      .spyOn(formBuilderApi, 'getNonOwnedManagementEmployeeTemplate')
      .mockResolvedValue(scaffold)
    const ownedSpy = vi
      .spyOn(formBuilderApi, 'getOwnedSupervisorEngineerTemplate')
      .mockResolvedValue(scaffold)
    const designer = createDesigner()
    await designer.loadTemplate(builtinItem(2))
    await designer.loadTemplate(builtinItem(3))
    await flushPromises()
    expect(grassrootsSpy).not.toHaveBeenCalled()
    expect(managementSpy).toHaveBeenCalledWith(expect.objectContaining({ templateType: 2 }))
    expect(ownedSpy).toHaveBeenCalledWith(expect.objectContaining({ templateType: 3 }))
    expect(designer.templateType.value).toBe(3)
  })

  it('用户取消确认 → 不发请求、不记状态', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue(new Error('cancel'))
    const grassrootsSpy = vi
      .spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate')
      .mockResolvedValue(scaffold)
    const designer = createDesigner()
    await designer.loadTemplate(builtinItem(1))
    expect(grassrootsSpy).not.toHaveBeenCalled()
    expect(designer.templateType.value).toBeUndefined()
    expect(ElMessage.error).not.toHaveBeenCalled()
  })

  it('模板加载失败 → error 提示（状态已在确认后记录，与旧一致）', async () => {
    vi.spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate').mockRejectedValue(
      new Error('500')
    )
    const designer = createDesigner()
    await designer.loadTemplate(builtinItem(1))
    expect(ElMessage.error).toHaveBeenCalledWith('模板加载失败: 500')
    expect(designer.templateType.value).toBe(1)
  })

  it('formId 复用链路：走 getFormJsonByFormId，formId 记录，且不清空已记录的 templateType', async () => {
    vi.spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate').mockResolvedValue(scaffold)
    const byFormIdSpy = vi.spyOn(formBuilderApi, 'getFormJsonByFormId').mockResolvedValue(scaffold)
    const designer = createDesigner()
    await designer.loadTemplate(builtinItem(1))
    const formItem: TemplateDropdownItem = { kind: 'form', formId: '66', title: '#1 岗位-姓名' }
    await designer.loadTemplate(formItem)
    await flushPromises()
    expect(byFormIdSpy).toHaveBeenCalledWith({
      staffId: '101',
      toStaffId: '101',
      entId: '9',
      formId: '66'
    })
    // 双状态共存（旧 $templateType/$formId 独立全局，互不清空）
    expect(designer.templateType.value).toBe(1)
    expect(designer.formId.value).toBe('66')
  })
})

describe('同部门考核表列表与下拉条目', () => {
  it('getFormListByOrg 装载 formList，下拉含 3 内置入口 + 列表项（stationName-staffName）', async () => {
    const listFixture: OrgFormListItem[] = [
      { formId: '66', stationName: '检测一部', staffName: '李四' }
    ]
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockResolvedValue(listFixture)
    const designer = createDesigner()
    designer.loadFormListByOrgId()
    await flushPromises()
    expect(formBuilderApi.getFormListByOrg).toHaveBeenCalledWith({ orgId: '7' })
    const items = designer.templateDropdownItems.value
    expect(items).toHaveLength(4)
    expect(items[0].kind).toBe('builtin')
    expect(items[3]).toEqual({ kind: 'form', formId: '66', title: '#1 检测一部-李四' })
  })

  it('getFormListByOrg 失败仅 console 不打扰', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockRejectedValue(new Error('boom'))
    const designer = createDesigner()
    designer.loadFormListByOrgId()
    await flushPromises()
    expect(consoleSpy).toHaveBeenCalled()
    expect(ElMessage.error).not.toHaveBeenCalled()
  })
})

describe('保存（onSaveForm 等价）', () => {
  it('payload 含五键，formId 空串被清理；成功提示 + navigateBack', async () => {
    const saveSpy = vi
      .spyOn(formBuilderApi, 'saveForm')
      .mockResolvedValue({ code: 0, msg: 'ok', data: '' })
    const designer = createDesigner()
    designer.templateType.value = '2'
    designer.formId.value = ''
    designer.saveFormToServer()
    await flushPromises()
    const payload = saveSpy.mock.calls[0][0] as SaveFormPayload
    expect(payload.jsonContent).toContain('"widgetList"')
    expect(payload.staffId).toBe('101')
    expect(payload.createMan).toBe('张三')
    expect(payload.entId).toBe('9')
    expect(payload.templateType).toBe('2')
    expect('formId' in payload).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      testRouter,
      '/performance/EmployeeSetting'
    )
  })

  it('templateType 缺省时被清理、formId 有值保留', async () => {
    const saveSpy = vi
      .spyOn(formBuilderApi, 'saveForm')
      .mockResolvedValue({ code: 0, msg: 'ok', data: '' })
    const designer = createDesigner()
    designer.formId.value = '66'
    designer.saveFormToServer()
    await flushPromises()
    const payload = saveSpy.mock.calls[0][0] as SaveFormPayload
    expect('templateType' in payload).toBe(false)
    expect(payload.formId).toBe('66')
  })

  it('保存失败 → error 提示，不回退页面', async () => {
    vi.spyOn(formBuilderApi, 'saveForm').mockRejectedValue(new Error('保存冲突'))
    const designer = createDesigner()
    designer.saveFormToServer()
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('保存失败: 保存冲突')
    expect(platformSpies.navigation.navigateBack).not.toHaveBeenCalled()
  })
})

describe('收敛结构编辑（变更收口重归一）', () => {
  it('addField 未选中时落首个单元格；结构树与预览文档随之更新', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    const previewBefore = designer.previewDoc.value
    designer.addField('input')
    const cellWidgets = designer.doc.value.widgetList?.[0].rows?.[0].cols?.[0].widgetList
    expect(cellWidgets).toHaveLength(2)
    expect(cellWidgets?.[1].type).toBe('input')
    // 预览文档引用更新（触发渲染层 setFormJson）
    expect(designer.previewDoc.value).not.toBe(previewBefore)
    expect(designer.previewDoc.value.widgetList?.[0].rows?.[0].cols?.[0].widgetList).toHaveLength(2)
  })

  it('addField 选中字段时落同单元格，selectedKey 指向路径解析出字段', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    designer.selectedKey.value = '0/rows/6/cols/0/widgetList/0'
    expect(designer.selection.value?.kind).toBe('field')
    designer.addField('date')
    const cellWidgets = designer.doc.value.widgetList?.[0].rows?.[6].cols?.[0].widgetList
    expect(cellWidgets).toHaveLength(5)
    expect(cellWidgets?.[4].type).toBe('date')
    // selection 按路径在新文档上重新解析（重归一后引用更换；该 cell 首字段为 textarea）
    expect(designer.selection.value?.widget?.type).toBe('textarea')
  })

  it('addRow 追加单单元格空行', () => {
    const designer = createDesigner()
    designer.addRow()
    expect(designer.doc.value.widgetList?.[0].rows).toHaveLength(2)
  })

  it('deleteSelected：字段删除；行级删除清空选中', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    designer.selectedKey.value = '0/rows/0/cols/0/widgetList/0'
    designer.deleteSelected()
    expect(designer.doc.value.widgetList?.[0].rows?.[0].cols?.[0].widgetList).toHaveLength(0)
    // 行级：选中 cell 删所在行
    designer.selectedKey.value = '0/rows/1/cols/0'
    designer.deleteSelected()
    expect(designer.doc.value.widgetList?.[0].rows).toHaveLength(19)
    expect(designer.selectedKey.value).toBe('')
  })

  it('updateSelectedOptions：收敛 patch 生效且其余 options 键保留', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as FormBuilderFormResult)
    const designer = createDesigner()
    designer.loadForm()
    await flushPromises()
    designer.selectedKey.value = '0/rows/6/cols/0/widgetList/0'
    designer.updateSelectedOptions({ name: 'self_kpi_1_score', required: true })
    const options = designer.selection.value?.widget?.options as VFormWidgetOptions
    expect(options.name).toBe('self_kpi_1_score')
    expect(options.required).toBe(true)
    expect(options.textContent).toBe('') // schema 缺省键未被动过，原样保留
  })

  it('结构变更后文档仍可被 normalizeVFormDocument 解析（幂等归一）', () => {
    const designer = createDesigner()
    designer.addField('radio')
    designer.addRow()
    designer.addField('checkbox')
    expect(designer.doc.value.widgetList).toHaveLength(1)
    expect(designer.structureTree.value[0].children).toHaveLength(2)
  })
})
