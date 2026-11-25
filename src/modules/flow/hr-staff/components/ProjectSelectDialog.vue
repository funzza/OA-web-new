<script setup lang="ts">
/**
 * 人事类流程表单共享项目选择弹窗（阵营 I：POST /project/build/page + GET /project/build/listRegistrant）
 * 复用公共底座 OaBuildProjectSelectDialog（query-mode="full" 原样保留不含 flag 的 11 键查询契约）。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { HrStaffProjectItem } from '../types'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 已选项目 ID，用于打开时回显勾选 */
    projectId?: number | string
  }>(),
  {
    projectId: ''
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: HrStaffProjectItem): void
  (e: 'cancel'): void
}>()
</script>

<template>
  <OaBuildProjectSelectDialog
    :visible="props.visible"
    :selected-project-id="props.projectId"
    query-mode="full"
    second-column="projectCode"
    width="860px"
    class="hr-staff-project-select-dialog"
    @update:visible="(val) => emit('update:visible', val)"
    @confirm="(project) => emit('confirm', project)"
    @cancel="emit('cancel')"
  />
</template>
