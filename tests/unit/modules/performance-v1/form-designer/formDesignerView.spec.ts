/**
 * T-0037 designer 组 —— 考核表设计视图挂载单元测试
 * 覆盖：FormDesignerView 经 route.query 读取 staffId/createMan/entId/orgId/curPage
 * 并 provide 下传（旧 Vue.prototype 全局挂载的等价实现）、mounted 触发
 * loadForm + loadFormListByOrgId（旧 FormDesigner.vue:24-27）、工具栏渲染。
 * 接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'
import { ElDropdown, ElDropdownItem, ElMessage, ElMessageBox } from 'element-plus'
import * as formBuilderApi from '@/api/performance-v1/form-builder'
import type { FormBuilderFormResult, PerformanceFormJson } from '@/api/performance-v1/types'
import type { SaveFormPayload } from '@/modules/performance-v1/composables/form-editor/designerDocument'
import scaffold from '../../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import mixed from '../../../flow/dynamic-form/fixtures/mixed-v1-style.json'
import FormDesignerView from '@/modules/performance-v1/views/FormDesignerView.vue'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../../helpers/platformStubs'

let platformSpies: PlatformTestSpies

interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
  reject(reason?: unknown): void
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.clearAllMocks()
  platformSpies = setupPlatformTestSpies()
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
})

afterEach(() => {
  resetPlatformAdaptersForTest()
  vi.restoreAllMocks()
})

async function mountView(query: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  await router.push(`/performance/FormDesigner${query}`)
  await router.isReady()
  // restoreTemplateType（getTemplateTypeByStaffId）一并 mock，避免测试环境真实发请求
  vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockResolvedValue({ code: -1 })
  const wrapper = mount(FormDesignerView, {
    global: { plugins: [router] }
  })
  await flushPromises()
  return wrapper
}

async function mountWithRouter(initialPath: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  await router.push(initialPath)
  await router.isReady()
  const wrapper = mount(
    { setup: () => () => h(RouterView) },
    {
      global: { plugins: [router] }
    }
  )
  await flushPromises()
  return { wrapper, router }
}

describe('FormDesignerView 挂载链路', () => {
  it('query 契约：getForm {staffId, entId}、getFormListByOrg {orgId}，mounted 触发', async () => {
    const getFormSpy = vi
      .spyOn(formBuilderApi, 'getForm')
      .mockResolvedValue(scaffold as FormBuilderFormResult)
    const listSpy = vi.spyOn(formBuilderApi, 'getFormListByOrg').mockResolvedValue([])
    const wrapper = await mountView(
      '?staffId=101&createMan=%E5%BC%A0%E4%B8%89&entId=9&orgId=7&curPage=3'
    )
    expect(getFormSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
    expect(listSpy).toHaveBeenCalledWith({ orgId: '7' })
    // 装载后预览渲染器出现（三栏中部）
    expect(wrapper.find('.vfj-renderer').exists()).toBe(true)
    expect(wrapper.find('.editor-title').text()).toBe('HF绩效考核表设计')
  })

  it('无模板（code=-1）时空结构静默展示，不弹错误', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue({ code: -1 })
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockResolvedValue([])
    const wrapper = await mountView('?staffId=101&entId=9&orgId=7')
    expect(ElMessage.error).not.toHaveBeenCalled()
    // 空结构：单行单单元格结构树
    expect(wrapper.findAll('.el-tree-node')).not.toHaveLength(0)
    expect(wrapper.text()).toContain('考核表表格')
  })
})

describe('FormDesignerView 同路径 query 切换与请求序号守卫', () => {
  it('同路径切换 staffId/orgId：全量重置状态、更新同部门下拉并携带新人员参数保存', async () => {
    const getFormSpy = vi.spyOn(formBuilderApi, 'getForm').mockImplementation(({ staffId }) => {
      if (staffId === '101') return Promise.resolve(scaffold as FormBuilderFormResult)
      return Promise.resolve(mixed as FormBuilderFormResult)
    })
    vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockImplementation(({ staffId }) => {
      if (staffId === '101') return Promise.resolve({ code: 0, data: 1 })
      return Promise.resolve({ code: -1 })
    })
    const listSpy = vi.spyOn(formBuilderApi, 'getFormListByOrg').mockImplementation(({ orgId }) => {
      if (orgId === '7') {
        return Promise.resolve([
          { formId: '66', stationName: '质检一组', staffName: '王五' } as PerformanceFormJson
        ])
      }
      return Promise.resolve([
        { formId: '88', stationName: '研发二组', staffName: '赵六' } as PerformanceFormJson
      ])
    })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(
      'confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>
    )
    const grassrootsSpy = vi
      .spyOn(formBuilderApi, 'getNonOwnedGrassrootsEmployeeTemplate')
      .mockResolvedValue(scaffold as PerformanceFormJson)
    const byFormIdSpy = vi
      .spyOn(formBuilderApi, 'getFormJsonByFormId')
      .mockResolvedValue(scaffold as PerformanceFormJson)
    const saveSpy = vi
      .spyOn(formBuilderApi, 'saveForm')
      .mockResolvedValue({ code: 0, msg: 'ok', data: '' })

    const { wrapper, router } = await mountWithRouter(
      '/performance/FormDesigner?staffId=101&createMan=%E5%BC%A0%E4%B8%89&entId=9&orgId=7&curPage=1'
    )
    expect(getFormSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
    expect(listSpy).toHaveBeenCalledWith({ orgId: '7' })

    // 选中结构树节点（使右侧属性面板进入字段编辑态）
    await wrapper.find('.el-tree-node__content').trigger('click')
    expect(wrapper.find('.widget-property-panel').text()).not.toContain(
      '从左侧结构树选中节点后编辑属性。'
    )

    // 验证旧同部门表单列表项渲染并触发加载内置模板 + 复用同部门表单（设置 templateType=1、formId='66'）
    const templateDropdown = wrapper.findAllComponents(ElDropdown)[0]
    expect(templateDropdown.findAllComponents(ElDropdownItem).map((item) => item.text())).toContain(
      '#1 质检一组-王五'
    )
    templateDropdown.vm.$emit('command', '0')
    await flushPromises()
    templateDropdown.vm.$emit('command', '3')
    await flushPromises()
    expect(grassrootsSpy).toHaveBeenCalledTimes(1)
    expect(byFormIdSpy).toHaveBeenCalledWith(
      expect.objectContaining({ staffId: '101', formId: '66' })
    )

    // 同路径切换至新员工 202 / 部门 8
    await router.push(
      '/performance/FormDesigner?staffId=202&createMan=%E6%9D%8E%E5%9B%9B&entId=12&orgId=8&curPage=2'
    )
    await flushPromises()

    expect(getFormSpy).toHaveBeenLastCalledWith({ staffId: '202', entId: '12' })
    expect(listSpy).toHaveBeenLastCalledWith({ orgId: '8' })
    // 选中节点已复位
    expect(wrapper.find('.widget-property-panel').text()).toContain(
      '从左侧结构树选中节点后编辑属性。'
    )
    // 文档已切换为新员工文档（mixed），不再含旧员工文档内容
    expect(wrapper.text()).toContain('员工绩效信息（合成样本）')
    expect(wrapper.text()).not.toContain('A. 关键指标')
    // 同部门下拉列表已替换为新部门 8，旧部门列表清除
    const dropdownTextsAfter = wrapper
      .findAllComponents(ElDropdown)[0]
      .findAllComponents(ElDropdownItem)
      .map((item) => item.text())
    expect(dropdownTextsAfter).toContain('#1 研发二组-赵六')
    expect(dropdownTextsAfter).not.toContain('#1 质检一组-王五')

    // 点击「保存表单」：携带新 staffId/createMan/entId，且不携带旧员工的 templateType/formId
    await wrapper.find('.save-button').trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const payload = saveSpy.mock.calls[0][0] as SaveFormPayload
    expect(payload.staffId).toBe('202')
    expect(payload.createMan).toBe('李四')
    expect(payload.entId).toBe('12')
    expect('templateType' in payload).toBe(false)
    expect('formId' in payload).toBe(false)
    expect(JSON.parse(payload.jsonContent)).toMatchObject({
      formConfig: { labelWidth: 100 }
    })
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      router,
      '/performance/EmployeeSetting'
    )
    wrapper.unmount()
  })

  it('过期慢响应丢弃（场景一）：切换前员工 101 的慢速 getTemplateTypeByStaffId 与 getFormListByOrg 晚到不污染员工 102', async () => {
    const slowType101 = createDeferred<{ code: number; data?: number | string }>()
    const slowList101 = createDeferred<PerformanceFormJson[]>()

    vi.spyOn(formBuilderApi, 'getForm').mockImplementation(({ staffId }) => {
      if (staffId === '101') return Promise.resolve(scaffold as FormBuilderFormResult)
      return Promise.resolve({ code: -1 })
    })
    vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockImplementation(({ staffId }) => {
      if (staffId === '101') return slowType101.promise
      return Promise.resolve({ code: -1 })
    })
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockImplementation(({ orgId }) => {
      if (orgId === '7') return slowList101.promise
      return Promise.resolve([])
    })
    const saveSpy = vi
      .spyOn(formBuilderApi, 'saveForm')
      .mockResolvedValue({ code: 0, msg: 'ok', data: '' })

    const { wrapper, router } = await mountWithRouter(
      '/performance/FormDesigner?staffId=101&createMan=%E5%BC%A0%E4%B8%89&entId=9&orgId=7'
    )

    // 切换至员工 102（无模板 code=-1、空列表 []）
    await router.push(
      '/performance/FormDesigner?staffId=102&createMan=%E6%9D%8E%E5%9B%9B&entId=12&orgId=8'
    )
    await flushPromises()

    // 旧员工 101 的慢响应在切换后才返回
    slowType101.resolve({ code: 0, data: 2 })
    slowList101.resolve([
      { formId: '66', stationName: '旧部门', staffName: '旧员工' } as PerformanceFormJson
    ])
    await flushPromises()

    // 员工 102 维持空结构（仅 1 table + 1 row + 1 cell = 3 节点）
    expect(wrapper.findAll('.el-tree-node')).toHaveLength(3)
    expect(wrapper.text()).not.toContain('A. 关键指标')
    expect(wrapper.find('.editor-preview').text()).not.toContain('绩效考核表')
    // 员工 102 的 formList 维持空
    const dropdownTexts = wrapper
      .findAllComponents(ElDropdown)[0]
      .findAllComponents(ElDropdownItem)
      .map((item) => item.text())
    expect(dropdownTexts).not.toContain('#1 旧部门-旧员工')
    // templateType 保持 undefined（保存不带 templateType），且文档为空表格
    await wrapper.find('.save-button').trigger('click')
    await flushPromises()
    const payload = saveSpy.mock.calls[0][0] as SaveFormPayload
    expect(payload.staffId).toBe('102')
    expect('templateType' in payload).toBe(false)
    expect(JSON.parse(payload.jsonContent).widgetList[0].rows).toHaveLength(1)
    wrapper.unmount()
  })

  it('过期慢响应丢弃（场景二）：切换前员工 101 的慢速 getForm 晚到不覆盖员工 102 空文档且不触发 restoreTemplateType', async () => {
    const slowForm101 = createDeferred<FormBuilderFormResult>()
    const slowList101 = createDeferred<PerformanceFormJson[]>()

    vi.spyOn(formBuilderApi, 'getForm').mockImplementation(({ staffId }) => {
      if (staffId === '101') return slowForm101.promise
      return Promise.resolve({ code: -1 })
    })
    const restoreSpy = vi
      .spyOn(formBuilderApi, 'getTemplateTypeByStaffId')
      .mockResolvedValue({ code: -1 })
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockImplementation(({ orgId }) => {
      if (orgId === '7') return slowList101.promise
      return Promise.resolve([])
    })

    const { wrapper, router } = await mountWithRouter(
      '/performance/FormDesigner?staffId=101&entId=9&orgId=7'
    )

    await router.push('/performance/FormDesigner?staffId=102&entId=12&orgId=8')
    await flushPromises()

    // 旧员工 101 的慢速 getForm 与 getFormListByOrg 晚于 102 完成
    slowForm101.resolve(scaffold as FormBuilderFormResult)
    slowList101.resolve([
      { formId: '66', stationName: '旧部门', staffName: '旧员工' } as PerformanceFormJson
    ])
    await flushPromises()

    expect(restoreSpy).not.toHaveBeenCalled()
    expect(wrapper.findAll('.el-tree-node')).toHaveLength(3)
    expect(wrapper.text()).not.toContain('A. 关键指标')
    expect(wrapper.find('.editor-preview').text()).not.toContain('绩效考核表')
    const dropdownTexts = wrapper
      .findAllComponents(ElDropdown)[0]
      .findAllComponents(ElDropdownItem)
      .map((item) => item.text())
    expect(dropdownTexts).not.toContain('#1 旧部门-旧员工')
    wrapper.unmount()
  })

  it('跨路径离开守卫：跳转 /performance/FormRender?staffId=999 不重复拉取且滞留请求返回不报错', async () => {
    const pendingForm = createDeferred<FormBuilderFormResult>()
    const pendingList = createDeferred<PerformanceFormJson[]>()
    const pendingSave = createDeferred<{ code: number; msg?: string; data: '' }>()

    const getFormSpy = vi.spyOn(formBuilderApi, 'getForm').mockReturnValue(pendingForm.promise)
    const listSpy = vi
      .spyOn(formBuilderApi, 'getFormListByOrg')
      .mockReturnValue(pendingList.promise)
    const restoreSpy = vi
      .spyOn(formBuilderApi, 'getTemplateTypeByStaffId')
      .mockResolvedValue({ code: -1 })
    vi.spyOn(formBuilderApi, 'saveForm').mockReturnValue(pendingSave.promise)
    const getJsonSpy = vi
      .spyOn(formBuilderApi, 'getJson')
      .mockResolvedValue(scaffold as PerformanceFormJson)

    const { wrapper, router } = await mountWithRouter(
      '/performance/FormDesigner?staffId=101&entId=9&orgId=7'
    )
    expect(getFormSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledTimes(1)

    // 触发一次保存使其处于在途状态，随后离开页面
    await wrapper.find('.save-button').trigger('click')

    await router.push('/performance/FormRender?staffId=999')
    await flushPromises()

    expect(getJsonSpy).toHaveBeenCalledWith({ staffId: '999', entId: undefined })
    expect(getFormSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledTimes(1)

    // 离开后旧滞留请求异常/正常返回均应静默丢弃、不弹错、不触发 navigateBack 或后续请求
    pendingForm.reject(new Error('stale request failed'))
    pendingList.reject(new Error('stale list failed'))
    pendingSave.resolve({ code: 0, msg: 'ok', data: '' })
    await flushPromises()

    expect(ElMessage.error).not.toHaveBeenCalled()
    expect(ElMessage.success).not.toHaveBeenCalled()
    expect(platformSpies.navigation.navigateBack).not.toHaveBeenCalled()
    expect(restoreSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
