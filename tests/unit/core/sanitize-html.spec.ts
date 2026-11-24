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

  it('SEC-010：剥离全局 id 属性（防 DOM Clobbering）并收紧 data-* 为受控白名单', () => {
    const dirty = [
      '<a id="oaRuntimeConfig" href="https://oa.example.com" data-href="https://oa.example.com/a" data-w-e-type="evil" data-custom="x">链接</a>',
      '<a data-href="javascript:alert(1)">危险 data-href</a>',
      '<img id="cookie" src="/oa/dlfile/a.png" data-file-id="12345" data-evil="1" alt="图">'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('id="oaRuntimeConfig"')
    expect(clean).not.toContain('id="cookie"')
    expect(clean).not.toContain('data-w-e-type')
    expect(clean).not.toContain('data-custom')
    expect(clean).not.toContain('data-evil')
    expect(clean).not.toContain('javascript:')
    expect(clean).toContain('data-file-id="12345"')
    expect(clean).toContain('data-href="https://oa.example.com/a"')
  })

  it('SEC-011：禁绝一切 CSS url() / image-set() / -webkit-image-set() 与定位遮罩样式，保留安全排版白名单', () => {
    const dirty = [
      '<div style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; inset: 0; z-index: 99999; transform: scale(2); filter: blur(2px); background-image: url(\'https://tracker.evil/pixel.png\'); color: #1a2b3c; padding-left: 3em;">遮罩</div>',
      "<p style=\"background: image-set('https://tracker.evil/1x.png' 1x); background-color: -webkit-image-set('https://tracker.evil/2x.png' 2x); font-size: 14px; text-align: right;\">信标</p>",
      '<span style="color: \\75rl(/oa/sm/logout); font-weight: bold;">转义混淆</span>'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('position')
    expect(clean).not.toMatch(/(?:^|[;\s"])top\s*:/)
    expect(clean).not.toMatch(/(?:^|[;\s"])left\s*:/)
    expect(clean).not.toMatch(/(?:^|[;\s"])right\s*:/)
    expect(clean).not.toMatch(/(?:^|[;\s"])bottom\s*:/)
    expect(clean).not.toContain('inset')
    expect(clean).not.toContain('z-index')
    expect(clean).not.toContain('transform')
    expect(clean).not.toContain('filter')
    expect(clean).not.toContain('url(')
    expect(clean).not.toContain('image-set(')
    expect(clean).not.toContain('tracker.evil')
    expect(clean).not.toContain('/oa/sm/logout')
    expect(clean).toContain('color: #1a2b3c')
    expect(clean).toContain('padding-left: 3em')
    expect(clean).toContain('font-size: 14px')
    expect(clean).toContain('text-align: right')
    expect(clean).toContain('font-weight: bold')
  })

  it('SEC-012：阻断协议相对 URL //evil 与反斜杠 /\\、\\ 混淆，放行合法相对与 https 路径', () => {
    const dirty = [
      '<img src="//evil.example.com/pixel.png" alt="双斜杠">',
      '<a href="//evil.example.com/phish">双斜杠链接</a>',
      '<a href="/\\evil.example.com/phish">反斜杠1</a>',
      '<img src="\\evil.example.com\\a.png" alt="反斜杠2">',
      '<a href="https://oa.example.com/ok">合法外链</a>',
      '<img src="/oa/dlfile/2026/ok.png" alt="合法相对图">'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('evil.example.com')
    expect(clean).toContain('href="https://oa.example.com/ok"')
    expect(clean).toContain('src="/oa/dlfile/2026/ok.png"')
  })

  it('SEC-001/002：首次插入 DOM 前同步剥离 URL 查询串 token= 并移除受保护 /dlid/ 图片网络 src', () => {
    const dirty = [
      '<img src="/oa/dlid/888/1?token=SECRET-1" alt="受保护历史图">',
      '<img src="/oa/dlid/999/1" alt="受保护无token图">',
      '<img src="/oa/dlfile/2026/a.jpg?token=SECRET-2" alt="公共图1">',
      '<img src="/oa/dlfile/2026/b.jpg?w=100&token=SECRET-3&h=200#p1" alt="公共图2">',
      '<a href="/oa/dlfile/2026/doc.pdf?foo=1&token=SECRET-4" data-href="/oa/dlfile/2026/doc2.pdf?token=SECRET-5">附件</a>',
      '<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#oa-file-id=888" alt="合法编辑占位">',
      '<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#oa-file-id=bad%22%3E%3Cscript%3E" alt="恶意伪造占位">'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('token=')
    expect(clean).not.toContain('SECRET-')
    expect(clean).not.toContain('/dlid/')

    const doc = new DOMParser().parseFromString(clean, 'text/html')
    const imgs = Array.from(doc.body.querySelectorAll('img'))
    expect(imgs.length).toBe(6)

    // 1. 受保护 /dlid/ 图片在首次 DOM 渲染前即移除网络 src 并写入 data-file-id
    expect(imgs[0].getAttribute('src')).toBeNull()
    expect(imgs[0].getAttribute('data-file-id')).toBe('888')
    expect(imgs[1].getAttribute('src')).toBeNull()
    expect(imgs[1].getAttribute('data-file-id')).toBe('999')

    // 2. /dlfile/ 图片首次挂载即剥离 token= 并保留正常查询参数与 hash
    expect(imgs[2].getAttribute('src')).toBe('/oa/dlfile/2026/a.jpg')
    expect(imgs[3].getAttribute('src')).toBe('/oa/dlfile/2026/b.jpg?w=100&h=200#p1')

    // 3. 链接 href 与 data-href 同步剥离 token=
    const link = doc.body.querySelector('a')
    expect(link?.getAttribute('href')).toBe('/oa/dlfile/2026/doc.pdf?foo=1')
    expect(link?.getAttribute('data-href')).toBe('/oa/dlfile/2026/doc2.pdf')

    // 4. 合法编辑占位放行，畸形伪造占位被移除 src
    expect(imgs[4].getAttribute('src')).toContain('#oa-file-id=888')
    expect(imgs[5].getAttribute('src')).toBeNull()
  })

  it('SEC-001/002：阻断百分比编码 ?%74oken= / ?%54OKEN= 与 WHATWG \\t/编码段/.. 路径混淆绕过', () => {
    const dirty = [
      '<img src="/oa/dlfile/a.png?%74oken=FIXTURE" alt="编码token1">',
      '<img src="/oa/dlfile/b.png?w=80&%54OKEN=FIXTURE&h=60#top" alt="编码token2">',
      '<img src="/oa/dl&#9;id/888/1" alt="tab混淆dlid">',
      '<img src="/oa/dl%69d/888/1?%74oken=FIXTURE" alt="编码段dlid">',
      '<img src="/oa/x/../dlid/888/1?t%6fken=FIXTURE" alt="路径归约dlid">',
      '<a href="/oa/dlfile/doc.pdf?%2574oken=FIXTURE&page=2">双重编码链接</a>'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('FIXTURE')
    expect(clean).not.toContain('%74oken')
    expect(clean).not.toContain('%54OKEN')
    expect(clean).not.toContain('t%6fken')
    expect(clean).not.toContain('/dlid/')
    expect(clean).not.toContain('dl%69d')
    expect(clean).not.toContain('\t')

    const doc = new DOMParser().parseFromString(clean, 'text/html')
    const imgs = Array.from(doc.body.querySelectorAll('img'))
    expect(imgs.length).toBe(5)

    // /dlfile/ 剥离所有百分比编码 token 变体并保留其他参数与 hash
    expect(imgs[0].getAttribute('src')).toBe('/oa/dlfile/a.png')
    expect(imgs[1].getAttribute('src')).toBe('/oa/dlfile/b.png?w=80&h=60#top')

    // tab / 百分比编码段 / ../ 路径归约均识别为受保护 /dlid/888/1，移除网络 src 并写入 data-file-id
    for (const protectedImg of [imgs[2], imgs[3], imgs[4]]) {
      expect(protectedImg.getAttribute('src')).toBeNull()
      expect(protectedImg.getAttribute('data-file-id')).toBe('888')
    }

    const link = doc.body.querySelector('a')
    expect(link?.getAttribute('href')).toBe('/oa/dlfile/doc.pdf?page=2')
  })

  it('SEC-001/002：阻断 Spring UrlPathHelper 分号矩阵参数（;v=1 / %3b / ..;v=1 / 多斜杠）绕过', () => {
    const dirty = [
      '<img src="/oa/dlid;v=1/888/1?%74oken=FIXTURE" alt="矩阵1">',
      '<img src="/oa/dlid;v=1/888;k=2/1;m=3" alt="矩阵2">',
      '<img src="/oa/dlid%3bv=1/888/1" alt="编码分号">',
      '<img src="/oa/x/..;v=1/dlid/888/1" alt="归约分号">',
      '<img src="/oa//dlid//888//1" alt="多斜杠">',
      '<img src="/oa/dlid;v=1/bad$id/1" alt="畸形ID分号">'
    ].join('')

    const clean = sanitizeHtml(dirty)
    expect(clean).not.toContain('FIXTURE')
    expect(clean).not.toContain('%74oken')
    expect(clean).not.toContain('dlid')
    expect(clean).not.toContain(';v=1')

    const doc = new DOMParser().parseFromString(clean, 'text/html')
    const imgs = Array.from(doc.body.querySelectorAll('img'))
    expect(imgs.length).toBe(6)

    for (const validImg of imgs.slice(0, 5)) {
      expect(validImg.getAttribute('src')).toBeNull()
      expect(validImg.getAttribute('data-file-id')).toBe('888')
    }
    // 畸形 ID 同样移除网络 src 且不写入非法 data-file-id
    expect(imgs[5].getAttribute('src')).toBeNull()
    expect(imgs[5].getAttribute('data-file-id')).toBeNull()
  })

  it('SEC-012：无 DOMParser 环境走 escapeHtml Fail-Closed 全量实体转义', () => {
    const originalParser = globalThis.DOMParser
    Object.defineProperty(globalThis, 'DOMParser', {
      value: undefined,
      configurable: true,
      writable: true
    })
    try {
      const result = sanitizeHtml('<p>文本</p><img src=x onerror="alert(1)">')
      expect(result).toBe('&lt;p&gt;文本&lt;/p&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt;')
      expect(result).not.toContain('<img')
      expect(result).not.toContain('<p>')
    } finally {
      Object.defineProperty(globalThis, 'DOMParser', {
        value: originalParser,
        configurable: true,
        writable: true
      })
    }
  })
})
