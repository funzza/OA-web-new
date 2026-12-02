/**
 * 命令面板纯函数模型、模糊评分、最近访问存储、7 主题与 4 档字号比例命令构造器（T-0103 / T-0117 / T-0119）
 */

import { swStorage } from '@/core/storage'
import {
  THEME_PRESETS,
  UI_SCALE_PRESETS,
  type ThemePresetId,
  type UiScalePresetId
} from '@/stores/setting'

export type CommandItemCategory = 'recent' | 'action' | 'menu'

export interface CommandPaletteItem {
  id: string
  category: CommandItemCategory
  title: string
  subtitle?: string
  path?: string
  isExternal?: boolean
  keywords?: readonly string[]
  actionId?:
    | 'new-flow'
    | 'toggle-theme'
    | 'set-theme'
    | 'set-ui-scale'
    | 'open-feedback'
    | 'profile'
    | 'start-tour'
  themeId?: ThemePresetId
  uiScaleId?: UiScalePresetId
}

export interface CommandPaletteGroup {
  category: CommandItemCategory
  label: string
  items: CommandPaletteItem[]
}

export interface RecentVisitRecord {
  path: string
  title: string
  subtitle?: string
  visitedAt: number
}

const RECENT_STORAGE_PREFIX = 'oa_cmd_recent_v1:'
export const MAX_RECENT_VISITS = 5

export const IGNORED_RECENT_PATHS: ReadonlySet<string> = new Set([
  '/auth/login',
  '/auth/noauth',
  '/auth/404'
])

export function resolvePaletteUserKey(
  userInfo: {
    userId?: number | string
    staffId?: number | string
    loginCode?: string
  } | null
): string {
  const id = userInfo?.userId ?? userInfo?.staffId ?? userInfo?.loginCode
  const text = id !== undefined && id !== null ? String(id).trim() : ''
  return text || 'guest'
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

/**
 * 模糊匹配评分：前缀命中 > 连续子串命中 > 顺序子序列命中；返回 0 表示不命中
 */
export function scoreFuzzyMatch(query: string, candidates: readonly string[]): number {
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) return 1

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean)
  let totalScore = 0

  for (const token of tokens) {
    let bestTokenScore = 0
    for (const raw of candidates) {
      const text = raw.toLowerCase()
      if (!text) continue
      if (text === token) {
        bestTokenScore = Math.max(bestTokenScore, 100)
      } else if (text.startsWith(token)) {
        bestTokenScore = Math.max(bestTokenScore, 80)
      } else if (text.includes(token)) {
        bestTokenScore = Math.max(bestTokenScore, 60)
      } else {
        // 子序列模糊匹配（如“请申”命中“请假申请”）
        let qi = 0
        for (let ti = 0; ti < text.length && qi < token.length; ti += 1) {
          if (text[ti] === token[qi]) qi += 1
        }
        if (qi === token.length) {
          bestTokenScore = Math.max(bestTokenScore, 30)
        }
      }
    }
    if (bestTokenScore === 0) return 0
    totalScore += bestTokenScore
  }

  return totalScore
}

export function readStoredRecents(userKey: string): RecentVisitRecord[] {
  const raw = swStorage.get<RecentVisitRecord[]>(`${RECENT_STORAGE_PREFIX}${userKey}`)
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is RecentVisitRecord =>
        Boolean(item) &&
        typeof item.path === 'string' &&
        item.path.trim() !== '' &&
        typeof item.title === 'string' &&
        item.title.trim() !== ''
    )
    .slice(0, MAX_RECENT_VISITS)
}

export function writeStoredRecents(userKey: string, records: RecentVisitRecord[]): void {
  swStorage.set(`${RECENT_STORAGE_PREFIX}${userKey}`, records.slice(0, MAX_RECENT_VISITS))
}

/** 自动遍历 THEME_PRESETS 生成 7 套主题一键直达命令 */
export function buildThemeCommandItems(currentTheme: ThemePresetId): CommandPaletteItem[] {
  return THEME_PRESETS.map((preset) => ({
    id: `action:theme:${preset.id}`,
    category: 'action',
    title: `切换主题：${preset.label}${currentTheme === preset.id ? '（当前）' : ''}`,
    subtitle: `${preset.isDark ? '深色护眼' : '浅色雅韵'} · ${preset.description}`,
    actionId: 'set-theme',
    themeId: preset.id,
    keywords: [
      '主题',
      '换肤',
      '外观',
      'theme',
      preset.id,
      preset.label,
      preset.description,
      preset.isDark ? '深色' : '浅色',
      preset.isDark ? 'dark' : 'light',
      ...preset.keywords
    ]
  }))
}

/** 自动遍历 UI_SCALE_PRESETS 生成 4 档界面字号与显示比例一键直达命令（T-0119） */
export function buildUiScaleCommandItems(currentScale: UiScalePresetId): CommandPaletteItem[] {
  return UI_SCALE_PRESETS.map((preset) => ({
    id: `action:scale:${preset.id}`,
    category: 'action',
    title: `界面字号比例：${preset.ratioLabel} ${preset.label}${currentScale === preset.id ? '（当前）' : ''}`,
    subtitle: `无损排印缩放 · ${preset.description}`,
    actionId: 'set-ui-scale',
    uiScaleId: preset.id,
    keywords: [
      '字号',
      '字体',
      '比例',
      '显示比例',
      '缩放',
      'scale',
      'font',
      preset.id,
      preset.label,
      preset.ratioLabel,
      preset.ratioLabel.replace('%', ''),
      preset.description,
      ...preset.keywords
    ]
  }))
}
