/**
 * T-0067 返工 Slice C：项目列表查询/维护模式隔离回归单测
 * 覆盖：/project/index（mode='1'）的慢响应不得覆盖 /project/maintain（mode='2'）已渲染的
 * 列表与中标金额合计，也不得写入 projectPageData_project1 数据缓存（写错缓存键回归）。
 * 全部接口经 mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import * as buildApi from '@/api/project/build'
import type { BuildProjectPageResult } from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import type { ProjectListRow } from '@/api/project/coreTypes'
import type { PageResult } from '@/types/api'
import { permissionDirective } from '@/core/permission'
import { swStorage } from '@/core/storage'
import { readProjectPageCache } from '@/modules/project-core/composables/useProjectCorePure'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectListView from '@/modules/project-core/views/ProjectListView.vue'

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

/** 按调用顺序手动控制 resolve 时机的 deferred Promise */
function createDeferred<T>(): Deferred<T> {
  let resolveDeferred: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolve) => {
    resolveDeferred = resolve
  })
  return {
    promise,
    resolve: (value) => resolveDeferred(value)
  }
}

/** 构造真实分页夹具（契约类型 PageResult<T>，杜绝索引签名与强转） */
function page<T>(list: T[]): PageResult<T> {
  return { list, total: list.length, pageNo: 1, pageSize: 10, pages: 1 }
}

function createTestRouter(initial: string): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: projectCoreRoutes })
  router.push(initial)
  return router
}

beforeEach(() => {
  setActivePinia(createPinia())
  // 清掉列表数据缓存，确保断言的是本次请求实际写入结果
  swStorage.remove('projectPageData_project1')
  swStorage.remove('projectPageData_project2')
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
})

afterEach(() => {
  vi.restoreAllMocks()
  swStorage.remove('projectPageData_project1')
  swStorage.remove('projectPageData_project2')
})

describe('T-0067 项目列表查询/维护模式隔离', () => {
  it('模式 2 先返回后，模式 1 慢响应不得覆盖列表/合计，也不得写 projectPageData_project1', async () => {
    const pending: Array<Deferred<BuildProjectPageResult>> = []
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockImplementation(() => {
      const deferred = createDeferred<BuildProjectPageResult>()
      pending.push(deferred)
      return deferred.promise
    })

    const router = createTestRouter('/project/index')
    await router.isReady()
    const wrapper = mount(ProjectListView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()
    expect(pending).toHaveLength(1)

    // 路由切到维护模式：mode='2' 发起第二次列表请求（此时 mode='1' 的请求仍在途）
    await router.replace('/project/maintain')
    await flushPromises()
    expect(pending).toHaveLength(2)
    const [queryModeRequest, maintainModeRequest] = pending

    // 先返回维护模式数据
    maintainModeRequest.resolve({
      pageInfo: page([{ projectId: 2002, projectName: '维护项目' }]),
      sumBidPrice: '222'
    })
    await flushPromises()
    expect(wrapper.text()).toContain('维护项目')

    // 再返回查询模式慢响应：必须整体丢弃
    queryModeRequest.resolve({
      pageInfo: page([{ projectId: 1001, projectName: '查询项目' }]),
      sumBidPrice: '111'
    })
    await flushPromises()

    expect(wrapper.text()).toContain('维护项目')
    expect(wrapper.text()).not.toContain('查询项目')
    const summary = wrapper.find('.toolbar-summary').text()
    expect(summary).toContain('222')
    expect(summary).not.toContain('111')
    expect(readProjectPageCache<ProjectListRow>('2')?.list[0]?.projectName).toBe('维护项目')
    // 慢响应不得写入模式 1 的列表缓存
    expect(readProjectPageCache<ProjectListRow>('1')).toBeNull()
    wrapper.unmount()
  })
})
