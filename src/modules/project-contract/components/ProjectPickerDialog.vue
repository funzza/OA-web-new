<script setup lang="ts">
/**
 * 合同模块关联项目选择弹窗（施工立项阵营：POST /project/build/page）
 * 透传共享底座 OaBuildProjectSelectDialog，保持本模块 modelValue / projectId / select 契约。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    projectId?: string | number
    title?: string
  }>(),
  { projectId: '', title: '选择项目' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'select', payload: { projectId: string | number; projectName: string }): void
}>()

function onConfirm(row: BuildProjectItem): void {
  emit('select', {
    projectId: row.projectId,
    projectName: String(row.projectName ?? '')
  })
}
</script>

<template>
  <OaBuildProjectSelectDialog
    :visible="props.modelValue"
    :title="props.title"
    width="760px"
    query-mode="full"
    second-column="projectCode"
    :selected-project-id="props.projectId"
    @update:visible="emit('update:modelValue', $event)"
    @confirm="onConfirm"
  />
</template>
