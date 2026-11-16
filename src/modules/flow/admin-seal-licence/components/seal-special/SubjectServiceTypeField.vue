<script setup lang="ts">
/**
 * 检测业务报告出具审批：服务类别控件（下拉选择 / 手动输入）
 * 对照旧前端：admin_office/ProjectCachetSubjectReport.vue:154-167
 * 下拉选项来自所选项目的 subjectList（value=seqId、text=服务类别中文名）
 */
import type { SubjectReportSubjectOption } from '../../types'

withDefaults(
  defineProps<{
    subjectId?: string | number
    subjectName?: string
    subjectOptions?: SubjectReportSubjectOption[]
    isFormEdit?: boolean
    manualMode?: boolean
  }>(),
  {
    subjectId: '',
    subjectName: '',
    subjectOptions: () => [],
    isFormEdit: false,
    manualMode: false
  }
)

const emit = defineEmits<{
  (e: 'update:subjectId', val: string | number): void
  (e: 'update:subjectName', val: string): void
  (e: 'change', val: string | number): void
}>()

function onSelectChange(val: string | number | null | undefined) {
  const next = (val ?? '') as string | number
  emit('update:subjectId', next)
  emit('change', next)
}
</script>

<template>
  <div class="subject-service-field">
    <!-- 下拉选择模式 -->
    <el-select
      v-if="!manualMode"
      :model-value="subjectId"
      placeholder="请选择服务类别"
      clearable
      @update:model-value="onSelectChange"
    >
      <el-option
        v-for="opt in subjectOptions"
        :key="String(opt.value)"
        :label="opt.text"
        :value="opt.value"
      />
    </el-select>
    <!-- 手动输入模式 -->
    <el-input
      v-else
      :model-value="subjectName"
      :readonly="!isFormEdit"
      placeholder="请输入服务类别"
      @update:model-value="(val) => emit('update:subjectName', String(val ?? ''))"
    />
  </div>
</template>

<style scoped lang="scss">
.subject-service-field {
  width: 100%;

  :deep(.el-select) {
    width: 100%;
  }
}
</style>
