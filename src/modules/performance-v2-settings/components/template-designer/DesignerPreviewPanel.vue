<template>
  <!-- 设计器只读预览（旧 designerConfig.previewFormButton + TemplateDetail 的 v-form-render） -->
  <div v-loading="!document" class="designer-preview">
    <el-alert
      v-if="renderError"
      :title="renderError"
      type="error"
      :closable="false"
      show-icon
    ></el-alert>
    <v-form-json-renderer
      v-else-if="renderReady"
      :form-json="renderFormJson"
      :form-data="renderFormData"
      :option-data="renderOptionData"
    ></v-form-json-renderer>
    <el-empty v-else description="暂无可用预览"></el-empty>
  </div>
</template>

<script setup lang="ts">
/**
 * 设计器只读预览面板（T-0041）
 *
 * 复用 T-0035 自研轻量渲染层（D6.4/D13：`src/flow/dynamic-form/` 的
 * `VFormJsonRenderer` + `tryNormalizeVFormDocument`）预览结构化配置生成的
 * formJson；对应旧 vendored 设计器的预览按钮（旧 TemplateEditor.vue:358
 * designerConfig.previewFormButton:true）与旧详情的 `v-form-render`（旧
 * TemplateDetail.vue:73-79）。渲染只读，不回写文档。
 */
import { ref, watch } from 'vue'
import { tryNormalizeVFormDocument } from '@/flow/dynamic-form'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import type { VFormDocument } from '@/flow/dynamic-form'

const props = defineProps<{
  /** 生成的 formJson 文档 */
  document: unknown
}>()

const renderReady = ref(false)
const renderError = ref<string | null>(null)
// 归一化产物即 T-0035 渲染层的 VFormDocument 契约（tryNormalizeVFormDocument
// 的 document 字段），此处显式窄型，使 :form-json 绑定与渲染层 prop 对齐
const renderFormJson = ref<VFormDocument | null>(null)
const renderFormData = ref<Record<string, unknown>>({})
const renderOptionData = ref<Record<string, unknown>>({})

function setupRender(): void {
  const doc = props.document
  renderError.value = null
  if (!doc || typeof doc !== 'object') {
    renderReady.value = false
    renderFormJson.value = null
    return
  }
  const result = tryNormalizeVFormDocument(doc)
  if (!result.ok) {
    renderReady.value = false
    renderFormJson.value = null
    renderError.value =
      (result.error && (result.error as { userMessage?: string }).userMessage) ||
      '模板文档不是可渲染的表单结构'
    return
  }
  renderFormJson.value = result.document
  renderFormData.value = {}
  renderOptionData.value = {}
  renderReady.value = true
}

watch(() => props.document, setupRender, { immediate: true })
</script>

<style scoped>
.designer-preview {
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
  min-height: 320px;
  padding: 12px;
  background: var(--el-bg-color);
  overflow-x: auto;
}
</style>
