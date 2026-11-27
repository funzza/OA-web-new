/**
 * 新建流程大厅本机个人常用持久化（收藏与最近发起）
 * 说明：
 * - 独立于 _SW_<ENV>_ 前缀，避免退出登录调用 swStorage.clearOwnPrefix() 时清空个人偏好
 * - 经由 @/core/platform/storage 的 getActiveLocalBacking 读写，严禁业务层裸调 localStorage
 * - 按 userId 与 isMod（flow / mod）隔离存储，切换账号或模式自动重载
 */

import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { getActiveLocalBacking } from '@/core/platform/storage'
import type { SwStorageLike } from '@/core/storage'

export interface PersonalCommonFlowRecent {
  id: string
  count: number
  lastUsedAt: number
}

export interface PersonalCommonFlowStore {
  favorites: string[]
  recents: PersonalCommonFlowRecent[]
}

export const PERSONAL_COMMON_FLOW_KEY_PREFIX = 'oa_web_pref:flow_common:v1'
export const MAX_PERSONAL_RECENT_FLOWS = 20

interface RawPersonalCommonFlowStore {
  favorites?: unknown
  recents?: unknown
}

interface RawPersonalCommonFlowRecent {
  id?: unknown
  count?: unknown
  lastUsedAt?: unknown
}

function isRawStore(value: unknown): value is RawPersonalCommonFlowStore {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRawRecent(value: unknown): value is RawPersonalCommonFlowRecent {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 构造按用户与流程/模板模式隔离的本机存储键 */
export function buildPersonalCommonFlowStorageKey(
  userId: number | string | null | undefined,
  isMod: boolean
): string {
  const uid =
    userId !== null && userId !== undefined && String(userId).trim() !== ''
      ? String(userId).trim()
      : 'guest'
  return `${PERSONAL_COMMON_FLOW_KEY_PREFIX}:${uid}:${isMod ? 'mod' : 'flow'}`
}

/** 创建空个人常用存储结构 */
export function createEmptyPersonalCommonFlowStore(): PersonalCommonFlowStore {
  return {
    favorites: [],
    recents: []
  }
}

/** 严格类型守卫解析并清洗本机持久化 JSON，损坏时安全降级为空结构 */
export function parsePersonalCommonFlowStore(raw: string | null): PersonalCommonFlowStore {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return createEmptyPersonalCommonFlowStore()
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return createEmptyPersonalCommonFlowStore()
  }

  if (!isRawStore(parsed)) {
    return createEmptyPersonalCommonFlowStore()
  }

  const favorites: string[] = []
  const seenFavorites = new Set<string>()
  if (Array.isArray(parsed.favorites)) {
    for (const item of parsed.favorites) {
      if (typeof item !== 'string') continue
      const id = item.trim()
      if (!id || seenFavorites.has(id)) continue
      seenFavorites.add(id)
      favorites.push(id)
    }
  }

  const recentMap = new Map<string, PersonalCommonFlowRecent>()
  if (Array.isArray(parsed.recents)) {
    for (const item of parsed.recents) {
      if (!isRawRecent(item)) continue
      if (typeof item.id !== 'string') continue
      const id = item.id.trim()
      if (!id) continue

      const count =
        typeof item.count === 'number' && Number.isFinite(item.count) ? Math.floor(item.count) : 0
      if (count < 1) continue

      if (typeof item.lastUsedAt !== 'number' || !Number.isFinite(item.lastUsedAt)) {
        continue
      }
      const lastUsedAt = item.lastUsedAt

      const existing = recentMap.get(id)
      if (
        !existing ||
        lastUsedAt > existing.lastUsedAt ||
        (lastUsedAt === existing.lastUsedAt && count > existing.count)
      ) {
        recentMap.set(id, { id, count, lastUsedAt })
      }
    }
  }

  const recents = Array.from(recentMap.values())
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    .slice(0, MAX_PERSONAL_RECENT_FLOWS)

  return {
    favorites,
    recents
  }
}

export interface UsePersonalCommonFlowsOptions {
  getUserId: () => number | string | null | undefined
  getIsMod: () => boolean
  getBacking?: () => SwStorageLike
  now?: () => number
}

export interface UsePersonalCommonFlowsReturn {
  storageKey: ComputedRef<string>
  store: Ref<PersonalCommonFlowStore>
  favoriteIdSet: ComputedRef<ReadonlySet<string>>
  hasRecentRecords: ComputedRef<boolean>
  isFavorite: (flowId: string) => boolean
  toggleFavorite: (flowId: string) => boolean
  recordLaunch: (flowId: string) => void
  clearRecents: () => void
  reload: () => void
}

export function usePersonalCommonFlows(
  options: UsePersonalCommonFlowsOptions
): UsePersonalCommonFlowsReturn {
  function resolveBacking(): SwStorageLike | null {
    try {
      return options.getBacking ? options.getBacking() : getActiveLocalBacking()
    } catch {
      return null
    }
  }

  function readFromBacking(key: string): PersonalCommonFlowStore {
    try {
      const backing = resolveBacking()
      if (!backing) return createEmptyPersonalCommonFlowStore()
      return parsePersonalCommonFlowStore(backing.getItem(key))
    } catch {
      return createEmptyPersonalCommonFlowStore()
    }
  }

  function writeToBacking(key: string, nextStore: PersonalCommonFlowStore): void {
    try {
      const backing = resolveBacking()
      if (!backing) return
      backing.setItem(key, JSON.stringify(nextStore))
    } catch {
      // 受限沙箱或存储空间不足时静默降级，不阻塞正常流程发起
    }
  }

  const storageKey = computed(() =>
    buildPersonalCommonFlowStorageKey(options.getUserId(), options.getIsMod())
  )

  const store = ref<PersonalCommonFlowStore>(readFromBacking(storageKey.value))

  const favoriteIdSet = computed<ReadonlySet<string>>(() => new Set(store.value.favorites))
  const hasRecentRecords = computed(() => store.value.recents.length > 0)

  function reload(): void {
    store.value = readFromBacking(storageKey.value)
  }

  function isFavorite(flowId: string): boolean {
    const normalizedId = flowId.trim()
    if (!normalizedId) return false
    return favoriteIdSet.value.has(normalizedId)
  }

  function toggleFavorite(flowId: string): boolean {
    const normalizedId = flowId.trim()
    if (!normalizedId) return false

    const current = store.value
    const exists = current.favorites.includes(normalizedId)
    const nextFavorites = exists
      ? current.favorites.filter((id) => id !== normalizedId)
      : [...current.favorites, normalizedId]
    const nextStore: PersonalCommonFlowStore = {
      favorites: nextFavorites,
      recents: current.recents
    }

    store.value = nextStore
    writeToBacking(storageKey.value, nextStore)
    return !exists
  }

  function recordLaunch(flowId: string): void {
    const normalizedId = flowId.trim()
    if (!normalizedId) return

    const rawNow = options.now ? options.now() : Date.now()
    const timestamp = Number.isFinite(rawNow) ? rawNow : Date.now()
    const current = store.value
    const existing = current.recents.find((item) => item.id === normalizedId)
    const nextItem: PersonalCommonFlowRecent = {
      id: normalizedId,
      count: existing ? existing.count + 1 : 1,
      lastUsedAt: timestamp
    }

    const nextRecents = [nextItem, ...current.recents.filter((item) => item.id !== normalizedId)]
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
      .slice(0, MAX_PERSONAL_RECENT_FLOWS)

    const nextStore: PersonalCommonFlowStore = {
      favorites: current.favorites,
      recents: nextRecents
    }

    store.value = nextStore
    writeToBacking(storageKey.value, nextStore)
  }

  function clearRecents(): void {
    const current = store.value
    const nextStore: PersonalCommonFlowStore = {
      favorites: current.favorites,
      recents: []
    }

    store.value = nextStore
    writeToBacking(storageKey.value, nextStore)
  }

  watch(
    storageKey,
    () => {
      reload()
    },
    { flush: 'sync' }
  )

  return {
    storageKey,
    store,
    favoriteIdSet,
    hasRecentRecords,
    isFavorite,
    toggleFavorite,
    recordLaunch,
    clearRecents,
    reload
  }
}
