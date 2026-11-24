import { describe, it, expect, afterEach, vi } from 'vitest'
import { resolveManagementBaseUrl, resolveManagementUrl } from '@/api/management'
import { configurePlatformAdapters, resetPlatformAdaptersForTest } from '@/core/platform'

/**
 * 租客模块遗留 PHP 服务基地址解析测试（T-0082 平台薄适配层接线）
 * 行为兼容锚点：LI-110① 未配置 → 空串 → 同源相对路径 /management_*.php 走 Vite 代理
 */
describe('management 子服务基地址动态解析 (tests/unit/api/management-base-url.spec.ts)', () => {
  afterEach(() => {
    resetPlatformAdaptersForTest()
    vi.unstubAllEnvs()
  })

  it('优先经平台 getSubServiceBaseUrl(management) 动态解析并去除尾斜杠', () => {
    configurePlatformAdapters({
      runtime: {
        getSubServiceBaseUrl: (service) =>
          service === 'management' ? 'https://php.example.com/mgmt/' : ''
      }
    })

    expect(resolveManagementBaseUrl()).toBe('https://php.example.com/mgmt')
    expect(resolveManagementUrl('management_select.php')).toBe(
      'https://php.example.com/mgmt/management_select.php'
    )
  })

  it('适配器返回空串时回退环境变量静态读取（行为完全兼容既有版本）', () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', 'https://legacy.example:443/')

    expect(resolveManagementBaseUrl()).toBe('https://legacy.example:443')
    expect(resolveManagementUrl('management_car_select.php')).toBe(
      'https://legacy.example:443/management_car_select.php'
    )
  })

  it('适配器未提供 getSubServiceBaseUrl 方法时同样回退环境变量', () => {
    configurePlatformAdapters({ runtime: { getSubServiceBaseUrl: undefined } })
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', 'https://fallback.example.com/')

    expect(resolveManagementBaseUrl()).toBe('https://fallback.example.com')
  })

  it('完全未配置时回落同源相对路径（LI-110：默认空串走同源代理）', () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')

    expect(resolveManagementBaseUrl()).toBe('')
    expect(resolveManagementUrl('management_up.php')).toBe('/management_up.php')
  })

  it('环境变量值为非字符串（undefined）时按空串兜底，无类型强转', () => {
    configurePlatformAdapters({ runtime: { getSubServiceBaseUrl: () => null } })
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')

    expect(resolveManagementBaseUrl()).toBe('')
    expect(resolveManagementUrl('management_delete.php')).toBe('/management_delete.php')
  })
})
