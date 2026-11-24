import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { swStorage } from '@/core/storage'
import { DEFAULT_THEME, useSettingStore } from '@/stores/setting'

describe('useSettingStore 主题状态与持久化 (setting.spec.ts)', () => {
  beforeEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
    setActivePinia(createPinia())
  })

  afterEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  it('默认主题为 chengkong 并同步写入 html[data-theme]', () => {
    const store = useSettingStore()
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('setTheme 同步更新响应式状态、swStorage 与 documentElement.dataset.theme', () => {
    const store = useSettingStore()
    store.setTheme('dark')
    expect(store.theme).toBe('dark')
    expect(swStorage.get<string>('theme')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    store.setTheme('  ')
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(swStorage.get<string>('theme')).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('初始化时从 swStorage 恢复已持久化主题（空串安全回退默认主题）', () => {
    swStorage.set('theme', 'warm-sand')
    setActivePinia(createPinia())
    const store = useSettingStore()
    expect(store.theme).toBe('warm-sand')
    expect(document.documentElement.dataset.theme).toBe('warm-sand')

    swStorage.set('theme', '')
    setActivePinia(createPinia())
    const fallbackStore = useSettingStore()
    expect(fallbackStore.theme).toBe(DEFAULT_THEME)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })

  it('resetToDefault 同步重置全部内存偏好态与 html[data-theme]，不回写磁盘存储（SEC-032）', () => {
    const store = useSettingStore()
    store.setTheme('dark')
    store.setVoice(false)
    store.setMsgWin(false)
    store.setSidebarCollapsed(true)
    swStorage.clearOwnPrefix()

    store.resetToDefault()
    expect(store.theme).toBe(DEFAULT_THEME)
    expect(store.voiceStatus).toBe(true)
    expect(store.msgWinAllowed).toBe(true)
    expect(store.sidebarCollapsed).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    // 不回写 localStorage，保障被动跨标签清理语义
    expect(swStorage.get('theme')).toBeNull()
  })
})
