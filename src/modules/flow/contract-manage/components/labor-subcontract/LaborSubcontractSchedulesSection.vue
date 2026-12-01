<script setup lang="ts">
/**
 * 劳务分包合同章节 06：合同附表抬头与五项动态业务清单
 * 对照旧前端 LaborSubcontract.vue:789-1038，聚合附表 4 项抬头字段与 5 张动态明细表。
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
import { LABOR_SCHEDULE_HEADER_FIELDS } from './laborSubcontractPartiesSchema'
import LaborSubcontractEquipPersonnelTables from './LaborSubcontractEquipPersonnelTables.vue'
import LaborSubcontractMaterialTables from './LaborSubcontractMaterialTables.vue'
import LaborSubcontractPricingTable from './LaborSubcontractPricingTable.vue'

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

const headerFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_SCHEDULE_HEADER_FIELDS, props.fieldErrors)
)
</script>

<template>
  <FlowSection
    id="section-schedules"
    number="06"
    title="合同附表基础与动态清单"
    subtitle="附表抬头信息及劳务计价、供材、调拨材料、机械设备与人员清单"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-section-stack">
      <el-alert
        class="labor-persist-alert print-none"
        type="info"
        :closable="false"
        show-icon
        title="以下 5 张明细附表仅用于当前页面会话在线生成导出合同 Word，后端流程暂不持久化子表明细，保存并重新打开单据后将清空。"
      />

      <FlowFieldGrid
        :model-value="props.form"
        :fields="headerFields"
        :is-form-edit="props.isFormEdit"
        @update:model-value="(val) => emit('update-form', val)"
      />

      <div class="tables-stack">
        <LaborSubcontractPricingTable
          :items="props.form.itemsLwjjqd"
          :is-form-edit="props.isFormEdit"
          @update:items="(next) => emit('update-form', { itemsLwjjqd: next })"
        />

        <LaborSubcontractMaterialTables
          :supplied-items="props.form.itemsJftgclqd"
          :transferred-items="props.form.itemsJfdbclqd"
          :is-form-edit="props.isFormEdit"
          @update:supplied-items="(next) => emit('update-form', { itemsJftgclqd: next })"
          @update:transferred-items="(next) => emit('update-form', { itemsJfdbclqd: next })"
        />

        <LaborSubcontractEquipPersonnelTables
          :equipment-items="props.form.itemsJftgjxsbqd"
          :personnel-items="props.form.itemsYftrzyryb"
          :is-form-edit="props.isFormEdit"
          @update:equipment-items="(next) => emit('update-form', { itemsJftgjxsbqd: next })"
          @update:personnel-items="(next) => emit('update-form', { itemsYftrzyryb: next })"
        />
      </div>
    </div>
  </FlowSection>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';

.tables-stack {
  display: flex;
  flex-direction: column;
  gap: var(--page-pad-y);
  padding-top: calc(var(--page-pad-y) * 2 / 3);
  border-top: 1px dashed var(--line);
}
</style>
