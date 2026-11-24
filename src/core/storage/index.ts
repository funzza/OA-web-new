/**
 * 本地存储同域兼容层
 * 依据：docs/decisions.md (D8, D15) 及 docs/legacy-issues.md (LI-008, LI-009, LI-010, LI-026)
 * 对齐旧前端：D:\hf-project\oa\frontend\src\common\js\utils\storage.js
 */

export const LEGACY_PREFIX_BASE = '_SW_'

/** 默认有效期：365 天（毫秒） */
export const DEFAULT_EXPIRES_MS = 1000 * 3600 * 24 * 365

/** 存储信封结构（对齐旧前端 storage.js:86-90） */
export interface SwStoredRecord<T = unknown> {
  value: T
  /** 有效期时长（毫秒，非到期时间戳） */
  expires: number
  /** 写入时间戳（毫秒） */
  time: number
}

/** 抽象存储后端接口，方便注入内存实现进行独立单测 */
export interface SwStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  key(index: number): string | null
  readonly length: number
}

export interface SwLocalStorage {
  /** 当前使用的键名前缀，例如 _SW_PRODUCTION_ */
  readonly prefix: string
  /** 写入数据（带信封包装） */
  set<T>(key: string, value: T, expiresMs?: number, now?: number): void
  /** 读取数据（过期或不存在返回 null） */
  get<T = unknown>(key: string, now?: number): T | null
  /** 检查指定逻辑键是否存在且未过期 */
  has(key: string, now?: number): boolean
  /** 删除指定逻辑键 */
  remove(key: string): void
  /** 获取当前前缀下的所有逻辑键名（不含前缀） */
  keys(): string[]
  /** 仅清除本前缀键，支持保留指定键（例如 rememberStatus, loginCode） */
  clearOwnPrefix(preserveKeys?: string[]): void
  /** 读取原始存储字符串（不做信封解析与过期判断，供测试比对） */
  raw(key: string): string | null
}

/** 根据环境名生成键名前缀（例如 'production' -> '_SW_PRODUCTION_'） */
export function buildStorePrefix(envName: string): string {
  const normalized = (envName || 'production').trim().toUpperCase()
  return `${LEGACY_PREFIX_BASE}${normalized}_`
}

/** 内存版 Storage 实现，用于 node / vitest 单测环境 */
export function createMemoryStorage(initial: Record<string, string> = {}): SwStorageLike {
  const map = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value))
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    get length() {
      return map.size
    }
  }
}

/** 获取全局可用的 localStorage，不存在时平滑回退至内存存储 */
function getDefaultBackingStorage(): SwStorageLike {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage
  }
  return createMemoryStorage()
}

/**
 * 默认底层存储解析器（T-0082）：
 * 由 platform/storage.ts 注入动态代理（getActiveLocalBacking），未注入时回退安全探测的 window.localStorage。
 * 读写方法体内每次实时调用解析器，严禁在工厂顶层闭包锁死静态 backing（防原生镜像热切换失效）。
 * 本文件必须保持纯叶子模块：零向上导入 platform，仅暴露注入函数由 platform 下行调用。
 */
type BackingResolver = () => SwStorageLike
let defaultBackingResolver: BackingResolver = getDefaultBackingStorage

export function setDefaultBackingResolver(resolver: BackingResolver): void {
  defaultBackingResolver = resolver
}

function resolveActiveBacking(fixedBacking?: SwStorageLike): SwStorageLike {
  return fixedBacking ?? defaultBackingResolver()
}

/**
 * 工厂函数：创建 SwLocalStorage 实例
 * @param envName - 环境标识（如 production、development）
 * @param backing - 底层存储后端（可选；未显式传入时每次读写实时解析默认解析器）
 */
export function createSwLocalStorage(envName?: string, backing?: SwStorageLike): SwLocalStorage {
  const resolvedEnv =
    envName ||
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_STORAGE_ENV) ||
    'production'
  const prefix = buildStorePrefix(resolvedEnv)

  return {
    prefix,
    set<T>(
      key: string,
      value: T,
      expiresMs: number = DEFAULT_EXPIRES_MS,
      now: number = Date.now()
    ) {
      if (!key) return
      const record: SwStoredRecord<T> = {
        value,
        expires: expiresMs,
        time: now
      }
      try {
        resolveActiveBacking(backing).setItem(prefix + key, JSON.stringify(record))
      } catch {
        // 存储空间满等异常时静默容错
      }
    },
    get<T = unknown>(key: string, now: number = Date.now()): T | null {
      if (!key) return null
      const rawText = resolveActiveBacking(backing).getItem(prefix + key)
      if (rawText == null) return null

      let record: SwStoredRecord<T> | null = null
      try {
        record = JSON.parse(rawText) as SwStoredRecord<T> | null
      } catch {
        // 损坏 JSON 安全返回 null，避免异常导致页面白屏（LI-008）
        return null
      }

      if (record && typeof record === 'object' && 'time' in record && 'expires' in record) {
        if (now - record.time < record.expires) {
          return record.value
        }
      }
      return null
    },
    has(key: string, now: number = Date.now()): boolean {
      return this.get(key, now) !== null
    },
    remove(key: string) {
      if (!key) return
      resolveActiveBacking(backing).removeItem(prefix + key)
    },
    keys(): string[] {
      const store = resolveActiveBacking(backing)
      const result: string[] = []
      for (let i = 0; i < store.length; i++) {
        const fullKey = store.key(i)
        if (fullKey && fullKey.startsWith(prefix)) {
          result.push(fullKey.slice(prefix.length))
        }
      }
      return result
    },
    clearOwnPrefix(preserveKeys: string[] = []) {
      const store = resolveActiveBacking(backing)
      const preserveFullKeys = new Set(preserveKeys.map((k) => prefix + k))
      const toRemove: string[] = []

      for (let i = 0; i < store.length; i++) {
        const fullKey = store.key(i)
        if (fullKey && fullKey.startsWith(prefix) && !preserveFullKeys.has(fullKey)) {
          toRemove.push(fullKey)
        }
      }
      toRemove.forEach((k) => store.removeItem(k))
    },
    raw(key: string): string | null {
      return resolveActiveBacking(backing).getItem(prefix + key)
    }
  }
}

/** 默认导出的全局单例，默认使用 VITE_STORAGE_ENV 或 production 对应前缀 */
export const swStorage = createSwLocalStorage()
