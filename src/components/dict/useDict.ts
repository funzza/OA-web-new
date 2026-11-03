/**
 * 数据字典 composable
 * 支持按 source ('sm' | 'custom') + keyCode 内存缓存与并发去重
 */
import { ref, watch, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import {
  getSmDictValByKeyCodeApi,
  getCustomDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'

const dictCache = new Map<string, DictValueItem[]>()
const pendingPromises = new Map<string, Promise<DictValueItem[]>>()

export type DictSource = 'sm' | 'custom'

/**
 * 清除内存字典缓存（供单测与热刷新使用）
 */
export function clearDictCache(): void {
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
  const cacheKey = `${source}:${keyCode}`

  if (!force && dictCache.has(cacheKey)) {
    return dictCache.get(cacheKey)!
  }

  if (pendingPromises.has(cacheKey)) {
    return pendingPromises.get(cacheKey)!
  }

  const requestPromise = (
    source === 'custom' ? getCustomDictValByKeyCodeApi(keyCode) : getSmDictValByKeyCodeApi(keyCode)
  )
    .then((res) => {
      const items = Array.isArray(res) ? res : []
      dictCache.set(cacheKey, items)
      pendingPromises.delete(cacheKey)
      return items
    })
    .catch((err) => {
      pendingPromises.delete(cacheKey)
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
