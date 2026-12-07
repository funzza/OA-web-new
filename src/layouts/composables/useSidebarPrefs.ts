import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { getActiveLocalBacking } from '@/core/platform/storage'
import type { SwStorageLike } from '@/core/storage'
import { SIDEBAR_DOMAINS, isSidebarHiddenMenu, type SidebarDomainId } from './sidebarDomains'
import { applySidebarFavoriteDisplayNames } from './sidebarMenuTransform'
import type { FlattenedNavMenuItem, NavMenuItem } from './useNavTree'

export const SIDEBAR_PREFS_KEY_PREFIX = 'oa_web_pref:sidebar_nav:v1'
export const MAX_SIDEBAR_FAVORITES = 8

export interface SidebarPrefsStore {
  favoritesCustomized: boolean
  favorites: string[]
  collapsedDomainIds: SidebarDomainId[]
}

export type SidebarFavoriteToggleResult = 'added' | 'removed' | 'limit' | 'ineligible'

export interface UseSidebarPrefsOptions {
  getUserId: () => number | string | null | undefined
  getFlattenedMenus: () => FlattenedNavMenuItem[]
  getBacking?: () => SwStorageLike | null
}

export interface UseSidebarPrefsReturn {
  storageKey: ComputedRef<string>
  prefs: Ref<SidebarPrefsStore>
  favoriteItems: ComputedRef<NavMenuItem[]>
  favoriteIdSet: ComputedRef<ReadonlySet<string>>
  isFavorite: (id: string | number) => boolean
  toggleFavorite: (item: NavMenuItem) => SidebarFavoriteToggleResult
  isDomainCollapsed: (id: SidebarDomainId) => boolean
  toggleDomain: (id: SidebarDomainId) => void
  setAllDomainsCollapsed: (collapsed: boolean) => void
  reload: () => void
}

interface RawSidebarPrefsStore {
  favoritesCustomized?: unknown
  favorites?: unknown
  collapsedDomainIds?: unknown
}

const INELIGIBLE_FAVORITE_PATHS = new Set(['/index', '/index/mfindex', '/dashboard'])

function isRawStore(value: unknown): value is RawSidebarPrefsStore {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSidebarDomainId(value: unknown): value is SidebarDomainId {
  return SIDEBAR_DOMAINS.some((domain) => domain.id === value)
}

function normalizeFavoriteId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const id = value.trim()
  return id || null
}

function normalizeComparablePath(path: string | null | undefined): string {
  const trimmed = (path ?? '').trim()
  if (!trimmed) return ''
  const queryIndex = trimmed.indexOf('?')
  const hashIndex = trimmed.indexOf('#')
  let pathOnly = trimmed
  if (queryIndex !== -1) pathOnly = pathOnly.slice(0, queryIndex)
  if (hashIndex !== -1) pathOnly = pathOnly.slice(0, hashIndex)
  const lowerPath = pathOnly.toLowerCase()
  return lowerPath.length > 1 && lowerPath.endsWith('/') ? lowerPath.slice(0, -1) : lowerPath
}

export function buildSidebarPrefsStorageKey(userId: number | string | null | undefined): string {
  const normalizedUserId =
    userId !== null && userId !== undefined && String(userId).trim() !== ''
      ? String(userId).trim()
      : 'guest'
  return `${SIDEBAR_PREFS_KEY_PREFIX}:${normalizedUserId}`
}

export function createDefaultSidebarPrefsStore(): SidebarPrefsStore {
  return {
    favoritesCustomized: false,
    favorites: [],
    collapsedDomainIds: SIDEBAR_DOMAINS.map((domain) => domain.id)
  }
}

function parseFavorites(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const favorites: string[] = []
  const seen = new Set<string>()
  for (const rawId of value) {
    const id = normalizeFavoriteId(rawId)
    if (!id || seen.has(id)) continue
    seen.add(id)
    favorites.push(id)
    if (favorites.length === MAX_SIDEBAR_FAVORITES) break
  }
  return favorites
}

function parseCollapsedDomainIds(value: unknown): SidebarDomainId[] {
  if (!Array.isArray(value)) return createDefaultSidebarPrefsStore().collapsedDomainIds
  const collapsedDomainIds: SidebarDomainId[] = []
  const seen = new Set<SidebarDomainId>()
  for (const rawId of value) {
    if (!isSidebarDomainId(rawId) || seen.has(rawId)) continue
    seen.add(rawId)
    collapsedDomainIds.push(rawId)
  }
  return collapsedDomainIds
}

export function parseSidebarPrefsStore(raw: string | null): SidebarPrefsStore {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return createDefaultSidebarPrefsStore()
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return createDefaultSidebarPrefsStore()
  }
  if (!isRawStore(parsed)) return createDefaultSidebarPrefsStore()

  return {
    favoritesCustomized:
      typeof parsed.favoritesCustomized === 'boolean' ? parsed.favoritesCustomized : false,
    favorites: parseFavorites(parsed.favorites),
    collapsedDomainIds: parseCollapsedDomainIds(parsed.collapsedDomainIds)
  }
}

export function isSidebarFavoriteEligible(item: Pick<NavMenuItem, 'path'>): boolean {
  const path = normalizeComparablePath(item.path)
  return Boolean(path) && !INELIGIBLE_FAVORITE_PATHS.has(path)
}

function findMenuByPath(
  menus: readonly FlattenedNavMenuItem[],
  path: string
): FlattenedNavMenuItem | undefined {
  const normalizedPath = normalizeComparablePath(path)
  if (!normalizedPath) return undefined
  return menus.find(
    (item) =>
      normalizeComparablePath(item.path) === normalizedPath && isSidebarFavoriteEligible(item)
  )
}

function deriveDefaultFavoriteItems(
  menus: readonly FlattenedNavMenuItem[]
): FlattenedNavMenuItem[] {
  // Owner 第二批裁定：「新建流程【模板】」（/flow/newmod）是配置项，
  // 不再作为「新建流程」应用入口回退，默认常用只认 /flow/new 与 /flow/waitdeal。
  const newFlow = findMenuByPath(menus, '/flow/new')
  const waitDeal = findMenuByPath(menus, '/flow/waitdeal')
  const items: FlattenedNavMenuItem[] = []
  const seenIds = new Set<string>()

  for (const item of [newFlow, waitDeal]) {
    if (!item) continue
    const id = String(item.id).trim()
    if (!id || seenIds.has(id)) continue
    seenIds.add(id)
    items.push(item)
  }
  return items
}

function resolveFavoriteItems(
  store: SidebarPrefsStore,
  menus: readonly FlattenedNavMenuItem[]
): NavMenuItem[] {
  const sourceIds = store.favoritesCustomized
    ? store.favorites
    : deriveDefaultFavoriteItems(menus).map((item) => String(item.id).trim())
  const menusById = new Map<string, FlattenedNavMenuItem>()

  for (const item of menus) {
    const id = String(item.id).trim()
    if (!id || !isSidebarFavoriteEligible(item) || menusById.has(id)) continue
    // 停用菜单（Owner 裁定的技术中心/菜系添加等）在任意层级都不进入「我的常用」：本地残留收藏一并拦截
    if (isSidebarHiddenMenu(item)) continue
    menusById.set(id, item)
  }

  const favoriteItems: NavMenuItem[] = []
  const seenIds = new Set<string>()
  for (const id of sourceIds) {
    if (seenIds.has(id)) continue
    const item = menusById.get(id)
    if (!item) continue
    seenIds.add(id)
    favoriteItems.push(item)
    if (favoriteItems.length === MAX_SIDEBAR_FAVORITES) break
  }
  // 常用条目名统一走侧栏展示改名（Owner 第二批裁定：筛选框与条目名按新名字显示与匹配）
  return applySidebarFavoriteDisplayNames(favoriteItems)
}

export function useSidebarPrefs(options: UseSidebarPrefsOptions): UseSidebarPrefsReturn {
  function resolveBacking(): SwStorageLike | null {
    try {
      return options.getBacking ? options.getBacking() : getActiveLocalBacking()
    } catch {
      return null
    }
  }

  function readFromBacking(key: string): SidebarPrefsStore {
    try {
      const backing = resolveBacking()
      if (!backing) return createDefaultSidebarPrefsStore()
      return parseSidebarPrefsStore(backing.getItem(key))
    } catch {
      return createDefaultSidebarPrefsStore()
    }
  }

  function writeToBacking(key: string, store: SidebarPrefsStore): void {
    try {
      const backing = resolveBacking()
      if (!backing) return
      backing.setItem(key, JSON.stringify(store))
    } catch {
      // 受限沙箱或存储空间不足时静默降级，不阻塞侧栏交互
    }
  }

  const storageKey = computed(() => buildSidebarPrefsStorageKey(options.getUserId()))
  const prefs = ref<SidebarPrefsStore>(readFromBacking(storageKey.value))
  const favoriteItems = computed<NavMenuItem[]>(() =>
    resolveFavoriteItems(prefs.value, options.getFlattenedMenus())
  )
  const favoriteIdSet = computed<ReadonlySet<string>>(
    () => new Set(favoriteItems.value.map((item) => String(item.id).trim()))
  )

  function persist(store: SidebarPrefsStore): void {
    prefs.value = store
    writeToBacking(storageKey.value, store)
  }

  function reload(): void {
    prefs.value = readFromBacking(storageKey.value)
  }

  function isFavorite(id: string | number): boolean {
    const normalizedId = String(id).trim()
    return Boolean(normalizedId) && favoriteIdSet.value.has(normalizedId)
  }

  function toggleFavorite(item: NavMenuItem): SidebarFavoriteToggleResult {
    if (
      (item.children && item.children.length > 0) ||
      !isSidebarFavoriteEligible(item) ||
      // 停用菜单不可新增收藏：避免收藏后因隐藏名单被静默过滤产生「收藏了却不显示」的困惑
      isSidebarHiddenMenu(item)
    ) {
      return 'ineligible'
    }

    const id = String(item.id).trim()
    if (!id) return 'ineligible'
    const itemPath = normalizeComparablePath(item.path)
    const authorized = options
      .getFlattenedMenus()
      .some(
        (menu) => String(menu.id).trim() === id && normalizeComparablePath(menu.path) === itemPath
      )
    if (!authorized) return 'ineligible'

    const currentItems = favoriteItems.value
    const exists = currentItems.some((favorite) => String(favorite.id).trim() === id)
    if (!exists && currentItems.length >= MAX_SIDEBAR_FAVORITES) return 'limit'

    const nextFavorites = exists
      ? currentItems
          .map((favorite) => String(favorite.id).trim())
          .filter((favoriteId) => favoriteId !== id)
      : [...currentItems.map((favorite) => String(favorite.id).trim()), id]

    persist({
      favoritesCustomized: true,
      favorites: nextFavorites,
      collapsedDomainIds: [...prefs.value.collapsedDomainIds]
    })
    return exists ? 'removed' : 'added'
  }

  function isDomainCollapsed(id: SidebarDomainId): boolean {
    return prefs.value.collapsedDomainIds.includes(id)
  }

  function toggleDomain(id: SidebarDomainId): void {
    if (!isSidebarDomainId(id)) return
    const current = prefs.value
    const collapsedDomainIds = current.collapsedDomainIds.includes(id)
      ? current.collapsedDomainIds.filter((domainId) => domainId !== id)
      : [...current.collapsedDomainIds, id]
    persist({
      favoritesCustomized: current.favoritesCustomized,
      favorites: [...current.favorites],
      collapsedDomainIds
    })
  }

  function setAllDomainsCollapsed(collapsed: boolean): void {
    const current = prefs.value
    persist({
      favoritesCustomized: current.favoritesCustomized,
      favorites: [...current.favorites],
      collapsedDomainIds: collapsed ? SIDEBAR_DOMAINS.map((domain) => domain.id) : []
    })
  }

  watch(storageKey, reload, { flush: 'sync' })

  return {
    storageKey,
    prefs,
    favoriteItems,
    favoriteIdSet,
    isFavorite,
    toggleFavorite,
    isDomainCollapsed,
    toggleDomain,
    setAllDomainsCollapsed,
    reload
  }
}
