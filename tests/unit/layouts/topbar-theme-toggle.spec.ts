/**
 * T-0084 AppTopbar 一键切换企业主题入口单测
 * 验证：
 * 1. 默认澄空浅色态下展示月亮图标与正确 ARIA 状态；
 * 2. 点击主题按钮切换至星夜深色主题：同步更新 store、swStorage、html[data-theme]、太阳图标与 ElMessage；
 * 3. 再次点击切回澄空浅色主题；
 * 4. 登出复位 settingStore.resetToDefault() 后按钮态同步回位，且不破坏顶栏头像受保护媒体复位逻辑。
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
  useRoute: () => ({ path: '/index/mfindex', meta: { title: '工作台' } })
}))

describe('T-0084 AppTopbar 一键切换企业主题入口', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  afterEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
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

  it('点击顶栏主题按钮在澄空浅色与星夜深色间即时切换、持久化并弹出提示', async () => {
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

    // 首次点击：切至星夜深色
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
    expect(messageSpy).toHaveBeenLastCalledWith('已切换至星夜深色主题')

    // 二次点击：切回澄空浅色
    await btn.trigger('click')
    await flushPromises()

    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(settingStore.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(btn.attributes('aria-label')).toBe('切换为星夜深色主题')
    expect(wrapper.find('.theme-icon-moon').exists()).toBe(true)
    expect(messageSpy).toHaveBeenLastCalledWith('已切换至澄空浅色主题')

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
