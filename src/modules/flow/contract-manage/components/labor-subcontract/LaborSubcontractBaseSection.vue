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
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'

const props = withDefaults(
  defineProps<{
    form: LaborSubcontractFormState
    isFormEdit: boolean
    defaultWfTitle?: string
    status?: FlowSectionStatus
    pendingCount?: number
    fieldErrors?: LaborSubcontractFieldErrors
    showProjectPicker?: boolean
  }>(),
  {
    defaultWfTitle: '',
    status: undefined,
    pendingCount: undefined,
    fieldErrors: undefined,
    showProjectPicker: true
  }
)

const emit = defineEmits<{
  (e: 'update-form', patch: Partial<LaborSubcontractFormState>): void
  (e: 'pick-project'): void
}>()

const contractFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_CONTRACT_BASE_FIELDS, props.fieldErrors)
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
    subtitle="项目概况与劳务分包范围"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-section-stack">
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
