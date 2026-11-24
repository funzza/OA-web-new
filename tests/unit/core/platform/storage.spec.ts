/**
 * 平台存储适配器单测（T-0082）
 * 覆盖：原生安全存储异步预热与写穿透、Web 直通零副作用、会话临时存储、跨标签订阅解绑、
 * core/storage 默认底层实时解析注入（swStorage 同步签名零破坏）
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  configurePlatformAdapters,
  dynamicLocalBacking,
  getActiveLocalBacking,
  hydrateFromNativeSecureStorage,
  resetPlatformAdaptersForTest,
  sessionTempStorage,
  subscribeExternalStorageChange,
  type ExternalStorageChange,
  type NativeAsyncKVAdapter
} from '@/core/platform'
import {
  createMemoryStorage,
  createSwLocalStorage,
  DEFAULT_EXPIRES_MS,
  setDefaultBackingResolver,
  swStorage
} from '@/core/storage'

describe('平台存储适配器 (platform/storage.spec.ts)', () => {
  beforeEach(() => {
    resetPlatformAdaptersForTest()
  })

  afterEach(() => {
    // 还原默认底层解析器为平台动态代理（个别用例会临时覆盖）
    setDefaultBackingResolver(() => getActiveLocalBacking())
    vi.restoreAllMocks()
  })

  describe('hydrateFromNativeSecureStorage 原生预热桥', () => {
    it('有 nativeAsync 桩时按 _SW_<ENV>_ 前缀预热内存镜像，swStorage 立即同步可读', async () => {
      const prefix = '_SW_PRODUCTION_'
      const envelope = JSON.stringify({
        value: 'tk-1',
        expires: DEFAULT_EXPIRES_MS,
        time: Date.now()
      })
      let capturedPrefix: string | undefined
      const nativeSetItem = vi.fn<(fullKey: string, rawValue: string) => Promise<void>>(
        async () => {}
      )
      const nativeAsync: NativeAsyncKVAdapter = {
        loadPrefixEntries: async (prefixParam: string) => {
          capturedPrefix = prefixParam
          return { [`${prefix}token`]: envelope }
        },
        setItem: nativeSetItem,
        removeItem: vi.fn<(fullKey: string) => Promise<void>>(async () => {})
      }
      configurePlatformAdapters({ storage: { nativeAsync } })

      await hydrateFromNativeSecureStorage('production')

      expect(capturedPrefix).toBe(prefix)
      // 同步快路径：hydrate 完成后 swStorage.get 无需任何异步等待即可读取
      expect(swStorage.get<string>('token')).toBe('tk-1')
      expect(getActiveLocalBacking().getItem(`${prefix}token`)).not.toBeNull()
    })

    it('预热后写入经异步串行队列写穿透原生层，且信封格式保持 { value, expires, time }', async () => {
      const nativeSetItem = vi.fn<(fullKey: string, rawValue: string) => Promise<void>>(
        async () => {}
      )
      const nativeRemoveItem = vi.fn<(fullKey: string) => Promise<void>>(async () => {})
      const nativeAsync: NativeAsyncKVAdapter = {
        loadPrefixEntries: async () => ({}),
        setItem: nativeSetItem,
        removeItem: nativeRemoveItem
      }
      configurePlatformAdapters({ storage: { nativeAsync } })
      await hydrateFromNativeSecureStorage('production')

      swStorage.set('writeThrough', 'v2')
      await flushPromises()

      expect(nativeSetItem).toHaveBeenCalledTimes(1)
      const rawWritten = nativeSetItem.mock.calls[0]?.[1] ?? ''
      expect(JSON.parse(rawWritten)).toEqual({
        value: 'v2',
        expires: DEFAULT_EXPIRES_MS,
        time: expect.any(Number)
      })

      swStorage.remove('writeThrough')
      await flushPromises()
      expect(nativeRemoveItem).toHaveBeenCalledWith('_SW_PRODUCTION_writeThrough')
    })

    it('Web 无 nativeAsync 时零副作用直通 window.localStorage', async () => {
      await hydrateFromNativeSecureStorage()

      expect(getActiveLocalBacking()).toBe(window.localStorage)
      swStorage.set('directKey', 'direct-val')
      expect(swStorage.get<string>('directKey')).toBe('direct-val')
    })
  })

  describe('dynamicLocalBacking 惰性动态代理', () => {
    it('方法体内实时转发至当前 localBacking（适配器热切换后立即生效）', () => {
      const memoryA = createMemoryStorage()
      const memoryB = createMemoryStorage()
      configurePlatformAdapters({ storage: { localBacking: memoryA } })

      dynamicLocalBacking.setItem('dynKey', 'from-A')
      expect(memoryA.getItem('dynKey')).toBe('from-A')
      expect(dynamicLocalBacking.getItem('dynKey')).toBe('from-A')

      configurePlatformAdapters({ storage: { localBacking: memoryB } })
      expect(dynamicLocalBacking.getItem('dynKey')).toBeNull()
      expect(memoryA.getItem('dynKey')).toBe('from-A')
    })

    it('原生镜像预热后代理自动指向镜像（无需重建引用）', async () => {
      const prefix = '_SW_PRODUCTION_'
      const envelope = '{"value":"m1","expires":9999999999999,"time":1}'
      const nativeAsync: NativeAsyncKVAdapter = {
        loadPrefixEntries: async () => ({ [`${prefix}mirrorKey`]: envelope }),
        setItem: async () => {},
        removeItem: async () => {}
      }
      configurePlatformAdapters({ storage: { nativeAsync } })

      // 预热前读取不到镜像键
      expect(dynamicLocalBacking.getItem(`${prefix}mirrorKey`)).toBeNull()

      await hydrateFromNativeSecureStorage('production')
      // 动态代理读取原始存储串（原始层视角）
      expect(dynamicLocalBacking.getItem(`${prefix}mirrorKey`)).toBe(envelope)
      // swStorage 信封解码路径同样可读
      expect(swStorage.get<string>('mirrorKey')).toBe('m1')
    })
  })

  describe('sessionTempStorage 会话临时存储', () => {
    it('set/get/remove 常规读写与 clearTracked 定向清理', () => {
      sessionTempStorage.setItem('tmpA', '1')
      sessionTempStorage.setItem('tmpB', '2')
      expect(sessionTempStorage.getItem('tmpA')).toBe('1')
      expect(sessionTempStorage.getItem('tmpB')).toBe('2')

      sessionTempStorage.removeItem('tmpA')
      expect(sessionTempStorage.getItem('tmpA')).toBeNull()

      sessionTempStorage.clearTracked()
      expect(sessionTempStorage.getItem('tmpB')).toBeNull()
    })
  })

  describe('subscribeExternalStorageChange 跨标签同步桥', () => {
    it('收到 StorageEvent 派发变更快照，解绑后不再触发', () => {
      const listener = vi.fn<(change: ExternalStorageChange) => void>()
      const unsubscribe = subscribeExternalStorageChange(listener)

      window.dispatchEvent(new StorageEvent('storage', { key: 'crossTabKey', newValue: 'v1' }))
      expect(listener).toHaveBeenCalledTimes(1)
      expect(listener).toHaveBeenCalledWith({ key: 'crossTabKey', newValue: 'v1' })

      unsubscribe()
      window.dispatchEvent(new StorageEvent('storage', { key: 'crossTabKey', newValue: 'v2' }))
      expect(listener).toHaveBeenCalledTimes(1)
    })
  })

  describe('core/storage 默认底层解析器注入', () => {
    it('setDefaultBackingResolver 注入后未显式传 backing 的实例每次实时解析', () => {
      const memoryA = createMemoryStorage()
      const memoryB = createMemoryStorage()
      const storage = createSwLocalStorage('production')

      setDefaultBackingResolver(() => memoryA)
      storage.set('resolverKey', 'a')
      expect(memoryA.getItem('_SW_PRODUCTION_resolverKey')).not.toBeNull()

      // 实时切换底层（模拟原生镜像接管），同一路径立即读取新底层
      setDefaultBackingResolver(() => memoryB)
      expect(storage.get<string>('resolverKey')).toBeNull()
      storage.set('resolverKey', 'b')
      expect(memoryB.getItem('_SW_PRODUCTION_resolverKey')).not.toBeNull()
    })
  })
})
