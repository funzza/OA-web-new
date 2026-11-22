/**
 * T-0067 返工 Rework-B2：分项基本信息面板挂载单测（P0-1 验收）
 * 覆盖：GET formInfo 回填省/市/项目状态/运营方式 4 个下拉中文标签（province/city 为
 *       Long 数值、projectState/operation 为 Integer 数值的真实后端 JSON 形态）；
 *       保存载荷完整携带 projectManagePersons（长度 1、personName '张三'）。
 * 全部接口经 mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import * as projectCoreApi from '@/api/project/core'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import type { ProjectFormInfo } from '@/api/project/coreTypes'
import SubItemBasicInfo from '@/modules/project-core/components/subitem/SubItemBasicInfo.vue'

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

/** 手写 deferred：按 projectId 控制慢响应解析时机，复现连续切换项目的竞态 */
function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function ok<T>(data: T) {
  return { code: 0, data }
}
/** 兜底适配器：任何未显式 mock 的接口返回空分页，视图不发起真实请求（D19） */
function installAdapter(): void {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const empty = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const response = {
      data: ok({ ...empty, pageInfo: empty }),
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
    return response as AxiosResponse
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
  // 项目性质字典（OaDictSelect 挂载即拉取）；省/下级区域：areaId 为 Long 数值的真实后端形态
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([{ areaId: 330000, areaName: '江苏省' }])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([{ areaId: 330100, areaName: '南京市' }])
  // GET formInfo：province/city 为 Long 数值、projectState/operation 为 Integer 数值（真实后端形态）
  vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
    projectName: '分项乙',
    province: 330000,
    city: 330100,
    projectState: 1,
    operation: 0,
    projectManagePersons: [{ personName: '张三', relaPhone: '13800000000' }]
  })
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0067 分项基本信息面板挂载（P0-1）', () => {
  it('省/市/项目状态/运营方式 4 个下拉回显中文标签', async () => {
    const wrapper = mount(SubItemBasicInfo, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('江苏省')
    expect(text).toContain('南京市')
    expect(text).toContain('在建')
    expect(text).toContain('自营项目')
    wrapper.unmount()
  })

  it('保存载荷完整携带 projectManagePersons（长度 1、personName 张三）', async () => {
    const saveSpy = vi
      .spyOn(projectCoreApi, 'updateProjectFormInfoApi')
      .mockResolvedValue(undefined)
    const wrapper = mount(SubItemBasicInfo, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await wrapper.find('.basic-actions button').trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const payload = saveSpy.mock.calls[0][0]
    expect(payload.projectManagePersons).toHaveLength(1)
    expect(payload.projectManagePersons?.[0]?.personName).toBe('张三')
    wrapper.unmount()
  })

  it('projectId 1001→1002 时丢弃 1001 慢响应，DOM 与保存载荷均归属 1002', async () => {
    const pendingByProject = new Map<string, Deferred<ProjectFormInfo>>()
    vi.mocked(projectCoreApi.getProjectFormInfoApi).mockImplementation((projectId) => {
      const deferred = createDeferred<ProjectFormInfo>()
      pendingByProject.set(String(projectId), deferred)
      return deferred.promise
    })
    const saveSpy = vi
      .spyOn(projectCoreApi, 'updateProjectFormInfoApi')
      .mockResolvedValue(undefined)
    const wrapper = mount(SubItemBasicInfo, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.setProps({ projectId: '1002' })
    await flushPromises()

    // 先到的新项目响应正常回填
    pendingByProject.get('1002')?.resolve({
      projectName: '项目二',
      projectManagePersons: [{ personName: '李四', relaPhone: '13800000002' }]
    })
    await flushPromises()

    // 迟到的旧项目慢响应必须被请求序号守卫丢弃，不得反向覆盖当前表单与派驻人员
    pendingByProject.get('1001')?.resolve({
      projectName: '项目一',
      projectManagePersons: [{ personName: '张三' }]
    })
    await flushPromises()

    const nameInput = wrapper
      .findAll('.el-form-item')
      .find((item) => item.text().includes('项目名称'))
      ?.find('input')
    expect((nameInput?.element as HTMLInputElement).value).toBe('项目二')

    await wrapper.find('.basic-actions button').trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const payload = saveSpy.mock.calls[0][0]
    expect(payload.projectId).toBe('1002')
    expect(payload.projectName).toBe('项目二')
    expect(payload.projectManagePersons?.[0]?.personName).toBe('李四')
    wrapper.unmount()
  })

  it('projectId 1001→空 时清空表单，1001 在途慢响应不得回填', async () => {
    const pendingByProject = new Map<string, Deferred<ProjectFormInfo>>()
    vi.mocked(projectCoreApi.getProjectFormInfoApi).mockImplementation((projectId) => {
      const deferred = createDeferred<ProjectFormInfo>()
      pendingByProject.set(String(projectId), deferred)
      return deferred.promise
    })
    const wrapper = mount(SubItemBasicInfo, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.setProps({ projectId: '' })
    await flushPromises()

    const findNameInput = () =>
      wrapper
        .findAll('.el-form-item')
        .find((item) => item.text().includes('项目名称'))
        ?.find('input')
    expect((findNameInput()?.element as HTMLInputElement).value).toBe('')

    // 切空后迟到的 1001 慢响应不得回填旧项目数据
    pendingByProject.get('1001')?.resolve({
      projectName: '项目一',
      projectManagePersons: [{ personName: '张三' }]
    })
    await flushPromises()
    await wrapper.vm.$nextTick()
    expect((findNameInput()?.element as HTMLInputElement).value).toBe('')
    wrapper.unmount()
  })
})
