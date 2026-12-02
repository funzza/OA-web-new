/**
 * 同域 /next/ 灰度路径判定与切回旧版平台导航桥接（T-0103 / D29 #10 拍板 2A）
 * - 严格复用 @/core/platform 运行时与导航适配器，严禁直调 window.location / window.open；
 * - 灰度路径判定口径与 src/core/feedback/payloadBuilder.ts 完全一致；
 * - 点击切回旧版采用当前标签页同窗口跳转（replaceExternalUrl -> target: '_self'）。
 */

import {
  getCurrentPathname,
  getPlatformAdapters,
  isNativeShellRuntime,
  replaceExternalUrl,
  resolveWebAppBaseUrl
} from '@/core/platform'

export interface LegacyNavigationEnv {
  readonly legacyWebUrl?: string
  readonly showReturnLegacy?: string
  readonly isDev?: boolean
}

function readRuntimeLegacyEnv(override?: LegacyNavigationEnv): LegacyNavigationEnv {
  if (override) return override
  const rawLegacyUrl: unknown = import.meta.env.VITE_LEGACY_WEB_URL
  const rawShowFlag: unknown = import.meta.env.VITE_SHOW_RETURN_LEGACY
  return {
    legacyWebUrl: typeof rawLegacyUrl === 'string' ? rawLegacyUrl : undefined,
    showReturnLegacy: typeof rawShowFlag === 'string' ? rawShowFlag : undefined,
    isDev: Boolean(import.meta.env.DEV)
  }
}

/** 判定当前是否运行于 Web 同域 /next/ 灰度子路径 */
export function isGrayNextRuntime(): boolean {
  if (isNativeShellRuntime()) return false
  const baseUrl = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const pathname = getCurrentPathname()
  return baseUrl.startsWith('/next') || pathname.startsWith('/next')
}

/**
 * 判定是否展示「切回旧版」入口（D29 #10）：
 * 1. 原生壳下恒隐藏；
 * 2. 显式配置 VITE_SHOW_RETURN_LEGACY='false' 时隐藏；
 * 3. 在 /next/ 灰度环境、配置非空 VITE_LEGACY_WEB_URL、显式 VITE_SHOW_RETURN_LEGACY='true' 或本地开发态时展示。
 */
export function shouldShowReturnLegacy(envOverride?: LegacyNavigationEnv): boolean {
  if (isNativeShellRuntime()) return false
  const env = readRuntimeLegacyEnv(envOverride)
  const showFlag = (env.showReturnLegacy ?? '').trim().toLowerCase()
  if (showFlag === 'false') return false
  if (showFlag === 'true') return true
  if ((env.legacyWebUrl ?? '').trim() !== '') return true
  if (isGrayNextRuntime()) return true
  return Boolean(env.isDev)
}

/** 推导旧版 OA 地址：优先读取非空 VITE_LEGACY_WEB_URL，未配置时推导同域根路径 / */
export function resolveLegacyWebUrl(envOverride?: LegacyNavigationEnv): string {
  const env = readRuntimeLegacyEnv(envOverride)
  const configured = (env.legacyWebUrl ?? '').trim()
  if (configured) {
    return configured
  }
  const appBase = resolveWebAppBaseUrl()
  if (appBase.startsWith('http://') || appBase.startsWith('https://')) {
    try {
      return new URL('/', appBase).href
    } catch {
      return '/'
    }
  }
  return '/'
}

/** 经平台导航桥在当前标签页直接切回旧版 OA 系统（Owner 拍板 2A） */
export async function navigateToLegacyWeb(envOverride?: LegacyNavigationEnv): Promise<boolean> {
  return replaceExternalUrl(resolveLegacyWebUrl(envOverride))
}
