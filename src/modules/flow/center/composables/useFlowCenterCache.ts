/**
 * 流程中心查询条件与分页数据本地缓存封装
 * 对照旧前端：
 * - src/common/js/business/flowUtil.js:1-38
 * - src/views/flow/Index.vue:278-284, 331-349, 491-504
 */

import { swStorage, type SwLocalStorage } from '@/core/storage'
import type { FlowCenterQueryParams } from '@/api/flow/center'
import type { FlowTaskPageResult } from '@/api/flow/task'

/**
 * 流程中心缓存组合式函数
 * @param customStorage - 支持单测注入独立内存 Storage 实例
 */
export function useFlowCenterCache(customStorage?: SwLocalStorage) {
  const store = customStorage ?? swStorage

  function getQueryKey(moduleType: string | number = 'default'): string {
    return `flowSearchParams_${moduleType}`
  }

  function getDataKey(moduleType: string | number = 'default'): string {
    return `flowPageData_${moduleType}`
  }

  /** 更新单个查询参数项 */
  function updateFlowPageQueryCache<K extends keyof FlowCenterQueryParams>(
    key: K,
    val: FlowCenterQueryParams[K],
    moduleType: string | number = 'default'
  ): void {
    const storeKey = getQueryKey(moduleType)
    const existing = store.get<Partial<FlowCenterQueryParams>>(storeKey) || {}
    existing[key] = val
    store.set(storeKey, existing)
  }

  /** 获取流程列表查询缓存参数 */
  function getFlowPageQueryCache(
    moduleType: string | number = 'default'
  ): Partial<FlowCenterQueryParams> {
    const storeKey = getQueryKey(moduleType)
    return (store.get<FlowCenterQueryParams>(storeKey) || {}) as Partial<FlowCenterQueryParams>
  }

  /** 整体持久化查询参数集 */
  function saveFlowPageQueryParams(
    params: FlowCenterQueryParams,
    moduleType: string | number = 'default'
  ): void {
    const storeKey = getQueryKey(moduleType)
    store.set(storeKey, { ...params })
  }

  /** 更新流程列表分页数据缓存 */
  function updateFlowPageDataCache(
    data: FlowTaskPageResult,
    moduleType: string | number = 'default'
  ): void {
    const storeKey = getDataKey(moduleType)
    store.set(storeKey, data)
  }

  /** 获取流程列表分页数据缓存 */
  function getFlowPageDataCache(moduleType: string | number = 'default'): FlowTaskPageResult {
    const storeKey = getDataKey(moduleType)
    return (
      store.get<FlowTaskPageResult>(storeKey) || {
        list: [],
        total: 0,
        pageNum: 1,
        pageSize: 10,
        pages: 1
      }
    )
  }

  return {
    updateFlowPageQueryCache,
    getFlowPageQueryCache,
    saveFlowPageQueryParams,
    updateFlowPageDataCache,
    getFlowPageDataCache
  }
}
