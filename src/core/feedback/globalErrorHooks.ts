/**
 * 全局运行异常捕获钩子（T-0074）
 * 接入 Vue app.config.errorHandler 与 window error / unhandledrejection 监听，
 * 仅写入纯内存脱敏环形缓存，具备单测/SSR 安全守卫与引用计数卸载能力。
 */

import type { App } from 'vue'
import { recordDiagnosticError } from './errorBuffer'
import { stringifyUnknownError } from './sanitizer'

let windowListenerRefCount = 0
let activeWindowErrorHandler: ((event: ErrorEvent) => void) | null = null
let activeUnhandledRejectionHandler: ((event: PromiseRejectionEvent) => void) | null = null

function attachWindowListeners(): void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return
  }

  if (windowListenerRefCount === 0) {
    activeWindowErrorHandler = (event: ErrorEvent): void => {
      const msg = event.message || stringifyUnknownError(event.error) || '脚本运行时异常'
      recordDiagnosticError({
        source: 'window',
        message: msg
      })
    }

    activeUnhandledRejectionHandler = (event: PromiseRejectionEvent): void => {
      const msg = stringifyUnknownError(event.reason) || '未捕获的异步异常'
      recordDiagnosticError({
        source: 'promise',
        message: msg
      })
    }

    window.addEventListener('error', activeWindowErrorHandler)
    window.addEventListener('unhandledrejection', activeUnhandledRejectionHandler)
  }

  windowListenerRefCount += 1
}

function detachWindowListeners(): void {
  if (windowListenerRefCount <= 0) {
    return
  }

  windowListenerRefCount -= 1
  if (windowListenerRefCount === 0 && typeof window !== 'undefined') {
    if (activeWindowErrorHandler) {
      window.removeEventListener('error', activeWindowErrorHandler)
      activeWindowErrorHandler = null
    }
    if (activeUnhandledRejectionHandler) {
      window.removeEventListener('unhandledrejection', activeUnhandledRejectionHandler)
      activeUnhandledRejectionHandler = null
    }
  }
}

/**
 * 安装全局运行时异常捕获（Vue errorHandler + window error / unhandledrejection）
 * 返回幂等清理函数（window 监听按引用计数归零后才移除，防止多调用方互相误拆）。
 */
export function installGlobalErrorCapture(app?: App): () => void {
  let disposed = false
  const cleanups: Array<() => void> = []

  if (app) {
    const prevErrorHandler = app.config.errorHandler
    app.config.errorHandler = (err: unknown, instance, info: string) => {
      const errMsg = stringifyUnknownError(err) || 'Vue 运行时异常'
      const detail = info ? `[${info}] ${errMsg}` : errMsg
      recordDiagnosticError({
        source: 'vue',
        message: detail
      })
      if (typeof prevErrorHandler === 'function') {
        prevErrorHandler(err, instance, info)
      }
    }
    cleanups.push(() => {
      app.config.errorHandler = prevErrorHandler
    })
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    attachWindowListeners()
    cleanups.push(detachWindowListeners)
  }

  return () => {
    if (disposed) {
      return
    }
    disposed = true
    for (const fn of cleanups) {
      fn()
    }
  }
}
