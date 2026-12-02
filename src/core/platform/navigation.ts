/**
 * 平台导航适配器：协议白名单外链、单窗口壳降级路由、安全回退与标题同步（T-0082）
 * 依据：docs/checklists/phase0-platform-decoupling-spec.md §2.4.2
 * 目标：收口公共层全部裸 window.open / window.history / document.title 访问
 */

import type { RouteLocationRaw, Router } from 'vue-router'
import { getPlatformAdapters } from './index'
import { isNativeShellRuntime } from './runtime'

/** 外链协议白名单：javascript:/data:/file: 等危险协议一律拒绝 */
const ALLOWED_EXTERNAL_PROTOCOLS: ReadonlySet<string> = new Set([
  'http:',
  'https:',
  'mailto:',
  'tel:'
])

export interface OpenAppRouteOptions {
  router: Router
  /** 新开窗口名称（缺省 '_blank'） */
  windowName?: string
  /** 强制在当前窗口内路由跳转（原生壳下始终当前窗口） */
  preferCurrentWindow?: boolean
  /** 当前窗口跳转时使用 replace 而非 push */
  replace?: boolean
}

export interface OpenExternalUrlOptions {
  /** 外链打开目标：默认 '_blank' 新标签页，'_self' 当前标签页直接跳转（原生壳下安全拦截） */
  target?: '_blank' | '_self'
}

export interface NavigationAdapter {
  openExternalUrl(safeUrl: string, options?: OpenExternalUrlOptions): Promise<boolean>
  openAppRoute(routeLocation: RouteLocationRaw, options: OpenAppRouteOptions): Promise<void>
  navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void>
  getCurrentPathname(router?: Router): string
  setPageTitle(title: string): void
}

/** 协议白名单校验：合法返回规范化 URL，非法或空值返回 null */
export function normalizeAllowedExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const base =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? window.location.origin
        : undefined
    const parsed = new URL(trimmed, base)
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol.toLowerCase()) ? parsed.href : null
  } catch {
    return null
  }
}

export function createWebNavigationAdapter(): NavigationAdapter {
  return {
    async openExternalUrl(safeUrl: string, options?: OpenExternalUrlOptions): Promise<boolean> {
      if (typeof window === 'undefined') return false
      if (options?.target === '_self') {
        if (isNativeShellRuntime()) return false
        window.location.assign(safeUrl)
        return true
      }
      window.open(safeUrl, '_blank', 'noopener,noreferrer')
      return true
    },

    async openAppRoute(
      routeLocation: RouteLocationRaw,
      options: OpenAppRouteOptions
    ): Promise<void> {
      // 单窗口壳（原生壳/SSR/显式声明）降级为当前窗口路由跳转，严禁拉起系统浏览器
      if (options.preferCurrentWindow || isNativeShellRuntime() || typeof window === 'undefined') {
        if (options.replace) await options.router.replace(routeLocation)
        else await options.router.push(routeLocation)
        return
      }
      const resolved = options.router.resolve(routeLocation)
      window.open(resolved.href, options.windowName || '_blank', 'noopener,noreferrer')
    },

    async navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void> {
      // 仅当应用内历史存在上一跳时才回退，避免退出站点或退化到浏览器默认页
      const hasInAppBack = Boolean(router.options.history.state?.back)
      if (hasInAppBack) {
        router.back()
        return
      }
      await router.replace(fallback)
    },

    getCurrentPathname(router?: Router): string {
      if (router?.currentRoute?.value?.path) return router.currentRoute.value.path
      // 非 http(s) 环境（如本地包 file:// 协议）严禁外泄物理路径
      if (
        typeof window !== 'undefined' &&
        (window.location.protocol === 'http:' || window.location.protocol === 'https:')
      ) {
        return window.location.pathname || '/'
      }
      return '/'
    },

    setPageTitle(title: string): void {
      if (typeof document !== 'undefined') document.title = title
    }
  }
}

/** 协议白名单外链出口（公共层唯一 window.open / window.location.assign 收口） */
export async function openExternalUrl(
  url: string,
  options?: OpenExternalUrlOptions
): Promise<boolean> {
  const safeUrl = normalizeAllowedExternalUrl(url)
  if (!safeUrl) return false
  if (options?.target === '_self' && isNativeShellRuntime()) return false
  const navigation = getPlatformAdapters().navigation
  if (options) {
    return navigation.openExternalUrl(safeUrl, options)
  }
  return navigation.openExternalUrl(safeUrl)
}

/** 协议白名单当前标签页外跳（原生壳下安全拦截，Web 端走 window.location.assign） */
export async function replaceExternalUrl(url: string): Promise<boolean> {
  return openExternalUrl(url, { target: '_self' })
}

export function openAppRoute(
  routeLocation: RouteLocationRaw,
  options: OpenAppRouteOptions
): Promise<void> {
  return getPlatformAdapters().navigation.openAppRoute(routeLocation, options)
}

export function navigateBack(router: Router, fallback: RouteLocationRaw): Promise<void> {
  return getPlatformAdapters().navigation.navigateBack(router, fallback)
}

/** 当前路径安全快照（反馈诊断等场景使用；无 router 时按协议守卫降级） */
export function getCurrentPathname(router?: Router): string {
  return getPlatformAdapters().navigation.getCurrentPathname(router)
}

export function setPageTitle(title: string): void {
  getPlatformAdapters().navigation.setPageTitle(title)
}
