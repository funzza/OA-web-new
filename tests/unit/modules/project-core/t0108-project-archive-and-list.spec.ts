/**
 * T-0108 项目只读工程档案卡、编辑态回归与项目查询金额财务级格式化单测
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { permissionDirective } from '@/core/permission'
import * as buildApi from '@/api/project/build'
import * as projectCoreApi from '@/api/project/core'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectDetailView from '@/modules/project-core/views/ProjectDetailView.vue'
import ProjectListView from '@/modules/project-core/views/ProjectListView.vue'
import ProjectHeroHeader from '@/modules/project-core/components/detail/ProjectHeroHeader.vue'
import ProjectReadonlyArchive from '@/modules/project-core/components/detail/ProjectReadonlyArchive.vue'
import ProjectFormSections from '@/modules/project-core/components/form/ProjectFormSections.vue'
import {
  formatProjectMoney,
  formatProjectSummaryMoney,
  formatRegionCapsule,
  resolveProjectStateTone
} from '@/modules/project-core/composables/projectArchivePure'

function installAdapter(): void {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const empty = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const response = {
      data: { code: 0, data: { ...empty, pageInfo: empty } },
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

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([{ areaId: 360000, areaName: '江西省' }])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([{ areaId: 361000, areaName: '抚州市' }])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0108 projectArchivePure 财务级金额与胶囊纯函数', () => {
  it('formatProjectMoney：千分位 + 固定 2 位小数、保留全精度、空串不误转为 0.00', () => {
    expect(formatProjectMoney('')).toEqual({
      display: '',
      full: '',
      isEmpty: true,
      hasExtraPrecision: false
    })
    expect(formatProjectMoney(null).isEmpty).toBe(true)
    expect(formatProjectMoney('12345.6789')).toEqual({
      display: '12,345.68',
      full: '12345.6789',
      isEmpty: false,
      hasExtraPrecision: true
    })
    expect(formatProjectMoney(0).display).toBe('0.00')
    expect(formatProjectSummaryMoney('').display).toBe('0.00')
  })

  it('formatRegionCapsule 与 resolveProjectStateTone 正确映射属地与状态语义', () => {
    expect(formatRegionCapsule('江西省', '抚州市')).toBe('江西·抚州')
    expect(formatRegionCapsule('北京市', '')).toBe('北京')
    expect(resolveProjectStateTone('1')).toBe('building')
    expect(resolveProjectStateTone('2')).toBe('completed')
    expect(resolveProjectStateTone('3')).toBe('finished')
    expect(resolveProjectStateTone('')).toBe('neutral')
  })
})

describe('T-0108 ProjectDetailView 只读工程档案卡与编辑态零退化', () => {
  function mockDetail() {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue({
      projectBase: {
        projectId: '2001',
        projectName: '抚州东乡公路改建工程',
        province: 360000,
        city: 361000,
        provinceName: '江西省',
        cityName: '抚州市',
        projectCateName: '其他工程',
        projectState: 1,
        bidPrice: '12345.6789',
        bidDate: '2026-03-18',
        period: '365天',
        openDate: '',
        finishDate: ''
      },
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 0,
      frozenAccount: 0
    })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: '',
      metering: '',
      realrojectfunds: ''
    })
  }

  it('isScan=1 纯查看态：渲染 ProjectHeroHeader + 3 列档案卡，无红星/输入框/请选择占位符', async () => {
    mockDetail()
    const router = createTestRouter('/project/detail?projectId=2001&isScan=1')
    await router.isReady()

    const wrapper = mount(ProjectDetailView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()

    expect(wrapper.findComponent(ProjectHeroHeader).exists()).toBe(true)
    expect(wrapper.findComponent(ProjectReadonlyArchive).exists()).toBe(true)
    expect(wrapper.findComponent(ProjectFormSections).exists()).toBe(false)

    const text = wrapper.text()
    expect(text).toContain('抚州东乡公路改建工程')
    expect(text).toContain('江西·抚州')
    expect(text).toContain('其他工程')
    expect(text).toContain('在建')
    expect(text).toContain('12,345.68')
    expect(text).toContain('2026-03-18')
    expect(text).toContain('365天')
    expect(text).toContain('未填写')

    // 彻底消除只读态红星、textarea 与日期选择器占位符
    const archive = wrapper.findComponent(ProjectReadonlyArchive)
    expect(archive.findAll('.is-required')).toHaveLength(0)
    expect(archive.findAll('textarea')).toHaveLength(0)
    expect(archive.html()).not.toContain('请选择开工日期')
    wrapper.unmount()
  })

  it('isScan=0 编辑态：保留完整 ProjectFormSections 与保存/删除按钮零退化', async () => {
    mockDetail()
    const router = createTestRouter('/project/detail?projectId=2001&isScan=0')
    await router.isReady()

    const wrapper = mount(ProjectDetailView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()

    expect(wrapper.findComponent(ProjectHeroHeader).exists()).toBe(false)
    expect(wrapper.findComponent(ProjectReadonlyArchive).exists()).toBe(false)
    expect(wrapper.findComponent(ProjectFormSections).exists()).toBe(true)
    expect(wrapper.text()).toContain('保存')
    expect(wrapper.text()).toContain('删除')
    wrapper.unmount()
  })
})

describe('T-0108 ProjectListView 财务级金额格式化与 OaTable error 态', () => {
  it('汇总金额与表格中标价格式化为千分位+2位小数+右对齐 oa-tnum；接口报错展示 OaErrorState 且支持重试', async () => {
    const pageSpy = vi
      .spyOn(buildApi, 'pageBuildProjectApi')
      .mockRejectedValueOnce(new Error('项目查询服务异常'))
      .mockResolvedValueOnce({
        pageInfo: {
          list: [
            {
              projectId: 1001,
              projectName: '超长工程名称示例路段改建工程标段一',
              provinceName: '江西省',
              cityName: '抚州市',
              bidPrice: '8866.5',
              projectState: 1,
              registrantName: '张工',
              regDate: '2026-05-01'
            }
          ],
          total: 1,
          pageNo: 1,
          pageSize: 10,
          pages: 1
        },
        sumBidPrice: '108866.556'
      })

    const router = createTestRouter('/project/index')
    await router.isReady()
    const wrapper = mount(ProjectListView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()

    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(wrapper.text()).toContain('项目查询服务异常')

    errorState.vm.$emit('retry')
    await flushPromises()
    expect(pageSpy).toHaveBeenCalledTimes(2)
    expect(wrapper.findComponent(OaErrorState).exists()).toBe(false)
    expect(wrapper.find('.toolbar-summary').text()).toContain('108,866.56')
    expect(wrapper.find('.bid-price-cell').text()).toBe('8,866.50')
    expect(wrapper.find('.bid-price-cell').classes()).toContain('oa-tnum')

    const cols = wrapper.findAllComponents({ name: 'ElTableColumn' })
    const bidPriceCol = cols.find((c) => c.props('prop') === 'bidPrice')
    expect(bidPriceCol?.props('align')).toBe('right')
    const nameCol = cols.find((c) => c.props('label') === '项目名称')
    expect(Number(nameCol?.props('minWidth'))).toBeGreaterThanOrEqual(240)
    wrapper.unmount()
  })
})
