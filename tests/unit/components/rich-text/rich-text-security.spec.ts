import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { httpClient } from '@/core/http/instance'
import { clearProtectedMediaCache } from '@/core/platform/protectedMedia'
import { PROTECTED_IMG_PLACEHOLDER_PREFIX, sanitizeHtml } from '@/core/utils/sanitizeHtml'
import {
  quillHtmlToWangEditorHtml,
  stripQueryTokenFromUrl,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'
import {
  extractProtectedDlidFileId,
  useProtectedRichHtmlHydrator
} from '@/components/rich-text/useProtectedRichHtmlHydrator'
import * as fileApi from '@/api/file'
import { installObjectUrlMock } from '../../../helpers'

vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

interface MockEditorHandle {
  getHtml: () => string
  setHtml: (next: string) => void
  disable: () => void
  enable: () => void
  blur: () => void
  deselect: () => void
  destroy: () => void
  isDestroyed: boolean
}

const mockEditorState = {
  html: '',
  defaultHtml: '',
  handle: null as MockEditorHandle | null,
  triggerChange: null as (() => void) | null,
  config: null as {
    MENU_CONF?: {
      uploadImage?: {
        customUpload?: (
          file: File,
          insertFn: (url: string, alt?: string, href?: string) => void
        ) => Promise<void>
      }
    }
  } | null,
  setHtml: vi.fn((next: string) => {
    mockEditorState.html = next
  }),
  disable: vi.fn(),
  enable: vi.fn(),
  destroy: vi.fn()
}

/** 模拟 wangEditor parseElemHtml + elemToHtml 真实行为（仅保留 src/alt/data-href/style，丢弃 data-file-id） */
function simulateWangEditorRoundtripHtml(inputHtml: string): string {
  const doc = new DOMParser().parseFromString(inputHtml, 'text/html')
  for (const img of Array.from(doc.body.querySelectorAll('img'))) {
    const src = img.getAttribute('src') ?? ''
    const alt = img.getAttribute('alt') ?? ''
    const dataHref = img.getAttribute('data-href') ?? ''
    const style = img.getAttribute('style') ?? ''
    const replacement = doc.createElement('img')
    replacement.setAttribute('src', src)
    replacement.setAttribute('alt', alt)
    replacement.setAttribute('data-href', dataHref)
    if (style) replacement.setAttribute('style', style)
    img.replaceWith(replacement)
  }
  return doc.body.innerHTML
}

vi.mock('@wangeditor/editor-for-vue', () => ({
  Toolbar: defineComponent({
    name: 'MockToolbar',
    template: '<div class="mock-toolbar" />'
  }),
  Editor: defineComponent({
    name: 'MockEditor',
    props: {
      modelValue: { type: String, default: '' },
      defaultHtml: { type: String, default: '' },
      defaultConfig: { type: Object, default: () => ({}) }
    },
    emits: ['update:modelValue', 'on-created', 'on-change'],
    setup(props, { emit }) {
      const domHtml = ref(simulateWangEditorRoundtripHtml(props.defaultHtml || props.modelValue))
      mockEditorState.defaultHtml = props.defaultHtml
      mockEditorState.html = simulateWangEditorRoundtripHtml(props.defaultHtml)
      mockEditorState.config = props.defaultConfig as typeof mockEditorState.config
      const fakeEditor: MockEditorHandle = {
        getHtml: () => mockEditorState.html,
        setHtml: (next: string) => {
          mockEditorState.setHtml(next)
          mockEditorState.html = simulateWangEditorRoundtripHtml(next)
          domHtml.value = mockEditorState.html
        },
        disable: mockEditorState.disable,
        blur: vi.fn(),
        deselect: vi.fn(),
        enable: mockEditorState.enable,
        destroy: mockEditorState.destroy,
        isDestroyed: false
      }
      mockEditorState.handle = fakeEditor
      mockEditorState.triggerChange = () => emit('on-change', fakeEditor)
      emit('on-created', fakeEditor)
      return () =>
        h('div', {
          class: 'mock-editor-dom',
          innerHTML: domHtml.value
        })
    }
  })
}))

import OaRichText from '@/modules/info/components/OaRichText.vue'
import RichEditorWidget from '@/flow/dynamic-form/widgets/RichEditorWidget.vue'

describe('T-0083 quillCompat 离屏 DOMParser 防 mXSS 与残留 token 剥离 (SEC-001/002/014)', () => {
  it('属性值内嵌 > 不会触发正则标签截断 mXSS', () => {
    const payload = '<p class="ql-align-center" title="1 > 0 <img src=x onerror=alert(1)>">正文</p>'
    const toWang = quillHtmlToWangEditorHtml(payload)
    const sanitized = sanitizeHtml(toWang)
    const backToQuill = wangEditorToQuillHtml(sanitized)

    const doc = new DOMParser().parseFromString(backToQuill, 'text/html')
    expect(doc.body.querySelectorAll('img').length).toBe(0)
    const p = doc.body.querySelector('p')
    expect(p).not.toBeNull()
    expect(p?.getAttribute('title')).toBe('1 > 0 <img src=x onerror=alert(1)>')
    expect(p?.className).toContain('ql-align-center')
  })

  it('stripQueryTokenFromUrl 与 wangEditorToQuillHtml 剥离残留 ?token= / &token=（含 %74oken 等编码变体）且保留其余参数与 hash', () => {
    expect(stripQueryTokenFromUrl('/oa/dlid/101/1?token=secret-123')).toBe('/oa/dlid/101/1')
    expect(stripQueryTokenFromUrl('/oa/dlid/101/1?foo=1&token=secret-123&bar=2#p1')).toBe(
      '/oa/dlid/101/1?foo=1&bar=2#p1'
    )
    expect(stripQueryTokenFromUrl('/oa/dlfile/a.png?TOKEN=upper')).toBe('/oa/dlfile/a.png')
    expect(stripQueryTokenFromUrl('/oa/dlfile/a.png?%74oken=FIXTURE')).toBe('/oa/dlfile/a.png')
    expect(stripQueryTokenFromUrl('/oa/dlfile/a.png?a=1&%54OKEN=FIXTURE&b=2#h1')).toBe(
      '/oa/dlfile/a.png?a=1&b=2#h1'
    )
    expect(stripQueryTokenFromUrl('/oa/dl\tid/888/1?t%6fken=FIXTURE')).toBe('/oa/dlid/888/1')

    const dirtyHtml =
      '<p style="text-align: center;"><img src="/oa/dlid/202/1?token=leak-abc" alt="图"><img src="/oa/dlfile/p.png?%74oken=FIXTURE" alt="编码图"><a href="/oa/dlfile/a.pdf?foo=1&%54OKEN=leak-def" data-href="">附件</a></p>'
    const output = wangEditorToQuillHtml(dirtyHtml)
    expect(output).not.toContain('token=')
    expect(output).not.toContain('%74oken')
    expect(output).not.toContain('%54OKEN')
    expect(output).not.toContain('FIXTURE')
    expect(output).not.toContain('leak-')
    expect(output).toContain('src="/oa/dlid/202/1"')
    expect(output).toContain('src="/oa/dlfile/p.png"')
    expect(output).toContain('href="/oa/dlfile/a.pdf?foo=1"')
    expect(output).not.toContain('data-href')
    expect(output).toContain('ql-align-center')
  })

  it('编辑态对 tab/编码段/.. 归约混淆的 /dlid/ 与 ?%74oken= 同样转占位并无损还原为规范路径', () => {
    const obfuscated =
      '<p><img src="/oa/dl&#9;id/888/1?%74oken=FIXTURE" alt="混淆1"><img src="/oa/dl%69d/889/1" alt="混淆2"><img src="/oa/x/../dlid/890/1" alt="混淆3"><img src="/oa/dlfile/a.png?%74oken=FIXTURE" alt="编码公图"></p>'
    const forEditor = sanitizeHtml(quillHtmlToWangEditorHtml(obfuscated))
    expect(forEditor).not.toContain('FIXTURE')
    expect(forEditor).not.toContain('%74oken')
    expect(forEditor).not.toContain('/dlid/')
    expect(forEditor).not.toContain('dl%69d')
    expect(forEditor).not.toContain('\t')
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}888`)
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}889`)
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}890`)
    expect(forEditor).toContain('src="/oa/dlfile/a.png"')

    const exported = wangEditorToQuillHtml(simulateWangEditorRoundtripHtml(forEditor))
    expect(exported).toContain('src="/oa/dlid/888/1"')
    expect(exported).toContain('src="/oa/dlid/889/1"')
    expect(exported).toContain('src="/oa/dlid/890/1"')
    expect(exported).toContain('src="/oa/dlfile/a.png"')
    expect(exported).not.toContain('FIXTURE')
    expect(exported).not.toContain('data:image/gif')
  })

  it('编辑态对 Spring 分号矩阵参数（;v=1 / %3b / ..;v=1）混淆 /dlid/ 转为占位并无损还原规范路径', () => {
    const matrixHtml = [
      '<p>',
      '<img src="/oa/dlid;v=1/888/1?%74oken=FIXTURE" alt="矩阵1">',
      '<img src="/oa/dlid;v=1/889;k=2/1;m=3" alt="矩阵2">',
      '<img src="/oa/dlid%3bv=1/890/1" alt="编码分号">',
      '<img src="/oa/x/..;v=1/dlid/891/1" alt="归约分号">',
      '</p>'
    ].join('')

    const forEditor = sanitizeHtml(quillHtmlToWangEditorHtml(matrixHtml))
    expect(forEditor).not.toContain('FIXTURE')
    expect(forEditor).not.toContain('dlid')
    expect(forEditor).not.toContain(';v=1')
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}888`)
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}889`)
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}890`)
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}891`)

    const exported = wangEditorToQuillHtml(simulateWangEditorRoundtripHtml(forEditor))
    expect(exported).toContain('src="/oa/dlid/888/1"')
    expect(exported).toContain('src="/oa/dlid/889/1"')
    expect(exported).toContain('src="/oa/dlid/890/1"')
    expect(exported).toContain('src="/oa/dlid/891/1"')
    expect(exported).not.toContain(';v=1')
    expect(exported).not.toContain('FIXTURE')
  })

  it('编辑态受保护 /dlid/ 图片经占位往返 wangEditor（即使丢弃 data-file-id）仍无损还原为规范 /dlid/{id}/1', () => {
    const legacy = '<p><img src="/oa/dlid/303/1?token=old-secret" alt="历史图"></p>'
    const forEditor = sanitizeHtml(quillHtmlToWangEditorHtml(legacy))
    expect(forEditor).not.toContain('token=')
    expect(forEditor).not.toContain('/dlid/')
    expect(forEditor).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}303`)

    // 经模拟 wangEditor（剥离 data-file-id 仅留 src/alt/data-href）后再导出
    const wangExport = simulateWangEditorRoundtripHtml(forEditor)
    const saved = wangEditorToQuillHtml(wangExport)
    expect(saved).toContain('src="/oa/dlid/303/1"')
    expect(saved).toContain('alt="历史图"')
    expect(saved).not.toContain('token=')
    expect(saved).not.toContain('data:image/gif')
    expect(saved).not.toContain('data-href')
  })

  it('编辑态会话 blob: 图片带有 data-file-id 时在保存出口还原为无 token 规范路径', () => {
    const html = '<p><img src="blob:http://localhost/uuid-1" data-file-id="303" alt="图"></p>'
    const output = wangEditorToQuillHtml(html)
    expect(output).not.toContain('blob:')
    expect(output).toContain('src="/oa/dlid/303/1"')
  })

  it('无 DOMParser 环境下安全降级为 escapeHtml', () => {
    const originalParser = globalThis.DOMParser
    Object.defineProperty(globalThis, 'DOMParser', {
      value: undefined,
      configurable: true,
      writable: true
    })
    try {
      expect(quillHtmlToWangEditorHtml('<img src=x onerror=alert(1)>')).toBe(
        '&lt;img src=x onerror=alert(1)&gt;'
      )
      expect(wangEditorToQuillHtml('<script>1</script>')).toBe('&lt;script&gt;1&lt;/script&gt;')
    } finally {
      Object.defineProperty(globalThis, 'DOMParser', {
        value: originalParser,
        configurable: true,
        writable: true
      })
    }
  })
})

describe('T-0083 useProtectedRichHtmlHydrator 首次挂载零泄露时序与 Blob 水合回收 (SEC-001/002)', () => {
  let urlEnv: ReturnType<typeof installObjectUrlMock>

  beforeEach(() => {
    clearProtectedMediaCache()
    urlEnv = installObjectUrlMock('blob:http://localhost/rich-')
  })

  afterEach(() => {
    clearProtectedMediaCache()
    urlEnv.restore()
    vi.restoreAllMocks()
  })

  it('extractProtectedDlidFileId 精确识别常规及 tab/编码段/.. 归约混淆的 /dlid/{id}/1，忽略 /dlfile/、data: 或 blob:', () => {
    expect(extractProtectedDlidFileId('/oa/dlid/9001/1')).toBe('9001')
    expect(extractProtectedDlidFileId('/oa/dlid/9002/1?token=stale')).toBe('9002')
    expect(extractProtectedDlidFileId('/oa/dl\tid/888/1')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/dl%69d/888/1?%74oken=FIXTURE')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/x/../dlid/888/1')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/dlid;v=1/888/1?%74oken=FIXTURE')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/dlid;v=1/888;k=2/1;m=3')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/dlid%3bv=1/888/1')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/x/..;v=1/dlid/888/1')).toBe('888')
    expect(extractProtectedDlidFileId('/oa//dlid//888//1')).toBe('888')
    expect(extractProtectedDlidFileId('/oa/dlfile/2026/a.png')).toBeNull()
    expect(extractProtectedDlidFileId('blob:http://localhost/1')).toBeNull()
    expect(extractProtectedDlidFileId(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}9001`)).toBeNull()
  })

  it('严格时序：对 ?%74oken=FIXTURE 与 /oa/dl&#9;id/888/1 在首次挂载与动态替换瞬间零泄露，水合后转为 blob:', async () => {
    let resolveFirst!: (val: { data: Blob; headers: Record<string, string> }) => void
    let resolveSecond!: (val: { data: Blob; headers: Record<string, string> }) => void
    const firstPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveFirst = r
    })
    const secondPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveSecond = r
    })
    const requestSpy = vi
      .spyOn(httpClient, 'request')
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise)

    const rawHtml = ref(
      '<p><img class="obf-dlid" src="/oa/dl&#9;id/888/1?%74oken=FIXTURE"><img class="obf-dlfile" src="/oa/dlfile/a.png?%74oken=FIXTURE"></p>'
    )
    const Host = defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        useProtectedRichHtmlHydrator(containerRef, rawHtml)
        return { containerRef, rawHtml, sanitizeHtml }
      },
      template: '<div ref="containerRef" v-html="sanitizeHtml(rawHtml)" />'
    })

    // 首次挂载瞬间（水合前）
    const wrapper = mount(Host)
    const imgDlid = wrapper.find('img.obf-dlid').element as HTMLImageElement
    const imgDlfile = wrapper.find('img.obf-dlfile').element as HTMLImageElement
    expect(imgDlid.getAttribute('src')).toBeNull()
    expect(imgDlid.getAttribute('data-file-id')).toBe('888')
    expect(imgDlfile.getAttribute('src')).toBe('/oa/dlfile/a.png')
    expect(wrapper.html()).not.toContain('FIXTURE')
    expect(wrapper.html()).not.toContain('%74oken')
    expect(wrapper.html()).not.toContain('\t')

    resolveFirst({
      data: new Blob(['img-888'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()
    expect(imgDlid.getAttribute('src')).toBe('blob:http://localhost/rich-1')

    // 动态替换为 %69 编码段与 ../ 归约路径（挂起第二次请求，水合前）
    rawHtml.value =
      '<p><img class="obf-dlid-2" src="/oa/x/../dl%69d/889/1?%54OKEN=FIXTURE"><img class="obf-dlfile-2" src="/oa/dlfile/b.png?%54OKEN=FIXTURE&w=50"></p>'
    await nextTick()

    const imgDlid2 = wrapper.find('img.obf-dlid-2').element as HTMLImageElement
    const imgDlfile2 = wrapper.find('img.obf-dlfile-2').element as HTMLImageElement
    expect(imgDlid2.getAttribute('src')).toBeNull()
    expect(imgDlid2.getAttribute('data-file-id')).toBe('889')
    expect(imgDlfile2.getAttribute('src')).toBe('/oa/dlfile/b.png?w=50')
    expect(wrapper.html()).not.toContain('FIXTURE')
    expect(wrapper.html()).not.toContain('%54OKEN')

    resolveSecond({
      data: new Blob(['img-889'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ method: 'GET', url: '/dlid/889/1', responseType: 'blob' })
    )
    expect(imgDlid2.getAttribute('src')).toBe('blob:http://localhost/rich-2')
    wrapper.unmount()
  })

  it('严格时序：Spring 分号矩阵参数（/oa/dlid;v=1/888/1 与 %3b / ..;v=1）首次挂载与动态替换零裸 src，水合后转为 blob:', async () => {
    let resolveFirst!: (val: { data: Blob; headers: Record<string, string> }) => void
    let resolveSecond!: (val: { data: Blob; headers: Record<string, string> }) => void
    const firstPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveFirst = r
    })
    const secondPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveSecond = r
    })
    const requestSpy = vi
      .spyOn(httpClient, 'request')
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise)

    const rawHtml = ref('<p><img class="mat-1" src="/oa/dlid;v=1/888/1?%74oken=FIXTURE"></p>')
    const Host = defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        useProtectedRichHtmlHydrator(containerRef, rawHtml)
        return { containerRef, rawHtml, sanitizeHtml }
      },
      template: '<div ref="containerRef" v-html="sanitizeHtml(rawHtml)" />'
    })

    const wrapper = mount(Host)
    const img1 = wrapper.find('img.mat-1').element as HTMLImageElement
    expect(img1.getAttribute('src')).toBeNull()
    expect(img1.getAttribute('data-file-id')).toBe('888')
    expect(wrapper.html()).not.toContain('FIXTURE')
    expect(wrapper.html()).not.toContain('dlid')

    resolveFirst({
      data: new Blob(['mat-888'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()
    expect(img1.getAttribute('src')).toBe('blob:http://localhost/rich-1')

    rawHtml.value = '<p><img class="mat-2" src="/oa/x/..;v=1/dlid%3bv=1/889;k=2/1;m=3"></p>'
    await nextTick()
    const img2 = wrapper.find('img.mat-2').element as HTMLImageElement
    expect(img2.getAttribute('src')).toBeNull()
    expect(img2.getAttribute('data-file-id')).toBe('889')
    expect(wrapper.html()).not.toContain('dlid')

    resolveSecond({
      data: new Blob(['mat-889'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ method: 'GET', url: '/dlid/889/1', responseType: 'blob' })
    )
    expect(img2.getAttribute('src')).toBe('blob:http://localhost/rich-2')
    wrapper.unmount()
  })

  it('严格时序：只读 v-html 首次挂载与内容动态替换瞬间零 token= 且 /dlid/ 无网络 src，水合后转为 blob: 并卸载回收', async () => {
    let resolveFirst!: (val: { data: Blob; headers: Record<string, string> }) => void
    let resolveSecond!: (val: { data: Blob; headers: Record<string, string> }) => void
    const firstPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveFirst = r
    })
    const secondPromise = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveSecond = r
    })

    const requestSpy = vi
      .spyOn(httpClient, 'request')
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise)

    const rawHtml = ref(
      '<p><img class="protected-a" src="/oa/dlid/701/1?token=SECRET-1"><img class="public-b" src="/oa/dlfile/2026/ok.png?w=80&token=SECRET-2"></p>'
    )

    const Host = defineComponent({
      setup() {
        const containerRef = ref<HTMLElement | null>(null)
        useProtectedRichHtmlHydrator(containerRef, rawHtml)
        return { containerRef, rawHtml, sanitizeHtml }
      },
      template: '<div ref="containerRef" v-html="sanitizeHtml(rawHtml)" />'
    })

    // 1. 首次挂载瞬间（尚未触发 nextTick 与异步水合）
    const wrapper = mount(Host)
    const imgAInitial = wrapper.find('img.protected-a').element as HTMLImageElement
    const imgBInitial = wrapper.find('img.public-b').element as HTMLImageElement
    expect(imgAInitial.getAttribute('src')).toBeNull()
    expect(imgAInitial.getAttribute('data-file-id')).toBe('701')
    expect(imgBInitial.getAttribute('src')).toBe('/oa/dlfile/2026/ok.png?w=80')
    expect(wrapper.html()).not.toContain('token=')
    expect(wrapper.html()).not.toContain('/dlid/')

    // 2. 异步水合完成
    resolveFirst({
      data: new Blob(['img-bytes-1'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledTimes(1)
    expect(requestSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: '/dlid/701/1',
        responseType: 'blob'
      })
    )
    expect(imgAInitial.getAttribute('src')).toBe('blob:http://localhost/rich-1')
    expect(imgBInitial.getAttribute('src')).toBe('/oa/dlfile/2026/ok.png?w=80')

    // 3. 内容动态替换瞬间（挂起第二次请求，水合尚未完成）
    rawHtml.value =
      '<p><img class="protected-c" src="/oa/dlid/702/1?token=SECRET-3"><img class="public-d" src="/oa/dlfile/2026/next.png?token=SECRET-4"></p>'
    await nextTick()

    const imgCBeforeHydrate = wrapper.find('img.protected-c').element as HTMLImageElement
    const imgDBeforeHydrate = wrapper.find('img.public-d').element as HTMLImageElement
    expect(imgCBeforeHydrate.getAttribute('src')).toBeNull()
    expect(imgCBeforeHydrate.getAttribute('data-file-id')).toBe('702')
    expect(imgDBeforeHydrate.getAttribute('src')).toBe('/oa/dlfile/2026/next.png')
    expect(wrapper.html()).not.toContain('token=')
    expect(wrapper.html()).not.toContain('/dlid/')

    // 4. 第二次水合完成
    resolveSecond({
      data: new Blob(['img-bytes-2'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()
    await nextTick()

    expect(requestSpy).toHaveBeenCalledTimes(2)
    expect(imgCBeforeHydrate.getAttribute('src')).toBe('blob:http://localhost/rich-2')
    expect(imgDBeforeHydrate.getAttribute('src')).toBe('/oa/dlfile/2026/next.png')

    // 5. 兜底清理：若外部直接向 DOM 写入含 ?token= 的 /dlfile/，水合器亦能兜底剥离
    imgDBeforeHydrate.setAttribute('src', '/oa/dlfile/2026/next.png?token=LATE-LEAK')
    await nextTick()
    await flushPromises()
    expect(imgDBeforeHydrate.getAttribute('src')).toBe('/oa/dlfile/2026/next.png')

    wrapper.unmount()
    clearProtectedMediaCache()
    expect(urlEnv.createSpy).toHaveBeenCalledTimes(2)
    expect(urlEnv.revokeSpy).toHaveBeenCalledWith('blob:http://localhost/rich-1')
    expect(urlEnv.revokeSpy).toHaveBeenCalledWith('blob:http://localhost/rich-2')
  })
})

describe('T-0083 OaRichText 与 RichEditorWidget P0 零 token 上传、编辑态水合及往返还原 (SEC-001/002/013)', () => {
  let urlEnv: ReturnType<typeof installObjectUrlMock>

  beforeEach(() => {
    clearProtectedMediaCache()
    urlEnv = installObjectUrlMock('blob:http://localhost/editor-')
    vi.clearAllMocks()
    mockEditorState.html = ''
    mockEditorState.defaultHtml = ''
    mockEditorState.handle = null
    mockEditorState.triggerChange = null
    mockEditorState.config = null
  })

  afterEach(() => {
    clearProtectedMediaCache()
    urlEnv.restore()
    vi.restoreAllMocks()
  })

  it.each([
    ['OaRichText', OaRichText],
    ['RichEditorWidget', RichEditorWidget]
  ])(
    '%s：编辑态水合先 quillCompat 后 sanitizeHtml，受保护图片零裸请求并可水合/导出还原，上传零 ?token=',
    async (_name, Comp) => {
      const uploadSpy = vi
        .spyOn(fileApi, 'uploadAttachmentApi')
        .mockResolvedValueOnce([
          { fileId: 801, fileName: 'pic1.png', filePath: '/2026/05/pic1.png' }
        ])
        .mockResolvedValueOnce([{ fileId: 802, fileName: 'pic2.png' }])
      const requestSpy = vi.spyOn(httpClient, 'request').mockResolvedValue({
        data: new Blob(['editor-img'], { type: 'image/png' }),
        headers: { 'content-type': 'image/png' }
      })

      const dirtyInput =
        '<p id="clobber" class="ql-align-center" style="position:fixed;color:#123456"><img src="/oa/dlid/888/1?token=STALE-SECRET" alt="历史图"><img src="/oa/dlfile/a.png?token=STALE-2" alt="公共图"><img src="x" onerror="alert(1)"><script>alert(2)</script>安全内容</p>'

      const wrapper = mount(Comp, {
        props: { modelValue: dirtyInput }
      })

      // 初始 defaultHtml 与首次 DOM 挂载瞬间均零 token=、零 /dlid/ 网络请求且已剥离 XSS
      expect(mockEditorState.defaultHtml).toContain('text-align: center')
      expect(mockEditorState.defaultHtml).toContain('color: #123456')
      expect(mockEditorState.defaultHtml).toContain(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}888`)
      expect(mockEditorState.defaultHtml).toContain('src="/oa/dlfile/a.png"')
      expect(mockEditorState.defaultHtml).not.toContain('<script')
      expect(mockEditorState.defaultHtml).not.toContain('onerror')
      expect(mockEditorState.defaultHtml).not.toContain('id="clobber"')
      expect(mockEditorState.defaultHtml).not.toContain('position')
      expect(mockEditorState.defaultHtml).not.toContain('token=')
      expect(mockEditorState.defaultHtml).not.toContain('/dlid/')

      // 等待编辑区水合：受保护占位图片经 Header 鉴权水合为 blob: URL 展示
      await flushPromises()
      await nextTick()
      expect(requestSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'GET',
          url: '/dlid/888/1',
          responseType: 'blob'
        })
      )
      const hydratedImg = wrapper.find('img[alt="历史图"]')
      expect(hydratedImg.attributes('src')).toBe('blob:http://localhost/editor-1')

      // 触发编辑态导出：受保护占位无损还原为无 token 规范 /oa/dlid/888/1
      mockEditorState.triggerChange?.()
      const emittedHtml = wrapper.emitted('change')?.[0]?.[0] as string
      expect(emittedHtml).toContain('src="/oa/dlid/888/1"')
      expect(emittedHtml).not.toContain('token=')
      expect(emittedHtml).not.toContain('data:image/gif')
      expect(emittedHtml).not.toContain('blob:')

      // 上传插图 1：有 filePath 时优先使用免鉴权 buildFileUrlByPath，严禁 ?token=
      const insertFn = vi.fn()
      const customUpload = mockEditorState.config?.MENU_CONF?.uploadImage?.customUpload
      expect(typeof customUpload).toBe('function')

      await customUpload!(new File(['a'], 'pic1.png', { type: 'image/png' }), insertFn)
      expect(insertFn).toHaveBeenNthCalledWith(1, '/oa/dlfile/2026/05/pic1.png')

      // 上传插图 2：无 filePath 时插入离线透明占位（零裸请求/零 token=），保存出口还原为 /oa/dlid/802/1
      await customUpload!(new File(['b'], 'pic2.png', { type: 'image/png' }), insertFn)
      const secondInsertedUrl = insertFn.mock.calls[1]?.[0] as string
      expect(secondInsertedUrl).toBe(`${PROTECTED_IMG_PLACEHOLDER_PREFIX}802`)
      expect(insertFn.mock.calls.flat().join(' ')).not.toContain('token=')
      expect(wangEditorToQuillHtml(`<p><img src="${secondInsertedUrl}"></p>`)).toContain(
        'src="/oa/dlid/802/1"'
      )
      expect(uploadSpy).toHaveBeenCalledTimes(2)

      // 外部 modelValue 变更时同样先经 sanitizeHtml 再调用 editor.setHtml
      await wrapper.setProps({
        modelValue: '<p><a href="javascript:alert(9)">坏链</a>新正文</p>'
      })
      await nextTick()
      expect(mockEditorState.setHtml).toHaveBeenCalled()
      const lastSetHtml = mockEditorState.setHtml.mock.calls.at(-1)?.[0] ?? ''
      expect(lastSetHtml).not.toContain('javascript:')
      expect(lastSetHtml).toContain('新正文')

      wrapper.unmount()
    }
  )
})
