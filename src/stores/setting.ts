/**
 * 用户偏好与系统设置状态 Store
 * 依据：旧前端 src/store/modules/frame/setting/index.js 及 opus-design-system-spec.md §3.2
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { swStorage } from '@/core/storage'

/** 默认主题标识（方向 ① 澄空 · 云端清朗，与 :root 默认令牌完全一致） */
export const DEFAULT_THEME = 'chengkong' as const

/** 第二套企业主题标识（星夜深色，对应 html[data-theme="dark"]） */
export const DARK_THEME = 'dark' as const

/** 受控企业主题预设 ID 联合类型 */
export type ThemePresetId = typeof DEFAULT_THEME | typeof DARK_THEME

/** 受控企业主题预设元信息 */
export interface ThemePresetMeta {
  readonly id: ThemePresetId
  readonly label: string
  readonly description: string
}

/** 全站注册的受控企业主题清单 */
export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: DEFAULT_THEME,
    label: '澄空浅色',
    description: '云端清朗明亮办公主题'
  },
  {
    id: DARK_THEME,
    label: '星夜深色',
    description: '低眩光深蓝石板护眼主题'
  }
] as const

const REGISTERED_THEME_IDS: ReadonlySet<string> = new Set(THEME_PRESETS.map((item) => item.id))

/** 类型守卫：判定值是否为已注册的受控主题 ID */
export function isThemePreset(value: unknown): value is ThemePresetId {
  return typeof value === 'string' && REGISTERED_THEME_IDS.has(value)
}

function normalizeThemeName(value: unknown): ThemePresetId {
  if (typeof value !== 'string') return DEFAULT_THEME
  const trimmed = value.trim()
  return isThemePreset(trimmed) ? trimmed : DEFAULT_THEME
}

/** 同步主题属性至 <html>（document.documentElement.dataset.theme），与 :root:root 特异度对齐 */
function applyThemeToDocument(themeName: ThemePresetId): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = themeName
}

export const useSettingStore = defineStore('setting', () => {
  const voiceStatus = ref<boolean>(swStorage.get<boolean>('voiceStatus') ?? true)
  const msgWinAllowed = ref<boolean>(swStorage.get<boolean>('msgWinAllowed') ?? true)
  const sidebarCollapsed = ref<boolean>(swStorage.get<boolean>('sidebarCollapsed') ?? false)
  const theme = ref<ThemePresetId>(normalizeThemeName(swStorage.get<string>('theme')))
  const isDark = computed<boolean>(() => theme.value === DARK_THEME)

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

  function setTheme(next: ThemePresetId | string): void {
    const normalized = normalizeThemeName(next)
    // 先落 DOM data-theme 再更新响应式 ref，确保同步/异步 watcher 读取计算样式时新令牌已就位
    applyThemeToDocument(normalized)
    theme.value = normalized
    swStorage.set('theme', normalized)
  }

  function toggleTheme(): ThemePresetId {
    const next: ThemePresetId = theme.value === DARK_THEME ? DEFAULT_THEME : DARK_THEME
    setTheme(next)
    return next
  }

  /**
   * 登出/切岗时重置内存偏好态与 DOM 主题属性（SEC-032）：
   * 仅复位内存 ref 与 documentElement.dataset.theme，不主动写 localStorage，
   * 避免被动跨标签登出时重复污染磁盘存储。
   */
  function resetToDefault(): void {
    applyThemeToDocument(DEFAULT_THEME)
    voiceStatus.value = true
    msgWinAllowed.value = true
    sidebarCollapsed.value = false
    theme.value = DEFAULT_THEME
  }

  return {
    voiceStatus,
    msgWinAllowed,
    sidebarCollapsed,
    theme,
    isDark,
    setVoice,
    toggleVoice,
    setMsgWin,
    toggleMsgWin,
    setSidebarCollapsed,
    toggleSidebarCollapsed,
    setTheme,
    toggleTheme,
    resetToDefault
  }
})
