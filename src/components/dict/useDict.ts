/**
 * 数据字典 composable
 * 支持按 entId + source ('sm' | 'custom') + keyCode 分桶内存缓存与并发去重（SEC-032 防跨企业串数据）
 */
import { ref, watch, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import {
  getSmDictValByKeyCodeApi,
  getCustomDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'

const dictCache = new Map<string, DictValueItem[]>()
const pendingPromises = new Map<string, Promise<DictValueItem[]>>()
let cacheEpoch = 0

export type DictSource = 'sm' | 'custom'

/** 解析当前登录企业维度键（未挂载 Pinia 或尚未登录时降级 default，兼容离线单测） */
function resolveCurrentEntScope(): string {
  try {
    const authStore = useAuthStore()
    const entId = authStore.userInfo?.entId
    if (entId !== undefined && entId !== null && entId !== '') {
      return String(entId)
    }
  } catch {
    // 无活跃 Pinia 实例时安全降级
  }
  return 'default'
}

/**
 * 清除内存字典缓存（登出、切岗、跨标签清理与单测复位统一入口）
 */
export function clearDictCache(): void {
  cacheEpoch += 1
  dictCache.clear()
  pendingPromises.clear()
}

/**
 * 核心请求与缓存去重函数
 */
export async function fetchDictItems(
  source: DictSource,
  keyCode: string,
  force = false
): Promise<DictValueItem[]> {
  const entScope = resolveCurrentEntScope()
  const cacheKey = `${entScope}:${source}:${keyCode}`

  if (!force && dictCache.has(cacheKey)) {
    return dictCache.get(cacheKey)!
  }

  if (pendingPromises.has(cacheKey)) {
    return pendingPromises.get(cacheKey)!
  }

  const requestEpoch = cacheEpoch
  const requestPromise = (
    source === 'custom' ? getCustomDictValByKeyCodeApi(keyCode) : getSmDictValByKeyCodeApi(keyCode)
  )
    .then((res) => {
      const items = Array.isArray(res) ? res : []
      if (requestEpoch === cacheEpoch) {
        dictCache.set(cacheKey, items)
        pendingPromises.delete(cacheKey)
      }
      return items
    })
    .catch((err) => {
      if (requestEpoch === cacheEpoch) {
        pendingPromises.delete(cacheKey)
      }
      throw err
    })

  pendingPromises.set(cacheKey, requestPromise)
  return requestPromise
}

export interface UseDictReturn {
  items: Ref<DictValueItem[]>
  loading: Ref<boolean>
  error: Ref<Error | null>
  refresh: () => Promise<DictValueItem[]>
}

/**
 * 响应式字典查询 hook
 */
export function useDict(
  source: DictSource = 'sm',
  keyCode: MaybeRefOrGetter<string>
): UseDictReturn {
  const items = ref<DictValueItem[]>([])
  const loading = ref(false)
  const error = ref<Error | null>(null)

  async function loadData(force = false) {
    const code = toValue(keyCode)
    if (!code) {
      items.value = []
      loading.value = false
      return []
    }

    loading.value = true
    error.value = null
    try {
      const result = await fetchDictItems(source, code, force)
      items.value = result
      return result
    } catch (err) {
      error.value = err instanceof Error ? err : new Error(String(err))
      items.value = []
      return []
    } finally {
      loading.value = false
    }
  }

  watch(
    () => toValue(keyCode),
    () => {
      loadData(false)
    },
    { immediate: true }
  )

  return {
    items,
    loading,
    error,
    refresh: () => loadData(true)
  }
}
