import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import Page404View from '@/modules/auth/views/Page404View.vue'

// 范式参照 tests/unit/modules/auth/login-view.spec.ts:11-14 与
// tests/unit/modules/flow/holiday-apply-view.spec.ts:27-30：
// vi.mock('vue-router') 提供 useRouter（back / replace / push 三方法齐备）
const routerBackMock = vi.fn()
const routerReplaceMock = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ back: routerBackMock, replace: routerReplaceMock, push: vi.fn() })
}))

describe('404 错误页 Page404View.vue (page-404.spec.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('渲染三段文案：404 / 哎呀!你迷路了。 / 找不到您要找的页面。，且组件名为 Page404', () => {
    const wrapper = mount(Page404View, { global: { plugins: [ElementPlus] } })

    // 三段文案逐字断言（旧 src/views/auth/Page404.vue:7-9）
    expect(wrapper.find('.page-404-code').text()).toBe('404')
    expect(wrapper.find('.page-404-title').text()).toBe('哎呀!你迷路了。')
    expect(wrapper.find('.page-404-desc').text()).toBe('找不到您要找的页面。')
    expect(wrapper.text()).toContain('哎呀!你迷路了。')
    expect(wrapper.text()).toContain('找不到您要找的页面。')

    // 组件名沿用旧 :32 的 name: 'Page404'
    expect((wrapper.vm as unknown as { $options: { name: string } }).$options.name).toBe('Page404')
  })

  it('点击「返回」调用 router.back()', async () => {
    const wrapper = mount(Page404View, { global: { plugins: [ElementPlus] } })

    const backBtn = wrapper.findAll('button').find((btn) => btn.text().includes('返回'))
    expect(backBtn).toBeDefined()

    await backBtn!.trigger('click')
    await flushPromises()

    // 旧 :35 为 history.go(-1)，任务卡 T-0046 §3 裁定改用 router.back()
    expect(routerBackMock).toHaveBeenCalledTimes(1)
    expect(routerReplaceMock).not.toHaveBeenCalled()
  })

  it('点击「去主页」调用 router.replace("/dashboard") 且参数正确', async () => {
    const wrapper = mount(Page404View, { global: { plugins: [ElementPlus] } })

    const homeBtn = wrapper.findAll('button').find((btn) => btn.text().includes('去主页'))
    expect(homeBtn).toBeDefined()

    await homeBtn!.trigger('click')
    await flushPromises()

    // 旧 :39 为 this.$router.replace('/dashboard')，路径参数零改动
    expect(routerReplaceMock).toHaveBeenCalledTimes(1)
    expect(routerReplaceMock).toHaveBeenCalledWith('/dashboard')
    expect(routerBackMock).not.toHaveBeenCalled()
  })
})
