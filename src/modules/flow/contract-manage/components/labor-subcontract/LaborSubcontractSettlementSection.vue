<script setup lang="ts">
/**
 * 劳务分包合同章节 04：保证金、结算与支付、其他事项
 * 对照旧前端 LaborSubcontract.vue:382-529，单份定义驱动编辑/只读/打印多态。
 */
import { computed } from 'vue'
import type {
  LaborSubcontractFormState,
  LaborSubcontractPayMethod
} from '@/api/flow/contract-manage/labor-subcontract-types'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowFieldSchema, FlowSectionStatus } from '@/flow/types'
import {
  LABOR_ZFFS_OPTIONS,
  applyLaborFieldErrors,
  resolvePayMethodDisplay,
  type LaborSubcontractFieldErrors
} from './laborSubcontractClausesSchema'
import {
  LABOR_DEPOSIT_FIELDS,
  LABOR_OTHER_TERMS_FIELDS,
  LABOR_SETTLEMENT_FIELDS
} from './laborSubcontractPartiesSchema'
import { hasNonEmptyValue } from '../../utils/contractManagePure'
import { calculatePerformanceBondAmount } from '../../utils/laborSubcontractPure'

const PRESET_PAY_LABELS = new Set<string>(
  LABOR_ZFFS_OPTIONS.filter((item) => item.value !== '4').map((item) => item.label)
)

const props = withDefaults(
  defineProps<{
    form: LaborSubcontractFormState
    isFormEdit: boolean
    lybzjAmount?: string
    status?: FlowSectionStatus
    pendingCount?: number
    fieldErrors?: LaborSubcontractFieldErrors
  }>(),
  {
    lybzjAmount: '',
    status: undefined,
    pendingCount: undefined,
    fieldErrors: undefined
  }
)

const emit = defineEmits<{
  (e: 'update-form', patch: Partial<LaborSubcontractFormState>): void
}>()

const depositFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_DEPOSIT_FIELDS, props.fieldErrors)
)
const settlementFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_SETTLEMENT_FIELDS, props.fieldErrors)
)
const otherTermsFields = computed<FlowFieldSchema[]>(() =>
  applyLaborFieldErrors(LABOR_OTHER_TERMS_FIELDS, props.fieldErrors)
)

const zffsReadonlyText = computed(() =>
  resolvePayMethodDisplay(props.form.zffs, props.form.zffsName)
)

const hasLybzjRatio = computed(() => hasNonEmptyValue(props.form.lybzjzhtzjbl))

const computedLybzjDisplay = computed(() => {
  const external = String(props.lybzjAmount ?? '').trim()
  if (external && external !== '/') return external
  const calculated = calculatePerformanceBondAmount(props.form.zdhtzj, props.form.lybzjzhtzjbl)
  return calculated === '/' ? '' : calculated
})

function handlePayMethodChange(raw: string | number | boolean | undefined): void {
  const code = String(raw ?? '') as LaborSubcontractPayMethod
  const matched = LABOR_ZFFS_OPTIONS.find((item) => item.value === code)
  if (matched && code !== '4') {
    emit('update-form', { zffs: code, zffsName: matched.label })
    return
  }
  if (code === '4') {
    const isPreset = PRESET_PAY_LABELS.has(props.form.zffsName)
    emit('update-form', { zffs: '4', zffsName: isPreset ? '' : props.form.zffsName })
    return
  }
  emit('update-form', { zffs: '', zffsName: '' })
}
</script>

<template>
  <FlowSection
    id="section-deposit-settlement"
    number="04"
    title="保证金、结算与支付及其他事项"
    subtitle="履约/质量/安全/农民工工资保证金、结算支付方式与签订约定"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-section-stack">
      <div class="labor-subsection">
        <h3 class="labor-subsection-title">保证金</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="depositFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        >
          <template #field-lybzjzhtzjbl>
            <div class="labor-field-stack">
              <el-input
                :model-value="props.form.lybzjzhtzjbl"
                type="number"
                placeholder="请输入1-100之间的数字"
                @update:model-value="(val) => emit('update-form', { lybzjzhtzjbl: String(val) })"
              >
                <template #append>%</template>
              </el-input>
              <div v-if="computedLybzjDisplay" class="labor-field-hint">
                折合履约保证金：{{ computedLybzjDisplay }} 元
              </div>
            </div>
          </template>

          <template #field-lybzjzhtzjbl-readonly>
            <div class="labor-readonly-inline">
              <span>{{ hasLybzjRatio ? `${props.form.lybzjzhtzjbl} %` : '—' }}</span>
              <span v-if="hasLybzjRatio && computedLybzjDisplay" class="labor-field-hint">
                （折合 {{ computedLybzjDisplay }} 元）
              </span>
            </div>
          </template>
        </FlowFieldGrid>
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">结算与支付</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="settlementFields"
          :is-form-edit="props.isFormEdit"
          @update:model-value="(val) => emit('update-form', val)"
        >
          <template #field-zffs>
            <div class="labor-field-stack">
              <el-radio-group :model-value="props.form.zffs" @change="handlePayMethodChange">
                <el-radio v-for="opt in LABOR_ZFFS_OPTIONS" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </el-radio>
              </el-radio-group>
              <el-input
                v-if="props.form.zffs === '4'"
                :model-value="props.form.zffsName"
                placeholder="请在此输入支付方式"
                clearable
                @update:model-value="(val) => emit('update-form', { zffsName: val })"
              />
            </div>
          </template>

          <template #field-zffs-readonly>
            <span>{{ zffsReadonlyText }}</span>
          </template>
        </FlowFieldGrid>
      </div>

      <div class="labor-subsection">
        <h3 class="labor-subsection-title">其他事项</h3>
        <FlowFieldGrid
          :model-value="props.form"
          :fields="otherTermsFields"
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
