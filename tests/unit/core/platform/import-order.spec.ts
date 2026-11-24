/**
 * ESM 双向导入顺序回归（T-0082 TDZ 铁律②③）
 * a) 先/后导入 @/core/platform 与 @/core/storage 双顺序均零 TDZ、零 undefined；
 * b) core/storage/index.ts 保持纯叶子模块（readFileSync 读源码断言零向上 platform 导入）
 */

import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const coreStoragePath = path.resolve(HERE, '../../../../src/core/storage/index.ts')

describe('platform 与 core/storage 双向导入顺序回归', () => {
  it('先 import @/core/platform 再 import @/core/storage：零 TDZ、功能立即可用', async () => {
    vi.resetModules()
    const platform = await import('@/core/platform')
    const coreStorage = await import('@/core/storage')

    expect(platform.resolveApiBaseUrl()).toBe('/oa')
    expect(typeof platform.dynamicLocalBacking.getItem).toBe('function')
    expect(typeof platform.getPlatformAdapters().storage.localBacking.getItem).toBe('function')
    // swStorage 同步快路径在 platform 先行加载的环上同样可用
    expect(coreStorage.swStorage.get<string>('tdz-never-written-key')).toBeNull()
  })

  it('先 import @/core/storage 再 import @/core/platform：零 TDZ、功能立即可用', async () => {
    vi.resetModules()
    const coreStorage = await import('@/core/storage')
    const platform = await import('@/core/platform')

    expect(coreStorage.swStorage.get<string>('tdz-never-written-key')).toBeNull()
    expect(platform.resolveApiBaseUrl()).toBe('/oa')
    expect(typeof platform.dynamicLocalBacking.getItem).toBe('function')
    // 反向加载顺序下 swStorage 与动态代理仍然互通
    coreStorage.swStorage.set('tdz-order-key', 'ok')
    expect(platform.dynamicLocalBacking.getItem(`_SW_PRODUCTION_tdz-order-key`)).not.toBeNull()
  })

  it('core/storage/index.ts 保持纯叶子：零向上 platform 导入（读源码防破测护栏）', () => {
    const raw = readFileSync(coreStoragePath, 'utf8')
    expect(raw).not.toContain('core/platform')
    expect(raw).not.toContain('../platform')
  })
})
