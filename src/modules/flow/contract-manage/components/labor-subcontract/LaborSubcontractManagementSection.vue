<script setup lang="ts">
/**
 * 劳务分包合同章节 03：质量、进度、安全、人员与材料物资机械设备管理
 * 对照旧前端 LaborSubcontract.vue:231-380，单份定义驱动编辑/只读/打印多态。
 */
import { computed } from 'vue'
import type {
  LaborSubcontractFormState,
  LaborSubcontractQualityLevel
} from '@/api/flow/contract-manage/labor-subcontract-types'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowFieldSchema, FlowSectionStatus } from '@/flow/types'
import {
  LABOR_MATERIAL_MACHINE_FIELDS,
  LABOR_PERSONNEL_FIELDS,
  LABOR_PROGRESS_FIELDS,
  LABOR_QUALITY_FIELDS,
  LABOR_SAFETY_FIELDS,
  applyLaborFieldErrors,
  mapQualityLevelLabel,
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'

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

const qualityFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_QUALITY_FIELDS, props.fieldErrors)
)
const progressFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_PROGRESS_FIELDS, props.fieldErrors)
)
const safetyFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_SAFETY_FIELDS, props.fieldErrors)
)
const personnelFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_PERSONNEL_FIELDS, props.fieldErrors)
)
const materialMachineFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_MATERIAL_MACHINE_FIELDS, props.fieldErrors)
)

function handleQualityUpdate(next: LaborSubcontractFormState): void {
  const jgyszlpd: LaborSubcontractQualityLevel =
    next.jgyszlpd === '0' || next.jgyszlpd === '1' ? next.jgyszlpd : ''
  const jgyspdzl: LaborSubcontractQualityLevel =
    next.jgyspdzl === '0' || next.jgyspdzl === '1' ? next.jgyspdzl : ''
  emit('update-form', {
    ...next,
    jgyszlpd,
    jgyspdzl,
    jgyszlpdName: mapQualityLevelLabel(jgyszlpd),
    jgyspdzlName: mapQualityLevelLabel(jgyspdzl)
  })
}
</script>

<template>
  <FlowSection
    id="section-management"
    number="03"
    title="质量、进度、安全、人员与物资管理"
    subtitle="验收质量标准、工期违约、安全员配备、计日工及物资设备约定"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-section-stack">
      <div class="labor-subsection">
        <h3 class="labor-subsection-title">工程质量标准、质量管理</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="qualityFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="handleQualityUpdate"
        />
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">进度管理</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="progressFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        />
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">安全管理</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="safetyFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        />
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">人员管理</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="personnelFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        />
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">材料物资和机械设备管理</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="materialMachineFields"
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
