<script setup lang="ts">
/**
 * 项目保函开具申请 - 项目信息分区
 * 对照旧前端 LetterOfGuaranteeApply.vue:81-172（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 字段：项目名称（选单回填）/ 项目地点 / 中标时间 / 中标价(万元) / 合同工期 / 中标人
 */
import { computed } from 'vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LetterOfGuaranteeFormModel } from '../../composables/useLetterOfGuaranteeForm'

defineProps<{
  form: LetterOfGuaranteeFormModel
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update-form', val: Record<string, unknown>): void
  (e: 'field-change', key: string, value: unknown): void
  (e: 'select-project'): void
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, slotName: 'field-projectName' },
  { key: 'projectAddress', label: '项目地点', readonly: true },
  { key: 'bidDate', label: '中标时间', readonly: true },
  { key: 'bidPrice', label: '中标价(万元)', type: 'number', readonly: true },
  { key: 'period', label: '合同工期', readonly: true },
  { key: 'winningBidder', label: '中标人', placeholder: '请输入中标人名称' }
])
</script>

<template>
  <FlowSection id="section-project" number="02" title="项目信息" subtitle="选择保函开具的相关项目">
    <FlowFieldGrid
      :model-value="form"
      :fields="fields"
      :is-form-edit="isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
      @change="(key, value) => emit('field-change', key, value)"
    >
      <!-- 项目名称：编辑态点击弹出在建项目选单（旧 doSelectProject/onProjectOk） -->
      <template #field-projectName>
        <div class="sel-input" @click="emit('select-project')">
          <el-input :model-value="form.projectName" readonly placeholder="点击选择项目" />
        </div>
      </template>
      <template #field-projectName-readonly>
        <span>{{ form.projectName || '—' }}</span>
      </template>
    </FlowFieldGrid>
  </FlowSection>
</template>

<style scoped lang="scss">
.sel-input {
  width: 100%;
  cursor: pointer;

  :deep(.el-input__wrapper) {
    cursor: pointer;
  }
}
</style>
