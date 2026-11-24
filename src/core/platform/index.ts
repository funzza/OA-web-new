/**
 * 平台适配器单一事实源注册中心与桶导出（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.1 + 任务卡 §2 强制修订（惰性初始化）
 * 【TDZ 铁律】activeAdapters 必须惰性单例：模块顶层严禁调用任何 createWeb*Adapter() 工厂，
 * 仅在首次 getPlatformAdapters() 时构建；本文件与其余子模块存在相互引用的 ESM 环，
 * 一切跨模块访问只允许发生在函数体内（依赖函数声明提升），严禁模块求值期解引用
 */

import {
  createWebRuntimeConfigAdapter,
  resetRuntimeStateForTest,
  type RuntimeConfigAdapter
} from './runtime'
import {
  createWebPlatformStorageAdapter,
  resetPlatformStorageForTest,
  type PlatformStorageAdapter
} from './storage'
import { createWebFileTransferAdapter, type FileTransferAdapter } from './file'
import { createWebNavigationAdapter, type NavigationAdapter } from './navigation'
import { createWebPrintAdapter, resetPrintStateForTest, type PrintAdapter } from './print'
import { clearProtectedMediaCache } from './protectedMedia'

export interface PlatformAdapters {
  runtime: RuntimeConfigAdapter
  storage: PlatformStorageAdapter
  file: FileTransferAdapter
  navigation: NavigationAdapter
  print: PrintAdapter
}

export interface PlatformAdapterOverrides {
  runtime?: Partial<RuntimeConfigAdapter>
  storage?: Partial<PlatformStorageAdapter>
  file?: Partial<FileTransferAdapter>
  navigation?: Partial<NavigationAdapter>
  print?: Partial<PrintAdapter>
}

let activeAdapters: PlatformAdapters | null = null

function createDefaultPlatformAdapters(): PlatformAdapters {
  return {
    runtime: createWebRuntimeConfigAdapter(),
    storage: createWebPlatformStorageAdapter(),
    file: createWebFileTransferAdapter(),
    navigation: createWebNavigationAdapter(),
    print: createWebPrintAdapter()
  }
}

function ensureActiveAdapters(): PlatformAdapters {
  if (!activeAdapters) {
    activeAdapters = createDefaultPlatformAdapters()
  }
  return activeAdapters
}

/** 壳工程在 mount 前单点调用，按需覆盖子适配器方法，未传入项自动沿用 Web 零成本默认实现 */
export function configurePlatformAdapters(overrides: PlatformAdapterOverrides): void {
  const current = ensureActiveAdapters()
  activeAdapters = {
    runtime: { ...current.runtime, ...overrides.runtime },
    storage: { ...current.storage, ...overrides.storage },
    file: { ...current.file, ...overrides.file },
    navigation: { ...current.navigation, ...overrides.navigation },
    print: overrides.print
      ? {
          ...current.print,
          ...overrides.print,
          // 宿主注入自定义 print 实现（或显式标记）时升级为自定义适配器，优先于移动端分发
          isCustomAdapter:
            overrides.print.isCustomAdapter ??
            (Boolean(overrides.print.print) || Boolean(current.print.isCustomAdapter))
        }
      : current.print
  }
}

export function getPlatformAdapters(): Readonly<PlatformAdapters> {
  return ensureActiveAdapters()
}

/** 供 Vitest 单元测试在 beforeEach/afterEach 中一键复位全部平台适配器与缓存状态 */
export function resetPlatformAdaptersForTest(): void {
  clearProtectedMediaCache()
  resetRuntimeStateForTest()
  resetPlatformStorageForTest()
  resetPrintStateForTest()
  activeAdapters = createDefaultPlatformAdapters()
}

export * from './runtime'
export * from './storage'
export * from './file'
export * from './navigation'
export * from './protectedMedia'
export * from './print'
