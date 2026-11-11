<script setup lang="ts">
/**
 * VForm rich-editor widget → wangEditor 5 渲染（T-0035，D6.1 口径）
 *
 * - 编辑内核：仓库既有 wangEditor 5 依赖（@wangeditor/editor 5.1.23 +
 *   @wangeditor/editor-for-vue 5.1.12），不引入旧 vue2-editor（Vue2 依赖）；
 * - quill 双向兼容：加载 ql-* class→内联样式、保存内联样式→ql-* 回写
 *   （复用公共层 @/components/rich-text/quillCompat，保证灰度期旧前端
 *   只读展示不丢格式，同 info 模块 OaRichText.vue 口径）；
 * - 图片上传：走后端统一上传接口（uploadAttachmentApi → buildFileUrlById），
 *   不新建上传通道；
 * - disabled 态经 wangEditor disable/enable 实现（旧 Quill :readonly 失效
 *   缺陷 LI-034 不复刻）；模型进出均为 Quill 兼容 HTML，与旧存储格式一致。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import type { IDomEditor, IEditorConfig } from '@wangeditor/editor'
import '@wangeditor/editor/dist/css/style.css'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById } from '@/api/file-url'
import { useAuthStore } from '@/stores/auth'
import {
  quillHtmlToWangEditorHtml,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'
import { WANG_EDITOR_TOOLBAR_KEYS } from '@/components/rich-text/editorToolbar'

const props = withDefaults(
  defineProps<{
    /** 富文本内容（Quill 兼容 HTML，与旧系统存储格式一致） */
    modelValue?: string
    /** 是否禁用编辑（编辑态临时禁用） */
    disabled?: boolean
    /** 编辑器高度（px） */
    height?: number
    /** 占位提示 */
    placeholder?: string
  }>(),
  {
    modelValue: '',
    disabled: false,
    height: 180,
    placeholder: '请输入内容...'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: string): void
  (e: 'change', val: string): void
}>()

/** 编辑器内部值（wangEditor HTML：内联样式形态） */
const innerValue = ref(quillHtmlToWangEditorHtml(props.modelValue || ''))
const editorInstance = shallowRef<IDomEditor | null>(null)

function currentToken(): string | undefined {
  try {
    const authStore = useAuthStore()
    return authStore.token ?? undefined
  } catch {
    return undefined
  }
}

const editorConfig = computed<Partial<IEditorConfig>>(() => ({
  placeholder: props.placeholder,
  readOnly: props.disabled,
  MENU_CONF: {
    uploadImage: {
      // 自定义上传：走后端统一上传接口，成功后插入文件访问地址
      customUpload: async (
        file: File,
        insertFn: (url: string, alt?: string, href?: string) => void
      ) => {
        try {
          const uploadedList = await uploadAttachmentApi(file)
          const first = uploadedList[0]
          if (!first || first.fileId === undefined || first.fileId === null) return
          insertFn(buildFileUrlById(first.fileId, currentToken()))
        } catch {
          // 失败时由 http 拦截器统一提示，编辑器保持原状
        }
      }
    }
  }
}))

const toolbarConfig = computed(() => ({ toolbarKeys: WANG_EDITOR_TOOLBAR_KEYS }))

function handleCreated(editor: IDomEditor) {
  editorInstance.value = editor
  if (props.disabled) editor.disable()
}

function handleChange(editor: IDomEditor) {
  const quillHtml = wangEditorToQuillHtml(editor.getHtml())
  if (quillHtml !== props.modelValue) {
    emit('update:modelValue', quillHtml)
  }
  emit('change', quillHtml)
}

// 外部内容变化时同步进编辑器（与 OaRichText.vue 的 value watch 语义一致）
watch(
  () => props.modelValue,
  (val) => {
    const editor = editorInstance.value
    if (!editor) {
      innerValue.value = quillHtmlToWangEditorHtml(val || '')
      return
    }
    const nextWangHtml = quillHtmlToWangEditorHtml(val || '')
    if (wangEditorToQuillHtml(editor.getHtml()) === (val || '')) return
    editor.setHtml(nextWangHtml)
    innerValue.value = nextWangHtml
  }
)

watch(
  () => props.disabled,
  (val) => {
    const editor = editorInstance.value
    if (!editor) return
    if (val) {
      editor.disable()
    } else {
      editor.enable()
    }
  }
)

onBeforeUnmount(() => {
  const editor = editorInstance.value
  if (editor && !editor.isDestroyed) {
    editor.destroy()
  }
  editorInstance.value = null
})
</script>

<template>
  <div class="vfj-rich-editor" :style="{ height: `${props.height}px` }">
    <Toolbar
      v-if="editorInstance && !props.disabled"
      :editor="editorInstance"
      :default-config="toolbarConfig"
      class="vfj-rich-editor-toolbar"
    />
    <Editor
      v-model="innerValue"
      :default-config="editorConfig"
      :default-html="quillHtmlToWangEditorHtml(props.modelValue || '')"
      class="vfj-rich-editor-body"
      @on-created="handleCreated"
      @on-change="handleChange"
    />
  </div>
</template>

<style scoped lang="scss">
.vfj-rich-editor {
  display: flex;
  flex-direction: column;
  width: 100%;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  overflow: hidden;
  background-color: var(--card);

  :deep(.vfj-rich-editor-body) {
    flex: 1 1 auto;
    min-height: 0;
  }

  :deep(.w-e-text-container) {
    background-color: var(--card);
  }
}
</style>
