<script setup lang="ts">
/**
 * 富文本编辑器组件（D6.1 / LI-034，任务卡 T-0020 / T-0083 安全加固）
 * 统一承载 /info/update、/info/mod、/info/commpublish 三个编辑态页面：
 * - 编辑内核：wangEditor 5（@wangeditor/editor + @wangeditor/editor-for-vue）
 * - 双向适配与 XSS 防护（SEC-013 / SEC-014）：加载时先经 quillHtmlToWangEditorHtml
 *   转换，再经 sanitizeHtml 作为最后一道工序净化入编辑器；保存时由 wangEditorToQuillHtml
 *   回写 ql-* class 并剥离历史脏数据残留的查询串凭据；
 * - 图片上传（SEC-001）：走后端统一上传接口，优先写入免鉴权无凭据 buildFileUrlByPath(first.filePath)
 *   （对齐旧 Quilleditor.vue:317 与后端 ShiroConfig.java:86 /dlfile/** = anon），缺失时回退无凭据
 *   规范路径 buildFileUrlById(first.fileId)；
 * - 受保护图片水合：经 useProtectedRichHtmlHydrator 将编辑区历史 /dlid/{id}/1 图片通过 Header 鉴权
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
    /** 占位提示（旧 Quilleditor.vue:210-213 默认「请输入内容...」） */
    placeholder?: string
    /** 编辑器高度（px，旧 .msg-publish .quill-editor 为 500px） */
    height?: number
    /** 是否禁用编辑（LI-034：显式声明并生效，杜绝旧代码 readonly 属性落空） */
    disabled?: boolean
  }>(),
  {
    modelValue: '',
    placeholder: '请输入内容...',
    height: 500,
    disabled: false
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

/**
 * 工具栏配置：对齐旧 Quilleditor.vue:4-152 自定义工具栏能力
 * （清单见 @/components/rich-text/editorToolbar，T-0035 抽出共用）
 */
const toolbarKeys = WANG_EDITOR_TOOLBAR_KEYS

const editorConfig = computed<Partial<IEditorConfig>>(() => ({
  placeholder: props.placeholder,
  readOnly: props.disabled,
  MENU_CONF: {
    uploadImage: {
      // 自定义上传：优先落无凭据免鉴权 /dlfile 路径，回退仅存无查询串规范路径（SEC-001）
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

const toolbarConfig = computed(() => ({ toolbarKeys }))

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

// 外部内容变化时同步进编辑器（与旧 Quilleditor.vue:385-393 的 value watch 语义一致）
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
  <div ref="rootRef" class="oa-rich-text" :style="{ height: `${props.height}px` }">
    <Toolbar
      v-if="editorInstance"
      :editor="editorInstance"
      :default-config="toolbarConfig"
      class="oa-rich-text-toolbar"
    />
    <Editor
      v-model="innerValue"
      :default-config="editorConfig"
      :default-html="defaultEditorHtml"
      class="oa-rich-text-editor"
      @on-created="handleCreated"
      @on-change="handleChange"
    />
  </div>
</template>

<style scoped lang="scss">
.oa-rich-text {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  overflow: hidden;
  background-color: var(--card);

  :deep(.oa-rich-text-editor) {
    flex: 1 1 auto;
    min-height: 0;
  }

  :deep(.w-e-text-container) {
    background-color: var(--card);
  }
}
</style>
