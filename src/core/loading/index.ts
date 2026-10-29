/**
 * 全局请求防抖 Loading 控制器
 * 依据：docs/decisions.md (D15)
 * 特性：150ms 防抖，短请求（<150ms）不闪烁遮罩；活动请求计数与并发支持；异常安全保障
 */

import { ElLoading } from 'element-plus'

export interface LoadingHandlerInstance {
  close: () => void
}

export type LoadingServiceFn = (options?: {
  lock?: boolean
  text?: string
  background?: string
}) => LoadingHandlerInstance

let activeRequestCount = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let currentLoadingInstance: LoadingHandlerInstance | null = null
let customLoadingService: LoadingServiceFn | null = null

/** 允许在单测或特殊环境中注入自定义 Loading 服务实现 */
export function setLoadingService(service: LoadingServiceFn | null): void {
  customLoadingService = service
}

function showLoadingMask(): void {
  if (currentLoadingInstance) return
  if (customLoadingService) {
    currentLoadingInstance = customLoadingService({
      lock: true,
      text: '加载中...'
    })
    return
  }
  if (typeof window !== 'undefined' && ElLoading && typeof ElLoading.service === 'function') {
    currentLoadingInstance = ElLoading.service({
      lock: true,
      text: '加载中...'
    })
  }
}

function hideLoadingMask(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (currentLoadingInstance) {
    currentLoadingInstance.close()
    currentLoadingInstance = null
  }
}

/** 发起需要显示 Loading 的请求时调用（计数 +1，并触发 150ms 防抖定时器） */
export function startLoading(): void {
  activeRequestCount++
  if (activeRequestCount === 1) {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      if (activeRequestCount > 0) {
        showLoadingMask()
      }
    }, 150)
  }
}

/** 请求结束（无论成功或异常）时调用（计数 -1，归零时关闭遮罩） */
export function stopLoading(): void {
  if (activeRequestCount > 0) {
    activeRequestCount--
  }
  if (activeRequestCount === 0) {
    hideLoadingMask()
  }
}

/** 强制重置计数器与清除遮罩（用于路由切换、登出或未捕获严重异常恢复） */
export function resetLoading(): void {
  activeRequestCount = 0
  hideLoadingMask()
}

/** 获取当前处于活动的请求计数 */
export function getActiveLoadingCount(): number {
  return activeRequestCount
}

/** 获取当前是否已显示或处于遮罩激活状态 */
export function isMaskVisible(): boolean {
  return currentLoadingInstance !== null
}
