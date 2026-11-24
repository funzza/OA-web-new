/**
 * 平台存储适配器：同步快路径直通 + 原生安全存储异步预热桥（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.3
 * 防过度设计铁律：swStorage.get() 被 auth/setting store 与 HTTP 请求拦截器同步调用，
 * 绝对禁止改为异步 Promise；本层以「内存镜像同步快路径 + Web localStorage 直通 +
 * 挂载前 hydrate 一次性预热 + 异步串行写穿透」实现跨端兼容，零破坏 _SW_<ENV>_ 信封协议（D8/D15/LI-009）
 */

import {
  buildStorePrefix,
  createMemoryStorage,
  setDefaultBackingResolver,
  type SwStorageLike
} from '../storage'
import { getPlatformAdapters } from './index'

export interface NativeAsyncKVAdapter {
  loadPrefixEntries: (prefix: string) => Promise<Record<string, string>>
  setItem: (fullKey: string, rawValue: string) => Promise<void>
  removeItem: (fullKey: string) => Promise<void>
}

export interface ExternalStorageChange {
  key: string | null
  newValue: string | null
}

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface PlatformStorageAdapter {
  localBacking: SwStorageLike
  sessionBacking: SessionStorageLike & { clearTracked: () => void }
  nativeAsync?: NativeAsyncKVAdapter
  subscribeExternalChange: (listener: (change: ExternalStorageChange) => void) => () => void
}

/** 非空字符串守卫：vite/client 对自定义 VITE_* 键返回宽类型，此处显式收窄，严禁 as 强转 */
function toNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

let nativeMirrorStore: SwStorageLike | null = null
let writeQueue: Promise<void> = Promise.resolve()

/** 异步串行写穿透队列：保证原生层写入顺序与内存镜像一致，失败静默降级 */
function enqueuePersistTask(task: () => Promise<void>): void {
  writeQueue = writeQueue.then(task).catch(() => {
    // 原生层异步落盘失败静默降级，不阻塞 UI 主线程
  })
}

function getSafeWebLocalStorage(): SwStorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage
  } catch {
    // 受限沙箱（如隐私模式禁写）回退内存
  }
  return createMemoryStorage()
}

export function createSafeSessionBacking(): SessionStorageLike & { clearTracked: () => void } {
  const fallback = new Map<string, string>()
  const trackedKeys = new Set<string>()
  return {
    getItem(key: string): string | null {
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          return window.sessionStorage.getItem(key)
        }
      } catch {
        // 受限沙箱回退内存
      }
      return fallback.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      trackedKeys.add(key)
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(key, value)
          return
        }
      } catch {
        // 受限沙箱回退内存
      }
      fallback.set(key, value)
    },
    removeItem(key: string): void {
      trackedKeys.delete(key)
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(key)
        }
      } catch {
        // 受限沙箱同步回退内存
      }
      fallback.delete(key)
    },
    clearTracked(): void {
      for (const key of Array.from(trackedKeys)) {
        this.removeItem(key)
      }
    }
  }
}

export function createWebPlatformStorageAdapter(): PlatformStorageAdapter {
  return {
    localBacking: getSafeWebLocalStorage(),
    sessionBacking: createSafeSessionBacking(),
    subscribeExternalChange(listener: (change: ExternalStorageChange) => void): () => void {
      if (typeof window === 'undefined') return () => {}
      const handler = (event: StorageEvent): void => {
        listener({ key: event.key, newValue: event.newValue })
      }
      window.addEventListener('storage', handler)
      return () => {
        window.removeEventListener('storage', handler)
      }
    }
  }
}

/**
 * App 启动挂载前（src/main.ts）一次性预热钩子：Web 无 nativeAsync 时零副作用微任务返回；
 * 原生壳下批量载入 `_SW_<ENV>_` 前缀键值至同步内存镜像，后续写入经串行队列穿透落盘
 */
export async function hydrateFromNativeSecureStorage(envName?: string): Promise<void> {
  const { storage } = getPlatformAdapters()
  if (!storage.nativeAsync) {
    nativeMirrorStore = null
    return
  }
  const resolvedEnv = envName || toNonEmptyString(import.meta.env?.VITE_STORAGE_ENV) || 'production'
  const prefix = buildStorePrefix(resolvedEnv)
  const initial = await storage.nativeAsync.loadPrefixEntries(prefix)
  const nativeAsync = storage.nativeAsync
  const memory = createMemoryStorage(initial)
  nativeMirrorStore = {
    getItem: (key: string) => memory.getItem(key),
    setItem: (key: string, value: string) => {
      memory.setItem(key, value)
      enqueuePersistTask(() => nativeAsync.setItem(key, value))
    },
    removeItem: (key: string) => {
      memory.removeItem(key)
      enqueuePersistTask(() => nativeAsync.removeItem(key))
    },
    key: (index: number) => memory.key(index),
    get length() {
      return memory.length
    }
  }
}

/** 当前生效的本地底层：原生镜像优先，否则回退适配器 Web 底层 */
export function getActiveLocalBacking(): SwStorageLike {
  return nativeMirrorStore ?? getPlatformAdapters().storage.localBacking
}

/**
 * 供 src/core/storage/index.ts 默认绑定的动态代理：
 * 方法体内才调用 getActiveLocalBacking()（惰性转发），防止导入期闭包过早捕获静态 localStorage
 */
export const dynamicLocalBacking: SwStorageLike = {
  getItem: (key: string) => getActiveLocalBacking().getItem(key),
  setItem: (key: string, value: string) => getActiveLocalBacking().setItem(key, value),
  removeItem: (key: string) => getActiveLocalBacking().removeItem(key),
  key: (index: number) => getActiveLocalBacking().key(index),
  get length() {
    return getActiveLocalBacking().length
  }
}

// 向纯叶子 core/storage 注入默认底层解析器（每次读写实时解析；本调用为下行叶子调用，无向上导入）
setDefaultBackingResolver(() => getActiveLocalBacking())

export const sessionTempStorage: SessionStorageLike & { clearTracked: () => void } = {
  getItem: (key: string) => getPlatformAdapters().storage.sessionBacking.getItem(key),
  setItem: (key: string, value: string) =>
    getPlatformAdapters().storage.sessionBacking.setItem(key, value),
  removeItem: (key: string) => getPlatformAdapters().storage.sessionBacking.removeItem(key),
  clearTracked: () => getPlatformAdapters().storage.sessionBacking.clearTracked()
}

/** 跨标签同步桥：监听其他标签页的 localStorage 变更（返回解绑函数，防 StorageEvent 泄漏） */
export function subscribeExternalStorageChange(
  listener: (change: ExternalStorageChange) => void
): () => void {
  return getPlatformAdapters().storage.subscribeExternalChange(listener)
}

export function resetPlatformStorageForTest(): void {
  nativeMirrorStore = null
  writeQueue = Promise.resolve()
  getPlatformAdapters().storage.sessionBacking.clearTracked()
}
