<script setup lang="ts">
/**
 * 台账选项目弹窗（施工立项阵营：POST /project/build/page）
 * 透传共享底座 OaBuildProjectSelectDialog，保持本模块 modelValue / projectId / ok / cancel 契约。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 已选项目 ID，用于回显勾选 */
    projectId?: string | number
  }>(),
  { projectId: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: BuildProjectItem): void
  (e: 'cancel'): void
}>()
</script>

<template>
  <OaBuildProjectSelectDialog
    :visible="props.modelValue"
    title="选择项目"
    width="760px"
    query-mode="full"
    second-column="projectCode"
    :selected-project-id="props.projectId"
    @update:visible="emit('update:modelValue', $event)"
    @confirm="emit('ok', $event)"
    @cancel="emit('cancel')"
  />
</template>
