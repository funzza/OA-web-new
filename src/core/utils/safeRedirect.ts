/**
 * 安全重定向与站内路由路径净化工具（T-0083 / SEC-020, SEC-021）
 * 阻断开放重定向（//evil、/\evil、外部协议）、控制字符注入、Vue Router 重复 query 数组崩溃
 * 及大小写绕过 /AUTH/* 引发的登录回跳死循环。
 */

import type { LocationQueryValue } from 'vue-router'

const INTERNAL_ORIGIN = 'https://oa.internal'
const DEFAULT_LOGIN_FALLBACK = '/index/mfindex'

/** 检测反斜杠与 ASCII 控制字符（避免正则字面量触发 ESLint no-control-regex） */
function hasUnsafeRedirectChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code === 0x5c || code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

/** 大小写无关分段匹配 /auth 或 /auth/*，防止回跳认证页形成死循环 */
function isAuthRoutePathname(pathname: string): boolean {
  const lower = pathname.toLowerCase()
  return lower === '/auth' || lower.startsWith('/auth/')
}

/**
 * 净化站内动态路由路径（用于消息跳转、关联流程、门户待办 baseUrl 等场景）
 * - 自动兼容 Vue Router 重复同名参数解析出的数组（仅取首个合法字符串）
 * - 强制单正斜杠站内路径，阻断 `//`、`/\`、反斜杠、控制字符及跨域协议
 * - 非法输入统一返回 fallback（默认空串，由调用方安全短路不导航）
 */
export function sanitizeInternalRoutePath(
  raw: LocationQueryValue | LocationQueryValue[] | null | undefined,
  fallback = ''
): string {
  const candidate = Array.isArray(raw) ? raw[0] : raw
  if (typeof candidate !== 'string') return fallback

  const trimmed = candidate.trim()
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback
  }
  if (hasUnsafeRedirectChar(trimmed)) {
    return fallback
  }

  try {
    const parsed = new URL(trimmed, INTERNAL_ORIGIN)
    if (parsed.origin !== INTERNAL_ORIGIN) {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

/**
 * 净化登录成功后的 redirect 查询参数（SEC-020）
 * 在站内路径净化基础上额外阻断 `/auth` 及 `/auth/*`（大小写不敏感），防止登录后死循环回跳认证页
 */
export function sanitizeRedirect(
  raw: LocationQueryValue | LocationQueryValue[] | null | undefined,
  fallback = DEFAULT_LOGIN_FALLBACK
): string {
  const safePath = sanitizeInternalRoutePath(raw, '')
  if (!safePath) return fallback

  try {
    const parsed = new URL(safePath, INTERNAL_ORIGIN)
    if (isAuthRoutePathname(parsed.pathname)) {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}
