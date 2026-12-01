<script setup lang="ts">
/**
 * 劳务分包合同章节 02：工程数量、单价、合同总价与合同工期
 * 对照旧前端 LaborSubcontract.vue:172-229，单份定义驱动编辑/只读/打印多态。
 */
import { computed } from 'vue'
import type {
  LaborSubcontractFormState,
  LaborSubcontractPriceMode
} from '@/api/flow/contract-manage/labor-subcontract-types'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowFieldSchema, FlowSectionStatus } from '@/flow/types'
import {
  LABOR_HTJK_OPTIONS,
  LABOR_PRICE_PERIOD_FIELDS,
  applyLaborFieldErrors,
  resolvePriceModeDisplay,
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'
import { hasNonEmptyValue } from '../../utils/contractManagePure'

const props = withDefaults(
  defineProps<{
    form: LaborSubcontractFormState
    isFormEdit: boolean
    zdhtzjCn?: string
    status?: FlowSectionStatus
    pendingCount?: number
    fieldErrors?: LaborSubcontractFieldErrors
  }>(),
  {
    zdhtzjCn: '',
    status: undefined,
    pendingCount: undefined,
    fieldErrors: undefined
  }
)

const emit = defineEmits<{
  (e: 'update-form', patch: Partial<LaborSubcontractFormState>): void
}>()

const fields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_PRICE_PERIOD_FIELDS, props.fieldErrors)
)

const htjkReadonlyText = computed(() =>
  resolvePriceModeDisplay(props.form.htjk, props.form.htjkName)
)

const hasZdhtzj = computed(() => hasNonEmptyValue(props.form.zdhtzj))

function handleGridUpdate(val: LaborSubcontractFormState): void {
  emit('update-form', {
    ...val,
    htqsrq: val.htqsrq ?? ''
  })
}

function handlePriceModeChange(raw: string | number | boolean | undefined): void {
  const code = String(raw ?? '') as LaborSubcontractPriceMode
  if (code === '0') {
    emit('update-form', { htjk: '0', htjkName: '固定总价合同' })
    return
  }
  if (code === '1') {
    emit('update-form', { htjk: '1', htjkName: '固定综合单价合同' })
    return
  }
  if (code === '2') {
    const isPreset =
      props.form.htjkName === '固定总价合同' || props.form.htjkName === '固定综合单价合同'
    emit('update-form', { htjk: '2', htjkName: isPreset ? '' : props.form.htjkName })
    return
  }
  emit('update-form', { htjk: '', htjkName: '' })
}
</script>

<template>
  <FlowSection
    id="section-price-period"
    number="02"
    title="工程数量、单价、合同总价、合同工期"
    subtitle="增值税税率、合同价款方式、暂定总价与合同起止期"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <FlowFieldGrid
      :model-value="props.form"
      :fields="fields"
      :is-form-edit="props.isFormEdit"
      @update:model-value="handleGridUpdate"
    >
      <template #field-htjk>
        <div class="labor-field-stack">
          <el-radio-group :model-value="props.form.htjk" @change="handlePriceModeChange">
            <el-radio v-for="opt in LABOR_HTJK_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </el-radio>
          </el-radio-group>
          <el-input
            v-if="props.form.htjk === '2'"
            :model-value="props.form.htjkName"
            placeholder="请在此输入合同价款方式"
            clearable
            @update:model-value="(val) => emit('update-form', { htjkName: val })"
          />
        </div>
      </template>

      <template #field-htjk-readonly>
        <span>{{ htjkReadonlyText }}</span>
      </template>

      <template #field-zdhtzj>
        <div class="labor-field-stack">
          <el-input
            :model-value="props.form.zdhtzj"
            type="number"
            placeholder="请输入暂定合同总价"
            @update:model-value="(val) => emit('update-form', { zdhtzj: String(val) })"
          >
            <template #append>元</template>
          </el-input>
          <div v-if="props.zdhtzjCn" class="labor-field-hint">大写：{{ props.zdhtzjCn }}</div>
        </div>
      </template>

      <template #field-zdhtzj-readonly>
        <div class="labor-readonly-inline">
          <span>{{ hasZdhtzj ? `${props.form.zdhtzj} 元` : '—' }}</span>
          <span v-if="hasZdhtzj && props.zdhtzjCn" class="labor-field-hint">
            （大写：{{ props.zdhtzjCn }}）
          </span>
        </div>
      </template>
    </FlowFieldGrid>
  </FlowSection>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';
</style>
