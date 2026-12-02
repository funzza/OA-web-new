/**
 * 顶栏 2px 路由加载进度条状态控制器与路由异常兜底接线（D29 #12）
 * - 路由切换超过 80ms（如首次拉取懒加载分包）时才展示，避免命中缓存的瞬时切换闪烁；
 * - afterEach / onError 即刻收尾隐藏，并在分包加载失败等场景给出友好轻提示，杜绝点击无响应。
 */

import { readonly, ref, type Ref } from 'vue'
import type { Router } from 'vue-router'
import { ElMessage } from 'element-plus'

export const ROUTE_PROGRESS_DELAY_MS = 80
export const ROUTE_PROGRESS_TRICKLE_MS = 160
export const ROUTE_PROGRESS_HIDE_MS = 220

const CHUNK_LOAD_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading(?: CSS)? chunk [\w-]+ failed|ChunkLoadError/i

export interface RouteProgressController {
  visible: Readonly<Ref<boolean>>
  percent: Readonly<Ref<number>>
  start: () => void
  finish: () => void
  reset: () => void
}

export function createRouteProgressController(): RouteProgressController {
  const visible = ref<boolean>(false)
  const percent = ref<number>(0)

  let navigating = false
  let delayTimer: ReturnType<typeof setTimeout> | null = null
  let trickleTimer: ReturnType<typeof setInterval> | null = null
  let hideTimer: ReturnType<typeof setTimeout> | null = null

  function clearDelayTimer(): void {
    if (delayTimer !== null) {
      clearTimeout(delayTimer)
      delayTimer = null
    }
  }

  function clearTrickleTimer(): void {
    if (trickleTimer !== null) {
      clearInterval(trickleTimer)
      trickleTimer = null
    }
  }

  function clearHideTimer(): void {
    if (hideTimer !== null) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
  }

  function startTrickle(): void {
    clearTrickleTimer()
    trickleTimer = setInterval(() => {
      if (!navigating) {
        clearTrickleTimer()
        return
      }
      const next = percent.value + (90 - percent.value) * 0.22
      percent.value = Math.min(88, Math.round(next * 10) / 10)
    }, ROUTE_PROGRESS_TRICKLE_MS)
  }

  function start(): void {
    clearHideTimer()
    if (navigating) {
      return
    }
    navigating = true
    if (visible.value) {
      percent.value = Math.max(percent.value, 24)
      startTrickle()
      return
    }
    clearDelayTimer()
    delayTimer = setTimeout(() => {
      delayTimer = null
      if (!navigating) return
      visible.value = true
      percent.value = 28
      startTrickle()
    }, ROUTE_PROGRESS_DELAY_MS)
  }

  function finish(): void {
    navigating = false
    clearDelayTimer()
    clearTrickleTimer()
    if (!visible.value) {
      percent.value = 0
      return
    }
    percent.value = 100
    clearHideTimer()
    hideTimer = setTimeout(() => {
      hideTimer = null
      visible.value = false
      percent.value = 0
    }, ROUTE_PROGRESS_HIDE_MS)
  }

  function reset(): void {
    navigating = false
    clearDelayTimer()
    clearTrickleTimer()
    clearHideTimer()
    visible.value = false
    percent.value = 0
  }

  return {
    visible: readonly(visible),
    percent: readonly(percent),
    start,
    finish,
    reset
  }
}

export const routeProgress = createRouteProgressController()

export function useRouteProgress(): Pick<RouteProgressController, 'visible' | 'percent'> {
  return {
    visible: routeProgress.visible,
    percent: routeProgress.percent
  }
}

/** 识别 Vite / 浏览器动态分包（lazy chunk）加载失败异常 */
export function isRouteChunkLoadError(error: unknown): boolean {
  if (!error) return false
  if (error instanceof Error) {
    return CHUNK_LOAD_ERROR_PATTERN.test(`${error.name} ${error.message}`)
  }
  if (typeof error === 'string') {
    return CHUNK_LOAD_ERROR_PATTERN.test(error)
  }
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    return typeof msg === 'string' && CHUNK_LOAD_ERROR_PATTERN.test(msg)
  }
  return false
}

/** 为指定 Vue Router 实例挂载顶栏进度条钩子与懒加载分包异常友好提示，返回解绑函数 */
export function attachRouterProgressHooks(
  targetRouter: Router,
  controller: RouteProgressController = routeProgress
): () => void {
  const removeBefore = targetRouter.beforeEach(() => {
    controller.start()
  })
  const removeAfter = targetRouter.afterEach(() => {
    controller.finish()
  })
  const removeError = targetRouter.onError((error: unknown) => {
    controller.finish()
    const tip = isRouteChunkLoadError(error)
      ? '页面资源加载失败，请检查网络或刷新页面重试'
      : '页面切换异常，请稍后重试'
    ElMessage.warning(tip)
  })

  return () => {
    removeBefore()
    removeAfter()
    removeError()
  }
}
