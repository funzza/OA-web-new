<script setup lang="ts">
/**
 * VForm rich-editor widget → wangEditor 5 渲染（T-0035 / T-0083 安全加固，D6.1 口径）
 *
 * - 编辑内核：wangEditor 5（@wangeditor/editor + @wangeditor/editor-for-vue）；
 * - 双向兼容与 XSS 防护（SEC-013 / SEC-014）：加载时先经 quillHtmlToWangEditorHtml 转换，
 *   再经 sanitizeHtml 作为最后一道工序净化入编辑器；保存时由 wangEditorToQuillHtml 回写 ql-*
 *   并剥离历史脏数据残留的查询串凭据；
 * - 图片上传（SEC-002）：优先写入免鉴权无凭据 buildFileUrlByPath(first.filePath)，缺失时
 *   回退无查询串规范路径 buildFileUrlById(first.fileId)；
 * - 受保护图片水合：经 useProtectedRichHtmlHydrator 将编辑区历史 /dlid/{id}/1 图片经 Header 鉴权
 *   水合为会话内 blob: URL，卸载自动回收。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import type { IDomEditor, IEditorConfig } from '@wangeditor/editor'
import '@wangeditor/editor/dist/css/style.css'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById, buildFileUrlByPath } from '@/api/file-url'
import { buildProtectedImgPlaceholderSrc, sanitizeHtml } from '@/core/utils/sanitizeHtml'
import {
  quillHtmlToWangEditorHtml,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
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

/** 外部 HTML 进入编辑器前固定管线：先兼容转换，再由 sanitizeHtml 净化兜底（SEC-013/014） */
function toSafeWangEditorHtml(rawHtml: string | undefined): string {
  return sanitizeHtml(quillHtmlToWangEditorHtml(rawHtml || ''))
}

const rootRef = ref<HTMLElement | null>(null)
const defaultEditorHtml = toSafeWangEditorHtml(props.modelValue)
/** 编辑器内部值（wangEditor HTML：内联样式形态） */
const innerValue = ref(defaultEditorHtml)
const editorInstance = shallowRef<IDomEditor | null>(null)

useProtectedRichHtmlHydrator(rootRef, [() => props.modelValue, () => editorInstance.value])

const editorConfig = computed<Partial<IEditorConfig>>(() => ({
  placeholder: props.placeholder,
  readOnly: props.disabled,
  MENU_CONF: {
    uploadImage: {
      // 自定义上传：优先落无凭据免鉴权 /dlfile 路径，回退仅存无查询串规范路径（SEC-002）
      customUpload: async (
        file: File,
        insertFn: (url: string, alt?: string, href?: string) => void
      ) => {
        try {
          const uploadedList = await uploadAttachmentApi(file)
          const first = uploadedList[0]
          if (!first || first.fileId === undefined || first.fileId === null) return
          const imageUrl = first.filePath
            ? buildFileUrlByPath(first.filePath)
            : buildProtectedImgPlaceholderSrc(String(first.fileId)) ||
              buildFileUrlById(first.fileId)
          if (!imageUrl) return
          insertFn(imageUrl)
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
    const nextWangHtml = toSafeWangEditorHtml(val)
    if (!editor) {
      innerValue.value = nextWangHtml
      return
    }
    if (wangEditorToQuillHtml(editor.getHtml()) === wangEditorToQuillHtml(val || '')) return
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
  <div ref="rootRef" class="vfj-rich-editor" :style="{ height: `${props.height}px` }">
    <Toolbar
      v-if="editorInstance && !props.disabled"
      :editor="editorInstance"
      :default-config="toolbarConfig"
      class="vfj-rich-editor-toolbar"
    />
    <Editor
      v-model="innerValue"
      :default-config="editorConfig"
      :default-html="defaultEditorHtml"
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
