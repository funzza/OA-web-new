/**
 * 全局 Ctrl+K 命令面板 Composable（T-0103 / T-0117）
 * - Ctrl+K / Meta+K 全局唤起；`/` 在页面存在 `[data-flow-search], #flow-hall-search` 且非编辑态时聚焦页内搜索，否则唤起命令面板；
 * - 模糊检索：① 最近访问（swStorage 按 userId 持久化最近 5 条）；② 快捷操作（含 7 套主题一键直达）；③ 当前用户全部已授权菜单项；
 * - 键盘 ↑ / ↓ / Enter / Esc 全流程可控；外链统一经 @/core/platform/navigation 打开。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { openExternalUrl } from '@/core/platform/navigation'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore, type ThemePresetId, type UiScalePresetId } from '@/stores/setting'
import {
  buildThemeCommandItems,
  buildUiScaleCommandItems,
  IGNORED_RECENT_PATHS,
  isEditableTarget,
  MAX_RECENT_VISITS,
  readStoredRecents,
  resolvePaletteUserKey,
  scoreFuzzyMatch,
  writeStoredRecents,
  type CommandItemCategory,
  type CommandPaletteGroup,
  type CommandPaletteItem,
  type RecentVisitRecord
} from './commandPaletteModel'
import { useNavTree } from './useNavTree'
import { hasVisibleModalOverlay } from './useOnboardingTour'

export {
  isEditableTarget,
  MAX_RECENT_VISITS,
  scoreFuzzyMatch,
  type CommandItemCategory,
  type CommandPaletteGroup,
  type CommandPaletteItem,
  type RecentVisitRecord
}

export interface UseCommandPaletteOptions {
  onToggleTheme: () => void
  onSelectTheme?: (themeId: ThemePresetId) => void
  onSelectUiScale?: (scaleId: UiScalePresetId) => void
  onOpenFeedback: () => void
  onStartTour: () => void
}

export function useCommandPalette(options: UseCommandPaletteOptions) {
  const route = useRoute()
  const router = useRouter()
  const authStore = useAuthStore()
  const settingStore = useSettingStore()
  const { flattenedMenus } = useNavTree()

  const visible = ref<boolean>(false)
  const query = ref<string>('')
  const activeIndex = ref<number>(0)
  const recentVisits = ref<RecentVisitRecord[]>([])

  const userKey = computed<string>(() => resolvePaletteUserKey(authStore.userInfo))

  function loadRecents(): void {
    recentVisits.value = readStoredRecents(userKey.value)
  }

  function recordVisit(path: string, title: string, subtitle?: string): void {
    const cleanPath = path.trim()
    const cleanTitle = title.trim()
    if (!cleanPath || !cleanTitle || IGNORED_RECENT_PATHS.has(cleanPath)) return
    if (cleanPath.startsWith('/auth/')) return

    const next: RecentVisitRecord[] = [
      { path: cleanPath, title: cleanTitle, subtitle, visitedAt: Date.now() },
      ...recentVisits.value.filter((item) => item.path.toLowerCase() !== cleanPath.toLowerCase())
    ].slice(0, MAX_RECENT_VISITS)

    recentVisits.value = next
    writeStoredRecents(userKey.value, next)
  }

  const quickActions = computed<CommandPaletteItem[]>(() => [
    {
      id: 'action:new-flow',
      category: 'action',
      title: '发起流程',
      subtitle: '前往新建流程大厅',
      path: '/flow/new',
      actionId: 'new-flow',
      keywords: ['新建流程', '发起', '申请', '流程大厅', 'flow', 'new']
    },
    {
      id: 'action:toggle-theme',
      category: 'action',
      title: settingStore.isDark ? '切换为浅色主题' : '切换为深色主题',
      subtitle: '在浅色与深色外观间快速切换',
      actionId: 'toggle-theme',
      keywords: ['切换深浅主题', '深浅主题', '主题', '深色', '浅色', 'theme', 'dark']
    },
    {
      id: 'action:open-feedback',
      category: 'action',
      title: '提交问题反馈',
      subtitle: '问题报错或功能优化建议',
      actionId: 'open-feedback',
      keywords: ['反馈', '问题反馈', '报错', '建议', 'bug', 'feedback']
    },
    {
      id: 'action:profile',
      category: 'action',
      title: '个人中心',
      subtitle: '查看个人信息与账号设置',
      path: '/personal/curruser?navIndex=1',
      actionId: 'profile',
      keywords: ['个人中心', '个人信息', '资料', 'profile']
    },
    {
      id: 'action:start-tour',
      category: 'action',
      title: '重看新版导览',
      subtitle: '4 步快速了解走流程与批流程',
      actionId: 'start-tour',
      keywords: ['新版导览', '导览', '引导', '帮助', 'tour', 'guide']
    },
    ...buildThemeCommandItems(settingStore.theme),
    ...buildUiScaleCommandItems(settingStore.uiScale)
  ])

  const authorizedMenuItems = computed<CommandPaletteItem[]>(() =>
    flattenedMenus.value.map((menu) => {
      const navTarget = menu.target || menu.path
      return {
        id: `menu:${String(menu.id)}:${navTarget}`,
        category: 'menu',
        title: menu.name,
        subtitle: menu.groupPath.join(' / '),
        path: navTarget,
        isExternal: menu.isExternal,
        keywords: [menu.path, navTarget, ...menu.groupPath]
      }
    })
  )

  const recentItems = computed<CommandPaletteItem[]>(() =>
    recentVisits.value.map((rec) => ({
      id: `recent:${rec.path}`,
      category: 'recent',
      title: rec.title,
      subtitle: rec.subtitle || rec.path,
      path: rec.path,
      keywords: [rec.path, rec.subtitle ?? '']
    }))
  )

  const groupedResults = computed<CommandPaletteGroup[]>(() => {
    const q = query.value.trim()
    const filterAndSort = (items: CommandPaletteItem[]): CommandPaletteItem[] => {
      if (!q) return items
      return items
        .map((item) => ({
          item,
          score: scoreFuzzyMatch(q, [
            item.title,
            item.subtitle ?? '',
            item.path ?? '',
            ...(item.keywords ?? [])
          ])
        }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.item)
    }

    const groups: CommandPaletteGroup[] = []
    const matchedRecents = filterAndSort(recentItems.value)
    if (matchedRecents.length > 0) {
      groups.push({ category: 'recent', label: '最近访问', items: matchedRecents })
    }

    const matchedActions = filterAndSort(quickActions.value)
    if (matchedActions.length > 0) {
      groups.push({ category: 'action', label: '快捷操作', items: matchedActions })
    }

    const matchedMenus = filterAndSort(authorizedMenuItems.value)
    if (matchedMenus.length > 0) {
      groups.push({ category: 'menu', label: '全部菜单', items: matchedMenus })
    }

    return groups
  })

  const flatResults = computed<CommandPaletteItem[]>(() =>
    groupedResults.value.flatMap((group) => group.items)
  )

  function openPalette(): void {
    query.value = ''
    activeIndex.value = 0
    visible.value = true
  }

  function closePalette(): void {
    visible.value = false
  }

  function moveSelection(delta: number): void {
    const total = flatResults.value.length
    if (total === 0) {
      activeIndex.value = 0
      return
    }
    activeIndex.value = (activeIndex.value + delta + total) % total
  }

  async function executeItem(item: CommandPaletteItem): Promise<void> {
    closePalette()

    if (item.actionId === 'toggle-theme') {
      options.onToggleTheme()
      return
    }
    if (item.actionId === 'set-theme' && item.themeId) {
      const targetTheme = item.themeId
      if (options.onSelectTheme) {
        options.onSelectTheme(targetTheme)
      } else {
        applyThemeWithTransition(() => {
          settingStore.setTheme(targetTheme)
        })
      }
      return
    }
    if (item.actionId === 'set-ui-scale' && item.uiScaleId) {
      const targetScale = item.uiScaleId
      if (options.onSelectUiScale) {
        options.onSelectUiScale(targetScale)
      } else {
        settingStore.setUiScale(targetScale)
      }
      return
    }
    if (item.actionId === 'open-feedback') {
      options.onOpenFeedback()
      return
    }
    if (item.actionId === 'start-tour') {
      options.onStartTour()
      return
    }
    if (item.isExternal && item.path) {
      await openExternalUrl(item.path)
      return
    }
    if (item.path) {
      await router.push(item.path)
    }
  }

  async function executeActive(): Promise<void> {
    const target = flatResults.value[activeIndex.value]
    if (!target) return
    await executeItem(target)
  }

  function tryFocusInPageSearch(): boolean {
    if (typeof document === 'undefined') return false
    const searchInput = document.querySelector<HTMLInputElement>(
      '[data-flow-search], #flow-hall-search'
    )
    if (!searchInput) return false
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('oa:focus-flow-search'))
    }
    searchInput.focus()
    return true
  }

  function handleGlobalKeydown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (visible.value) {
        closePalette()
      } else {
        openPalette()
      }
      return
    }

    if (visible.value) {
      if (e.key === 'Escape') {
        e.preventDefault()
        closePalette()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        moveSelection(1)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        moveSelection(-1)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        void executeActive()
      }
      return
    }

    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (isEditableTarget(e.target)) return
      if (tryFocusInPageSearch()) {
        e.preventDefault()
        return
      }
      if (hasVisibleModalOverlay()) return
      e.preventDefault()
      openPalette()
    }
  }

  watch(query, () => {
    activeIndex.value = 0
  })

  watch(userKey, () => {
    loadRecents()
  })

  watch(
    () => route.path,
    (nextPath) => {
      if (!nextPath || nextPath === '/index/mfindex') return
      const matchedMenu = flattenedMenus.value.find(
        (m) => !m.isExternal && m.path.toLowerCase() === nextPath.toLowerCase()
      )
      const metaTitle = typeof route.meta?.title === 'string' ? route.meta.title.trim() : ''
      const resolvedTitle = matchedMenu?.name || metaTitle
      if (resolvedTitle) {
        recordVisit(nextPath, resolvedTitle, matchedMenu?.groupPath.join(' / '))
      }
    }
  )

  onMounted(() => {
    loadRecents()
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleGlobalKeydown)
    }
  })

  onUnmounted(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleGlobalKeydown)
    }
  })

  return {
    visible,
    query,
    activeIndex,
    recentVisits,
    groupedResults,
    flatResults,
    openPalette,
    closePalette,
    moveSelection,
    executeItem,
    executeActive,
    recordVisit
  }
}
