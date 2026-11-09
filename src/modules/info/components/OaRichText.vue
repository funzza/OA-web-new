<script setup lang="ts">
/**
 * 富文本编辑器组件（D6.1 / LI-034，任务卡 T-0020）
 * 统一承载 /info/update、/info/mod、/info/commpublish 三个编辑态页面：
 * - 编辑内核：wangEditor 5（@wangeditor/editor + @wangeditor/editor-for-vue）
 * - 双向适配：加载时把旧 Quill class 转为内联样式，保存时回写 ql-* class
 *   （见 quillCompat.ts，保证灰度期旧前端只读展示不丢格式）
 * - 图片上传：走后端统一上传接口（接口契约零改动），插入返回文件的访问地址
 * - 只读态：由页面层走纯 HTML 展示（LI-034 修复旧 Quill :readonly 失效缺陷），
 *   本组件仅在编辑态使用；disabled 仅用于编辑态临时禁用
 * 对照旧前端：src/components/Base/Quilleditor/Quilleditor.vue:1-156,208-218（工具栏与上传链路）
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import type { IDomEditor, IEditorConfig } from '@wangeditor/editor'
import '@wangeditor/editor/dist/css/style.css'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById } from '@/api/file-url'
import { useAuthStore } from '@/stores/auth'
import { quillHtmlToWangEditorHtml, wangEditorToQuillHtml } from './quillCompat'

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

/** 编辑器内部值（wangEditor HTML：内联样式形态） */
const innerValue = ref(quillHtmlToWangEditorHtml(props.modelValue || ''))
const editorInstance = shallowRef<IDomEditor | null>(null)

/** 令牌（图片地址需带 token 查询参数，旧 Quilleditor.vue:317-323 同规则） */
function currentToken(): string | undefined {
  try {
    const authStore = useAuthStore()
    return authStore.token ?? undefined
  } catch {
    return undefined
  }
}

/**
 * 工具栏配置：对齐旧 Quilleditor.vue:4-152 自定义工具栏能力
 * （加粗/斜体/下划线/删除线/引用/代码块/标题/列表/上下标/缩进/对齐/
 *  字号/字体/颜色/背景/清除格式/链接/图片），不引入旧工具栏没有的
 *  视频、表格、表情、全屏等入口
 */
const toolbarKeys = [
  'headerSelect',
  'blockquote',
  '|',
  'bold',
  'underline',
  'italic',
  'through',
  'sup',
  'sub',
  '|',
  'color',
  'bgColor',
  '|',
  'fontSize',
  'fontFamily',
  '|',
  'bulletedList',
  'numberedList',
  '|',
  'justifyLeft',
  'justifyCenter',
  'justifyRight',
  'justifyJustify',
  '|',
  'indent',
  'delIndent',
  '|',
  'codeBlock',
  'insertLink',
  'uploadImage',
  '|',
  'clearStyle'
]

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
  <div class="oa-rich-text" :style="{ height: `${props.height}px` }">
    <Toolbar
      v-if="editorInstance"
      :editor="editorInstance"
      :default-config="toolbarConfig"
      class="oa-rich-text-toolbar"
    />
    <Editor
      v-model="innerValue"
      :default-config="editorConfig"
      :default-html="quillHtmlToWangEditorHtml(props.modelValue || '')"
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
