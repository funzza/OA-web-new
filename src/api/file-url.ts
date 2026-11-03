/**
 * 文件与图片访问地址纯函数
 * 对应旧前端：src/Constant.js:60-61 与 src/common/js/utils/util.js:246-266
 */

/**
 * 默认头像 SVG Data URI（使用 currentColor，避免硬编码色值）
 */
export const DEFAULT_AVATAR_SVG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>'

/**
 * 默认企业品牌 Logo SVG Data URI
 */
export const DEFAULT_LOGO_SVG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 24L16 6l12 18H4z"/><path d="M12 24l4-7 4 7"/></svg>'

export function getApiBaseUrl(): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/oa'
  return base.endsWith('/') ? base.slice(0, -1) : base
}

/**
 * 按文件 ID 构建下载与图片访问 URL
 * 对应旧规范：${downloadBaseUrl}${fileId}/1?token=${token}
 */
export function buildFileUrlById(
  fileId: number | string | null | undefined,
  token?: string | null
): string {
  if (fileId === null || fileId === undefined || fileId === '') {
    return ''
  }
  const base = getApiBaseUrl()
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : ''
  return `${base}/dlid/${encodeURIComponent(String(fileId))}/1${tokenQuery}`
}

/**
 * 按文件相对路径构建下载与图片访问 URL
 * 对应旧规范：${downloadPathUrl}${path}?token=${token}
 */
export function buildFileUrlByPath(path: string | null | undefined, token?: string | null): string {
  if (!path || !path.trim()) {
    return ''
  }
  const trimmed = path.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  const base = getApiBaseUrl()
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  const separator = cleanPath.includes('?') ? '&' : '?'
  const tokenQuery = token ? `${separator}token=${encodeURIComponent(token)}` : ''
  return `${base}/dlfile${cleanPath}${tokenQuery}`
}
