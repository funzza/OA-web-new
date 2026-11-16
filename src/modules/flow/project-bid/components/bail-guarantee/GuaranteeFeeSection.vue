<script setup lang="ts">
/**
 * 项目保函开具申请 - 保函费用分区
 * 对照旧前端 LetterOfGuaranteeApply.vue:355-477（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 字段：保函保证金金额(元) / 保函保证金比例(%) / 保函手续费费率 /
 *       保函手续费金额(元) / 保函开具交通费、撤销费(元) / 保函总费用合计(元)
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
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'depositAmountYuan',
    label: '保函保证金金额(元)',
    type: 'number',
    placeholder: '请输入保函保证金金额 (单位:元)'
  },
  { key: 'depositRatioPercent', label: '保函保证金比例(%)', type: 'number', readonly: true },
  // 旧 :402-415 手续费费率为 text 输入（用户可填 0.5% 等文本），原样承接
  {
    key: 'handlingFeeRate',
    label: '保函手续费费率',
    placeholder: '请输入保函手续费费率'
  },
  {
    key: 'handlingFeeYuan',
    label: '保函手续费金额(元)',
    type: 'number',
    placeholder: '请输入保函手续费金额 (单位:元)'
  },
  {
    key: 'additionalFeesYuan',
    label: '保函开具交通费、撤销费(元)',
    type: 'number',
    placeholder: '请输入其他费用 (单位:元)'
  },
  { key: 'totalCostYuan', label: '保函总费用合计(元)', type: 'number', readonly: true }
])
</script>

<template>
  <FlowSection id="section-fee" number="04" title="保函费用" subtitle="押金、手续费与其他费用">
    <FlowFieldGrid
      :model-value="form"
      :fields="fields"
      :is-form-edit="isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
      @change="(key, value) => emit('field-change', key, value)"
    />
  </FlowSection>
</template>
