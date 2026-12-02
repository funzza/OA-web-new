/**
 * T-0084 / T-0103 / T-0117 AppTopbar 7 套企业主题一键调色盘切换器单测
 * 验证：
 * 1. 触发按钮保留 32px .theme-toggle-btn、data-tour-target="theme" 与当前主题无障碍文案；
 * 2. 点击展开毛玻璃下拉面板按「浅色雅韵（4）」与「深色护眼（3）」分组展示全部 7 套主题与双色圆点；
 * 3. 点击任意主题即刻切换并持久化，同步更新 html[data-theme]、isDark 与选中态 ✓，且不弹冗余 ElMessage Toast；
 * 4. 浏览器支持 document.startViewTransition 且非 reduced-motion 时走平滑过渡，reduced-motion 下瞬切；
 * 5. 登出复位 settingStore.resetToDefault() 后按钮与当前选中态自动归位至默认宣纸墨蓝。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import {
  CHENGKONG_THEME,
  DARK_THEME,
  DEFAULT_THEME,
  OBSIDIAN_BLUE_THEME,
  OBSIDIAN_COPPER_THEME,
  THEME_PRESETS,
  useSettingStore,
  XUANZHI_COPPER_THEME
} from '@/stores/setting'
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

describe('T-0117 AppTopbar 7 套主题一键调色盘切换器', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setDocumentStartViewTransition(undefined)
    document.body.innerHTML = ''
  })

  afterEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setDocumentStartViewTransition(undefined)
    document.body.innerHTML = ''
  })

  function mountTopbar() {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()
    const wrapper = mount(AppTopbar, {
      attachTo: document.body,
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

  it('点击调色盘按钮展开 2 分组 7 套主题，点击任意主题即时切换、持久化且不弹出冗余 Toast', async () => {
    const messageSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({
      close: vi.fn()
    }))
    const { wrapper, settingStore } = mountTopbar()
    await flushPromises()

    const btn = wrapper.find('.theme-toggle-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('data-tour-target')).toBe('theme')
    expect(btn.attributes('data-theme-mode')).toBe('light')
    expect(btn.attributes('aria-label')).toContain('宣纸墨蓝')

    // 展开主题下拉面板（teleported 至 document.body）
    await btn.trigger('click')
    await flushPromises()

    const panel = document.body.querySelector('.theme-picker-panel')
    expect(panel).not.toBeNull()
    expect(panel?.textContent).toContain('浅色雅韵（4）')
    expect(panel?.textContent).toContain('深色护眼（3）')

    const items = document.body.querySelectorAll<HTMLButtonElement>('.theme-picker-item')
    expect(items).toHaveLength(THEME_PRESETS.length)

    // 切换至曜墨深色（D1）
    const obsidianBtn = document.body.querySelector<HTMLButtonElement>(
      `.theme-picker-item[data-theme-id="${OBSIDIAN_BLUE_THEME}"]`
    )
    expect(obsidianBtn).not.toBeNull()
    obsidianBtn?.click()
    await flushPromises()

    expect(settingStore.theme).toBe(OBSIDIAN_BLUE_THEME)
    expect(settingStore.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(OBSIDIAN_BLUE_THEME)
    expect(swStorage.get<string>('theme')).toBe(OBSIDIAN_BLUE_THEME)
    expect(btn.attributes('data-theme-mode')).toBe('dark')
    expect(btn.attributes('aria-label')).toContain('曜墨深色')
    expect(messageSpy).not.toHaveBeenCalled()

    // 依次切换至书卷暖铜与澄空浅色
    await btn.trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>(
        `.theme-picker-item[data-theme-id="${XUANZHI_COPPER_THEME}"]`
      )
      ?.click()
    await flushPromises()
    expect(settingStore.theme).toBe(XUANZHI_COPPER_THEME)
    expect(settingStore.isDark).toBe(false)

    await btn.trigger('click')
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>(`.theme-picker-item[data-theme-id="${CHENGKONG_THEME}"]`)
      ?.click()
    await flushPromises()
    expect(settingStore.theme).toBe(CHENGKONG_THEME)
    expect(settingStore.isDark).toBe(false)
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
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>(
        `.theme-picker-item[data-theme-id="${OBSIDIAN_COPPER_THEME}"]`
      )
      ?.click()
    await flushPromises()

    expect(startViewTransitionMock).toHaveBeenCalledTimes(1)
    expect(settingStore.theme).toBe(OBSIDIAN_COPPER_THEME)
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
    await flushPromises()
    document.body
      .querySelector<HTMLButtonElement>(`.theme-picker-item[data-theme-id="${DEFAULT_THEME}"]`)
      ?.click()
    await flushPromises()

    expect(startViewTransitionMock).toHaveBeenCalledTimes(1)
    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(settingStore.isDark).toBe(false)

    wrapper.unmount()
  })

  it('登出触发 settingStore.resetToDefault() 时按钮状态与 ARIA 文案自动归位默认宣纸墨蓝', async () => {
    const { wrapper, settingStore } = mountTopbar()
    await flushPromises()

    settingStore.setTheme(DARK_THEME)
    await flushPromises()
    expect(wrapper.find('.theme-toggle-btn').attributes('data-theme-mode')).toBe('dark')
    expect(wrapper.find('.theme-toggle-btn').attributes('aria-label')).toContain('星夜深色')

    settingStore.resetToDefault()
    await flushPromises()

    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(wrapper.find('.theme-toggle-btn').attributes('data-theme-mode')).toBe('light')
    expect(wrapper.find('.theme-toggle-btn').attributes('aria-label')).toContain('宣纸墨蓝')

    wrapper.unmount()
  })
})
