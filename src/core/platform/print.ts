/**
 * 平台打印适配器：PrintAdapter 优先分发 + C-Lodop 探测默认关停（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.5.2
 * 迁移承接 src/core/lodop/index.ts 全部既有导出语义（browserPrint/probeCLodop/printWithFallback 等）；
 * enableCLodopProbe 默认 false：不再向 <head> 注入 localhost:8000/18000 探测脚本，满足严格 CSP
 */

import { getPlatformAdapters } from './index'

export type PrintChannel = 'adapter' | 'clodop' | 'browser' | 'none'

export interface PrintOptions {
  beforePrint?: () => void
  afterPrint?: () => void
  preferCLodop?: boolean
  /** 是否允许向 <head> 动态注入本机端口脚本探测 C-Lodop（默认取适配器 enableCLodopProbe=false） */
  enableCLodopProbe?: boolean
  onLodop?: (lodop: unknown) => void
}

export interface PrintResult {
  channel: PrintChannel
  ok: boolean
  reason?: string
}

export interface CLodopProbeOptions {
  timeoutMs?: number
  enableScriptProbe?: boolean
}

export interface CLodopProbeResult {
  available: boolean
  port?: number
  lodop?: unknown
  error?: string
}

export interface PrintAdapter {
  /** 宿主注入的自定义适配器标记：非 false 时优先于 isMobileDevice() 分发 */
  readonly isCustomAdapter?: boolean
  enableCLodopProbe?: boolean
  canPrint?: () => boolean
  print: (options?: PrintOptions) => Promise<PrintResult> | PrintResult
}

export type PrintLifecycleListener = (printing: boolean) => void

interface CLodopWindow extends Window {
  getCLodop?: () => unknown
}

const printLifecycleListeners = new Set<PrintLifecycleListener>()
let currentPrintingState = false
let globalPrintTeardown: (() => void) | null = null

function notifyPrintLifecycle(printing: boolean): void {
  if (printing === currentPrintingState) return
  currentPrintingState = printing
  for (const listener of [...printLifecycleListeners]) {
    try {
      listener(printing)
    } catch {
      // 隔离单个订阅方异常，确保其余订阅方与打印流程不中断
    }
  }
}

function bindGlobalPrintListeners(): void {
  if (globalPrintTeardown || typeof window === 'undefined') return
  const onBeforePrint = () => notifyPrintLifecycle(true)
  const onAfterPrint = () => notifyPrintLifecycle(false)
  window.addEventListener('beforeprint', onBeforePrint)
  window.addEventListener('afterprint', onAfterPrint)

  let mql: MediaQueryList | null = null
  let onMediaChange: ((event: MediaQueryListEvent) => void) | null = null
  if (typeof window.matchMedia === 'function') {
    mql = window.matchMedia('print')
    if (mql) {
      onMediaChange = (event: MediaQueryListEvent) => {
        notifyPrintLifecycle(Boolean(event?.matches ?? mql?.matches))
      }
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onMediaChange)
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(onMediaChange)
      }
    }
  }

  globalPrintTeardown = () => {
    window.removeEventListener('beforeprint', onBeforePrint)
    window.removeEventListener('afterprint', onAfterPrint)
    if (mql && onMediaChange) {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', onMediaChange)
      } else if (typeof mql.removeListener === 'function') {
        mql.removeListener(onMediaChange)
      }
    }
  }
}

function unbindGlobalPrintListeners(): void {
  if (globalPrintTeardown) {
    globalPrintTeardown()
    globalPrintTeardown = null
  }
  currentPrintingState = false
}

/**
 * 订阅打印生命周期（true 进入打印态 / false 退出打印态）
 * 统一桥接 window beforeprint/afterprint、matchMedia('print') 及 browserPrint/printWithFallback 同步广播；
 * 具备连续同态去重，无订阅时零残留全局监听，最后一名订阅者卸载时彻底解绑。
 */
export function subscribePrintLifecycle(listener: PrintLifecycleListener): () => void {
  if (printLifecycleListeners.size === 0) {
    bindGlobalPrintListeners()
  }
  printLifecycleListeners.add(listener)
  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    printLifecycleListeners.delete(listener)
    if (printLifecycleListeners.size === 0) {
      unbindGlobalPrintListeners()
    }
  }
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
}

/**
 * 浏览器原生打印通道（window.print）
 * beforeprint / afterprint 监听对称装卸（finally 必清理），移动端拦截（D14）
 */
export function browserPrint(options?: PrintOptions): { ok: boolean; reason?: string } {
  if (typeof window === 'undefined') return { ok: false, reason: 'no_window' }
  if (isMobileDevice()) return { ok: false, reason: 'mobile_unsupported' }

  let beforeFired = false
  let afterFired = false
  const triggerBefore = () => {
    if (!beforeFired) {
      beforeFired = true
      notifyPrintLifecycle(true)
      options?.beforePrint?.()
    }
  }
  const triggerAfter = () => {
    if (!afterFired) {
      afterFired = true
      try {
        options?.afterPrint?.()
      } finally {
        notifyPrintLifecycle(false)
      }
    }
  }
  window.addEventListener('beforeprint', triggerBefore)
  window.addEventListener('afterprint', triggerAfter)
  try {
    triggerBefore()
    window.print()
    triggerAfter()
    return { ok: true }
  } catch (err: unknown) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  } finally {
    notifyPrintLifecycle(false)
    window.removeEventListener('beforeprint', triggerBefore)
    window.removeEventListener('afterprint', triggerAfter)
  }
}

export function createWebPrintAdapter(): PrintAdapter {
  return {
    isCustomAdapter: false,
    enableCLodopProbe: false,
    canPrint: () => typeof window !== 'undefined' && !isMobileDevice(),
    print: (options?: PrintOptions): PrintResult => {
      const res = browserPrint(options)
      return { channel: res.ok ? 'browser' : 'none', ok: res.ok, reason: res.reason }
    }
  }
}

function probeLocalCLodopScript(port: number, timeoutMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    if (typeof document === 'undefined' || !document.head) {
      resolve(false)
      return
    }
    const script = document.createElement('script')
    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      script.remove()
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    script.src = `http://localhost:${port}/CLodopfuncs.js?priority=1`
    script.onload = () => finish(true)
    script.onerror = () => finish(false)
    document.head.appendChild(script)
  })
}

/**
 * 探测本机 C-Lodop 打印服务：内存 getCLodop 优先；
 * 脚本端口探测仅在显式 enableScriptProbe / enableCLodopProbe 开启时执行（默认关停满足严格 CSP）
 */
export async function probeCLodop(
  timeoutOrOptions: number | CLodopProbeOptions = 1000
): Promise<CLodopProbeResult> {
  if (typeof window === 'undefined') return { available: false, error: 'no_window' }
  const timeoutMs =
    typeof timeoutOrOptions === 'number' ? timeoutOrOptions : (timeoutOrOptions.timeoutMs ?? 1000)
  const allowScriptProbe =
    typeof timeoutOrOptions === 'object' && timeoutOrOptions.enableScriptProbe !== undefined
      ? timeoutOrOptions.enableScriptProbe
      : Boolean(getPlatformAdapters().print.enableCLodopProbe)

  const clodopWin: CLodopWindow = window
  if (typeof clodopWin.getCLodop === 'function') {
    try {
      const lodop = clodopWin.getCLodop()
      if (lodop) return { available: true, lodop }
    } catch {
      // 内存实例调用异常时继续走脚本探测分支
    }
  }
  if (!allowScriptProbe) return { available: false, error: 'clodop_probe_disabled' }

  for (const port of [8000, 18000]) {
    if (await probeLocalCLodopScript(port, timeoutMs)) {
      return { available: true, port, lodop: clodopWin.getCLodop?.() }
    }
  }
  return { available: false, error: 'clodop_service_not_found' }
}

export function isPrintSupported(): boolean {
  const adapter = getPlatformAdapters().print
  if (adapter.isCustomAdapter !== false) return adapter.canPrint ? adapter.canPrint() : true
  return typeof window !== 'undefined' && !isMobileDevice()
}

/**
 * 双轨打印入口：自定义 PrintAdapter（isCustomAdapter !== false）优先于 isMobileDevice() 分发；
 * 其次可选 C-Lodop（默认不注入端口探测脚本），最终降级浏览器 window.print
 */
export async function printWithFallback(options?: PrintOptions): Promise<PrintResult> {
  const adapter = getPlatformAdapters().print
  if (adapter.isCustomAdapter !== false) {
    notifyPrintLifecycle(true)
    try {
      options?.beforePrint?.()
      try {
        return await adapter.print(options)
      } finally {
        options?.afterPrint?.()
      }
    } finally {
      notifyPrintLifecycle(false)
    }
  }
  if (options?.preferCLodop && options.onLodop) {
    const probe = await probeCLodop({
      enableScriptProbe: options.enableCLodopProbe ?? Boolean(adapter.enableCLodopProbe)
    })
    if (probe.available && probe.lodop) {
      notifyPrintLifecycle(true)
      try {
        options.onLodop(probe.lodop)
        return { channel: 'clodop', ok: true }
      } catch {
        // C-Lodop 执行异常平滑降级至浏览器打印
      } finally {
        notifyPrintLifecycle(false)
      }
    }
  }
  const canWebPrint = adapter.canPrint
    ? adapter.canPrint()
    : typeof window !== 'undefined' && !isMobileDevice()
  if (!canWebPrint) {
    return await adapter.print(options)
  }
  notifyPrintLifecycle(true)
  try {
    return await adapter.print(options)
  } finally {
    notifyPrintLifecycle(false)
  }
}

export function resetPrintStateForTest(): void {
  printLifecycleListeners.clear()
  unbindGlobalPrintListeners()
}
