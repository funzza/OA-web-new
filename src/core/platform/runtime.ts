/**
 * 平台运行时适配器：动态网关基址、原生壳探测与会话级在途请求取消（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.2
 * 后端依据：
 * - ShiroConfig.java:68 `/onlinePreview = anon`、:86 `/dlfile/** = anon`、:107 `/** = oauth2`
 * - OAuth2Filter.java:128-138 鉴权请求优先读取 Header token（严禁改发 Authorization）
 */

import { getPlatformAdapters } from './index'

/** 宿主壳类型：web 为浏览器直开，其余为桌面/移动原生壳 */
export type RuntimeShellKind = 'web' | 'tauri' | 'electron' | 'capacitor'

/** 受管子服务网关键名（如绩效管理子服务） */
export type SubServiceKey = 'management'

export interface RuntimeConfigAdapter {
  readonly shell: RuntimeShellKind
  getApiBaseUrl: () => string | null | undefined
  setApiBaseUrl?: (url: string | null) => void | Promise<void>
  getSubServiceBaseUrl?: (service: SubServiceKey) => string | null | undefined
  getPublicBaseUrl: () => string
}

const DEFAULT_WEB_API_BASE = '/oa'
const NATIVE_PROTOCOLS: ReadonlySet<string> = new Set(['file:', 'tauri:', 'capacitor:', 'app:'])

let runtimeApiBaseUrlOverride: string | null = null
let sessionController: AbortController = new AbortController()
let sessionEpoch = 0
const sessionCleanupHooks = new Set<(reason: string) => void>()

/** 非空字符串守卫：vite/client 对自定义 VITE_* 键返回宽类型，此处显式收窄，严禁 as 强转 */
function toNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

function trimTrailingSlash(url: string): string {
  const trimmed = url.trim()
  return trimmed.length > 1 && trimmed.endsWith('/') ? trimmed.replace(/\/+$/, '') : trimmed
}

/** 仅允许单斜杠同源相对路径（阻断 '//' 与 '/\' 协议相对地址）或合法 http(s) 绝对网关地址 */
export function isValidApiBaseUrl(raw: string): boolean {
  const val = raw.trim()
  if (!val) return false
  if (val.startsWith('/') && !val.startsWith('//') && !val.startsWith('/\\')) return true
  try {
    const parsed = new URL(val)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

/** Web 零成本默认运行时适配器：env 静态配置 + 空子服务基址 */
export function createWebRuntimeConfigAdapter(): RuntimeConfigAdapter {
  return {
    shell: 'web',
    getApiBaseUrl: () => toNonEmptyString(import.meta.env?.VITE_API_BASE_URL) ?? null,
    getSubServiceBaseUrl: (service: SubServiceKey) =>
      service === 'management'
        ? (toNonEmptyString(import.meta.env?.VITE_MANAGEMENT_API_BASE_URL) ?? '')
        : '',
    getPublicBaseUrl: () => toNonEmptyString(import.meta.env?.BASE_URL) ?? '/'
  }
}

/** 每次 HTTP 请求拦截器与文件 URL 拼接实时调用，严禁模块顶层缓存结果 */
export function resolveApiBaseUrl(): string {
  const runtime = getPlatformAdapters().runtime
  const candidate =
    runtimeApiBaseUrlOverride ||
    toNonEmptyString(runtime.getApiBaseUrl()) ||
    toNonEmptyString(import.meta.env?.VITE_API_BASE_URL) ||
    DEFAULT_WEB_API_BASE
  return trimTrailingSlash(candidate)
}

/** 支持打包后在 App 登录页动态切换私有化服务器地址，切换时自动取消旧网关在途请求 */
export async function setRuntimeApiBaseUrl(nextUrl: string | null): Promise<void> {
  if (nextUrl !== null && nextUrl.trim() !== '') {
    if (!isValidApiBaseUrl(nextUrl)) {
      throw new Error('非法的服务器地址格式，仅支持 http(s):// 或单斜杠相对路径')
    }
    runtimeApiBaseUrlOverride = trimTrailingSlash(nextUrl)
  } else {
    runtimeApiBaseUrlOverride = null
  }
  abortInFlightOnLogout('api-base-url-switched')
  await getPlatformAdapters().runtime.setApiBaseUrl?.(runtimeApiBaseUrlOverride)
}

/** 原生壳运行环境判定：file:/tauri:/capacitor:/app: 协议或 Tauri/Capacitor 全局注入物 */
export function isNativeShellRuntime(): boolean {
  const runtime = getPlatformAdapters().runtime
  if (runtime.shell !== 'web') return true
  if (typeof window === 'undefined') return false
  const protocol = window.location?.protocol || ''
  if (NATIVE_PROTOCOLS.has(protocol)) return true
  return '__TAURI_INTERNALS__' in window || 'Capacitor' in window
}

/** 解析当前 Web 应用带子路径（如 /next/）的完整基址，修复免登预览页丢失 /next/ 问题 */
export function resolveWebAppBaseUrl(): string {
  const pubBase = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const normalizedBase = pubBase.endsWith('/') ? pubBase : `${pubBase}/`
  if (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    return `${window.location.origin}${normalizedBase}`
  }
  return normalizedBase
}

/** 公共静态资源地址拼接（提示音、图标等 public/ 资产，自动保留部署子路径） */
export function resolvePublicAssetUrl(relativePath: string): string {
  const pubBase = getPlatformAdapters().runtime.getPublicBaseUrl() || '/'
  const normalizedBase = pubBase.endsWith('/') ? pubBase : `${pubBase}/`
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`
}

export function getSessionAbortSignal(): AbortSignal {
  return sessionController.signal
}

export function getSessionEpoch(): number {
  return sessionEpoch
}

/** 注册会话清理钩子（登出/换服时触发），返回解绑函数 */
export function onSessionCleanup(hook: (reason: string) => void): () => void {
  sessionCleanupHooks.add(hook)
  return () => {
    sessionCleanupHooks.delete(hook)
  }
}

/** 登出/换服统一入口：epoch 自增 + 信号轮换取消在途请求 + 触发清理钩子（单个钩子异常不阻断） */
export function abortInFlightOnLogout(reason: string = 'session-logout'): void {
  sessionEpoch += 1
  const previous = sessionController
  sessionController = new AbortController()
  try {
    previous.abort(reason)
  } catch {
    // 忽略重复 abort
  }
  for (const hook of sessionCleanupHooks) {
    try {
      hook(reason)
    } catch {
      // 单个钩子异常不阻断后续清理
    }
  }
}

export function resetRuntimeStateForTest(): void {
  runtimeApiBaseUrlOverride = null
  sessionEpoch = 0
  sessionController = new AbortController()
}
