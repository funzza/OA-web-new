/**
 * platform/index 惰性初始化单测（T-0082 TDZ 铁律①）
 * 以 vi.mock 包装真实工厂（透传 actual 实现）统计工厂调用次数，
 * 断言模块导入期零工厂调用、首次 getPlatformAdapters 构建单例、configure 可在首取前注入
 */

import { describe, expect, it, vi } from 'vitest'
import type { PrintAdapter } from '@/core/platform'

let runtimeFactoryCalls = 0
let storageFactoryCalls = 0

vi.mock('@/core/platform/runtime', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/runtime')>()
  return {
    ...actual,
    createWebRuntimeConfigAdapter: () => {
      runtimeFactoryCalls += 1
      return actual.createWebRuntimeConfigAdapter()
    }
  }
})

vi.mock('@/core/platform/storage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/storage')>()
  return {
    ...actual,
    createWebPlatformStorageAdapter: () => {
      storageFactoryCalls += 1
      return actual.createWebPlatformStorageAdapter()
    }
  }
})

describe('platform/index 惰性初始化（TDZ 铁律①）', () => {
  it('模块导入期零工厂调用；首次 getPlatformAdapters 才构建且保持单例同一性', async () => {
    vi.resetModules()
    const beforeRuntime = runtimeFactoryCalls
    const beforeStorage = storageFactoryCalls

    const platform = await import('@/core/platform')
    // 惰性铁律核心断言：模块求值期（导入完成时）零工厂调用
    expect(runtimeFactoryCalls).toBe(beforeRuntime)
    expect(storageFactoryCalls).toBe(beforeStorage)

    // 首次 getPlatformAdapters 才构建
    const adapters = platform.getPlatformAdapters()
    expect(runtimeFactoryCalls).toBe(beforeRuntime + 1)
    expect(storageFactoryCalls).toBe(beforeStorage + 1)

    // 单例同一性：重复调用不重建
    expect(platform.getPlatformAdapters()).toBe(adapters)
    expect(runtimeFactoryCalls).toBe(beforeRuntime + 1)
    expect(storageFactoryCalls).toBe(beforeStorage + 1)

    // 测试复位接口重建全新默认实例
    platform.resetPlatformAdaptersForTest()
    expect(runtimeFactoryCalls).toBe(beforeRuntime + 2)
    expect(storageFactoryCalls).toBe(beforeStorage + 2)
    expect(platform.getPlatformAdapters()).not.toBe(adapters)
  })

  it('configurePlatformAdapters 可在首次 getPlatformAdapters 之前完成覆盖注入', async () => {
    vi.resetModules()
    const platform = await import('@/core/platform')
    const printStub: Pick<PrintAdapter, 'print'> = {
      print: async () => ({ channel: 'adapter', ok: true })
    }

    // 首取之前直接 configure（内部惰性 ensure 兜底构建默认适配器）
    platform.configurePlatformAdapters({ print: printStub })

    const adapters = platform.getPlatformAdapters()
    expect(adapters.print.print).toBe(printStub.print)
    expect(adapters.print.isCustomAdapter).toBe(true)
    // 未覆盖的子适配器仍为 Web 默认实现
    expect(adapters.runtime.shell).toBe('web')
  })
})
