import { describe, expect, it, vi } from 'vitest'
import { createEditor, createToolbar } from '@wangeditor/editor'
import { safeDestroyEditor, toSafeWangEditorHtml } from '@/components/rich-text/useSafeWangEditor'

vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

/** 与 Phase 3 离线 A3 对抗样本同构：顶层裸 <img> 夹在段落之间 */
const FIXTURE =
  '<p>安全对抗正文探针</p><img src=x onerror="window.__xssHit=1"><svg onload="x"></svg><p>probe</p>'

describe('DEF-P3-001 真实 wangEditor 回归（顶层裸 img setHtml + 卸载取消选区防抖）', () => {
  it('外部回填含顶层 <img> 的内容：setHtml 不抛错，且完成后编辑器未遗留聚焦/选区', async () => {
    const box = document.createElement('div')
    document.body.appendChild(box)
    const editor = createEditor({
      selector: box,
      html: '',
      mode: 'default',
      config: { autoFocus: false }
    })
    const rejections: unknown[] = []
    const onRejection = (e: PromiseRejectionEvent) => rejections.push(e.reason)
    window.addEventListener('unhandledrejection', onRejection)

    expect(() => editor.setHtml(toSafeWangEditorHtml(FIXTURE))).not.toThrow()
    expect(editor.isFocused()).toBe(false)
    expect(editor.selection).toBeNull()
    expect(editor.getHtml()).toContain('安全对抗正文探针')
    expect(editor.getHtml()).toContain('<img')
    expect(editor.getHtml()).not.toContain('onerror')

    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(rejections).toEqual([])
    window.removeEventListener('unhandledrejection', onRejection)
    safeDestroyEditor(editor, box)
    box.remove()
  })

  it('selectionchange 触发防抖窗口内执行 safeDestroyEditor，不抛 Can not get editor instance', async () => {
    const root = document.createElement('div')
    const toolbarBox = document.createElement('div')
    const editorBox = document.createElement('div')
    root.append(toolbarBox, editorBox)
    document.body.appendChild(root)

    const editor = createEditor({
      selector: editorBox,
      html: '<p>初始内容</p>',
      mode: 'default',
      config: { autoFocus: false }
    })
    createToolbar({ editor, selector: toolbarBox, mode: 'default' })
    // 等待 TextArea 构造器里的 microtask 完成 document selectionchange 绑定
    await Promise.resolve()
    await Promise.resolve()

    const errors: unknown[] = []
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message)
    window.addEventListener('error', onError)

    // 模拟用户在销毁前 100ms 窗口内触发 selectionchange 与内容变更
    document.dispatchEvent(new Event('selectionchange'))
    editor.setHtml('<p>销毁前更新</p>')
    document.dispatchEvent(new Event('selectionchange'))

    safeDestroyEditor(editor, root)
    expect(editor.isDestroyed).toBe(true)

    // 等过 100ms debounce / throttle 窗口：确认无残留定时器触发 Can not get editor instance
    await new Promise((resolve) => setTimeout(resolve, 180))
    expect(errors).toEqual([])
    window.removeEventListener('error', onError)
    root.remove()
  })
})
