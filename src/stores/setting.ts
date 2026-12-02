/**
 * 用户偏好与系统设置状态 Store
 * 依据：旧前端 src/store/modules/frame/setting/index.js、opus-design-system-spec.md §3.2、
 * T-0117 7 主题体系与 T-0119 四档无损字号比例自适应体系
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { swStorage } from '@/core/storage'
import {
  DEFAULT_UI_SCALE,
  getUiScalePreset,
  normalizeUiScale,
  UI_SCALE_STORAGE_KEY,
  type UiScalePresetId,
  type UiScalePresetMeta
} from './uiScalePresets'

export {
  COMFORTABLE_UI_SCALE,
  COMPACT_UI_SCALE,
  DEFAULT_UI_SCALE,
  getUiScalePreset,
  isUiScalePreset,
  LARGE_UI_SCALE,
  normalizeUiScale,
  STANDARD_UI_SCALE,
  UI_SCALE_PRESETS,
  UI_SCALE_STORAGE_KEY,
  type UiScalePresetId,
  type UiScalePresetMeta
} from './uiScalePresets'

/** 浅色方案 A：象牙清朗（轻暖象牙 · 清爽平衡，与 :root 默认令牌完全一致） */
export const IVORY_BLUE_THEME = 'ivory-blue' as const

/** 默认主题标识（T-0118 起切换为象牙清朗 ivory-blue，与 :root 默认令牌完全一致） */
export const DEFAULT_THEME = IVORY_BLUE_THEME

/** 浅色方案 B：宣纸墨蓝（温润宣纸 · 钢笔墨蓝） */
export const XUANZHI_BLUE_THEME = 'xuanzhi-blue' as const

/** 浅色方案 C：书卷暖铜（原味宣纸 · 暖铜人文） */
export const XUANZHI_COPPER_THEME = 'xuanzhi-copper' as const

/** 经典浅色主题标识：澄空浅色（明亮瓷白 · 经典蓝调） */
export const CHENGKONG_THEME = 'chengkong' as const

/** 深色方案 D1：曜墨深色（温润炭墨 · 墨水蓝调） */
export const OBSIDIAN_BLUE_THEME = 'obsidian-blue' as const

/** 深色方案 D2：曜墨鎏金（炭墨暖光 · 深夜护眼） */
export const OBSIDIAN_COPPER_THEME = 'obsidian-copper' as const

/** 经典深色主题标识：星夜深色（深海石板 · 低眩光蓝，保留 DARK_THEME 常量名兼容既有引用） */
export const DARK_THEME = 'dark' as const

/** 受控企业主题分组 */
export type ThemeGroup = 'light' | 'dark'

/** 受控企业主题预设 ID 联合类型（浅色 4 套 + 深色 3 套） */
export type ThemePresetId =
  | typeof IVORY_BLUE_THEME
  | typeof XUANZHI_BLUE_THEME
  | typeof XUANZHI_COPPER_THEME
  | typeof CHENGKONG_THEME
  | typeof OBSIDIAN_BLUE_THEME
  | typeof OBSIDIAN_COPPER_THEME
  | typeof DARK_THEME

/** 受控企业主题预设元信息 */
export interface ThemePresetMeta {
  readonly id: ThemePresetId
  readonly label: string
  readonly description: string
  readonly isDark: boolean
  readonly group: ThemeGroup
  /** 预览双色 CSS 变量引用 [纸面底色, 强调墨色]，均定义于 src/styles/tokens.scss（零硬编码色值） */
  readonly swatches: readonly [string, string]
  /** 命令面板检索别名关键词 */
  readonly keywords: readonly string[]
}

/** 全站注册的 7 套受控企业主题清单（浅色 4 套 + 深色 3 套） */
export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: IVORY_BLUE_THEME,
    label: '象牙清朗',
    description: '轻暖象牙 · 清爽平衡',
    isDark: false,
    group: 'light',
    swatches: ['var(--theme-swatch-ivory-blue-bg)', 'var(--theme-swatch-ivory-blue-accent)'],
    keywords: ['象牙', '清朗', '浅暖', '默认', 'flexoki', 'ivory']
  },
  {
    id: XUANZHI_BLUE_THEME,
    label: '宣纸墨蓝',
    description: '温润宣纸 · 钢笔墨蓝',
    isDark: false,
    group: 'light',
    swatches: ['var(--theme-swatch-xuanzhi-blue-bg)', 'var(--theme-swatch-xuanzhi-blue-accent)'],
    keywords: ['宣纸', '墨蓝', '纸墨', 'flexoki', 'paper']
  },
  {
    id: XUANZHI_COPPER_THEME,
    label: '书卷暖铜',
    description: '原味宣纸 · 暖铜人文',
    isDark: false,
    group: 'light',
    swatches: [
      'var(--theme-swatch-xuanzhi-copper-bg)',
      'var(--theme-swatch-xuanzhi-copper-accent)'
    ],
    keywords: ['书卷', '暖铜', '宣纸', '铜橙', 'flexoki', 'copper']
  },
  {
    id: CHENGKONG_THEME,
    label: '澄空浅色',
    description: '明亮瓷白 · 经典蓝调',
    isDark: false,
    group: 'light',
    swatches: ['var(--theme-swatch-chengkong-bg)', 'var(--theme-swatch-chengkong-accent)'],
    keywords: ['澄空', '瓷白', '经典', '冷白', 'chengkong']
  },
  {
    id: OBSIDIAN_BLUE_THEME,
    label: '曜墨深色',
    description: '温润炭墨 · 墨水蓝调',
    isDark: true,
    group: 'dark',
    swatches: ['var(--theme-swatch-obsidian-blue-bg)', 'var(--theme-swatch-obsidian-blue-accent)'],
    keywords: ['曜墨', '炭墨', '墨蓝', '护眼', 'flexoki', 'obsidian']
  },
  {
    id: OBSIDIAN_COPPER_THEME,
    label: '曜墨鎏金',
    description: '炭墨暖光 · 深夜护眼',
    isDark: true,
    group: 'dark',
    swatches: [
      'var(--theme-swatch-obsidian-copper-bg)',
      'var(--theme-swatch-obsidian-copper-accent)'
    ],
    keywords: ['曜墨', '鎏金', '暖铜', '深夜', '暖光', 'flexoki', 'obsidian', 'copper']
  },
  {
    id: DARK_THEME,
    label: '星夜深色',
    description: '深海石板 · 低眩光蓝',
    isDark: true,
    group: 'dark',
    swatches: ['var(--theme-swatch-dark-bg)', 'var(--theme-swatch-dark-accent)'],
    keywords: ['星夜', '石板', '经典深色', 'dark']
  }
] as const

/** 浅色主题分组清单（4 套） */
export const LIGHT_THEME_PRESETS: readonly ThemePresetMeta[] = THEME_PRESETS.filter(
  (item) => item.group === 'light'
)

/** 深色主题分组清单（3 套） */
export const DARK_THEME_PRESETS: readonly ThemePresetMeta[] = THEME_PRESETS.filter(
  (item) => item.group === 'dark'
)

const REGISTERED_THEME_IDS: ReadonlySet<string> = new Set(THEME_PRESETS.map((item) => item.id))

/** 全部暗色主题 ID 集合（obsidian-blue / obsidian-copper / dark） */
export const DARK_THEME_IDS: ReadonlySet<string> = new Set(
  THEME_PRESETS.filter((item) => item.isDark).map((item) => item.id)
)

const THEME_PRESET_MAP: ReadonlyMap<ThemePresetId, ThemePresetMeta> = new Map(
  THEME_PRESETS.map((item) => [item.id, item])
)

/** 类型守卫：判定值是否为已注册的受控主题 ID */
export function isThemePreset(value: unknown): value is ThemePresetId {
  return typeof value === 'string' && REGISTERED_THEME_IDS.has(value)
}

/** 判定指定主题标识是否属于深色组（曜墨深色 / 曜墨鎏金 / 星夜深色） */
export function isDarkTheme(value: unknown): boolean {
  return typeof value === 'string' && DARK_THEME_IDS.has(value.trim())
}

/** 根据主题 ID 获取注册元信息（缺省回退默认主题） */
export function getThemePreset(id: ThemePresetId): ThemePresetMeta {
  return THEME_PRESET_MAP.get(id) ?? THEME_PRESETS[0]
}

function normalizeThemeName(value: unknown): ThemePresetId {
  if (typeof value !== 'string') return DEFAULT_THEME
  const trimmed = value.trim()
  return isThemePreset(trimmed) ? trimmed : DEFAULT_THEME
}

/** 流程表单阅读密度模式：standard 标准模式 | glance 速览模式（T-0112 / D29 #6 拍板 4A） */
export type FlowViewMode = 'standard' | 'glance'

/** 流程表单双场景：edit 填报态 | review 审阅态 */
export type FlowViewScene = 'edit' | 'review'

export const FLOW_VIEW_MODE_EDIT_KEY = 'flowViewModeEdit' as const
export const FLOW_VIEW_MODE_REVIEW_KEY = 'flowViewModeReview' as const
export const DEFAULT_FLOW_VIEW_MODE_EDIT: FlowViewMode = 'standard'
export const DEFAULT_FLOW_VIEW_MODE_REVIEW: FlowViewMode = 'glance'

/** 类型守卫：判定值是否为合法的流程视图密度模式 */
export function isFlowViewMode(value: unknown): value is FlowViewMode {
  return value === 'standard' || value === 'glance'
}

export function normalizeFlowViewMode(value: unknown, fallback: FlowViewMode): FlowViewMode {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return isFlowViewMode(trimmed) ? trimmed : fallback
}

/** 同步主题属性至 <html>（document.documentElement.dataset.theme），与 :root:root 特异度对齐 */
function applyThemeToDocument(themeName: ThemePresetId): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = themeName
}

/** 同步界面显示比例属性至 <html>（document.documentElement.dataset.scale），驱动全站排印与控件尺寸令牌 */
function applyUiScaleToDocument(scale: UiScalePresetId): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.scale = scale
}

export const useSettingStore = defineStore('setting', () => {
  const voiceStatus = ref<boolean>(swStorage.get<boolean>('voiceStatus') ?? true)
  const msgWinAllowed = ref<boolean>(swStorage.get<boolean>('msgWinAllowed') ?? true)
  const sidebarCollapsed = ref<boolean>(swStorage.get<boolean>('sidebarCollapsed') ?? false)
  const theme = ref<ThemePresetId>(normalizeThemeName(swStorage.get<string>('theme')))
  const isDark = computed<boolean>(() => isDarkTheme(theme.value))
  const currentThemeMeta = computed<ThemePresetMeta>(() => getThemePreset(theme.value))
  const uiScale = ref<UiScalePresetId>(
    normalizeUiScale(swStorage.get<string>(UI_SCALE_STORAGE_KEY))
  )
  const currentUiScaleMeta = computed<UiScalePresetMeta>(() => getUiScalePreset(uiScale.value))

  // 记忆最近一次浅/深主题以供快捷深浅切换，首次缺省分别指向 DEFAULT_THEME 与 DARK_THEME 保持契约兼容
  let lastLightTheme: ThemePresetId = isDarkTheme(theme.value) ? DEFAULT_THEME : theme.value
  let lastDarkTheme: ThemePresetId = isDarkTheme(theme.value) ? theme.value : DARK_THEME

  const flowViewModeEdit = ref<FlowViewMode>(
    normalizeFlowViewMode(
      swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY),
      DEFAULT_FLOW_VIEW_MODE_EDIT
    )
  )
  const flowViewModeReview = ref<FlowViewMode>(
    normalizeFlowViewMode(
      swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY),
      DEFAULT_FLOW_VIEW_MODE_REVIEW
    )
  )

  applyThemeToDocument(theme.value)
  applyUiScaleToDocument(uiScale.value)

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
    if (isDarkTheme(normalized)) {
      lastDarkTheme = normalized
    } else {
      lastLightTheme = normalized
    }
    // 先落 DOM data-theme 再更新响应式 ref，确保同步/异步 watcher 读取计算样式时新令牌已就位
    applyThemeToDocument(normalized)
    theme.value = normalized
    swStorage.set('theme', normalized)
  }

  function toggleTheme(): ThemePresetId {
    const next: ThemePresetId = isDark.value ? lastLightTheme : lastDarkTheme
    setTheme(next)
    return next
  }

  function setUiScale(next: UiScalePresetId | string): UiScalePresetId {
    const normalized = normalizeUiScale(next)
    // 先落 DOM data-scale 再更新响应式 ref，确保同步 watcher 读取计算样式时新比例令牌已就位
    applyUiScaleToDocument(normalized)
    uiScale.value = normalized
    swStorage.set(UI_SCALE_STORAGE_KEY, normalized)
    return normalized
  }

  function getFlowViewMode(scene: FlowViewScene): FlowViewMode {
    return scene === 'edit' ? flowViewModeEdit.value : flowViewModeReview.value
  }

  function setFlowViewMode(scene: FlowViewScene, next: FlowViewMode | string): FlowViewMode {
    if (scene === 'edit') {
      const normalized = normalizeFlowViewMode(next, DEFAULT_FLOW_VIEW_MODE_EDIT)
      flowViewModeEdit.value = normalized
      swStorage.set(FLOW_VIEW_MODE_EDIT_KEY, normalized)
      return normalized
    }
    const normalized = normalizeFlowViewMode(next, DEFAULT_FLOW_VIEW_MODE_REVIEW)
    flowViewModeReview.value = normalized
    swStorage.set(FLOW_VIEW_MODE_REVIEW_KEY, normalized)
    return normalized
  }

  /**
   * 登出/切岗时重置内存偏好态与 DOM 主题/比例属性（SEC-032）：
   * 仅复位内存 ref 与 documentElement.dataset.theme / dataset.scale，不主动写 localStorage，
   * 避免被动跨标签登出时重复污染磁盘存储。
   */
  function resetToDefault(): void {
    lastLightTheme = DEFAULT_THEME
    lastDarkTheme = DARK_THEME
    applyThemeToDocument(DEFAULT_THEME)
    applyUiScaleToDocument(DEFAULT_UI_SCALE)
    voiceStatus.value = true
    msgWinAllowed.value = true
    sidebarCollapsed.value = false
    theme.value = DEFAULT_THEME
    uiScale.value = DEFAULT_UI_SCALE
    flowViewModeEdit.value = DEFAULT_FLOW_VIEW_MODE_EDIT
    flowViewModeReview.value = DEFAULT_FLOW_VIEW_MODE_REVIEW
  }

  return {
    voiceStatus,
    msgWinAllowed,
    sidebarCollapsed,
    theme,
    isDark,
    currentThemeMeta,
    uiScale,
    currentUiScaleMeta,
    flowViewModeEdit,
    flowViewModeReview,
    setVoice,
    toggleVoice,
    setMsgWin,
    toggleMsgWin,
    setSidebarCollapsed,
    toggleSidebarCollapsed,
    setTheme,
    toggleTheme,
    setUiScale,
    getFlowViewMode,
    setFlowViewMode,
    resetToDefault
  }
})
