<template>
  <OaBuildProjectSelectDialog
    :visible="props.visible"
    :flag="props.flag"
    query-mode="compact"
    second-column="projectCode"
    show-reset
    @update:visible="(val) => emit('update:visible', val)"
    @confirm="(project) => emit('confirm', project)"
    @cancel="emit('cancel')"
  />
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 在建项目选择弹窗（阵营 I 施工立项薄封装）
 * 复用公共底座 OaBuildProjectSelectDialog（POST /project/build/page + GET /project/build/listRegistrant），
 * 保持外部 props/emits（含默认 flag=6）100% 兼容。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 项目查询场景标识（默认 6） */
    flag?: number
  }>(),
  {
    flag: 6
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BuildProjectItem): void
  (e: 'cancel'): void
}>()
</script>
