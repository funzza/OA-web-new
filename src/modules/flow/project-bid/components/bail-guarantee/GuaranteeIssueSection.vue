<script setup lang="ts">
/**
 * 项目保函开具申请 - 开具要求与备注分区
 * 对照旧前端 LetterOfGuaranteeApply.vue:480-584（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 字段：期望出函日期 / 期望保函开具工作日 / 保函是否需要转开 /
 *       目标银行名称（勾选转开时展示）/ 备注说明
 */
import { computed } from 'vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LetterOfGuaranteeFormModel } from '../../composables/useLetterOfGuaranteeForm'

const props = defineProps<{
  form: LetterOfGuaranteeFormModel
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update-form', val: Record<string, unknown>): void
  (e: 'field-change', key: string, value: unknown): void
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'desiredIssuanceDate',
    label: '期望出函日期',
    slotName: 'field-desiredIssuanceDate'
  },
  {
    key: 'desiredProcessingDays',
    label: '期望保函开具工作日',
    type: 'number',
    placeholder: '请输入期望工作日天数'
  },
  {
    key: 'requiresTransferIssuance',
    label: '保函是否需要转开',
    slotName: 'field-requiresTransferIssuance'
  },
  // 旧 :544-561：勾选需要转开时展示目标银行名称
  ...(props.form.requiresTransferIssuance
    ? [
        {
          key: 'transferringBankName',
          label: '目标银行名称',
          placeholder: '请输入目标银行名称'
        }
      ]
    : []),
  // 旧 :565-583 备注无长度限制
  { key: 'remark', label: '备注说明', type: 'textarea', span: 2, rows: 2 }
])
</script>

<template>
  <FlowSection
    id="section-issue"
    number="05"
    title="开具要求与备注"
    subtitle="期望出函日期、工作日与转开要求"
  >
    <FlowFieldGrid
      :model-value="form"
      :fields="fields"
      :is-form-edit="isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
      @change="(key, value) => emit('field-change', key, value)"
    >
      <!-- 期望出函日期：编辑态 el-date-picker（旧 :493-504），只读态格式化文本 -->
      <template #field-desiredIssuanceDate>
        <el-date-picker
          :model-value="form.desiredIssuanceDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择期望出具日期"
          style="width: 100%"
          @update:model-value="(val) => emit('field-change', 'desiredIssuanceDate', val)"
        />
      </template>
      <template #field-desiredIssuanceDate-readonly>
        <span>{{ form.desiredIssuanceDate || '—' }}</span>
      </template>

      <!-- 是否需要转开：复选框（旧 :534-542） -->
      <template #field-requiresTransferIssuance>
        <el-checkbox
          :model-value="form.requiresTransferIssuance"
          @update:model-value="(val) => emit('field-change', 'requiresTransferIssuance', val)"
        >
          需要转开
        </el-checkbox>
      </template>
      <template #field-requiresTransferIssuance-readonly>
        <span>{{ form.requiresTransferIssuance ? '需要转开' : '—' }}</span>
      </template>
    </FlowFieldGrid>
  </FlowSection>
</template>
