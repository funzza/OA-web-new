/**
 * 考核人评分页底部操作栏定位（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` bindScoreActionBar/placeScoreActionBar/unbind
 * （基准 76d3468578c79a71bf2c14c58f364049fc76109a :1558-1600，语义零改动）：
 * 页面滚动容器为 overflow-x hidden 的主体区，fixed 随视口；left/width 取
 * 页面列 rect，spacer 撑高防遮挡。
 */
import { onBeforeUnmount, onMounted, onUpdated } from 'vue'

/** 操作栏定位依赖：页面根 / 操作栏 / 占位元素取值器 */
export interface ScoreActionBarDeps {
  getPageEl: () => HTMLElement | null
  getBar: () => HTMLElement | null
  getSpacer: () => HTMLElement | null
}

/** 操作栏定位 API（生命周期由装配层在 setup 内挂接） */
export interface ScoreActionBarApi {
  bindScoreActionBar(): void
  unbindScoreActionBar(): void
  placeScoreActionBar(): void
}

export function useScoreActionBar(deps: ScoreActionBarDeps): ScoreActionBarApi {
  let onLayout: (() => void) | null = null
  let observer: ResizeObserver | null = null

  /**
   * 将操作栏钉在评分页列上（旧 placeScoreActionBar :1586-1600）：外壳侧栏
   * 宽度随响应式状态变化而非固定 inset，硬编码偏移要么留缝要么滑入侧栏下。
   */
  function placeScoreActionBar(): void {
    const page = deps.getPageEl()
    const bar = deps.getBar()
    const spacer = deps.getSpacer()
    if (!page || !bar || typeof page.getBoundingClientRect !== 'function') return
    const rect = page.getBoundingClientRect()
    if (!(rect.width > 0)) return
    bar.style.left = rect.left + 'px'
    bar.style.width = rect.width + 'px'
    bar.style.right = 'auto'
    const height = bar.offsetHeight
    if (spacer && height > 0) spacer.style.height = height + 16 + 'px'
  }

  /** 绑定 resize + ResizeObserver（旧 bindScoreActionBar :1558-1569） */
  function bindScoreActionBar(): void {
    if (onLayout || typeof window === 'undefined') return
    onLayout = function () {
      placeScoreActionBar()
    }
    window.addEventListener('resize', onLayout)
    if (typeof window.ResizeObserver === 'function' && deps.getPageEl()) {
      observer = new window.ResizeObserver(onLayout)
      observer.observe(deps.getPageEl() as HTMLElement)
    }
  }

  /** 解绑（旧 unbindScoreActionBar :1570-1579） */
  function unbindScoreActionBar(): void {
    if (typeof window !== 'undefined' && onLayout) {
      window.removeEventListener('resize', onLayout)
    }
    onLayout = null
    if (observer) {
      observer.disconnect()
      observer = null
    }
  }

  return {
    bindScoreActionBar: bindScoreActionBar,
    unbindScoreActionBar: unbindScoreActionBar,
    placeScoreActionBar: placeScoreActionBar
  }
}

/** 旧 mounted/beforeDestroy/updated 生命周期等价挂接（:950-959） */
export function attachScoreActionBarLifecycle(api: ScoreActionBarApi): void {
  onMounted(function () {
    api.bindScoreActionBar()
    api.placeScoreActionBar()
  })
  onBeforeUnmount(function () {
    api.unbindScoreActionBar()
  })
  onUpdated(function () {
    api.placeScoreActionBar()
  })
}
