/**
 * 安全 HTML 净化纯函数（不依赖第三方包）
 *
 * 使用原生 DOMParser + 标签/属性白名单与 URI/CSS 协议校验，安全剥离：
 * - `<script>`、`<iframe>`、`<object>`、` `<embed>`、`<form>`、`<style>`、`<svg>`、`<math>` 等高危标签及其子树；
 * - 所有 `on*` 内联事件属性（如 `onclick`、`onerror`、`onload`）；
 * - `javascript:`、`vbscript:`、`data:text/html`、`data:image/svg+xml` 等危险 URI（含空白/控制字符混淆）；
 * - CSS `expression(...)`、`url(javascript:...)`、`-moz-binding`、`behavior:` 等危险内联样式；
 * 同时完整保留富文本常见排版标签、表格（含 colspan/rowspan）、Quill `ql-*` class 与安全内联样式。
 */

/** 需整棵子树彻底移除的危险或可执行标签 */
const DROP_SUBTREE_TAGS = new Set<string>([
  'script',
  'iframe',
  'object',
  'embed',
  'form',
  'style',
  'link',
  'meta',
  'base',
  'applet',
  'frame',
  'frameset',
  'noscript',
  'template',
  'svg',
  'math',
  'portal',
  'slot',
  'input',
  'button',
  'select',
  'textarea',
  'option',
  'optgroup',
  'fieldset',
  'datalist',
  'output',
  'keygen',
  'audio',
  'video',
  'source',
  'track',
  'canvas'
])

/** 允许保留的富文本排版、列表、表格与媒体标签白名单 */
const ALLOWED_TAGS = new Set<string>([
  'p',
  'div',
  'span',
  'br',
  'hr',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'del',
  'ins',
  'sub',
  'sup',
  'small',
  'mark',
  'code',
  'pre',
  'blockquote',
  'q',
  'cite',
  'abbr',
  'time',
  'font',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'colgroup',
  'col',
  'a',
  'img',
  'figure',
  'figcaption',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'details',
  'summary'
])

/** 允许保留的常规属性白名单 */
const ALLOWED_ATTRS = new Set<string>([
  'class',
  'style',
  'title',
  'id',
  'dir',
  'lang',
  'align',
  'valign',
  'width',
  'height',
  'colspan',
  'rowspan',
  'border',
  'cellpadding',
  'cellspacing',
  'bgcolor',
  'color',
  'face',
  'size',
  'start',
  'type',
  'alt',
  'target',
  'rel',
  'href',
  'src'
])

/** URI 类属性集合 */
const URI_ATTRS = new Set<string>([
  'href',
  'src',
  'data-href',
  'xlink:href',
  'action',
  'formaction'
])

/** 安全 data:image MIME 前缀（仅允许位图，拒绝 svg+xml 与 text/html） */
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpe?g|gif|webp|bmp);(?:charset=[^;]+;)?base64,[a-z0-9+/=\s]+$/i

/**
 * 归一化 URI 字符串（剥离控制字符与空白，用于协议安全检测）
 */
function normalizeUriForCheck(raw: string): string {
  // 还原可能残留的十六进制/十进制字符实体后剥离控制字符与空白
  const decoded = raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#([0-9]+);?/g, (_, dec: string) => String.fromCharCode(parseInt(dec, 10)))
  let cleaned = ''
  for (let i = 0; i < decoded.length; i++) {
    const code = decoded.charCodeAt(i)
    if (code <= 0x20 || (code >= 0x7f && code <= 0x9f)) continue
    cleaned += decoded[i]
  }
  return cleaned.toLowerCase()
}

/**
 * 校验属性值是否为安全的 URI
 */
function isSafeUri(tagName: string, attrName: string, rawValue: string): boolean {
  const normalized = normalizeUriForCheck(rawValue)
  if (!normalized) return true

  if (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/') ||
    normalized.startsWith('data:application/') ||
    normalized.startsWith('data:image/svg')
  ) {
    return false
  }

  if (normalized.startsWith('data:')) {
    return tagName === 'img' && attrName === 'src' && SAFE_DATA_IMAGE_RE.test(normalized)
  }

  // 检查是否带有显式协议头（如 http:, https:, mailto:, tel:, blob:）
  const schemeMatch = normalized.match(/^([a-z][a-z0-9+.-]*):/)
  if (schemeMatch) {
    const scheme = schemeMatch[1]
    if (tagName === 'img' && attrName === 'src') {
      return scheme === 'http' || scheme === 'https' || scheme === 'blob'
    }
    return scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel'
  }

  return true
}

/**
 * 净化内联 style 属性值，剥离 expression() / 危险 url() / behavior 等可执行样式
 */
function sanitizeStyleValue(rawStyle: string): string {
  if (!rawStyle) return ''
  // 移除 CSS 注释与反斜杠转义混淆
  const withoutComments = rawStyle.replace(/\/\*[\s\S]*?\*\//g, '')
  const declarations = withoutComments.split(';')
  const safeParts: string[] = []

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':')
    if (colonIdx <= 0) continue
    const prop = decl.slice(0, colonIdx).trim().toLowerCase()
    const val = decl.slice(colonIdx + 1).trim()
    if (!prop || !val) continue

    // 仅允许合法的 CSS 属性名（字母、数字、连字符）
    if (!/^[a-z-][a-z0-9-]*$/.test(prop)) continue
    if (prop === 'behavior' || prop === '-moz-binding') continue

    const normalizedVal = normalizeUriForCheck(val.replace(/\\/g, ''))
    if (
      normalizedVal.includes('expression(') ||
      normalizedVal.includes('javascript:') ||
      normalizedVal.includes('vbscript:') ||
      normalizedVal.includes('data:text/') ||
      normalizedVal.includes('data:application/') ||
      normalizedVal.includes('data:image/svg') ||
      normalizedVal.includes('@import') ||
      normalizedVal.includes('-moz-binding') ||
      normalizedVal.includes('behavior:')
    ) {
      continue
    }

    // 若包含 url(...)，仅放行安全的 http/https 或相对路径，阻断内嵌协议注入
    if (normalizedVal.includes('url(')) {
      const urlMatches = normalizedVal.match(/url\(([^)]*)\)/g)
      if (urlMatches) {
        const hasUnsafeUrl = urlMatches.some((segment) => {
          const inner = segment.slice(4, -1).replace(/^['"]|['"]$/g, '')
          return !isSafeUri('div', 'src', inner)
        })
        if (hasUnsafeUrl) continue
      }
    }

    safeParts.push(`${prop}: ${val}`)
  }

  return safeParts.join('; ')
}

/**
 * 净化单个 DOM 元素的属性
 */
function sanitizeElementAttributes(el: Element, tagName: string): void {
  const attrNames = el.getAttributeNames()
  for (const rawName of attrNames) {
    const name = rawName.toLowerCase()
    const val = el.getAttribute(rawName) ?? ''

    // 1. 严禁任何 on* 事件属性与 srcdoc
    if (name.startsWith('on') || name === 'srcdoc') {
      el.removeAttribute(rawName)
      continue
    }

    // 2. 校验白名单属性或安全 data-* 属性
    const isDataAttr = /^data-[a-z0-9-]+$/.test(name)
    if (!ALLOWED_ATTRS.has(name) && !isDataAttr) {
      el.removeAttribute(rawName)
      continue
    }

    // 3. URI 属性协议校验
    if (URI_ATTRS.has(name)) {
      if (!isSafeUri(tagName, name, val)) {
        el.removeAttribute(rawName)
      }
      continue
    }

    // 4. 内联样式净化
    if (name === 'style') {
      const cleanStyle = sanitizeStyleValue(val)
      if (cleanStyle) {
        el.setAttribute('style', cleanStyle)
      } else {
        el.removeAttribute(rawName)
      }
    }
  }

  // <a target="_blank"> 自动补齐 rel="noopener noreferrer" 防 tabnabbing
  if (tagName === 'a' && el.getAttribute('target')?.toLowerCase() === '_blank') {
    el.setAttribute('rel', 'noopener noreferrer')
  }
}

/**
 * 递归遍历并净化 DOM 节点树
 */
function sanitizeNodeTree(root: Node): void {
  const children = Array.from(root.childNodes)
  for (const child of children) {
    // 移除 HTML 注释节点
    if (child.nodeType === 8) {
      child.parentNode?.removeChild(child)
      continue
    }

    if (child.nodeType === 1) {
      const el = child as Element
      const tagName = el.tagName.toLowerCase()

      // 高危标签整棵子树直接剥离
      if (DROP_SUBTREE_TAGS.has(tagName)) {
        el.parentNode?.removeChild(el)
        continue
      }

      // 先递归净化子节点
      sanitizeNodeTree(el)

      // 非白名单标签：剥除标签外壳，保留已净化的内部子节点
      if (!ALLOWED_TAGS.has(tagName)) {
        const parent = el.parentNode
        if (parent) {
          while (el.firstChild) {
            parent.insertBefore(el.firstChild, el)
          }
          parent.removeChild(el)
        }
        continue
      }

      sanitizeElementAttributes(el, tagName)
    }
  }
}

/**
 * 净化富文本 HTML 字符串，消除 XSS 注入面
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html || typeof html !== 'string') return ''

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    sanitizeNodeTree(doc.body)
    return doc.body.innerHTML
  }

  // 无 DOMParser 环境（如纯 Node SSR 降级）的保守兜底剥离
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<(script|iframe|object|embed|form|style|link|meta|base|applet|frame|frameset|svg|math|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
      ''
    )
    .replace(
      /<\/?(script|iframe|object|embed|form|style|link|meta|base|applet|frame|frameset|svg|math|template|noscript|input|button|select|textarea)\b[^>]*\/?>/gi,
      ''
    )
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\s+(href|src|data-href|action|formaction)\s*=\s*(?:"[^"]*(?:javascript|vbscript|data:text\/html)[^"]*"|'[^']*(?:javascript|vbscript|data:text\/html)[^']*')/gi,
      ''
    )
}
