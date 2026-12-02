/**
 * 全局 Ctrl+K 命令面板 Composable（T-0103）
 * - Ctrl+K / Meta+K 全局唤起；`/` 在页面存在 `[data-flow-search], #flow-hall-search` 且非编辑态时聚焦页内搜索，否则唤起命令面板；
 * - 模糊检索：① 最近访问（swStorage 按 userId 持久化最近 5 条）；② 快捷操作；③ 当前用户全部已授权菜单项；
 * - 键盘 ↑ / ↓ / Enter / Esc 全流程可控；外链统一经 @/core/platform/navigation 打开。
 */

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { openExternalUrl } from '@/core/platform/navigation'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import { useNavTree } from './useNavTree'
import { hasVisibleModalOverlay } from './useOnboardingTour'

export type CommandItemCategory = 'recent' | 'action' | 'menu'

export interface CommandPaletteItem {
  id: string
  category: CommandItemCategory
  title: string
  subtitle?: string
  path?: string
  isExternal?: boolean
  keywords?: readonly string[]
  actionId?: 'new-flow' | 'toggle-theme' | 'open-feedback' | 'profile' | 'start-tour'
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

export interface UseCommandPaletteOptions {
  onToggleTheme: () => void
  onOpenFeedback: () => void
  onStartTour: () => void
}

const RECENT_STORAGE_PREFIX = 'oa_cmd_recent_v1:'
export const MAX_RECENT_VISITS = 5

const IGNORED_RECENT_PATHS: ReadonlySet<string> = new Set([
  '/auth/login',
  '/auth/noauth',
  '/auth/404'
])

function resolvePaletteUserKey(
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

function readStoredRecents(userKey: string): RecentVisitRecord[] {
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

function writeStoredRecents(userKey: string, records: RecentVisitRecord[]): void {
  swStorage.set(`${RECENT_STORAGE_PREFIX}${userKey}`, records.slice(0, MAX_RECENT_VISITS))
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
      title: settingStore.isDark ? '切换为澄空浅色主题' : '切换为星夜深色主题',
      subtitle: '切换深浅主题外观',
      actionId: 'toggle-theme',
      keywords: ['切换深浅主题', '主题', '深色', '浅色', '星夜', '澄空', 'theme', 'dark']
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
    }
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
