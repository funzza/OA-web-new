/**
 * 通用滑动指示条 Composable
 * 依据：opus-design-system-spec.md §4.4
 * 职责：测量容器内当前激活项的 offsetLeft / offsetWidth，输出用于平滑滑动的 transform 与 width；
 *       首次定位不启用过渡动画（测量完成后置 isReady = true，容器绑定 ind-ready 类），
 *       并借助 ResizeObserver 在侧栏折展或视口缩放时自动重新校准。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'

export type SlidingIndicatorStyle = {
  transform: string
  width: string
  opacity: string
}

export interface UseSlidingIndicatorOptions {
  /** 用于在容器内查找当前激活项的 CSS 选择器，默认匹配 aria-selected / .is-active / .on */
  activeSelector?: string
}

export interface UseSlidingIndicatorReturn {
  /** 绑定至滑动指示条元素的内联样式 */
  indicatorStyle: Ref<SlidingIndicatorStyle>
  /** 首次定位是否已完成；容器绑定 :class="{ 'ind-ready': isReady }" 后开启滑动过渡 */
  isReady: Ref<boolean>
  /** 手动触发一次重新测量 */
  update: () => void
}

const DEFAULT_ACTIVE_SELECTOR = '[aria-selected="true"], .is-active, .on'

export function useSlidingIndicator(
  containerRef: Ref<HTMLElement | null>,
  activeKey: MaybeRefOrGetter<string | number | null | undefined>,
  options: UseSlidingIndicatorOptions = {}
): UseSlidingIndicatorReturn {
  const activeSelector = options.activeSelector || DEFAULT_ACTIVE_SELECTOR

  const indicatorStyle = ref<SlidingIndicatorStyle>({
    transform: 'translateX(0px)',
    width: '0px',
    opacity: '0'
  })
  const isReady = ref<boolean>(false)

  let resizeObserver: ResizeObserver | null = null
  let readyRafId: number | null = null

  function scheduleReady(): void {
    if (isReady.value) return
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      if (readyRafId !== null) {
        window.cancelAnimationFrame(readyRafId)
      }
      readyRafId = window.requestAnimationFrame(() => {
        readyRafId = null
        isReady.value = true
      })
    } else {
      isReady.value = true
    }
  }

  function update(): void {
    const container = containerRef.value
    if (!container) {
      indicatorStyle.value = {
        transform: 'translateX(0px)',
        width: '0px',
        opacity: '0'
      }
      return
    }

    const activeEl = container.querySelector<HTMLElement>(activeSelector)
    if (!activeEl) {
      indicatorStyle.value = {
        transform: 'translateX(0px)',
        width: '0px',
        opacity: '0'
      }
      return
    }

    const left = activeEl.offsetLeft
    const width = activeEl.offsetWidth

    indicatorStyle.value = {
      transform: `translateX(${left}px)`,
      width: `${width}px`,
      opacity: width > 0 ? '1' : '0'
    }

    scheduleReady()
  }

  function attachObserver(el: HTMLElement | null): void {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
    if (!el || typeof ResizeObserver === 'undefined') return
    resizeObserver = new ResizeObserver(() => {
      update()
    })
    resizeObserver.observe(el)
  }

  watch(
    () => containerRef.value,
    (el) => {
      attachObserver(el)
      void nextTick(update)
    },
    { flush: 'post' }
  )

  watch(
    () => toValue(activeKey),
    () => {
      void nextTick(update)
    },
    { flush: 'post' }
  )

  onMounted(() => {
    attachObserver(containerRef.value)
    void nextTick(update)
  })

  onBeforeUnmount(() => {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
    if (readyRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(readyRafId)
      readyRafId = null
    }
  })

  return {
    indicatorStyle,
    isReady,
    update
  }
}
