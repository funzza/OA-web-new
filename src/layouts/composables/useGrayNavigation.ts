/**
 * 同域 /next/ 灰度路径判定与返回旧版平台导航桥接（T-0103）
 * - 严格复用 @/core/platform 运行时与导航适配器，严禁直调 window.location / window.open；
 * - 灰度路径判定口径与 src/core/feedback/payloadBuilder.ts 完全一致。
 */

import {
  getCurrentPathname,
  getPlatformAdapters,
  isNativeShellRuntime,
  openExternalUrl,
  resolveWebAppBaseUrl
} from '@/core/platform'

/** 判定当前是否运行于 Web 同域 /next/ 灰度子路径 */
export function isGrayNextRuntime(): boolean {
  if (isNativeShellRuntime()) return false
  const baseUrl = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const pathname = getCurrentPathname()
  return baseUrl.startsWith('/next') || pathname.startsWith('/next')
}

/** 推导同域旧版根地址（/next/ -> origin/，降级返回 /） */
export function resolveLegacyWebUrl(): string {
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

/** 经平台导航桥返回旧版 OA 系统 */
export async function navigateToLegacyWeb(): Promise<boolean> {
  return openExternalUrl(resolveLegacyWebUrl())
}
