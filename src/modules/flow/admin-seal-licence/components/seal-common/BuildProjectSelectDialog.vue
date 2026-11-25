<script setup lang="ts">
/**
 * 在建项目选择对话框（公章使用 / 合同用章备案共用，阵营 I：POST /project/build/page + GET /project/build/listRegistrant）
 * 复用公共底座 OaBuildProjectSelectDialog，保持对外 props/emits 与项目类别列 100% 兼容。
 */
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import type { BuildProjectItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 业务场景标识：6 公章使用申请 / 1 工程项目合同用章申报审批备案 */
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

<template>
  <OaBuildProjectSelectDialog
    :visible="props.visible"
    :flag="props.flag"
    query-mode="compact"
    second-column="projectCateName"
    width="800px"
    class="seal-project-select-dialog"
    @update:visible="(val) => emit('update:visible', val)"
    @confirm="(project) => emit('confirm', project)"
    @cancel="emit('cancel')"
  />
</template>
