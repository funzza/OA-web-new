/**
 * T-0108 / P0-8 投标详情与修改页无参守卫、标题纠偏与表单占位符净化单测
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createRouter, createMemoryHistory } from 'vue-router'
import * as bidApi from '@/api/bid-detection'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import BidDetailView from '@/modules/bid-detection/views/BidDetailView.vue'
import BidEditView from '@/modules/bid-detection/views/BidEditView.vue'
import BidProjectFormSection from '@/modules/bid-detection/components/BidProjectFormSection.vue'
import { createBidFormModel } from '@/modules/bid-detection/types'

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/bid/manage', component: { template: '<div />' } },
      { path: '/bid/detail', component: BidDetailView },
      { path: '/bid/edit', component: BidEditView }
    ]
  })
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
})

describe('T-0108 P0-8 BidDetailView / BidEditView 无参前置拦截与文案修正', () => {
  it('BidDetailView 缺失 bidId 时不调用 getBidApi，渲染 OaErrorState 且返回 /bid/manage', async () => {
    const getBidSpy = vi.spyOn(bidApi, 'getBidApi')
    const router = createTestRouter()
    await router.push('/bid/detail')
    await router.isReady()

    const wrapper = mount(BidDetailView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    expect(getBidSpy).not.toHaveBeenCalled()
    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(errorState.props('variant')).toBe('missing-param')
    expect(errorState.props('title')).toBe('缺少项目参数')
    expect(errorState.props('description')).toBe('缺少投标项目参数，请从项目列表进入查看或修改')
    expect(errorState.props('showBack')).toBe(true)

    errorState.vm.$emit('back')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/manage')
    wrapper.unmount()
  })

  it('BidEditView 缺失 bidId 时不调用 getBidApi 并渲染 OaErrorState；有 bidId 时标题显示「项目修改」', async () => {
    const getBidSpy = vi.spyOn(bidApi, 'getBidApi').mockResolvedValue({
      bidId: 100,
      projectName: '测试投标项目'
    })
    const router = createTestRouter()
    await router.push('/bid/edit')
    await router.isReady()

    const wrapper = mount(BidEditView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    expect(getBidSpy).not.toHaveBeenCalled()
    expect(wrapper.findComponent(OaErrorState).exists()).toBe(true)
    expect(wrapper.text()).not.toContain('保存')

    await router.replace('/bid/edit?bidId=100')
    await flushPromises()
    expect(getBidSpy).toHaveBeenCalledWith('100')
    expect(wrapper.find('.card-title').text()).toBe('项目修改')
    expect(wrapper.find('.card-title').text()).not.toBe('项目详情')
    wrapper.unmount()
  })

  it('BidProjectFormSection 已清除陈旧 http://www.baidu.com 占位符且统一全角冒号', () => {
    const wrapper = mount(BidProjectFormSection, {
      props: {
        form: createBidFormModel(),
        tenderMethodOptions: [],
        projectCateOptions: [],
        provinceOptions: [],
        cityOptions: [],
        readonly: false,
        isOtherProject: false,
        otherProjectCate: ''
      },
      global: { plugins: [ElementPlus] }
    })

    const html = wrapper.html()
    expect(html).not.toContain('baidu.com')
    const labels = wrapper.findAll('.field-label').map((el) => el.text())
    expect(labels.length).toBeGreaterThan(0)
    for (const label of labels) {
      expect(label.endsWith('：'), `标签【${label}】应使用全角冒号`).toBe(true)
    }
    wrapper.unmount()
  })
})
