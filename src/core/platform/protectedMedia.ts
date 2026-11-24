/**
 * 受保护媒体 Blob 桥：Header token 拉 `/dlid/{fileId}/1` Blob + JSON 假图片拦截 + 引用计数 LRU（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.5.1
 * 后端依据：
 * - OAuth2Filter.java:78-95 未授权时返回 HTTP 200 + application/json 错误包（必须拦截，严防假图片上屏）
 * - OAuth2Filter.java:128-138 优先读取 Header token（请求拦截器自动注入，本层不拼任何查询凭据）
 * - ShiroConfig.java:107 `/** = oauth2`（/dlid 需鉴权，与免鉴权 /dlfile/** 直链不同）
 */

import {
  getCurrentScope,
  onScopeDispose,
  readonly,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { httpClient } from '@/core/http/instance'
import { onSessionCleanup, resolveApiBaseUrl } from './runtime'

export interface UseProtectedMediaOptions {
  fallbackUrl?: string
}

export interface ProtectedMediaState {
  url: Readonly<Ref<string>>
  loading: Readonly<Ref<boolean>>
  error: Readonly<Ref<boolean>>
  reload: () => Promise<void>
}

interface CacheEntry {
  objectUrl: string
  refCount: number
  lastAccessedAt: number
}

const MAX_CACHE_ENTRIES = 64
const mediaCache = new Map<string, CacheEntry>()
const inFlightRequests = new Map<string, Promise<string>>()
let accessClock = 0

function buildCacheKey(fileId: string): string {
  return `${resolveApiBaseUrl()}|${fileId}`
}

/** 超容逐出：仅回收引用计数归零的闲置项，按最久未访问优先 */
function evictIdleOverflow(): void {
  if (mediaCache.size <= MAX_CACHE_ENTRIES) return
  const idle = [...mediaCache.entries()]
    .filter(([, item]) => item.refCount <= 0)
    .sort((a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt)
  while (mediaCache.size > MAX_CACHE_ENTRIES && idle.length > 0) {
    const victim = idle.shift()
    if (!victim) break
    mediaCache.delete(victim[0])
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(victim[1].objectUrl)
    }
  }
}

function releaseCacheKey(key: string | null): void {
  if (!key) return
  const entry = mediaCache.get(key)
  if (!entry) return
  entry.refCount = Math.max(0, entry.refCount - 1)
  entry.lastAccessedAt = ++accessClock
  evictIdleOverflow()
}

async function acquireProtectedObjectUrl(fileId: string): Promise<string> {
  const key = buildCacheKey(fileId)
  const cached = mediaCache.get(key)
  if (cached) {
    cached.refCount += 1
    cached.lastAccessedAt = ++accessClock
    return cached.objectUrl
  }
  let pending = inFlightRequests.get(key)
  if (!pending) {
    pending = (async () => {
      const res = await httpClient.request<Blob>({
        method: 'GET',
        url: `/dlid/${encodeURIComponent(fileId)}/1`,
        responseType: 'blob',
        showLoading: false,
        showError: false,
        skipInterceptor: true
      })
      const contentType = String(res.headers?.['content-type'] ?? res.data?.type ?? '')
      // 防御 OAuth2Filter.java:78-95 未授权返回 HTTP 200 + application/json 假图片
      if (!res.data || res.data.size === 0 || contentType.includes('application/json')) {
        throw new Error('protected_media_invalid_blob')
      }
      const objectUrl = URL.createObjectURL(res.data)
      mediaCache.set(key, { objectUrl, refCount: 0, lastAccessedAt: ++accessClock })
      return objectUrl
    })().finally(() => {
      inFlightRequests.delete(key)
    })
    inFlightRequests.set(key, pending)
  }
  const objectUrl = await pending
  const entry = mediaCache.get(key)
  if (entry) {
    entry.refCount += 1
    entry.lastAccessedAt = ++accessClock
    evictIdleOverflow()
  }
  return objectUrl
}

/** 清空媒体缓存并释放全部 ObjectURL（登出钩子与单测复位共用） */
export function clearProtectedMediaCache(): void {
  inFlightRequests.clear()
  for (const entry of mediaCache.values()) {
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(entry.objectUrl)
    }
  }
  mediaCache.clear()
}

let cleanupHookRegistered = false

function ensureSessionCleanupRegistered(): void {
  if (cleanupHookRegistered) return
  cleanupHookRegistered = true
  onSessionCleanup(() => clearProtectedMediaCache())
}

/**
 * 受保护媒体 ObjectURL Composable：
 * 引用计数缓存 + inFlight 去重 + fileIdRef 联动重载 + 组件卸载自动释放 + 登出自动回收
 */
export function useProtectedFileObjectUrl(
  fileIdRef: MaybeRefOrGetter<string | number | null | undefined>,
  options?: UseProtectedMediaOptions
): ProtectedMediaState {
  ensureSessionCleanupRegistered()
  const fallback = options?.fallbackUrl ?? ''
  const url = ref<string>(fallback)
  const loading = ref<boolean>(false)
  const error = ref<boolean>(false)
  let retainedKey: string | null = null
  let requestSeq = 0
  let disposed = false

  async function loadCurrent(): Promise<void> {
    const rawId = toValue(fileIdRef)
    const seq = ++requestSeq
    if (rawId === '' || rawId === null || rawId === undefined) {
      releaseCacheKey(retainedKey)
      retainedKey = null
      loading.value = false
      error.value = false
      url.value = fallback
      return
    }
    const normalizedId = String(rawId)
    const nextKey = buildCacheKey(normalizedId)
    if (retainedKey === nextKey && url.value && url.value !== fallback && !error.value) return
    releaseCacheKey(retainedKey)
    retainedKey = null
    loading.value = true
    error.value = false
    try {
      const objectUrl = await acquireProtectedObjectUrl(normalizedId)
      // 已卸载或 fileId 已切换的迟到响应：释放引用并丢弃
      if (disposed || seq !== requestSeq) {
        releaseCacheKey(nextKey)
        return
      }
      retainedKey = nextKey
      url.value = objectUrl
    } catch {
      if (!disposed && seq === requestSeq) {
        error.value = true
        url.value = fallback
      }
    } finally {
      if (!disposed && seq === requestSeq) loading.value = false
    }
  }

  watch(
    () => toValue(fileIdRef),
    () => void loadCurrent(),
    { immediate: true }
  )
  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      releaseCacheKey(retainedKey)
      retainedKey = null
    })
  }
  return {
    url: readonly(url),
    loading: readonly(loading),
    error: readonly(error),
    reload: loadCurrent
  }
}
