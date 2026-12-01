<script setup lang="ts">
/**
 * 劳务分包合同章节 01：合同概况与工程内容
 * 对照旧前端 LaborSubcontract.vue:36-170，单份定义驱动编辑/只读/打印多态。
 */
import { computed } from 'vue'
import { Search } from '@element-plus/icons-vue'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowFieldSchema, FlowSectionStatus } from '@/flow/types'
import {
  LABOR_CONTRACT_BASE_FIELDS,
  applyLaborFieldErrors,
  buildLaborFlowMetaFields,
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'

const props = withDefaults(
  defineProps<{
    form: LaborSubcontractFormState
    isFormEdit: boolean
    defaultWfTitle: string
    status?: FlowSectionStatus
    fieldErrors?: LaborSubcontractFieldErrors
    showProjectPicker?: boolean
  }>(),
  {
    status: undefined,
    fieldErrors: undefined,
    showProjectPicker: true
  }
)

const emit = defineEmits<{
  (e: 'update-form', patch: Partial<LaborSubcontractFormState>): void
  (e: 'pick-project'): void
}>()

const metaFields = computed<FlowFieldSchema[]>(() => buildLaborFlowMetaFields(props.defaultWfTitle))

const contractFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_CONTRACT_BASE_FIELDS, props.fieldErrors)
)

const displayWfTitle = computed(
  () =>
    (props.isFormEdit ? props.defaultWfTitle : props.form.wfTitle || props.defaultWfTitle) || '—'
)

function handleContractGridUpdate(val: LaborSubcontractFormState): void {
  emit('update-form', {
    ...val,
    htqdrq: val.htqdrq ?? ''
  })
}
</script>

<template>
  <FlowSection
    id="section-base"
    number="01"
    title="合同概况与工程内容"
    subtitle="流程信息、项目概况与劳务分包范围"
    :status="props.status"
  >
    <div class="labor-section-stack">
      <FlowFieldGrid :model-value="props.form" :fields="metaFields" :is-form-edit="false">
        <template #field-wfTitle-readonly>
          <span>{{ displayWfTitle }}</span>
        </template>
      </FlowFieldGrid>

      <div class="sub-group-divider">
        <span class="labor-subsection-title">合同内容</span>
      </div>

      <FlowFieldGrid
        :model-value="props.form"
        :fields="contractFields"
        :is-form-edit="props.isFormEdit"
        @update:model-value="handleContractGridUpdate"
      >
        <template #field-xmqc>
          <div class="xmqc-picker-row">
            <el-input
              :model-value="props.form.xmqc"
              placeholder="请输入项目全称，或点击右侧选择在建项目"
              clearable
              class="xmqc-input"
              @update:model-value="(val) => emit('update-form', { xmqc: val })"
            />
            <el-button
              v-if="props.showProjectPicker"
              type="primary"
              plain
              class="print-none"
              @click="emit('pick-project')"
            >
              <el-icon aria-hidden="true"><Search /></el-icon>
              <span>选择项目</span>
            </el-button>
          </div>
        </template>

        <template #field-xmqc-readonly>
          <span>{{ props.form.xmqc || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </div>
  </FlowSection>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';

.sub-group-divider {
  display: flex;
  align-items: center;
  padding-top: calc(var(--nav-item-pad-x) * 2 / 3);
  border-top: 1px dashed var(--line);
}

.xmqc-picker-row {
  display: flex;
  align-items: center;
  gap: calc(var(--nav-item-pad-x) * 2 / 3);
  width: 100%;

  .xmqc-input {
    flex: 1;
    min-width: 0;
  }
}
</style>
