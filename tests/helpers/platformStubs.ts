/**
 * 平台适配器测试桩注入辅助库（T-0082，供 T-0085~T-0087 复用）
 * 用法：beforeEach 中 setupPlatformTestSpies() 注入导航/文件/打印桩；
 * afterEach 中 resetPlatformAdaptersForTest() 一键复位适配器与缓存状态。
 * 零类型强转：全部经 vi.fn 泛型与结构化类型约束。
 */

import { vi } from 'vitest'
import type { RouteLocationRaw, Router } from 'vue-router'
import {
  configurePlatformAdapters,
  type OpenAppRouteOptions,
  type PlatformAdapterOverrides,
  type PrintOptions,
  type PrintResult,
  type ProtectedFilePreviewParams
} from '@/core/platform'

export { resetPlatformAdaptersForTest } from '@/core/platform'

export interface PlatformTestSpies {
  navigation: {
    openExternalUrl: ReturnType<typeof vi.fn<(safeUrl: string) => Promise<boolean>>>
    openAppRoute: ReturnType<
      typeof vi.fn<(routeLocation: RouteLocationRaw, options: OpenAppRouteOptions) => Promise<void>>
    >
    navigateBack: ReturnType<
      typeof vi.fn<(router: Router, fallback: RouteLocationRaw) => Promise<void>>
    >
    getCurrentPathname: ReturnType<typeof vi.fn<(router?: Router) => string>>
    setPageTitle: ReturnType<typeof vi.fn<(title: string) => void>>
  }
  file: {
    saveBlob: ReturnType<typeof vi.fn<(blob: Blob, filename: string) => Promise<void>>>
    openProtectedFilePreview: ReturnType<
      typeof vi.fn<(params: ProtectedFilePreviewParams) => Promise<void>>
    >
  }
  print: {
    print: ReturnType<typeof vi.fn<(options?: PrintOptions) => Promise<PrintResult>>>
  }
}

/**
 * 注入导航/文件/打印三类 vi.fn 桩并返回桩引用；overrides 中的其余子适配器（runtime/storage）
 * 或同名覆盖项在桩注入后二次合并生效，供单个用例按需替换
 */
export function setupPlatformTestSpies(overrides?: PlatformAdapterOverrides): PlatformTestSpies {
  const navigation: PlatformTestSpies['navigation'] = {
    openExternalUrl: vi.fn<(safeUrl: string) => Promise<boolean>>(async () => true),
    openAppRoute: vi.fn<
      (routeLocation: RouteLocationRaw, options: OpenAppRouteOptions) => Promise<void>
    >(async () => {}),
    navigateBack: vi.fn<(router: Router, fallback: RouteLocationRaw) => Promise<void>>(
      async () => {}
    ),
    getCurrentPathname: vi.fn<(router?: Router) => string>(() => '/'),
    setPageTitle: vi.fn<(title: string) => void>()
  }
  const file: PlatformTestSpies['file'] = {
    saveBlob: vi.fn<(blob: Blob, filename: string) => Promise<void>>(async () => {}),
    openProtectedFilePreview: vi.fn<(params: ProtectedFilePreviewParams) => Promise<void>>(
      async () => {}
    )
  }
  const print: PlatformTestSpies['print'] = {
    print: vi.fn<(options?: PrintOptions) => Promise<PrintResult>>(async () => ({
      channel: 'adapter',
      ok: true
    }))
  }

  configurePlatformAdapters({ navigation, file, print })
  if (overrides) {
    configurePlatformAdapters(overrides)
  }
  return { navigation, file, print }
}
