/**
 * Quill HTML 与 wangEditor HTML 双向适配层（D6.1，任务卡 T-0020 / LI-034）
 *
 * T-0035：经 Owner 拍板由 `src/modules/info/components/` 移入公共层
 * `src/components/rich-text/`，供 info 模块与 `src/flow/dynamic-form/`
 * 富文本 widget 共用；函数实现零改动。
 *
 * 背景（docs/decisions.md D6.1 与 docs/phase0-print-and-globals.md 第二部分实测）：
 * - 加载方向：旧系统正文为 Quill HTML（ql-align-* / ql-indent-N / ql-size-* / ql-font-* class），
 *   wangEditor 不识别这些 class，直接加载会丢格式；需转换为等价内联样式后再进编辑器；
 * - 保存方向：新编辑器输出内联样式，灰度期旧前端只读展示依赖 quill.core.css 的 class 规则，
 *   需把内联样式回写为 ql-* class，保证旧前端展示不丢格式；
 * - 本模块只做 class/样式映射与内部属性清理，不改写正文文本与结构；
 * - 实现为正则级标签变换，输入为后端生成的 Quill HTML（结构规整），
 *   不对任意畸形 HTML 做保证。
 */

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

/** 匹配起始标签（不含闭合标签，因闭合标签 '<' 后为 '/'） */
const TAG_PATTERN = /<([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^>]*?)?)(\/?)>/g

/** 匹配标签内的 name="value" / name='value' / name=value 属性 */
const ATTR_PATTERN = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g

/** 解析标签属性串为 Map（保留原始顺序无关紧要，仅 class/style 参与变换） */
function parseAttrs(attrText: string): Map<string, string> {
  const attrs = new Map<string, string>()
  if (!attrText) return attrs
  ATTR_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = ATTR_PATTERN.exec(attrText)) !== null) {
    const name = match[1]
    const value = match[2] ?? match[3] ?? match[4] ?? ''
    if (!attrs.has(name)) attrs.set(name, value)
  }
  return attrs
}

/** 解析 style 属性为声明 Map（小写属性名，保留原值） */
function parseStyleDeclarations(style: string | undefined): Map<string, string> {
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
function mergeClassNames(current: string | undefined, additions: string[]): string {
  const list = (current ?? '')
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean)
  additions.forEach((item) => {
    if (item && !list.includes(item)) list.push(item)
  })
  return list.join(' ')
}

/** 转义属性值中的双引号，保证重建标签合法 */
function escapeAttrValue(value: string): string {
  return value.replace(/"/g, '&quot;')
}

/** 重建起始标签 */
function rebuildTag(tagName: string, attrs: Map<string, string>, selfClosing: boolean): string {
  const parts: string[] = []
  attrs.forEach((value, name) => {
    parts.push(`${name}="${escapeAttrValue(value)}"`)
  })
  const attrText = parts.length > 0 ? ' ' + parts.join(' ') : ''
  return `<${tagName}${attrText}${selfClosing ? '/' : ''}>`
}

/** 遍历并变换所有起始标签 */
function transformHtmlTags(
  html: string,
  transform: (tagName: string, attrs: Map<string, string>) => void
): string {
  if (!html) return ''
  return html.replace(TAG_PATTERN, (_full, tagName: string, attrText: string, slash: string) => {
    const attrs = parseAttrs(attrText)
    transform(tagName, attrs)
    return rebuildTag(tagName, attrs, slash === '/')
  })
}

/**
 * 加载方向：Quill HTML → wangEditor HTML
 * 把 ql-align-* / ql-indent-N / ql-size-* / ql-font-* class 追加为等价内联样式，
 * 原 class 与内联 color/background 样式原样保留（内联样式优先级更高，展示不变）
 */
export function quillHtmlToWangEditorHtml(html: string): string {
  return transformHtmlTags(html, (_tagName, attrs) => {
    const className = attrs.get('class')
    if (!className) return
    const classes = className.split(/\s+/).filter(Boolean)
    const additions: string[] = []
    const declarations = parseStyleDeclarations(attrs.get('style'))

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
    attrs.set('style', serializeStyleDeclarations(declarations))
    attrs.set('class', mergeClassNames(className, additions))
  })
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
 * 并清理 wangEditor slate 内部属性 data-href=""（phase0 实测：保存 HTML 会多出该空属性）
 */
export function wangEditorToQuillHtml(html: string): string {
  return transformHtmlTags(html, (_tagName, attrs) => {
    // 清理 wangEditor 内部属性：空 data-href
    const dataHref = attrs.get('data-href')
    if (dataHref !== undefined && dataHref.trim() === '') {
      attrs.delete('data-href')
    }

    const declarations = parseStyleDeclarations(attrs.get('style'))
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
    attrs.set('class', mergeClassNames(attrs.get('class'), additions))
  })
}
