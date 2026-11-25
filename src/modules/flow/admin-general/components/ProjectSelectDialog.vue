<script setup lang="ts">
/**
 * 行政后勤流程表单共享项目选择弹窗（阵营 I：POST /project/build/page + GET /project/build/listRegistrant）
 * 复用公共底座 OaBuildProjectSelectDialog，保持对外 props/emits 与既有调用契约 100% 兼容。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** BuildModal 形态标志；不传则走 11 键兼容模式，传值则走 5 键精简模式 */
    flag?: number
  }>(),
  {
    flag: undefined
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BuildProjectItem): void
  (e: 'cancel'): void
}>()
</script>

<template>
  <OaBuildProjectSelectDialog
    :visible="props.visible"
    :flag="props.flag"
    query-mode="auto"
    second-column="projectCode"
    width="800px"
    class="project-select-dialog"
    @update:visible="(val) => emit('update:visible', val)"
    @confirm="(project) => emit('confirm', project)"
    @cancel="emit('cancel')"
  />
</template>
