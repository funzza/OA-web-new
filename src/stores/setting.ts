/**
 * 用户偏好与系统设置状态 Store
 * 依据：旧前端 src/store/modules/frame/setting/index.js 及 opus-design-system-spec.md §3.2
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { swStorage } from '@/core/storage'

/** 默认主题标识（方向 ① 澄空 · 云端清朗，与 :root 默认令牌完全一致） */
export const DEFAULT_THEME = 'chengkong'

function normalizeThemeName(value: string | null | undefined): string {
  if (typeof value !== 'string') return DEFAULT_THEME
  const trimmed = value.trim()
  return trimmed || DEFAULT_THEME
}

/** 同步主题属性至 <html>（document.documentElement.dataset.theme），与 :root:root 特异度对齐 */
function applyThemeToDocument(themeName: string): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = normalizeThemeName(themeName)
}

export const useSettingStore = defineStore('setting', () => {
  const voiceStatus = ref<boolean>(swStorage.get<boolean>('voiceStatus') ?? true)
  const msgWinAllowed = ref<boolean>(swStorage.get<boolean>('msgWinAllowed') ?? true)
  const sidebarCollapsed = ref<boolean>(swStorage.get<boolean>('sidebarCollapsed') ?? false)
  const theme = ref<string>(normalizeThemeName(swStorage.get<string>('theme')))

  applyThemeToDocument(theme.value)

  function setVoice(status: boolean): void {
    voiceStatus.value = status
    swStorage.set('voiceStatus', status)
  }

  function toggleVoice(): void {
    setVoice(!voiceStatus.value)
  }

  function setMsgWin(allowed: boolean): void {
    msgWinAllowed.value = allowed
    swStorage.set('msgWinAllowed', allowed)
  }

  function toggleMsgWin(): void {
    setMsgWin(!msgWinAllowed.value)
  }

  function setSidebarCollapsed(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed
    swStorage.set('sidebarCollapsed', collapsed)
  }

  function toggleSidebarCollapsed(): void {
    setSidebarCollapsed(!sidebarCollapsed.value)
  }

  function setTheme(next: string): void {
    const normalized = normalizeThemeName(next)
    theme.value = normalized
    swStorage.set('theme', normalized)
    applyThemeToDocument(normalized)
  }

  /**
   * 登出/切岗时重置内存偏好态与 DOM 主题属性（SEC-032）：
   * 仅复位内存 ref 与 documentElement.dataset.theme，不主动写 localStorage，
   * 避免被动跨标签登出时重复污染磁盘存储。
   */
  function resetToDefault(): void {
    voiceStatus.value = true
    msgWinAllowed.value = true
    sidebarCollapsed.value = false
    theme.value = DEFAULT_THEME
    applyThemeToDocument(DEFAULT_THEME)
  }

  return {
    voiceStatus,
    msgWinAllowed,
    sidebarCollapsed,
    theme,
    setVoice,
    toggleVoice,
    setMsgWin,
    toggleMsgWin,
    setSidebarCollapsed,
    toggleSidebarCollapsed,
    setTheme,
    resetToDefault
  }
})
