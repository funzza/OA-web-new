<template>
  <div class="form-render-view">
    <VFormJsonRenderer ref="rendererRef" :form-json="formJson" />
  </div>
</template>

<script setup lang="ts">
/**
 * 考核表查看（只读渲染壳）——旧 setting/FormRender.vue 等价迁移
 *
 * query：staffId / entId 参与 getJson；formId 旧已注释不传（FormRender.vue:31），
 * 新实现不读取。mounted 首次加载，失败 2s/4s/6s 重试至 3 次，仍失败提示；
 * 整表只读（setGlobalDisabled(true)，等价旧 v-form-render 渲染态），无保存提交。
 * 页面壳旧样式（宽 90%/白底/内边距 50px/居中，FormRender.vue:2）颜色改设计令牌。
 */
import { onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import { useFormRender } from '@/modules/performance-v1/composables/form-editor/useFormRender'

const route = useRoute()
const ownPath = route.path

/** route.query 值原样透传（string；缺失为 undefined，axios 丢弃该参数，同旧行为） */
function toQueryParam(value: unknown): string | undefined {
  if (value == null) return undefined
  return Array.isArray(value) ? String(value[0]) : String(value)
}

const { rendererRef, formJson, loadFormJson, resetFormState } = useFormRender(() => ({
  staffId: toQueryParam(route.query.staffId),
  entId: toQueryParam(route.query.entId)
}))

onMounted(() => {
  void loadFormJson()
})

watch(
  () => route.query,
  () => {
    if (route.path !== ownPath) return
    resetFormState()
    void loadFormJson()
  }
)
</script>

<style scoped lang="scss">
.form-render-view {
  width: 90%;
  margin: 0 auto;
  padding: 50px;
  background-color: var(--card);
}
</style>
