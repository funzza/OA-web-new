/**
 * T-0067 返工 Rework-B2：台账与列表合计展示层回归单测
 * 覆盖：总台账「合同大类」列派生映射渲染（P0-2①：后端只返 contractBigCategory Integer，
 *       中文名按旧口径 1/2/3/4 客户端派生，并兼容回落 contractBigCategoryName）；
 *       列表页中标金额合计空串防御（P1-1：Jackson2Object null -> "" 不得显空白/NaN）。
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
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import type { PageResult } from '@/types/api'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectListView from '@/modules/project-core/views/ProjectListView.vue'
import ProjectDetailLedgerTable from '@/modules/project-core/components/detail/ProjectDetailLedgerTable.vue'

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
  installAdapter()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0067 总台账「合同大类」列派生映射（P0-2①）', () => {
  it('contractBigCategory=1 渲染「工费」', async () => {
    const wrapper = mount(ProjectDetailLedgerTable, {
      props: { rows: [{ contractBigCategory: 1, contractName: '甲合同' }] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('工费')
    expect(text).toContain('甲合同')
    wrapper.unmount()
  })

  it('无 contractBigCategory 时回落 contractBigCategoryName「材料费」', async () => {
    const wrapper = mount(ProjectDetailLedgerTable, {
      props: { rows: [{ contractBigCategoryName: '材料费' }] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('材料费')
    wrapper.unmount()
  })

  it('空值行不显示任何合同大类字样', async () => {
    const wrapper = mount(ProjectDetailLedgerTable, {
      props: { rows: [{ contractName: '空合同' }] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('空合同')
    expect(text).not.toContain('工费')
    expect(text).not.toContain('材料费')
    expect(text).not.toContain('机械费')
    expect(text).not.toContain('其他费')
    wrapper.unmount()
  })
})

describe('T-0067 列表页中标金额合计空串防御（P1-1）', () => {
  it('sumBidPrice 为空串时合计渲染为 0 而非空白/NaN', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([
        {
          projectId: 1001,
          projectName: '空串合计项目',
          registrantName: '李登记',
          regDate: '2024-01-01'
        }
      ]),
      sumBidPrice: ''
    })
    const router = createTestRouter('/project/index')
    await router.isReady()
    const wrapper = mount(ProjectListView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()
    const summary = wrapper.find('.toolbar-summary').text()
    expect(summary).toContain('中标金额合计：0')
    expect(summary).not.toContain('NaN')
    wrapper.unmount()
  })
})
