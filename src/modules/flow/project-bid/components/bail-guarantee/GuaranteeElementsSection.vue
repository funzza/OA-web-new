<script setup lang="ts">
/**
 * 项目保函开具申请 - 保函开具要素分区
 * 对照旧前端 LetterOfGuaranteeApply.vue:174-353（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 字段：保函开具金额(元) / 保函金额-中标价比例(%) / 保函类型 / 保函出具主体 /
 *       保函受益人 / 保函受益人地址 / 有效期类型 / 开具时长或有效期截止日期（二选一）
 */
import { computed } from 'vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { GUARANTEE_TYPE_OPTIONS, VALIDITY_TYPE_OPTIONS } from '../../utils/bailGuaranteePure'
import type { LetterOfGuaranteeFormModel } from '../../composables/useLetterOfGuaranteeForm'

const props = defineProps<{
  form: LetterOfGuaranteeFormModel
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update-form', val: object): void
  (e: 'field-change', key: string, value: unknown): void
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'guaranteeAmountYuan',
    label: '保函开具金额(元)',
    type: 'number',
    placeholder: '请输入保函开具金额 (单位:元)'
  },
  { key: 'amountToBidRatioPercent', label: '保函金额/中标价(%)', type: 'number', readonly: true },
  {
    key: 'guaranteeType',
    label: '保函类型',
    type: 'select',
    options: GUARANTEE_TYPE_OPTIONS,
    slotName: 'field-guaranteeType'
  },
  {
    key: 'issuerEntity',
    label: '保函出具主体',
    placeholder: '请输入出具保函的机构/公司名称'
  },
  { key: 'beneficiaryName', label: '保函受益人', placeholder: '请输入保函受益人名称' },
  { key: 'beneficiaryAddress', label: '保函受益人地址', placeholder: '请输入保函受益人地址' },
  {
    key: 'validityType',
    label: '有效期类型',
    type: 'select',
    options: VALIDITY_TYPE_OPTIONS,
    slotName: 'field-validityType'
  },
  // 旧 :309-327：有效期类型为按时长时展示开具时长
  ...(props.form.validityType === 'duration'
    ? [
        {
          key: 'guaranteeDurationDays',
          label: '保函开具时长',
          placeholder: '请输入保函开具时长 (开具*个月/*季度)'
        }
      ]
    : []),
  // 旧 :328-352：有效期类型为按截止日期时展示有效期结束日期
  ...(props.form.validityType === 'end_date'
    ? [
        {
          key: 'validityEndDate',
          label: '保函有效期(截止时间)',
          slotName: 'field-validityEndDate'
        }
      ]
    : [])
])
</script>

<template>
  <FlowSection
    id="section-elements"
    number="03"
    title="保函开具要素"
    subtitle="保函金额、类型、受益人与有效期"
  >
    <FlowFieldGrid
      :model-value="form"
      :fields="fields"
      :is-form-edit="isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
      @change="(key, value) => emit('field-change', key, value)"
    >
      <!-- 保函类型：旧静态下拉（:669-675） -->
      <template #field-guaranteeType>
        <el-select
          :model-value="form.guaranteeType"
          placeholder="请选择保函类型"
          clearable
          style="width: 100%"
          @update:model-value="(val) => emit('field-change', 'guaranteeType', val)"
        >
          <el-option
            v-for="item in GUARANTEE_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </template>

      <!-- 有效期类型：按时长 / 按截止日期（旧 :815-819，切换时清空另一字段） -->
      <template #field-validityType>
        <el-select
          :model-value="form.validityType"
          placeholder="请选择有效期类型"
          clearable
          style="width: 100%"
          @update:model-value="(val) => emit('field-change', 'validityType', val)"
        >
          <el-option
            v-for="item in VALIDITY_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </template>

      <!-- 有效期截止日期：编辑态 el-date-picker（旧 :339-350），只读态格式化文本 -->
      <template #field-validityEndDate>
        <el-date-picker
          :model-value="form.validityEndDate"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择有效期结束日期"
          style="width: 100%"
          @update:model-value="(val) => emit('field-change', 'validityEndDate', val)"
        />
      </template>
      <template #field-validityEndDate-readonly>
        <span>{{ form.validityEndDate || '—' }}</span>
      </template>
    </FlowFieldGrid>
  </FlowSection>
</template>
