<template>
  <FormEditorShell />
</template>

<script setup lang="ts">
/**
 * 考核表设计（轻量结构化编辑器外壳）——旧 setting/FormDesigner.vue 等价迁移
 *
 * query 契约：staffId / createMan / entId / orgId / curPage（旧经 Vue.prototype
 * 全局挂载传递，FormDesigner.vue:16-22；新实现 route.query 读取后 provide 下传
 * 编辑器子组件，行为等价）。curPage 仅用于保存成功后 history.back() 回列表页码，
 * 不参与接口（UMD 全文无 $vFormSelectedCurPage 引用）。
 * 编辑器实现（D13 路线 A）见 components/form-editor/ 与
 * composables/form-editor/useFormDesigner.ts。
 */
import { provide } from 'vue'
import { useRoute } from 'vue-router'
import FormEditorShell from '@/modules/performance-v1/components/form-editor/FormEditorShell.vue'
import {
  DESIGNER_QUERY_KEY,
  type FormDesignerQuery
} from '@/modules/performance-v1/composables/form-editor/designerDocument'

const route = useRoute()

/** route.query 值原样透传（string；缺失为 undefined，同旧 Vue.prototype 挂载口径） */
function toQueryParam(value: unknown): string | undefined {
  if (value == null) return undefined
  return Array.isArray(value) ? String(value[0]) : String(value)
}

const designerQuery: FormDesignerQuery = {
  staffId: toQueryParam(route.query.staffId),
  createMan: toQueryParam(route.query.createMan),
  entId: toQueryParam(route.query.entId),
  orgId: toQueryParam(route.query.orgId),
  curPage: toQueryParam(route.query.curPage)
}

provide(DESIGNER_QUERY_KEY, Object.freeze(designerQuery))
</script>
