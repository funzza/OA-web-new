/**
 * Quill HTML 与 wangEditor HTML 双向适配层（D6.1 / T-0020 / LI-034 / T-0083 加固）
 *
 * T-0083 安全加固（SEC-001 / SEC-002 / SEC-014）：
 * - 废弃正则 TAG_PATTERN 标签分词器，改用离屏 DOMParser 遍历 DOM 树，彻底消除属性值含 `>`
 *   导致标签提前截断的 mXSS 风险（无 DOMParser 环境走 escapeHtml Fail-Closed 安全降级）；
 * - 加载方向 `quillHtmlToWangEditorHtml` 将受保护 `/dlid/{id}/1` 图片转为离线透明 1x1 GIF 占位
 *   （`#oa-file-id=<id>`）并标记 `data-file-id`，确保编辑态首次挂载零裸网络请求、零 `?token=`，
 *   且 wangEditor Slate 内部模型（仅保留 `src`/`alt`/`data-href`/`style`）完整保留图片身份不丢失；
 * - 保存出口 `wangEditorToQuillHtml` 剥离历史脏数据残留的 `[?&]token=...` 查询参数，
 *   并将编辑态占位或会话 `blob:` 图片无损还原为无查询串的规范 `/dlid/{id}/1` 路径；
 * - 严守调用顺序铁律：外部 HTML 进入编辑器前，必须先经本适配层转换，再经 `sanitizeHtml(...)`
 *   作为最后一道工序净化。
 */
import { buildFileUrlById } from '@/api/file-url'
import { escapeHtml } from '@/core/utils/escapeHtml'
import {
  buildProtectedImgPlaceholderSrc,
  extractProtectedDlidFileId,
  extractProtectedPlaceholderFileId,
  stripQueryTokenFromUrl
} from '@/core/utils/sanitizeHtml'

export { stripQueryTokenFromUrl }

/** Quill 对齐 class → 内联 text-align 值（quill.core.css 规则） */
const ALIGN_CLASS_MAP: Record<string, string> = {
  'ql-align-center': 'center',
  'ql-align-right': 'right',
  'ql-align-justify': 'justify'
}

/** Quill 字号 class → 内联 font-size 值（quill.core.css：0.75em / 1.5em / 2.5em） */
const SIZE_CLASS_MAP: Record<string, string> = {
  'ql-size-small': '0.75em',
  'ql-size-large': '1.5em',
  'ql-size-huge': '2.5em'
}

/** Quill 字体 class → 内联 font-family 值（quill.core.css） */
const FONT_CLASS_MAP: Record<string, string> = {
  'ql-font-serif': 'Georgia, Times New Roman, serif',
  'ql-font-monospace': 'Monaco, Courier New, monospace'
}

/** 单个缩进级别对应的 padding-left（quill.core.css：每级 3em） */
const INDENT_UNIT_EM = 3

/** 内联 text-align 值 → Quill 对齐 class（保存方向） */
const ALIGN_STYLE_TO_CLASS: Record<string, string> = {
  center: 'ql-align-center',
  right: 'ql-align-right',
  justify: 'ql-align-justify'
}

/** 内联 font-size 值 → Quill 字号 class（保存方向，容差 0.01em） */
const SIZE_STYLE_TO_CLASS: Array<{ value: number; className: string }> = [
  { value: 0.75, className: 'ql-size-small' },
  { value: 1.5, className: 'ql-size-large' },
  { value: 2.5, className: 'ql-size-huge' }
]

/** 需在进出边界剥离残留 token 查询参数的 URL 属性 */
const URL_ATTRS_TO_STRIP_TOKEN = ['src', 'href', 'data-href'] as const

/** 解析 style 属性为声明 Map（小写属性名，保留原始色值字面量避免 jsdom 颜色规范化） */
function parseStyleDeclarations(style: string | null | undefined): Map<string, string> {
  const declarations = new Map<string, string>()
  if (!style) return declarations
  style.split(';').forEach((declaration) => {
    const index = declaration.indexOf(':')
    if (index <= 0) return
    const name = declaration.slice(0, index).trim().toLowerCase()
    const value = declaration.slice(index + 1).trim()
    if (name && value) declarations.set(name, value)
  })
  return declarations
}

/** 序列化 style 声明 Map（保持插入顺序，末项不带分号） */
function serializeStyleDeclarations(declarations: Map<string, string>): string {
  return Array.from(declarations.entries())
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ')
}

/** 合并 class 列表（去重且保持顺序） */
function mergeClassNames(current: string | null | undefined, additions: string[]): string {
  const list = (current ?? '')
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean)
  additions.forEach((item) => {
    if (item && !list.includes(item)) list.push(item)
  })
  return list.join(' ')
}

/** 顶层允许被自动包裹进 `<p>` 的行内元素（wangEditor 5 顶层仅接受块级节点，DEF-P3-002） */
const TOP_LEVEL_INLINE_TAGS = new Set([
  'a',
  'b',
  'i',
  'u',
  's',
  'em',
  'strong',
  'span',
  'font',
  'strike',
  'del',
  'ins',
  'sub',
  'sup',
  'code',
  'mark',
  'small',
  'br'
])

/** 额外需包裹的顶层媒体元素：顶层裸 <img> 会令 wangEditor setHtml→insertFragment 抛 null.length */
const TOP_LEVEL_MEDIA_TAGS = new Set(['img'])

function isTopLevelInlineNode(node: ChildNode, includeMedia: boolean): boolean {
  if (node.nodeType === Node.TEXT_NODE) return true
  if (node.nodeType !== Node.ELEMENT_NODE) return false
  const tag = (node as Element).tagName.toLowerCase()
  return TOP_LEVEL_INLINE_TAGS.has(tag) || (includeMedia && TOP_LEVEL_MEDIA_TAGS.has(tag))
}

/** 是否为仅含空白的文本节点 */
function isBlankText(node: ChildNode): boolean {
  return node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() === ''
}

/**
 * 将 body 顶层连续的裸文本/行内元素归整进 `<p>`（DEF-P3-002）：
 * 防止 wangEditor 5 抛 `Text node parent is Editor` 导致编辑区留白。
 * 仅含空白文本的连续段落保持原样；块级元素不触碰；`includeMedia` 为真时顶层 `<img>` 同样包裹。
 */
function wrapTopLevelInlineRuns(body: HTMLElement, includeMedia: boolean): void {
  const doc = body.ownerDocument
  const children = Array.from(body.childNodes)
  let run: ChildNode[] = []
  const flush = () => {
    if (run.length === 0) return
    const current = run
    run = []
    if (current.every(isBlankText)) return
    const paragraph = doc.createElement('p')
    body.insertBefore(paragraph, current[0])
    current.forEach((node) => paragraph.appendChild(node))
  }
  for (const node of children) {
    if (isTopLevelInlineNode(node, includeMedia)) run.push(node)
    else flush()
  }
  flush()
}

/** 基于离屏 DOMParser 遍历并变换全部元素节点（无 DOM 环境安全降级为 escapeHtml） */
function transformHtmlElements(
  html: string,
  transform: (el: Element) => void,
  normalizeBody?: (body: HTMLElement) => void
): string {
  if (!html) return ''
  if (typeof DOMParser === 'undefined') {
    return escapeHtml(html)
  }
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  if (normalizeBody) normalizeBody(doc.body)
  const elements = Array.from(doc.body.querySelectorAll('*'))
  for (const el of elements) {
    transform(el)
  }
  return doc.body.innerHTML
}

/** 加载方向 URL 处理：剥离残留查询串 token，并将受保护 `/dlid/{id}/1` 图片转为编辑态离线占位 src */
function sanitizeIncomingEditorUrls(el: Element): void {
  const tagName = el.tagName.toLowerCase()
  for (const attr of URL_ATTRS_TO_STRIP_TOKEN) {
    const rawVal = el.getAttribute(attr)
    if (!rawVal) continue
    const cleaned = stripQueryTokenFromUrl(rawVal)
    if (tagName === 'img' && attr === 'src') {
      const protectedFileId = extractProtectedDlidFileId(cleaned)
      if (protectedFileId) {
        const placeholderSrc = buildProtectedImgPlaceholderSrc(protectedFileId)
        el.setAttribute('data-file-id', protectedFileId)
        if (placeholderSrc) {
          el.setAttribute('src', placeholderSrc)
        } else {
          el.removeAttribute('src')
        }
        continue
      }
    }
    if (cleaned !== rawVal) {
      el.setAttribute(attr, cleaned)
    }
  }
  // 兼容仅带 data-file-id 而无 src 的已净化图片节点进入编辑态
  if (tagName === 'img' && !el.getAttribute('src')) {
    const markedId = el.getAttribute('data-file-id')?.trim() ?? ''
    const placeholderSrc = markedId ? buildProtectedImgPlaceholderSrc(markedId) : ''
    if (placeholderSrc) {
      el.setAttribute('src', placeholderSrc)
    }
  }
}

/** 保存方向 URL 处理：将编辑态离线占位或会话 blob: 图片还原为无 token 规范 `/dlid/{id}/1`，并剥离所有残留 token */
function sanitizeOutgoingQuillUrls(el: Element): void {
  const tagName = el.tagName.toLowerCase()
  if (tagName === 'img') {
    const src = el.getAttribute('src') ?? ''
    const placeholderId = extractProtectedPlaceholderFileId(src)
    if (placeholderId) {
      el.setAttribute('src', buildFileUrlById(placeholderId))
      el.removeAttribute('data-file-id')
    } else {
      const fileId = el.getAttribute('data-file-id')?.trim() ?? ''
      if (fileId && (!src || src.toLowerCase().startsWith('blob:'))) {
        el.setAttribute('src', buildFileUrlById(fileId))
        el.removeAttribute('data-file-id')
      }
    }
  }
  for (const attr of URL_ATTRS_TO_STRIP_TOKEN) {
    const rawVal = el.getAttribute(attr)
    if (!rawVal) continue
    const cleaned = stripQueryTokenFromUrl(rawVal)
    if (cleaned !== rawVal) {
      el.setAttribute(attr, cleaned)
    }
  }
}

/**
 * 加载方向：Quill HTML → wangEditor HTML
 * 把 ql-align-* / ql-indent-N / ql-size-* / ql-font-* class 追加为等价内联样式，
 * 剥离历史脏数据残留 `?token=`，并将受保护 `/dlid/{id}/1` 图片转为离线占位 src 供 Slate 保真承载。
 */
export function quillHtmlToWangEditorHtml(
  html: string,
  options: { wrapTopLevelMedia?: boolean } = {}
): string {
  const includeMedia = options.wrapTopLevelMedia === true
  return transformHtmlElements(
    html,
    (el) => {
      sanitizeIncomingEditorUrls(el)

      const className = el.getAttribute('class')
      if (!className) return
      const classes = className.split(/\s+/).filter(Boolean)
      const additions: string[] = []
      const declarations = parseStyleDeclarations(el.getAttribute('style'))

      classes.forEach((item) => {
        const alignValue = ALIGN_CLASS_MAP[item]
        if (alignValue) {
          declarations.set('text-align', alignValue)
          additions.push(item)
          return
        }
        const sizeValue = SIZE_CLASS_MAP[item]
        if (sizeValue) {
          declarations.set('font-size', sizeValue)
          additions.push(item)
          return
        }
        const fontValue = FONT_CLASS_MAP[item]
        if (fontValue) {
          declarations.set('font-family', fontValue)
          additions.push(item)
          return
        }
        const indentMatch = item.match(/^ql-indent-(\d+)$/)
        if (indentMatch) {
          const level = Number(indentMatch[1])
          if (level > 0) {
            declarations.set('padding-left', `${level * INDENT_UNIT_EM}em`)
            additions.push(item)
          }
        }
      })

      if (additions.length === 0) return
      el.setAttribute('style', serializeStyleDeclarations(declarations))
      el.setAttribute('class', mergeClassNames(className, additions))
    },
    (body) => wrapTopLevelInlineRuns(body, includeMedia)
  )
}

/** 从 em 数值中解析缩进级别（容差 0.05em，无法整除返回 0） */
function parseIndentLevel(emValue: string): number {
  const match = emValue.trim().match(/^(-?[\d.]+)em$/i)
  if (!match) return 0
  const value = Number(match[1])
  if (!Number.isFinite(value) || value <= 0) return 0
  const level = Math.round(value / INDENT_UNIT_EM)
  return Math.abs(value - level * INDENT_UNIT_EM) <= 0.05 ? level : 0
}

/**
 * 保存方向：wangEditor HTML → Quill HTML
 * 把内联 text-align / padding-left(margin-left) / font-size / font-family 回写为 ql-* class，
 * 清理 wangEditor slate 内部空 data-href=""，强制剥离残留 `[?&]token=`，
 * 并将编辑态受保护图片占位/会话 `blob:` 无损还原为规范 `/dlid/{id}/1`。
 */
export function wangEditorToQuillHtml(html: string): string {
  return transformHtmlElements(html, (el) => {
    // 清理 wangEditor 内部属性：空 data-href
    const dataHref = el.getAttribute('data-href')
    if (dataHref !== null && dataHref.trim() === '') {
      el.removeAttribute('data-href')
    }

    // 保存出口强制还原受保护占位/blob: 并剥离任何残留 ?token= 查询参数
    sanitizeOutgoingQuillUrls(el)

    const declarations = parseStyleDeclarations(el.getAttribute('style'))
    const additions: string[] = []

    const textAlign = declarations.get('text-align')?.trim().toLowerCase()
    if (textAlign && ALIGN_STYLE_TO_CLASS[textAlign]) {
      additions.push(ALIGN_STYLE_TO_CLASS[textAlign])
    }

    const indentValue = declarations.get('padding-left') ?? declarations.get('margin-left')
    if (indentValue) {
      const level = parseIndentLevel(indentValue)
      if (level > 0) additions.push(`ql-indent-${level}`)
    }

    const fontSize = declarations.get('font-size')?.trim().toLowerCase()
    if (fontSize) {
      const match = fontSize.match(/^([\d.]+)em$/)
      if (match) {
        const value = Number(match[1])
        const matched = SIZE_STYLE_TO_CLASS.find((item) => Math.abs(item.value - value) <= 0.01)
        if (matched) additions.push(matched.className)
      }
    }

    const fontFamily = declarations.get('font-family')?.trim().toLowerCase() ?? ''
    if (fontFamily.includes('serif')) additions.push('ql-font-serif')
    if (fontFamily.includes('mono')) additions.push('ql-font-monospace')

    if (additions.length === 0) return
    el.setAttribute('class', mergeClassNames(el.getAttribute('class'), additions))
  })
}
