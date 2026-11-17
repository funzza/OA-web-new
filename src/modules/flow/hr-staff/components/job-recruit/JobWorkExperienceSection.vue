<script setup lang="ts">
/**
 * 求职申请-工作经历子组件（两段工作经历）
 * 对照旧前端 JobApply.vue:160-229 的两段“工作经历(一)/(二)”模板结构
 * （公司 / 开始日期 / 结束日期 / 备注；旧 form 中的 description1/description2 未在模板渲染，
 *   为保持接口契约零改动仍随表单提交，详见核对表）
 * 仍走 src/flow/ 框架的 FlowFieldGrid 驱动编辑/只读多态，避免第二套模板。
 */

import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { JobApplyFormData } from '../../composables/useJobApplyForm'

defineProps<{
  form: JobApplyFormData
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'change', key: string, value: unknown): void
}>()

/** 两段工作经历的键名后缀与标题 */
const EXPERIENCE_BLOCKS: ReadonlyArray<{ suffix: string; label: string }> = [
  { suffix: '1', label: '工作经历(一)' },
  { suffix: '2', label: '工作经历(二)' }
]

/** 单段工作经历的字段 schema */
function buildFields(suffix: string): FlowFieldSchema[] {
  return [
    {
      key: `company${suffix}`,
      label: '公司',
      type: 'textarea',
      rows: 1,
      placeholder: '请输入公司名称'
    },
    { key: `startDate${suffix}`, label: '开始日期', type: 'date' },
    { key: `endDate${suffix}`, label: '结束日期', type: 'date' },
    { key: `remark${suffix}`, label: '备注', type: 'textarea', rows: 1, placeholder: '请输入备注' }
  ]
}

function onFieldChange(key: string, value: unknown) {
  emit('change', key, value)
}
</script>

<template>
  <div class="job-work-experience">
    <div v-for="block in EXPERIENCE_BLOCKS" :key="block.suffix" class="experience-block">
      <h4 class="experience-title">{{ block.label }}</h4>
      <FlowFieldGrid
        :model-value="form"
        :fields="buildFields(block.suffix)"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.job-work-experience {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.experience-block {
  padding: 14px 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.experience-title {
  margin: 0 0 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
</style>
