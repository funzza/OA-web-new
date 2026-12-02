import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { watch } from 'vue'
import { swStorage } from '@/core/storage'
import {
  DARK_THEME,
  DEFAULT_FLOW_VIEW_MODE_EDIT,
  DEFAULT_FLOW_VIEW_MODE_REVIEW,
  DEFAULT_THEME,
  FLOW_VIEW_MODE_EDIT_KEY,
  FLOW_VIEW_MODE_REVIEW_KEY,
  isFlowViewMode,
  isThemePreset,
  THEME_PRESETS,
  useSettingStore
} from '@/stores/setting'

describe('useSettingStore 受控主题预设、切换与持久化 (setting.spec.ts)', () => {
  beforeEach(() => {
    swStorage.remove('theme')
    swStorage.remove(FLOW_VIEW_MODE_EDIT_KEY)
    swStorage.remove(FLOW_VIEW_MODE_REVIEW_KEY)
    delete document.documentElement.dataset.theme
    setActivePinia(createPinia())
  })

  afterEach(() => {
    swStorage.remove('theme')
    swStorage.remove(FLOW_VIEW_MODE_EDIT_KEY)
    swStorage.remove(FLOW_VIEW_MODE_REVIEW_KEY)
    delete document.documentElement.dataset.theme
  })

  it('导出受控主题清单 THEME_PRESETS 与类型守卫 isThemePreset', () => {
    expect(DEFAULT_THEME).toBe('chengkong')
    expect(DARK_THEME).toBe('dark')
    expect(THEME_PRESETS.map((item) => item.id)).toEqual([DEFAULT_THEME, DARK_THEME])
    expect(
      THEME_PRESETS.every((item) => item.label.length > 0 && item.description.length > 0)
    ).toBe(true)

    expect(isThemePreset('chengkong')).toBe(true)
    expect(isThemePreset('dark')).toBe(true)
    expect(isThemePreset('warm-sand')).toBe(false)
    expect(isThemePreset('')).toBe(false)
    expect(isThemePreset(null)).toBe(false)
    expect(isThemePreset(123)).toBe(false)
  })

  it('默认主题为 chengkong、isDark 为 false，并同步写入 html[data-theme]', () => {
    const store = useSettingStore()
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('setTheme 接受受控主题并同步更新响应式状态、swStorage 与 html[data-theme]，非法值安全回退默认主题', () => {
    const store = useSettingStore()
    store.setTheme('  dark  ')
    expect(store.theme).toBe(DARK_THEME)
    expect(store.isDark).toBe(true)
    expect(swStorage.get<string>('theme')).toBe(DARK_THEME)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)

    // 空白或未注册脏值均回退至默认主题
    store.setTheme('  ')
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)

    store.setTheme('warm-sand')
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('toggleTheme 在澄空浅色与星夜深色之间即时切换、返回新主题 ID 并持久化', () => {
    const store = useSettingStore()
    expect(store.theme).toBe(DEFAULT_THEME)

    const toDark = store.toggleTheme()
    expect(toDark).toBe(DARK_THEME)
    expect(store.theme).toBe(DARK_THEME)
    expect(store.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)
    expect(swStorage.get<string>('theme')).toBe(DARK_THEME)

    const backToLight = store.toggleTheme()
    expect(backToLight).toBe(DEFAULT_THEME)
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
  })

  it('先写 DOM html[data-theme] 再更新 theme ref，保证同步 watcher 读取到最新计算样式上下文', () => {
    const store = useSettingStore()
    const observedDomThemes: Array<string | undefined> = []

    const stop = watch(
      () => store.theme,
      () => {
        observedDomThemes.push(document.documentElement.dataset.theme)
      },
      { flush: 'sync' }
    )

    store.setTheme(DARK_THEME)
    store.toggleTheme()
    store.setTheme(DARK_THEME)
    store.resetToDefault()
    stop()

    expect(observedDomThemes).toEqual([DARK_THEME, DEFAULT_THEME, DARK_THEME, DEFAULT_THEME])
  })

  it('初始化时从 swStorage 恢复受控主题，未注册脏值与空串均安全回退默认主题', () => {
    swStorage.set('theme', DARK_THEME)
    setActivePinia(createPinia())
    const darkStore = useSettingStore()
    expect(darkStore.theme).toBe(DARK_THEME)
    expect(darkStore.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)

    swStorage.set('theme', 'warm-sand')
    setActivePinia(createPinia())
    const unknownStore = useSettingStore()
    expect(unknownStore.theme).toBe(DEFAULT_THEME)
    expect(unknownStore.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)

    swStorage.set('theme', '')
    setActivePinia(createPinia())
    const emptyStore = useSettingStore()
    expect(emptyStore.theme).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('resetToDefault 同步重置全部内存偏好态与 html[data-theme]，不回写磁盘存储（SEC-032）', () => {
    const store = useSettingStore()
    store.setTheme(DARK_THEME)
    store.setVoice(false)
    store.setMsgWin(false)
    store.setSidebarCollapsed(true)
    store.setFlowViewMode('edit', 'glance')
    store.setFlowViewMode('review', 'standard')
    swStorage.clearOwnPrefix()

    store.resetToDefault()
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(store.voiceStatus).toBe(true)
    expect(store.msgWinAllowed).toBe(true)
    expect(store.sidebarCollapsed).toBe(false)
    expect(store.flowViewModeEdit).toBe(DEFAULT_FLOW_VIEW_MODE_EDIT)
    expect(store.flowViewModeReview).toBe(DEFAULT_FLOW_VIEW_MODE_REVIEW)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    // 不回写 localStorage，保障被动跨标签清理语义
    expect(swStorage.get('theme')).toBeNull()
    expect(swStorage.get(FLOW_VIEW_MODE_EDIT_KEY)).toBeNull()
    expect(swStorage.get(FLOW_VIEW_MODE_REVIEW_KEY)).toBeNull()
  })

  it('T-0112 4A：流程表单填报态/审阅态双场景视图密度独立持久化、互不污染且脏值安全回退', () => {
    expect(isFlowViewMode('glance')).toBe(true)
    expect(isFlowViewMode('standard')).toBe(true)
    expect(isFlowViewMode('')).toBe(false)
    expect(isFlowViewMode('compact')).toBe(false)

    const store = useSettingStore()
    expect(store.flowViewModeEdit).toBe('standard')
    expect(store.flowViewModeReview).toBe('glance')

    // 审阅态切为标准模式，绝不污染填报态
    store.setFlowViewMode('review', 'standard')
    expect(store.flowViewModeReview).toBe('standard')
    expect(store.flowViewModeEdit).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY)).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBeNull()

    // 填报态切为速览模式，绝不污染审阅态
    store.setFlowViewMode('edit', 'glance')
    expect(store.flowViewModeEdit).toBe('glance')
    expect(store.flowViewModeReview).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBe('glance')

    // 持久化恢复与空串/脏值安全回退
    setActivePinia(createPinia())
    const restored = useSettingStore()
    expect(restored.flowViewModeEdit).toBe('glance')
    expect(restored.flowViewModeReview).toBe('standard')

    swStorage.set(FLOW_VIEW_MODE_EDIT_KEY, '')
    swStorage.set(FLOW_VIEW_MODE_REVIEW_KEY, 'invalid-mode')
    setActivePinia(createPinia())
    const fallbackStore = useSettingStore()
    expect(fallbackStore.flowViewModeEdit).toBe('standard')
    expect(fallbackStore.flowViewModeReview).toBe('glance')
  })
})
