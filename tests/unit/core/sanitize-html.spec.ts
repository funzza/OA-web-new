import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'

describe('安全 HTML 净化纯函数 (sanitizeHtml.ts)', () => {
  it('空值、null 与 undefined 安全返回空字符串', () => {
    expect(sanitizeHtml('')).toBe('')
    expect(sanitizeHtml(null)).toBe('')
    expect(sanitizeHtml(undefined)).toBe('')
  })

  it('剥离 <script>/<iframe>/<object>/<embed>/<form>/<svg>/<style> 等高危标签及其子树', () => {
    const dirty = [
      '<p>正常段落</p>',
      '<script>window.__xss = 1;</script>',
      '<iframe src="https://evil.example.com"></iframe>',
      '<object data="evil.swf"></object>',
      '<embed src="evil.swf" />',
      '<form action="https://evil.example.com"><input name="pwd" /><button>提交</button></form>',
      '<svg onload="alert(1)"><circle r="10" /></svg>',
      '<style>body { display: none; }</style>',
      '<div>安全尾部</div>'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).toContain('<p>正常段落</p>')
    expect(clean).toContain('<div>安全尾部</div>')
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('__xss')
    expect(clean).not.toContain('<iframe')
    expect(clean).not.toContain('<object')
    expect(clean).not.toContain('<embed')
    expect(clean).not.toContain('<form')
    expect(clean).not.toContain('<input')
    expect(clean).not.toContain('<svg')
    expect(clean).not.toContain('<style')
  })

  it('剥离所有 on* 事件属性（大小写混合）与 srcdoc 属性', () => {
    const dirty =
      '<div onclick="alert(1)" ONMOUSEOVER="steal()" title="提示"><img src="https://example.com/a.png" onerror="alert(2)" alt="图片"></div>'
    const clean = sanitizeHtml(dirty)
    expect(clean).toContain('title="提示"')
    expect(clean).toContain('src="https://example.com/a.png"')
    expect(clean).toContain('alt="图片"')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('onmouseover')
    expect(clean).not.toContain('onerror')
    expect(clean).not.toContain('alert')
  })

  it('拦截 javascript: / vbscript: / data:text/html 等危险 URI（含空白、实体与控制字符混淆）', () => {
    const dirty = [
      '<a href="javascript:alert(1)">链接1</a>',
      '<a href="&#106;&#97;vascript:alert(2)">链接2</a>',
      '<a href="java\t\nscript:alert(3)">链接3</a>',
      '<a href="vbscript:msgbox(1)">链接4</a>',
      '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">链接5</a>',
      '<img src="javascript:alert(4)" alt="坏图">',
      '<img src="data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIi8+" alt="svg图">',
      '<a href="https://oa.example.com/doc" target="_blank">安全外链</a>',
      '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" alt="安全位图">'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('javascript:')
    expect(clean).not.toContain('vbscript:')
    expect(clean).not.toContain('data:text/html')
    expect(clean).not.toContain('data:image/svg')
    expect(clean).toContain('href="https://oa.example.com/doc"')
    expect(clean).toContain('rel="noopener noreferrer"')
    expect(clean).toContain('data:image/png;base64,')
  })

  it('保留富文本常见排版标签、表格 colspan/rowspan、Quill ql-* class 与安全内联样式，剥离危险 CSS expression', () => {
    const rich = [
      '<h2 class="ql-align-center">通知标题</h2>',
      '<p class="ql-indent-1 ql-size-large" style="text-align: center; font-size: 16px; width: expression(alert(1)); background-image: url(javascript:alert(2))">',
      '<strong>加粗</strong><em>斜体</em><u>下划线</u>',
      '</p>',
      '<table><thead><tr><th colspan="2">表头</th></tr></thead><tbody><tr><td rowspan="2">单元格</td><td>内容</td></tr></tbody></table>'
    ].join('')

    const clean = sanitizeHtml(rich)
    expect(clean).toContain('class="ql-align-center"')
    expect(clean).toContain('class="ql-indent-1 ql-size-large"')
    expect(clean).toContain('text-align: center')
    expect(clean).toContain('font-size: 16px')
    expect(clean).not.toContain('expression(')
    expect(clean).not.toContain('javascript:')
    expect(clean).toContain('<th colspan="2">表头</th>')
    expect(clean).toContain('<td rowspan="2">单元格</td>')
  })
})
