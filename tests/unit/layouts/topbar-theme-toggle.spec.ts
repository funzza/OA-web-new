/**
 * T-0084 / T-0103 AppTopbar 一键切换企业主题入口单测
 * 验证：
 * 1. 默认澄空浅色态下展示月亮图标与正确 ARIA 状态；
 * 2. 点击主题按钮切换至星夜深色主题：同步更新 store、swStorage、html[data-theme]、太阳图标，且不弹冗余 ElMessage Toast；
 * 3. 浏览器支持 document.startViewTransition 且非 reduced-motion 时走 View Transitions 平滑切换，reduced-motion 下瞬切；
 * 4. 登出复位 settingStore.resetToDefault() 后按钮态同步回位。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import { DARK_THEME, DEFAULT_THEME, useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ path: '/index/mfindex', query: {}, meta: { title: '工作台' } })
}))

function setDocumentStartViewTransition(
  fn?: (callbackOptions?: ViewTransitionUpdateCallback) => ViewTransition
): void {
  if (fn) {
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: fn
    })
  } else {
    Reflect.deleteProperty(document, 'startViewTransition')
  }
}

describe('T-0084 / T-0103 AppTopbar 一键切换企业主题入口', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setDocumentStartViewTransition(undefined)
  })

  afterEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setDocumentStartViewTransition(undefined)
  })

  function mountTopbar() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()
    const wrapper = mount(AppTopbar, {
      props: { collapsed: false },
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div class="stub-msg" />' },
          FeedbackDialog: { template: '<div class="stub-feedback" />' }
        }
      }
    })
    return { wrapper, settingStore }
  }

  it('点击顶栏主题按钮在澄空浅色与星夜深色间即时切换、持久化且不弹出冗余 Toast', async () => {
    const messageSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({
      close: vi.fn()
    }))
    const { wrapper, settingStore } = mountTopbar()
    await flushPromises()

    const btn = wrapper.find('.theme-toggle-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(btn.attributes('aria-label')).toBe('切换为星夜深色主题')
    expect(wrapper.find('.theme-icon-moon').exists()).toBe(true)
    expect(wrapper.find('.theme-icon-sun').exists()).toBe(false)

    // 首次点击：切至星夜深色（不弹 ElMessage.success）
    await btn.trigger('click')
    await flushPromises()

    expect(settingStore.theme).toBe(DARK_THEME)
    expect(settingStore.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)
    expect(swStorage.get<string>('theme')).toBe(DARK_THEME)
    expect(btn.attributes('aria-pressed')).toBe('true')
    expect(btn.attributes('aria-label')).toBe('切换为澄空浅色主题')
    expect(wrapper.find('.theme-icon-sun').exists()).toBe(true)
    expect(wrapper.find('.theme-icon-moon').exists()).toBe(false)
    expect(messageSpy).not.toHaveBeenCalled()

    // 二次点击：切回澄空浅色（同样不弹 ElMessage.success）
    await btn.trigger('click')
    await flushPromises()

    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(settingStore.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(btn.attributes('aria-label')).toBe('切换为星夜深色主题')
    expect(wrapper.find('.theme-icon-moon').exists()).toBe(true)
    expect(messageSpy).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('支持 document.startViewTransition 时走平滑过渡；prefers-reduced-motion 开启时跳过过渡直接瞬切', async () => {
    const startViewTransitionMock = vi.fn((cb?: ViewTransitionUpdateCallback) => {
      if (typeof cb === 'function') {
        void cb()
      }
      const resolved = Promise.resolve(undefined)
      const transition: ViewTransition = {
        finished: resolved,
        ready: resolved,
        updateCallbackDone: resolved,
        skipTransition: vi.fn()
      }
      return transition
    })
    setDocumentStartViewTransition(startViewTransitionMock)

    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn()
        }) as MediaQueryList
    )

    const { wrapper, settingStore } = mountTopbar()
    await flushPromises()

    await wrapper.find('.theme-toggle-btn').trigger('click')
    expect(startViewTransitionMock).toHaveBeenCalledTimes(1)
    expect(settingStore.isDark).toBe(true)

    // 开启 prefers-reduced-motion 后跳过 View Transitions 直接瞬切
    matchMediaSpy.mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn()
        }) as MediaQueryList
    )

    await wrapper.find('.theme-toggle-btn').trigger('click')
    expect(startViewTransitionMock).toHaveBeenCalledTimes(1)
    expect(settingStore.isDark).toBe(false)

    wrapper.unmount()
  })

  it('登出触发 settingStore.resetToDefault() 时按钮图标与 ARIA 状态自动归位', async () => {
    const { wrapper, settingStore } = mountTopbar()
    await flushPromises()

    await wrapper.find('.theme-toggle-btn').trigger('click')
    await flushPromises()
    expect(settingStore.isDark).toBe(true)
    expect(wrapper.find('.theme-icon-sun').exists()).toBe(true)

    settingStore.resetToDefault()
    await flushPromises()

    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(wrapper.find('.theme-toggle-btn').attributes('aria-pressed')).toBe('false')
    expect(wrapper.find('.theme-icon-moon').exists()).toBe(true)

    wrapper.unmount()
  })
})
