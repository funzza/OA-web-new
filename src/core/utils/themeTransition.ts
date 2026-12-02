/**
 * 全站主题切换平滑过渡辅助函数（T-0117）
 * 浏览器支持 View Transitions API 且用户未开启 prefers-reduced-motion 时执行 240ms 淡化切换，
 * 否则安全降级为瞬切，兼容 360 极速模式与无 DOM 测试环境。
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function applyThemeWithTransition(applyFn: () => void): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) {
    applyFn()
    return
  }

  if (typeof document.startViewTransition === 'function') {
    try {
      document.startViewTransition(applyFn)
      return
    } catch {
      // 浏览器异常降级瞬切
    }
  }

  applyFn()
}
