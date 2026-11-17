/**
 * 轻量打印双轨封装（主通道 window.print + 可选 C-Lodop 探测）
 * 依据：docs/decisions.md (D6.5, D14) 及 docs/legacy-issues.md (LI-032)
 * 严禁迁移旧 PrintCore.js 432 行死代码
 */

export interface PrintOptions {
  beforePrint?: () => void
  afterPrint?: () => void
}

export interface CLodopProbeResult {
  available: boolean
  port?: number
  lodop?: unknown
  error?: string
}

/** 检测当前运行环境是否为移动端 */
export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
}

/**
 * 浏览器原生打印通道（window.print）
 * 支持打印前置/后置钩子与移动端拦截
 */
export function browserPrint(options?: PrintOptions): { ok: boolean; reason?: string } {
  if (typeof window === 'undefined') {
    return { ok: false, reason: 'no_window' }
  }

  // 移动端默认不展示与不触发打印（D14）
  if (isMobileDevice()) {
    return { ok: false, reason: 'mobile_unsupported' }
  }

  let beforeFired = false
  let afterFired = false

  const triggerBefore = () => {
    if (!beforeFired) {
      beforeFired = true
      options?.beforePrint?.()
    }
  }

  const triggerAfter = () => {
    if (!afterFired) {
      afterFired = true
      options?.afterPrint?.()
    }
  }

  const handleBefore = () => triggerBefore()
  const handleAfter = () => triggerAfter()

  window.addEventListener('beforeprint', handleBefore)
  window.addEventListener('afterprint', handleAfter)

  const cleanup = () => {
    window.removeEventListener('beforeprint', handleBefore)
    window.removeEventListener('afterprint', handleAfter)
  }

  try {
    triggerBefore()
    window.print()
    triggerAfter()
    return { ok: true }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  } finally {
    // 确保无论 window.print 成功与否，事件监听均必定被移除
    cleanup()
  }
}

async function probePort(port: number, timeoutMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof document === 'undefined' || !document.head) {
      resolve(false)
      return
    }

    const script = document.createElement('script')
    let resolved = false

    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true
        script.remove()
        resolve(false)
      }
    }, timeoutMs)

    script.src = `http://localhost:${port}/CLodopfuncs.js?priority=1`
    script.onload = () => {
      if (!resolved) {
        resolved = true
        clearTimeout(timer)
        script.remove()
        resolve(true)
      }
    }
    script.onerror = () => {
      if (!resolved) {
        resolved = true
        clearTimeout(timer)
        script.remove()
        resolve(false)
      }
    }

    document.head.appendChild(script)
  })
}

interface CLodopWindow extends Window {
  getCLodop?: () => unknown
}

/**
 * 探测本机是否已运行 C-Lodop 打印服务（双端口 8000 / 18000）
 */
export async function probeCLodop(timeoutMs: number = 1000): Promise<CLodopProbeResult> {
  if (typeof window === 'undefined') {
    return { available: false, error: 'no_window' }
  }

  const anyWin: CLodopWindow = window
  if (typeof anyWin.getCLodop === 'function') {
    try {
      const lodop = anyWin.getCLodop()
      if (lodop) return { available: true, lodop }
    } catch {
      // ignore
    }
  }

  // 探测双端口
  const ports = [8000, 18000]
  for (const port of ports) {
    const reachable = await probePort(port, timeoutMs)
    if (reachable) {
      let lodopInstance: unknown = undefined
      if (typeof anyWin.getCLodop === 'function') {
        try {
          lodopInstance = anyWin.getCLodop()
        } catch {
          // ignore
        }
      }
      return {
        available: true,
        port,
        lodop: lodopInstance
      }
    }
  }

  return { available: false, error: 'clodop_service_not_found' }
}

/**
 * 双轨打印入口：优先可选 C-Lodop，不可用时自动回退为 window.print()
 */
export async function printWithFallback(
  options?: PrintOptions & {
    preferCLodop?: boolean
    onLodop?: (lodop: unknown) => void
  }
): Promise<{ channel: 'clodop' | 'browser' | 'none'; ok: boolean; reason?: string }> {
  if (options?.preferCLodop) {
    const probe = await probeCLodop()
    if (probe.available && probe.lodop && options.onLodop) {
      try {
        options.onLodop(probe.lodop)
        return { channel: 'clodop', ok: true }
      } catch {
        // C-Lodop 执行异常平滑降级至浏览器打印
      }
    }
  }

  const result = browserPrint(options)
  return {
    channel: result.ok ? 'browser' : 'none',
    ok: result.ok,
    reason: result.reason
  }
}
