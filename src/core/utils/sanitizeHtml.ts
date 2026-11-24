/**
 * 安全 HTML 净化纯函数（不依赖第三方包，T-0083 SEC-001~002 / SEC-010~012 加固）
 *
 * 使用原生 DOMParser + 标签/属性白名单与 URI/CSS 协议校验，在插入真实 DOM 前彻底剥离：
 * - `<script>`、`<iframe>`、`<object>`、`<embed>`、`<form>`、`<style>`、`<svg>`、`<math>` 等高危标签及其子树；
 * - 所有 `on*` 内联事件属性（如 `onclick`、`onerror`、`onload`）与 `srcdoc`；
 * - 全局 `id` 属性（防 DOM Clobbering 遮蔽 `window.<id>` / `document.<id>`）与未受控 `data-*` 属性；
 * - `javascript:`、`vbscript:`、`data:text/html`、`data:image/svg+xml`、协议相对 `//` 及反斜杠 `/\`、`\` 危险 URI；
 * - URL 查询参数中残留的历史 `token=` 凭据（覆盖 `/dlfile/...?token=...`、`/dlid/...?token=...` 及链接属性）；
 * - 受保护 `/dlid/{fileId}/{down}` 图片的网络 `src` 属性（转为 `data-file-id="{fileId}"`，阻止首次挂载发起裸请求，
 *   交由 `useProtectedRichHtmlHydrator` 经 Header 鉴权水合为 `blob:` URL）；
 * - 一切 CSS `url(...)`、`image-set(...)`、`-webkit-image-set(...)`、`expression(...)` 与定位遮罩样式（仅放行排版白名单）；
 * - 无 `DOMParser` 环境走 `escapeHtml(html)` Fail-Closed 全量实体转义；
 * 同时完整保留富文本常见排版标签、表格（含 colspan/rowspan）、Quill `ql-*` class 与安全排版内联样式。
 */
import { escapeHtml } from './escapeHtml'

/**
 * 受保护图片编辑态离线占位 Data URI 前缀（1x1 透明 GIF，浏览器零网络请求）
 * 专供 wangEditor Slate 承载受保护图片 `fileId`；保存出口由 `wangEditorToQuillHtml` 还原为无凭据 `/dlid/{id}/1`。
 */
export const PROTECTED_IMG_PLACEHOLDER_PREFIX =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#oa-file-id='

/** 合法占位 fileId 字符集（仅允许安全标识字符，杜绝属性/协议注入） */
const SAFE_PLACEHOLDER_FILE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/

/** 按空格拆分的静态白名单集合构造辅助 */
function wordSet(groups: string[]): Set<string> {
  const set = new Set<string>()
  for (const group of groups) {
    for (const token of group.split(' ')) {
      if (token) set.add(token)
    }
  }
  return set
}

/** 需整棵子树彻底移除的危险或可执行标签 */
const DROP_SUBTREE_TAGS = wordSet([
  'script iframe object embed form style link meta base applet frame frameset',
  'noscript template svg math portal slot canvas',
  'input button select textarea option optgroup fieldset datalist output keygen',
  'audio video source track'
])

/** 允许保留的富文本排版、列表、表格与媒体标签白名单 */
const ALLOWED_TAGS = wordSet([
  'p div span br hr b strong i em u s strike del ins sub sup small mark code pre blockquote q cite abbr time font',
  'h1 h2 h3 h4 h5 h6 ul ol li dl dt dd',
  'table thead tbody tfoot tr th td caption colgroup col',
  'a img figure figcaption section article header footer main aside details summary'
])

/** 允许保留的常规属性白名单（SEC-010：严禁放行全局 id 防 DOM Clobbering） */
const ALLOWED_ATTRS = wordSet([
  'class style title dir lang align valign width height',
  'colspan rowspan border cellpadding cellspacing bgcolor color face size start type',
  'alt target rel href src'
])

/** 受控 data-* 属性白名单（SEC-010：替换宽泛 data-* 通配，收敛第三方编辑器解析异常面） */
const ALLOWED_DATA_ATTRS = new Set<string>(['data-file-id', 'data-href'])

/** 允许保留的排版 CSS 属性白名单（SEC-011：禁 position/top/left/right/bottom/inset/z-index/transform/filter 等） */
const ALLOWED_STYLE_PROPS = wordSet([
  'color background-color',
  'font-size font-weight font-style font-family text-align text-decoration text-indent line-height letter-spacing',
  'margin margin-top margin-right margin-bottom margin-left',
  'padding padding-top padding-right padding-bottom padding-left',
  'border border-top border-right border-bottom border-left border-width border-style border-color border-collapse border-spacing border-radius',
  'width max-width min-width height max-height min-height',
  'vertical-align white-space word-break word-wrap overflow-wrap list-style-type table-layout'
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

/** 安全 data:image MIME 前缀（仅允许位图及受控 #oa-file-id 占位尾缀，拒绝 svg+xml 与 text/html） */
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpe?g|gif|webp|bmp);(?:charset=[^;]+;)?base64,[a-z0-9+/=\s]+(?:#oa-file-id=[a-z0-9_-]{1,64})?$/i

/**
 * 按 WHATWG URL 规范预处理 URI：剥离全部 ASCII tab/CR/LF 及其他 C0/C1 控制字符并裁剪首尾空白
 */
function normalizeWhatwgUri(raw: string): string {
  if (!raw) return ''
  let cleaned = ''
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i)
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) continue
    cleaned += raw[i]
  }
  return cleaned.trim()
}

/**
 * 容错百分比解码：按连续合法 `%XX` 片段逐段解码（避免非法 `%` 截断整串解码）
 */
function safeDecodePercent(raw: string, treatPlusAsSpace: boolean): string {
  const prepared = treatPlusAsSpace ? raw.replace(/\+/g, ' ') : raw
  return prepared.replace(/(?:%[0-9a-f]{2})+/gi, (seq) => {
    try {
      return decodeURIComponent(seq)
    } catch {
      return seq
    }
  })
}

/**
 * 按后端 Tomcat `application/x-www-form-urlencoded` 语义解码并归一查询参数名
 * （防御 `%74oken`、`%54OKEN`、`t%6fken`、双重编码及控制字符混入绕过）
 */
function decodeQueryParamName(rawKey: string): string {
  let current = normalizeWhatwgUri(rawKey)
  for (let round = 0; round < 3; round++) {
    const next = normalizeWhatwgUri(safeDecodePercent(current, true))
    if (next === current) break
    current = next
  }
  return current.trim().toLowerCase()
}

/**
 * 剥离 Servlet / Spring UrlPathHelper 分号矩阵参数（Matrix Variable，如 `dlid;v=1` -> `dlid`）
 */
function stripMatrixParams(segment: string): string {
  const semiIdx = segment.indexOf(';')
  return semiIdx >= 0 ? segment.slice(0, semiIdx) : segment
}

/**
 * 解析并按浏览器 + Spring 5.3.3 UrlPathHelper 语义归约 URI 路径段：
 * WHATWG 剥离 \t\r\n → new URL 提取 pathname → 忽略空段（多斜杠）→ 剥离 `;` 矩阵参数 →
 * 百分比解码 → 再次剥离 `;` 矩阵参数（防 `%3b`）→ `./..` 归约
 */
function resolveNormalizedPathSegments(rawSrc: string): string[] {
  const cleaned = normalizeWhatwgUri(rawSrc)
  if (!cleaned) return []
  const lower = cleaned.toLowerCase()
  if (lower.startsWith('blob:') || lower.startsWith('data:')) return []

  let pathname: string
  try {
    pathname = new URL(cleaned, 'https://oa.internal').pathname
  } catch {
    const qIdx = cleaned.indexOf('?')
    const hIdx = cleaned.indexOf('#')
    const endIdx = qIdx >= 0 && hIdx >= 0 ? Math.min(qIdx, hIdx) : qIdx >= 0 ? qIdx : hIdx
    pathname = endIdx >= 0 ? cleaned.slice(0, endIdx) : cleaned
  }

  const segments: string[] = []
  for (const rawSeg of pathname.split('/')) {
    if (!rawSeg) continue
    let current = stripMatrixParams(normalizeWhatwgUri(rawSeg))
    for (let round = 0; round < 2; round++) {
      const next = stripMatrixParams(normalizeWhatwgUri(safeDecodePercent(current, false)))
      if (next === current) break
      current = next
    }
    if (!current || current === '.') continue
    if (current === '..') {
      segments.pop()
      continue
    }
    segments.push(current)
  }
  return segments
}

/**
 * 剥离 URL 查询串中历史脏数据残留的 `token` 参数（含 `%74oken` 等百分比编码变体），
 * 并按 WHATWG URL 规范剥离所有 ASCII tab/CR/LF 及控制字符（保留其余查询参数与 hash 片段）
 */
export function stripQueryTokenFromUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return ''
  const normalized = normalizeWhatwgUri(rawUrl)
  if (!normalized) return ''
  const hashIdx = normalized.indexOf('#')
  const beforeHash = hashIdx >= 0 ? normalized.slice(0, hashIdx) : normalized
  const hashPart = hashIdx >= 0 ? normalized.slice(hashIdx) : ''
  const queryIdx = beforeHash.indexOf('?')
  if (queryIdx < 0) return normalized

  const pathPart = beforeHash.slice(0, queryIdx)
  const queryPart = beforeHash.slice(queryIdx + 1)
  const keptParams = queryPart.split('&').filter((segment) => {
    if (!segment) return false
    const eqIdx = segment.indexOf('=')
    const rawKey = eqIdx >= 0 ? segment.slice(0, eqIdx) : segment
    return decodeQueryParamName(rawKey) !== 'token'
  })

  const rebuiltQuery = keptParams.length > 0 ? `?${keptParams.join('&')}` : ''
  return `${pathPart}${rebuiltQuery}${hashPart}`
}

/**
 * 从受保护 `/dlid/{fileId}/{down}` 路径中提取 `fileId`（非受保护路径返回 null）
 * 先经 WHATWG 剥离 `\t\r\n`、`new URL` 归约 `../` 及逐段百分比解码（防御 `/oa/dl&#9;id/`、`/oa/dl%69d/`、`/oa/x/../dlid/`）
 */
export function extractProtectedDlidFileId(rawSrc: string | null | undefined): string | null {
  if (!rawSrc || typeof rawSrc !== 'string') return null
  const segments = resolveNormalizedPathSegments(rawSrc)
  for (let i = 0; i <= segments.length - 3; i++) {
    if (segments[i].toLowerCase() !== 'dlid') continue
    const candidateId = segments[i + 1]
    const downFlag = segments[i + 2]
    if (!candidateId || !/^\d+$/.test(downFlag)) continue
    if (SAFE_PLACEHOLDER_FILE_ID_RE.test(candidateId)) {
      return candidateId
    }
  }
  return null
}

/** 判断归约后的路径是否包含受保护 `dlid` 段（用于阻断含分号参数或畸形 fileId 的 `/dlid/` 网络 src） */
export function hasProtectedDlidSegment(rawSrc: string | null | undefined): boolean {
  if (!rawSrc || typeof rawSrc !== 'string') return false
  const segments = resolveNormalizedPathSegments(rawSrc)
  return segments.some((seg) => seg.toLowerCase() === 'dlid')
}

/**
 * 构造编辑态离线透明 1x1 GIF 占位 src（携带 `#oa-file-id=<id>`，零网络请求）
 */
export function buildProtectedImgPlaceholderSrc(fileId: string): string {
  const normalized = fileId.trim()
  if (!SAFE_PLACEHOLDER_FILE_ID_RE.test(normalized)) return ''
  return `${PROTECTED_IMG_PLACEHOLDER_PREFIX}${normalized}`
}

/**
 * 从编辑态离线透明占位 src 中还原 `fileId`（非占位返回 null）
 */
export function extractProtectedPlaceholderFileId(
  rawSrc: string | null | undefined
): string | null {
  if (!rawSrc || typeof rawSrc !== 'string') return null
  const trimmed = rawSrc.trim()
  if (!trimmed.startsWith(PROTECTED_IMG_PLACEHOLDER_PREFIX)) return null
  const id = trimmed.slice(PROTECTED_IMG_PLACEHOLDER_PREFIX.length)
  return SAFE_PLACEHOLDER_FILE_ID_RE.test(id) ? id : null
}

/**
 * 解码 CSS 反斜杠转义（如 \75rl( 或 u\rl(），用于阻断 CSS 函数混淆绕过
 */
function decodeCssEscapes(raw: string): string {
  return raw
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex: string) => {
      const code = parseInt(hex, 16)
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return ''
      try {
        return String.fromCodePoint(code)
      } catch {
        return ''
      }
    })
    .replace(/\\([^\r\n\f])/g, '$1')
}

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
 * 校验属性值是否为安全的 URI（SEC-012：阻断 // 协议相对地址及 /\、\ 反斜杠混淆）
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

  // 阻断协议相对 URL（//evil.com）以及任何含反斜杠的跨源/路径混淆（/\evil.com、\evil）
  if (normalized.startsWith('//') || normalized.startsWith('/\\') || normalized.includes('\\')) {
    return false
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
 * 净化内联 style 属性值（SEC-011）：
 * 1. 严格执行排版 CSS 属性白名单（禁绝 position/top/left/right/bottom/inset/z-index/transform/filter 等）；
 * 2. 禁绝一切 url(...)、image-set(...)、-webkit-image-set(...)、expression(...) 与协议注入。
 */
function sanitizeStyleValue(rawStyle: string): string {
  if (!rawStyle) return ''
  // 移除 CSS 注释
  const withoutComments = rawStyle.replace(/\/\*[\s\S]*?\*\//g, '')
  const declarations = withoutComments.split(';')
  const safeParts: string[] = []

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':')
    if (colonIdx <= 0) continue
    const prop = decl.slice(0, colonIdx).trim().toLowerCase()
    const val = decl.slice(colonIdx + 1).trim()
    if (!prop || !val) continue

    // 仅允许排版 CSS 属性名白名单
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue

    const normalizedVal = normalizeUriForCheck(decodeCssEscapes(val))
    if (
      normalizedVal.includes('url(') ||
      normalizedVal.includes('image-set(') ||
      normalizedVal.includes('-webkit-image-set(') ||
      normalizedVal.includes('expression(') ||
      normalizedVal.includes('javascript:') ||
      normalizedVal.includes('vbscript:') ||
      normalizedVal.includes('data:') ||
      normalizedVal.includes('@import') ||
      normalizedVal.includes('-moz-binding') ||
      normalizedVal.includes('behavior:')
    ) {
      continue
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

    // 2. 校验常规属性白名单或受控 data-* 白名单
    if (!ALLOWED_ATTRS.has(name) && !ALLOWED_DATA_ATTRS.has(name)) {
      el.removeAttribute(rawName)
      continue
    }

    // 3. URI 属性协议校验 + 剥离历史查询串 token + 受保护 /dlid/ 图片剥离网络 src（改由水合器拉取 blob:）
    if (URI_ATTRS.has(name)) {
      if (!isSafeUri(tagName, name, val)) {
        el.removeAttribute(rawName)
        continue
      }
      const strippedVal = stripQueryTokenFromUrl(val)
      if (tagName === 'img' && name === 'src') {
        const protectedFileId = extractProtectedDlidFileId(strippedVal)
        if (protectedFileId) {
          el.setAttribute('data-file-id', protectedFileId)
          el.removeAttribute(rawName)
          continue
        }
        if (hasProtectedDlidSegment(strippedVal)) {
          el.removeAttribute(rawName)
          continue
        }
      }
      if (strippedVal !== val) {
        el.setAttribute(rawName, strippedVal)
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
 * 净化富文本 HTML 字符串，消除 XSS 注入面并防止首次挂载 DOM 暴露历史 ?token= 或裸 /dlid/ 请求
 * 铁律：sanitizeHtml 永远作为进入 v-html / 编辑器前的最后一道工序；无 DOMParser 时 Fail-Closed 全量实体转义。
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html || typeof html !== 'string') return ''

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    sanitizeNodeTree(doc.body)
    return doc.body.innerHTML
  }

  // 无 DOMParser 环境走 Fail-Closed 全量实体转义（SEC-012：严禁回退黑名单正则放行标签）
  return escapeHtml(html)
}
