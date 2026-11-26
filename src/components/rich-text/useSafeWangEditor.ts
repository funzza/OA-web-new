/**
 * wangEditor 5 单通道受控驱动组合式（DEF-P3-001 / DEF-P3-002 加固）
 *
 * 背景：`@wangeditor/editor-for-vue` 的 `<Editor v-model>` 内部 watch(modelValue) 会在
 * `newVal !== curValue` 时再次调用 `editor.setHtml`；若业务侧同时手动 `editor.setHtml` 并回写
 * v-model，则同一次外部变更会被「双重重写」，破坏 Slate 节点 ↔ DOM 映射，
 * 抛出 `Cannot resolve a DOM node from Slate node`。
 *
 * 本组合式约定：
 * - `<Editor>` 严禁绑定 v-model，仅通过 `defaultHtml` 初始化，外部内容变更**只经本组合式 setHtml 一次**；
 * - 编辑器未就绪期间的外部变更不丢失：`onCreated` 时以最新 modelValue 对账；
 * - 进入编辑器的 HTML 经 `quillHtmlToWangEditorHtml(..., { wrapTopLevelMedia: true })` 归整顶层裸行内与
 *   顶层裸 `<img>`（防止 wangEditor `setHtml -> insertFragment` 抛 `null.length` 并遗留脏选区），
 *   再经 `sanitizeHtml` 净化兜底；
 * - setHtml 前先失焦、清除落在容器内的浏览器 Selection 并 deselect；
 * - 卸载时同步执行失焦、清理容器选区、`editor.destroy()`，并主动取消 wangEditor 5.1.23 在
 *   `TextArea.destroy()` 与 `Toolbar.destroy()` 中遗漏的防抖/节流定时器（`onDOMSelectionChange`
 *   与 `changeToolbarState`），彻底杜绝已入队回调命中已销毁实例抛出 `Can not get editor instance`。
 */
import { onBeforeUnmount, shallowRef, watch, type Ref } from 'vue'
import { DomEditor, type IDomEditor } from '@wangeditor/editor'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import { quillHtmlToWangEditorHtml, wangEditorToQuillHtml } from './quillCompat'

/** 外部 HTML 进入编辑器前固定管线：先兼容转换（含顶层裸 img 归整），再由 sanitizeHtml 净化兜底（SEC-013/014） */
export function toSafeWangEditorHtml(rawHtml: string | undefined): string {
  return sanitizeHtml(quillHtmlToWangEditorHtml(rawHtml || '', { wrapTopLevelMedia: true }))
}

/** 空内容归一：wangEditor 空文档导出 `<p><br></p>`，与外部空串视为等价 */
function normalizeBlank(quillHtml: string): string {
  return quillHtml === '<p><br></p>' ? '' : quillHtml
}

/** setHtml 异常后复位：wangEditor 会在 setHtml 中途 focus() 并选中，抛错则遗留脏选区 */
function recoverEditorState(editor: IDomEditor): void {
  try {
    editor.deselect()
    editor.blur()
  } catch {
    // 复位失败时保持现状，由后续卸载销毁兜底
  }
}

/** 销毁前安全释放：失焦并清除落在编辑器容器内的浏览器 Selection（任一步失败均不外抛） */
export function releaseEditorSelection(editor: IDomEditor, root: HTMLElement | null): void {
  if (editor.isDestroyed) return
  try {
    editor.blur()
  } catch {
    // 编辑器内部状态已不可用时忽略，继续清理浏览器选区
  }
  if (typeof window === 'undefined' || typeof window.getSelection !== 'function') return
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  const anchor = selection.anchorNode
  const focus = selection.focusNode
  const inRoot = (node: Node | null) => !!node && !!root && root.contains(node)
  if (inRoot(anchor) || inRoot(focus)) selection.removeAllRanges()
}

/** 取消内部 lodash debounce/throttle 残留定时器（纯运行时守卫，无强转） */
function cancelDebouncedMethod(target: object | null | undefined, prop: string): void {
  if (!target) return
  const fn: unknown = Reflect.get(target, prop)
  if (typeof fn !== 'function') return
  const cancel: unknown = Reflect.get(fn, 'cancel')
  if (typeof cancel === 'function') {
    cancel.call(fn)
  }
}

/**
 * 同步安全销毁 wangEditor 实例（DEF-P3-001）：
 * 先缓存 TextArea/Toolbar 引用，再失焦清选区并调用 `editor.destroy()` 移除监听，
 * 随即取消已排队的 `onDOMSelectionChange` / `changeToolbarState` 定时器。
 */
export function safeDestroyEditor(editor: IDomEditor, root: HTMLElement | null): void {
  if (editor.isDestroyed) return
  let textarea: object | null = null
  let toolbar: object | null = null
  try {
    textarea = DomEditor.getTextarea(editor)
  } catch {
    // 离线单测 mock 实例无真实 TextArea 映射
  }
  try {
    toolbar = DomEditor.getToolbar(editor)
  } catch {
    // 无 Toolbar 映射时忽略
  }
  releaseEditorSelection(editor, root)
  editor.destroy()
  cancelDebouncedMethod(textarea, 'onDOMSelectionChange')
  cancelDebouncedMethod(toolbar, 'changeToolbarState')
}

export interface SafeWangEditorOptions {
  rootRef: Ref<HTMLElement | null>
  getModelValue: () => string | undefined
  isDisabled: () => boolean
  onUpdate: (quillHtml: string) => void
  onChange: (quillHtml: string) => void
}

export function useSafeWangEditor(options: SafeWangEditorOptions) {
  const defaultEditorHtml = toSafeWangEditorHtml(options.getModelValue())
  const editorInstance = shallowRef<IDomEditor | null>(null)
  let disposed = false
  /** 编辑器当前内容对应的 Quill HTML（初始值 / 最近一次写入 / 最近一次用户编辑回写），用于识别回声 */
  let currentQuillHtml = options.getModelValue() ?? ''

  /** 仅在编辑器内容与目标 Quill HTML 不一致时单次 setHtml（防止重入与无意义重写） */
  function syncFromModel(editor: IDomEditor, rawValue: string | undefined) {
    if (disposed || editor.isDestroyed) return
    const raw = rawValue ?? ''
    if (raw === currentQuillHtml) return
    // 编辑器侧与外部目标值走同向归一（外部值经「兼容转换 + 净化」再回写为 Quill HTML），
    // 字面不同但语义相同时不重复 setHtml，避免重置选区
    const editorQuill = wangEditorToQuillHtml(editor.getHtml())
    const targetQuill = wangEditorToQuillHtml(toSafeWangEditorHtml(raw))
    if (normalizeBlank(editorQuill) === normalizeBlank(targetQuill)) {
      currentQuillHtml = raw
      return
    }
    currentQuillHtml = raw
    // setHtml 前先失焦并清浏览器/Slate 选区，避免防抖选区回调命中已被替换的节点
    releaseEditorSelection(editor, options.rootRef.value)
    editor.deselect()
    try {
      editor.setHtml(toSafeWangEditorHtml(raw))
    } catch {
      recoverEditorState(editor)
    }
  }

  function handleCreated(editor: IDomEditor) {
    if (disposed) return
    editorInstance.value = editor
    if (options.isDisabled()) editor.disable()
    // 创建完成前到达的异步回填（详情接口先于编辑器就绪）在此对账
    syncFromModel(editor, options.getModelValue())
  }

  function handleChange(editor: IDomEditor) {
    if (disposed) return
    const quillHtml = wangEditorToQuillHtml(editor.getHtml())
    currentQuillHtml = quillHtml
    if (quillHtml !== (options.getModelValue() ?? '')) options.onUpdate(quillHtml)
    options.onChange(quillHtml)
  }

  watch(options.getModelValue, (val) => {
    const editor = editorInstance.value
    if (!editor) return
    syncFromModel(editor, val)
  })

  watch(options.isDisabled, (val) => {
    const editor = editorInstance.value
    if (!editor || disposed || editor.isDestroyed) return
    if (val) editor.disable()
    else editor.enable()
  })

  onBeforeUnmount(() => {
    const editor = editorInstance.value
    disposed = true
    editorInstance.value = null
    if (!editor || editor.isDestroyed) return
    safeDestroyEditor(editor, options.rootRef.value)
  })

  return { defaultEditorHtml, editorInstance, handleCreated, handleChange }
}
