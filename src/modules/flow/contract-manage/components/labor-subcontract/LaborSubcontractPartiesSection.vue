<script setup lang="ts">
/**
 * 劳务分包合同章节 05：甲方法人信息与乙方法人信息
 * 对照旧前端 LaborSubcontract.vue:531-785，其中甲方全称/乙方全称与章节 01 共用 htjf/htyf 字段。
 */
import { computed } from 'vue'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowFieldSchema, FlowSectionStatus } from '@/flow/types'
import {
  applyLaborFieldErrors,
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'
import { LABOR_PARTY_A_FIELDS, LABOR_PARTY_B_FIELDS } from './laborSubcontractPartiesSchema'

const props = withDefaults(
  defineProps<{
    form: LaborSubcontractFormState
    isFormEdit: boolean
    status?: FlowSectionStatus
    pendingCount?: number
    fieldErrors?: LaborSubcontractFieldErrors
  }>(),
  {
    status: undefined,
    pendingCount: undefined,
    fieldErrors: undefined
  }
)

const emit = defineEmits<{
  (e: 'update-form', patch: Partial<LaborSubcontractFormState>): void
}>()

const partyAFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_PARTY_A_FIELDS, props.fieldErrors)
)
const partyBFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_PARTY_B_FIELDS, props.fieldErrors)
)
</script>

<template>
  <FlowSection
    id="section-parties"
    number="05"
    title="甲乙方法人信息"
    subtitle="签约双方法定代表人、纳税、开户行及通讯信息"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-section-stack">
      <div class="labor-subsection">
        <h3 class="labor-subsection-title">甲方法人信息</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="partyAFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        />
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">乙方法人信息</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="partyBFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        />
      </div>
    </div>
  </FlowSection>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';
</style>
