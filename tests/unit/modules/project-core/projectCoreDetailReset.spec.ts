/**
 * T-0067 返工 Rework-B2：项目详情页 projectId 切换重置与慢响应丢弃单测（P1-2 验收）
 * 覆盖：① 有 projectId 加载出数据后切到空 projectId，表单与台账汇总被全量清空（铁律 5）；
 *       ② 先发起的慢响应后返回时不覆盖新 projectId 的状态（ProjectDetailView loadToken 序号守卫）。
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
import type { ProjectBaseModel, ProjectDetailData } from '@/api/project/coreTypes'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectDetailView from '@/modules/project-core/views/ProjectDetailView.vue'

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
    global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
  }
}
/** mock 项目详情基础数据（含子表空数组，避免视图渲染缺字段） */
function mockProjectBase(base: ProjectBaseModel): void {
  const detail: ProjectDetailData = {
    projectBase: base,
    projectManagePersons: [],
    projectPriceChanges: [],
    outputLists: [],
    materialCostLists: [],
    atts: []
  }
  vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue(detail)
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0067 详情页 projectId 切换重置与慢响应丢弃（P1-2）', () => {
  it('有 projectId 加载后切到空 projectId 全量清空表单与台账汇总', async () => {
    mockProjectBase({ projectId: '1001', projectName: '切换前项目' })
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 1,
      frozenAccount: 100
    })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: 100,
      metering: 80,
      realrojectfunds: 70
    })
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('切换前项目')
    expect(wrapper.text()).toContain('冻结金额：100')
    // 同路由切到空 projectId：必须全量清空，严禁残留上一项目数据（铁律 5）
    await router.replace('/project/detail?projectId=')
    await flushPromises()
    await flushPromises()
    const text = wrapper.text()
    expect(text).not.toContain('切换前项目')
    expect(text).toContain('冻结金额：--')
    wrapper.unmount()
  })

  it('先发起的慢响应后返回时不覆盖新 projectId 的状态', async () => {
    // 1001 的详情请求延迟解析（慢响应），1002 立即返回
    let resolveStale: (value: ProjectDetailData) => void = () => {}
    const stalePromise = new Promise<ProjectDetailData>((resolve) => {
      resolveStale = resolve
    })
    vi.spyOn(projectCoreApi, 'getProjectApi').mockImplementation((id) =>
      String(id) === '1001'
        ? stalePromise
        : Promise.resolve({
            projectBase: { projectId: '1002', projectName: '切换后项目' },
            projectManagePersons: [],
            projectPriceChanges: [],
            outputLists: [],
            materialCostLists: [],
            atts: []
          })
    )
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 0,
      frozenAccount: 0
    })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: '',
      metering: '',
      realrojectfunds: ''
    })
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    // 1001 详情尚未返回；切到 1002 立即加载出「切换后项目」
    await router.replace('/project/detail?projectId=1002')
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('切换后项目')
    // 1001 的慢响应此时才返回：序号已失效，不得覆盖 1002 的状态
    resolveStale({
      projectBase: { projectId: '1001', projectName: '切换前项目' },
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('切换后项目')
    expect(wrapper.text()).not.toContain('切换前项目')
    wrapper.unmount()
  })
})
