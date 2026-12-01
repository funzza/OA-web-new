/**
 * T-0108 / P0-8 InfoDetailView 无参缺省引导态与接口异常重试单测
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import ElementPlus from 'element-plus'
import * as infoApi from '@/api/info'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import InfoDetailView from '@/modules/info/views/InfoDetailView.vue'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers'

const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ push: routerPushMock, back: routerBackMock })
}))

let platformSpies: PlatformTestSpies

beforeEach(() => {
  vi.restoreAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  platformSpies = setupPlatformTestSpies()
})

afterEach(() => {
  resetPlatformAdaptersForTest()
})

describe('T-0108 P0-8 InfoDetailView 缺参与错误引导态', () => {
  it('无任何单据参数时渲染 missing-param 引导卡且点击返回经 navigateBack 回退 /info/index', async () => {
    const infoSpy = vi.spyOn(infoApi, 'getInfoDetailApi')
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(infoSpy).not.toHaveBeenCalled()
    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(errorState.props('variant')).toBe('missing-param')
    expect(errorState.props('title')).toBe('未指定公告单据')
    expect(errorState.props('description')).toBe('缺少公告参数，请从信息列表选择后查看')
    expect(errorState.props('showBack')).toBe(true)

    errorState.vm.$emit('back')
    await flushPromises()
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      expect.anything(),
      '/info/index'
    )
    wrapper.unmount()
  })

  it('接口加载失败时渲染 error 态并支持点击重试恢复内容', async () => {
    routeQuery.wfInstId = '201'
    const infoSpy = vi
      .spyOn(infoApi, 'getInfoDetailApi')
      .mockRejectedValueOnce(new Error('公告服务暂不可用'))
      .mockResolvedValueOnce({
        info: {
          infoId: 101,
          wfInstId: 201,
          infoTitle: '恢复后的公告标题',
          infoDetail: '<p>正常正文</p>'
        },
        orgs: [],
        fileInfos: []
      })

    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(errorState.props('variant')).toBe('error')
    expect(wrapper.text()).toContain('公告服务暂不可用')

    errorState.vm.$emit('retry')
    await flushPromises()
    expect(infoSpy).toHaveBeenCalledTimes(2)
    expect(wrapper.findComponent(OaErrorState).exists()).toBe(false)
    expect(wrapper.text()).toContain('恢复后的公告标题')
    wrapper.unmount()
  })
})
