import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, nextTick, onMounted, ref, watch } from 'vue'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import { Editor } from '@wangeditor/editor-for-vue'
import {
  quillHtmlToWangEditorHtml,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'

vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

/** 调用时序记录：用于断言 setHtml 次数及 blur → destroy 先后 */
const calls: string[] = []
const editorState = {
  html: '',
  setHtmlCount: 0,
  deselectCount: 0,
  blurImpl: () => {},
  /** 为 true 时 on-created 延后到测试手动触发，模拟「详情先于编辑器就绪」 */
  deferCreated: false,
  fireCreated: null as (() => void) | null
}

/**
 * 模拟 wangEditor parseElemHtml + elemToHtml 真实归一往返：
 * 空串归一为 `<p><br></p>`；`<img>` 补齐 `alt=""` 与 `data-href=""`（参考 rich-text-security.spec.ts 的往返模拟）。
 * 归一结果与外部 modelValue 字面不同，才能暴露「v-model 双写」导致的二次 setHtml。
 */
function normalizeWangEditorHtml(inputHtml: string): string {
  if (!inputHtml) return '<p><br></p>'
  const doc = new DOMParser().parseFromString(inputHtml, 'text/html')
  for (const img of Array.from(doc.body.querySelectorAll('img'))) {
    const replacement = doc.createElement('img')
    replacement.setAttribute('src', img.getAttribute('src') ?? '')
    replacement.setAttribute('alt', img.getAttribute('alt') ?? '')
    replacement.setAttribute('data-href', img.getAttribute('data-href') ?? '')
    img.replaceWith(replacement)
  }
  return doc.body.innerHTML
}

/**
 * 忠实模拟 @wangeditor/editor-for-vue 的 <Editor>：
 * 内部 watch(modelValue) 在 newVal !== curValue 时再次 editor.setHtml（DEF-P3-001 双重驱动根因）；
 * setHtml 后 curValue 取编辑器归一后的 getHtml()（与真实 Editor 一致，绝非原始入参）。
 */
vi.mock('@wangeditor/editor-for-vue', () => ({
  Toolbar: defineComponent({ name: 'MockToolbar', render: () => h('div') }),
  Editor: defineComponent({
    name: 'MockEditor',
    props: {
      modelValue: { type: String, default: '' },
      defaultHtml: { type: String, default: '' }
    },
    emits: ['update:modelValue', 'on-created', 'on-change'],
    setup(props, { emit }) {
      const curValue = ref('')
      editorState.html = normalizeWangEditorHtml(props.defaultHtml || props.modelValue)
      const fakeEditor = {
        isDestroyed: false,
        getHtml: () => editorState.html,
        setHtml: (next: string) => {
          editorState.setHtmlCount += 1
          calls.push('setHtml')
          editorState.html = normalizeWangEditorHtml(next)
          curValue.value = fakeEditor.getHtml()
          emit('update:modelValue', curValue.value)
          emit('on-change', fakeEditor)
        },
        deselect: () => {
          editorState.deselectCount += 1
        },
        blur: () => {
          calls.push('blur')
          editorState.blurImpl()
        },
        disable: () => {},
        enable: () => {},
        destroy: () => {
          calls.push('destroy')
          fakeEditor.isDestroyed = true
        }
      }
      watch(
        () => props.modelValue,
        (newVal) => {
          if (newVal === curValue.value) return
          fakeEditor.setHtml(newVal)
        }
      )
      const created = () => emit('on-created', fakeEditor)
      editorState.fireCreated = created
      onMounted(() => {
        if (!editorState.deferCreated) created()
      })
      return () => h('div', { class: 'mock-editor-dom' }, 'editor-body')
    }
  })
}))

import OaRichText from '@/modules/info/components/OaRichText.vue'
import RichEditorWidget from '@/flow/dynamic-form/widgets/RichEditorWidget.vue'

beforeEach(() => {
  calls.length = 0
  editorState.html = ''
  editorState.setHtmlCount = 0
  editorState.deselectCount = 0
  editorState.blurImpl = () => {}
  editorState.deferCreated = false
  editorState.fireCreated = null
})

afterEach(() => {
  vi.useRealTimers()
  window.getSelection()?.removeAllRanges()
  document.body.innerHTML = ''
})

const components = [
  { label: 'OaRichText', component: OaRichText },
  { label: 'RichEditorWidget', component: RichEditorWidget }
]

describe.each(components)('DEF-P3-001 $label 单通道受控驱动', ({ component }) => {
  it('异步 modelValue 回填只触发一次 setHtml（不再双重驱动）', async () => {
    const wrapper = mount(component, { props: { modelValue: '' } })
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(0)

    await wrapper.setProps({ modelValue: '<p>异步详情</p>' })
    await flushPromises()

    expect(editorState.setHtmlCount).toBe(1)
    expect(editorState.deselectCount).toBe(1)
    expect(calls).toEqual(['blur', 'setHtml'])
    expect(editorState.html).toBe('<p>异步详情</p>')
    wrapper.unmount()
  })

  it('含图片的异步回填经编辑器归一后字面不同，仍只触发一次 setHtml', async () => {
    const wrapper = mount(component, { props: { modelValue: '' } })
    await flushPromises()

    await wrapper.setProps({ modelValue: '<p><img src="/oa/dlfile/a.png"></p>' })
    await flushPromises()

    expect(editorState.setHtmlCount).toBe(1)
    expect(editorState.html).toBe('<p><img src="/oa/dlfile/a.png" alt="" data-href=""></p>')
    wrapper.unmount()
  })

  it('外部值字面不同但语义等价（顶层裸行内归整）时不重复 setHtml', async () => {
    const wrapper = mount(component, { props: { modelValue: '<p><b>粗</b></p>' } })
    await flushPromises()

    await wrapper.setProps({ modelValue: '<b>粗</b>' })
    await flushPromises()

    expect(editorState.setHtmlCount).toBe(0)
    expect(editorState.html).toBe('<p><b>粗</b></p>')
    wrapper.unmount()
  })

  it('连续切换内容每次仅一次 setHtml，清空与重开均生效', async () => {
    const wrapper = mount(component, { props: { modelValue: '<p>A</p>' } })
    await flushPromises()
    await wrapper.setProps({ modelValue: '<p>B</p>' })
    await flushPromises()
    await wrapper.setProps({ modelValue: '' })
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(2)
    expect(editorState.html).toBe('<p><br></p>')
    await wrapper.setProps({ modelValue: '<p>C</p>' })
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(3)
    expect(editorState.html).toBe('<p>C</p>')
    wrapper.unmount()
  })

  it('编辑器就绪前到达的异步回填在 onCreated 对账，且仅一次 setHtml', async () => {
    editorState.deferCreated = true
    const wrapper = mount(component, { props: { modelValue: '' } })
    await wrapper.setProps({ modelValue: '<p>先到的详情</p>' })
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(0)

    editorState.fireCreated?.()
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(1)
    expect(editorState.html).toBe('<p>先到的详情</p>')
    wrapper.unmount()
  })

  it('编辑内容与目标一致时不重写；用户输入经 update:modelValue 回写', async () => {
    const wrapper = mount(component, { props: { modelValue: '<p>同</p>' } })
    await flushPromises()
    await wrapper.setProps({ modelValue: '<p>同</p>' })
    expect(editorState.setHtmlCount).toBe(0)
    wrapper.unmount()
  })

  /** 模拟路由切换：宿主 v-if 卸载（避免 VTU attachTo 清理先于 beforeUnmount 摘除 DOM） */
  function mountHost(initial: string) {
    return mount(
      defineComponent({
        components: { Target: component },
        setup() {
          return { show: ref(true), val: ref(initial) }
        },
        template: '<div><Target v-if="show" :model-value="val" /></div>'
      }),
      { attachTo: document.body }
    )
  }

  it('卸载前先失焦、清除容器内浏览器选区，再销毁编辑器', async () => {
    const wrapper = mountHost('<p>x</p>')
    await flushPromises()
    const selection = window.getSelection()!
    const range = document.createRange()
    range.selectNodeContents(wrapper.find('.mock-editor-dom').element)
    selection.removeAllRanges()
    selection.addRange(range)
    const removeSpy = vi.spyOn(selection, 'removeAllRanges')

    wrapper.vm.show = false
    await nextTick()

    expect(calls).toEqual(['blur', 'destroy'])
    expect(removeSpy).toHaveBeenCalledTimes(1)
    expect(selection.rangeCount).toBe(0)
    wrapper.unmount()
  })

  it('选区在容器之外时不误清；blur 抛错也不阻断销毁', async () => {
    const outside = document.createElement('p')
    outside.textContent = '外部文本'
    document.body.appendChild(outside)
    const wrapper = mountHost('')
    await flushPromises()
    const selection = window.getSelection()!
    const range = document.createRange()
    range.selectNodeContents(outside)
    selection.removeAllRanges()
    selection.addRange(range)
    const removeSpy = vi.spyOn(selection, 'removeAllRanges')
    editorState.blurImpl = () => {
      throw new Error('blur failed')
    }

    wrapper.vm.show = false
    await nextTick()

    expect(removeSpy).not.toHaveBeenCalled()
    expect(calls).toEqual(['blur', 'destroy'])
    wrapper.unmount()
  })

  it('卸载后到达的 modelValue 变化不再触达已销毁实例', async () => {
    const host = defineComponent({
      components: { Target: component },
      setup() {
        const show = ref(true)
        const val = ref('<p>a</p>')
        return { show, val }
      },
      template: '<Target v-if="show" :model-value="val" />'
    })
    const wrapper = mount(host)
    await flushPromises()
    wrapper.vm.show = false
    await nextTick()
    wrapper.vm.val = '<p>b</p>'
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(0)
    wrapper.unmount()
  })
})

/**
 * 对照组件：还原旧版「双写」缺陷——<Editor v-model> 且 watch(modelValue) 中手动 setHtml 并回写 v-model。
 * 在同一 mock 环境、同一回填 HTML 下 setHtml 会被触发两次，证明若回退为 v-model 双写，
 * 上方「仅触发 1 次 setHtml」断言必红。
 */
describe('DEF-P3-001 对照：恢复 <Editor v-model> 双写必红', () => {
  const LegacyDoubleWriteEditor = defineComponent({
    name: 'LegacyDoubleWriteEditor',
    props: { modelValue: { type: String, default: '' } },
    setup(props) {
      const innerValue = ref(props.modelValue)
      let editor: { setHtml: (next: string) => void } | null = null
      watch(
        () => props.modelValue,
        (next) => {
          editor?.setHtml(next)
          innerValue.value = next
        }
      )
      return () =>
        h(Editor, {
          modelValue: innerValue.value,
          'onUpdate:modelValue': (val: string) => {
            innerValue.value = val
          },
          onOnCreated: (instance: { setHtml: (next: string) => void }) => {
            editor = instance
          }
        })
    }
  })

  it('同一异步回填 HTML 下双写触发 2 次 setHtml（>1）', async () => {
    const wrapper = mount(LegacyDoubleWriteEditor, { props: { modelValue: '' } })
    await flushPromises()
    expect(editorState.setHtmlCount).toBe(0)

    await wrapper.setProps({ modelValue: '<p><img src="/oa/dlfile/a.png"></p>' })
    await flushPromises()

    expect(editorState.setHtmlCount).toBe(2)
    expect(editorState.setHtmlCount).toBeGreaterThan(1)
    wrapper.unmount()
  })
})

describe('DEF-P3-002 quillHtmlToWangEditorHtml 顶层裸行内归整', () => {
  it('顶层 <b> 与 <p> 混排时，<b> 被包进 <p>', () => {
    expect(quillHtmlToWangEditorHtml('<b>粗体</b><p>段落</p>')).toBe(
      '<p><b>粗体</b></p><p>段落</p>'
    )
  })

  it('仅有顶层行内元素时连续合并为单个 <p>', () => {
    expect(quillHtmlToWangEditorHtml('<b>粗</b><i>斜</i><u>下</u><s>删</s>')).toBe(
      '<p><b>粗</b><i>斜</i><u>下</u><s>删</s></p>'
    )
  })

  it('裸文本 + 行内 + 块级：前后连续行内各自成段', () => {
    expect(
      quillHtmlToWangEditorHtml(
        '前缀<span>甲</span><a href="/x">链</a><ul><li>项</li></ul>后<em>缀</em>'
      )
    ).toBe('<p>前缀<span>甲</span><a href="/x">链</a></p><ul><li>项</li></ul><p>后<em>缀</em></p>')
  })

  it('纯裸文本包进 <p>；strong/em 同样归整', () => {
    expect(quillHtmlToWangEditorHtml('纯文本')).toBe('<p>纯文本</p>')
    expect(quillHtmlToWangEditorHtml('<strong>S</strong><em>E</em><div>块</div>')).toBe(
      '<p><strong>S</strong><em>E</em></p><div>块</div>'
    )
  })

  it('块级之间的纯空白与 img 保持原样，不产生空段落', () => {
    expect(quillHtmlToWangEditorHtml('<p>a</p>\n<p>b</p>')).toBe('<p>a</p>\n<p>b</p>')
    const html = '<p>普通段落</p><img src="/a.png" alt="图">'
    expect(quillHtmlToWangEditorHtml(html)).toBe(html)
  })

  it('已归整的块级内容幂等；ql-* 转换与 sanitizeHtml 净化仍生效', () => {
    const once = quillHtmlToWangEditorHtml('<span class="ql-size-large">大</span><p>x</p>')
    expect(once).toContain('<p><span')
    expect(once).toContain('font-size: 1.5em')
    expect(quillHtmlToWangEditorHtml(once)).toBe(once)
    const safe = sanitizeHtml(quillHtmlToWangEditorHtml('<b onclick="alert(1)">粗</b><p>段</p>'))
    expect(safe).not.toContain('onclick')
    expect(safe).toContain('<p><b>粗</b></p>')
  })

  it('wrapTopLevelMedia：顶层裸 <img> 包进 <p>（wangEditor insertFragment 抛 null.length 根因）；默认不改动', () => {
    const html = '<p>前</p><img src="x"><p>后</p>'
    expect(quillHtmlToWangEditorHtml(html)).toBe(html)
    expect(quillHtmlToWangEditorHtml(html, { wrapTopLevelMedia: true })).toBe(
      '<p>前</p><p><img src="x"></p><p>后</p>'
    )
  })

  it('保存方向不引入额外 <p>', () => {
    expect(wangEditorToQuillHtml('<p><b>粗</b></p>')).toBe('<p><b>粗</b></p>')
  })
})
