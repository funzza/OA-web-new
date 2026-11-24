/**
 * 统一 HTML 特殊字符转义纯函数（T-0083 / SEC-017 / SEC-012）
 * 将 `&`、`<`、`>`、`"`、`'` 转义为标准 HTML 实体，供图表 Tooltip 默认兜底与无 DOMParser Fail-Closed 降级复用。
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}

const HTML_ESCAPE_PATTERN = /[&<>"']/g

/**
 * 将任意值转为安全 HTML 文本（null/undefined 返回空串）
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).replace(HTML_ESCAPE_PATTERN, (char) => HTML_ESCAPE_MAP[char] ?? char)
}
