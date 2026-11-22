/**
 * T-0067 返工 Slice B：项目详情/编辑页切换重置与城市慢响应序号守卫单测
 * 覆盖：① 详情页切换 projectId 时附件面板 extraTypes 随组件重挂载清零；
 *       ② 详情页连续切换省份时旧城市慢响应不覆盖最新列表；
 *       ③ 编辑页连续切换省份时旧城市慢响应不覆盖最新列表。
 * 全部接口经 mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { permissionDirective } from '@/core/permission'
import * as projectCoreApi from '@/api/project/core'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import { clearDictCache } from '@/components/dict/useDict'
import type { ProjectBaseModel, ProjectDetailData } from '@/api/project/coreTypes'
import type { AreaItem } from '@/api/system/entConfigTypes'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectBaseInfoFields from '@/modules/project-core/components/form/ProjectBaseInfoFields.vue'
import ProjectDetailView from '@/modules/project-core/views/ProjectDetailView.vue'
import ProjectEditView from '@/modules/project-core/views/ProjectEditView.vue'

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

function createTestRouter(initial: string): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: projectCoreRoutes })
  router.push(initial)
  return router
}

function mountOptions(router: Router) {
  return {
    global: {
      plugins: [ElementPlus, router],
      directives: { permission: permissionDirective },
      // jsdom 下 ElSelect 选项动态变化会触发 Element Plus 内部递归更新，
      // 此处仅隔离 ElSelect 渲染，不影响 province-change 事件与 cities props 断言
      stubs: { teleport: true, ElSelect: true }
    }
  }
}

/** 构造项目详情数据夹具（子表全空，避免视图渲染缺字段） */
function createProjectDetail(projectId: string, projectName: string): ProjectDetailData {
  const projectBase: ProjectBaseModel = { projectId, projectName }
  return {
    projectBase,
    projectManagePersons: [],
    projectPriceChanges: [],
    outputLists: [],
    materialCostLists: [],
    atts: []
  }
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
  clearDictCache()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
})

afterEach(() => {
  vi.restoreAllMocks()
  clearDictCache()
})

describe('T-0067 详情/编辑页切换重置与城市慢响应序号守卫（Slice B）', () => {
  it('详情页新增附件类型后切换 projectId 不残留旧分组', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockImplementation((id) =>
      Promise.resolve(
        String(id) === '1001'
          ? createProjectDetail('1001', '切换前项目')
          : createProjectDetail('1002', '切换后项目')
      )
    )
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockImplementation((keyCode) =>
      Promise.resolve(keyCode === 'attachType' ? [{ keyValue: '9', valueName: '自定义分组' }] : [])
    )
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('切换前项目')

    const addTypeButton = wrapper
      .findAll('button')
      .find((button) => button.text().includes('新增附件类型'))
    expect(addTypeButton).toBeTruthy()
    await addTypeButton?.trigger('click')
    await flushPromises()

    const dialog = wrapper.find('.el-dialog')
    expect(dialog.exists()).toBe(true)
    const checkbox = dialog.find('input[type="checkbox"]')
    expect(checkbox.exists()).toBe(true)
    await checkbox.setValue(true)
    const saveButton = dialog.findAll('button').find((button) => button.text() === '保存')
    expect(saveButton).toBeTruthy()
    await saveButton?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('自定义分组')

    // 同路由切换 projectId：附件面板必须以新 key 重挂载，内部 extraTypes 不得残留
    await router.replace('/project/detail?projectId=1002')
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('切换后项目')
    expect(wrapper.text()).not.toContain('自定义分组')
    wrapper.unmount()
  })

  it('详情页连续切换省份时旧城市慢响应不覆盖最新列表', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue(
      createProjectDetail('1001', '省份切换项目')
    )
    const cityRequests = new Map<string, Deferred<AreaItem[]>>()
    vi.spyOn(areaApi, 'listSubAreaApi').mockImplementation((upAreaId) => {
      const deferred = createDeferred<AreaItem[]>()
      cityRequests.set(String(upAreaId), deferred)
      return deferred.promise
    })
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    await flushPromises()
    const baseInfo = wrapper.findComponent(ProjectBaseInfoFields)

    // 先发起 330000（慢），再发起 320000（新）；先解析新省份，再解析旧省份
    baseInfo.vm.$emit('province-change', '330000')
    baseInfo.vm.$emit('province-change', '320000')
    await flushPromises()
    const newRequest = cityRequests.get('320000')
    expect(newRequest).toBeTruthy()
    newRequest?.resolve([{ areaId: 320100, areaName: '南京市' }])
    await flushPromises()
    expect(baseInfo.props('cities')).toEqual([{ areaId: 320100, areaName: '南京市' }])

    const staleRequest = cityRequests.get('330000')
    expect(staleRequest).toBeTruthy()
    staleRequest?.resolve([{ areaId: 330100, areaName: '杭州市' }])
    await flushPromises()
    expect(baseInfo.props('cities')).toEqual([{ areaId: 320100, areaName: '南京市' }])
    wrapper.unmount()
  })

  it('编辑页连续切换省份时旧城市慢响应不覆盖最新列表', async () => {
    const cityRequests = new Map<string, Deferred<AreaItem[]>>()
    vi.spyOn(areaApi, 'listSubAreaApi').mockImplementation((upAreaId) => {
      const deferred = createDeferred<AreaItem[]>()
      cityRequests.set(String(upAreaId), deferred)
      return deferred.promise
    })
    const router = createTestRouter('/project/edit')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    await flushPromises()
    const baseInfo = wrapper.findComponent(ProjectBaseInfoFields)

    baseInfo.vm.$emit('province-change', '330000')
    baseInfo.vm.$emit('province-change', '320000')
    await flushPromises()
    const newRequest = cityRequests.get('320000')
    expect(newRequest).toBeTruthy()
    newRequest?.resolve([{ areaId: 320100, areaName: '南京市' }])
    await flushPromises()
    expect(baseInfo.props('cities')).toEqual([{ areaId: 320100, areaName: '南京市' }])

    const staleRequest = cityRequests.get('330000')
    expect(staleRequest).toBeTruthy()
    staleRequest?.resolve([{ areaId: 330100, areaName: '杭州市' }])
    await flushPromises()
    expect(baseInfo.props('cities')).toEqual([{ areaId: 320100, areaName: '南京市' }])
    wrapper.unmount()
  })
})
