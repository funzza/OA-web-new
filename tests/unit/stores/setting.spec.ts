import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { watch } from 'vue'
import { swStorage } from '@/core/storage'
import {
  CHENGKONG_THEME,
  DARK_THEME,
  DARK_THEME_IDS,
  DARK_THEME_PRESETS,
  DEFAULT_FLOW_VIEW_MODE_EDIT,
  DEFAULT_FLOW_VIEW_MODE_REVIEW,
  DEFAULT_THEME,
  FLOW_VIEW_MODE_EDIT_KEY,
  FLOW_VIEW_MODE_REVIEW_KEY,
  getThemePreset,
  isDarkTheme,
  isFlowViewMode,
  isThemePreset,
  IVORY_BLUE_THEME,
  LIGHT_THEME_PRESETS,
  OBSIDIAN_BLUE_THEME,
  OBSIDIAN_COPPER_THEME,
  THEME_PRESETS,
  useSettingStore,
  XUANZHI_BLUE_THEME,
  XUANZHI_COPPER_THEME
} from '@/stores/setting'

describe('useSettingStore 7 套受控主题预设、切换与持久化 (setting.spec.ts)', () => {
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

  it('导出全部 7 套受控主题清单 THEME_PRESETS、分组清单与类型守卫', () => {
    expect(DEFAULT_THEME).toBe('ivory-blue')
    expect(IVORY_BLUE_THEME).toBe('ivory-blue')
    expect(XUANZHI_BLUE_THEME).toBe('xuanzhi-blue')
    expect(XUANZHI_COPPER_THEME).toBe('xuanzhi-copper')
    expect(CHENGKONG_THEME).toBe('chengkong')
    expect(OBSIDIAN_BLUE_THEME).toBe('obsidian-blue')
    expect(OBSIDIAN_COPPER_THEME).toBe('obsidian-copper')
    expect(DARK_THEME).toBe('dark')

    expect(THEME_PRESETS.map((item) => item.id)).toEqual([
      IVORY_BLUE_THEME,
      XUANZHI_BLUE_THEME,
      XUANZHI_COPPER_THEME,
      CHENGKONG_THEME,
      OBSIDIAN_BLUE_THEME,
      OBSIDIAN_COPPER_THEME,
      DARK_THEME
    ])
    expect(LIGHT_THEME_PRESETS).toHaveLength(4)
    expect(DARK_THEME_PRESETS).toHaveLength(3)
    expect([...DARK_THEME_IDS]).toEqual([OBSIDIAN_BLUE_THEME, OBSIDIAN_COPPER_THEME, DARK_THEME])

    for (const preset of THEME_PRESETS) {
      expect(preset.label.length).toBeGreaterThan(0)
      expect(preset.description.length).toBeGreaterThan(0)
      expect(preset.swatches).toHaveLength(2)
      expect(preset.swatches[0]).toMatch(/^var\(--theme-swatch-/)
      expect(preset.swatches[1]).toMatch(/^var\(--theme-swatch-/)
      expect(preset.isDark).toBe(preset.group === 'dark')
      expect(isThemePreset(preset.id)).toBe(true)
      expect(isDarkTheme(preset.id)).toBe(preset.isDark)
      expect(getThemePreset(preset.id).id).toBe(preset.id)
    }

    expect(isThemePreset('warm-sand')).toBe(false)
    expect(isThemePreset('')).toBe(false)
    expect(isThemePreset(null)).toBe(false)
    expect(isThemePreset(123)).toBe(false)
    expect(isDarkTheme('warm-sand')).toBe(false)
  })

  it('默认主题为 ivory-blue（象牙清朗）、isDark 为 false，并同步写入 html[data-theme]', () => {
    const store = useSettingStore()
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(store.currentThemeMeta.label).toBe('象牙清朗')
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('setTheme 支持全部 7 套受控主题并准确识别 3 套深色与 4 套浅色，非法值安全回退默认主题', () => {
    const store = useSettingStore()

    for (const darkId of [OBSIDIAN_BLUE_THEME, OBSIDIAN_COPPER_THEME, DARK_THEME]) {
      store.setTheme(`  ${darkId}  `)
      expect(store.theme).toBe(darkId)
      expect(store.isDark).toBe(true)
      expect(swStorage.get<string>('theme')).toBe(darkId)
      expect(document.documentElement.dataset.theme).toBe(darkId)
    }

    for (const lightId of [
      IVORY_BLUE_THEME,
      XUANZHI_BLUE_THEME,
      XUANZHI_COPPER_THEME,
      CHENGKONG_THEME
    ]) {
      store.setTheme(lightId)
      expect(store.theme).toBe(lightId)
      expect(store.isDark).toBe(false)
      expect(swStorage.get<string>('theme')).toBe(lightId)
      expect(document.documentElement.dataset.theme).toBe(lightId)
    }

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

  it('toggleTheme 兼容默认深浅切换契约，并记忆用户选过的浅/深偏好主题', () => {
    const store = useSettingStore()
    expect(store.theme).toBe(DEFAULT_THEME)

    // 首次切换：浅色默认切至 DARK_THEME，再切回 DEFAULT_THEME
    expect(store.toggleTheme()).toBe(DARK_THEME)
    expect(store.theme).toBe(DARK_THEME)
    expect(store.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)
    expect(swStorage.get<string>('theme')).toBe(DARK_THEME)

    expect(store.toggleTheme()).toBe(DEFAULT_THEME)
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.isDark).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)

    // 记忆最近选择的浅色/深色主题
    store.setTheme(XUANZHI_COPPER_THEME)
    store.setTheme(OBSIDIAN_BLUE_THEME)
    expect(store.toggleTheme()).toBe(XUANZHI_COPPER_THEME)
    expect(store.isDark).toBe(false)
    expect(store.toggleTheme()).toBe(OBSIDIAN_BLUE_THEME)
    expect(store.isDark).toBe(true)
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
    store.setTheme(OBSIDIAN_COPPER_THEME)
    store.resetToDefault()
    stop()

    expect(observedDomThemes).toEqual([
      DARK_THEME,
      DEFAULT_THEME,
      OBSIDIAN_COPPER_THEME,
      DEFAULT_THEME
    ])
  })

  it('初始化时从 swStorage 恢复全部受控主题，未注册脏值与空串均安全回退默认主题', () => {
    swStorage.set('theme', OBSIDIAN_BLUE_THEME)
    setActivePinia(createPinia())
    const obsidianStore = useSettingStore()
    expect(obsidianStore.theme).toBe(OBSIDIAN_BLUE_THEME)
    expect(obsidianStore.isDark).toBe(true)
    expect(document.documentElement.dataset.theme).toBe(OBSIDIAN_BLUE_THEME)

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
    store.setTheme(OBSIDIAN_COPPER_THEME)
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

    store.setFlowViewMode('review', 'standard')
    expect(store.flowViewModeReview).toBe('standard')
    expect(store.flowViewModeEdit).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY)).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBeNull()

    store.setFlowViewMode('edit', 'glance')
    expect(store.flowViewModeEdit).toBe('glance')
    expect(store.flowViewModeReview).toBe('standard')
    expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBe('glance')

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
