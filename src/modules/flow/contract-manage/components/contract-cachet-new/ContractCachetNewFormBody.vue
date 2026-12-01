<script setup lang="ts">
/**
 * 合同用章申报审批备案新版表单主体（区块 01～03，单份定义驱动编辑/只读/打印多态）
 * 严禁无参 v-model="form"，统一 :model-value + @update:model-value 写回。
 */
import { computed } from 'vue'
import { Search } from '@element-plus/icons-vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema, FlowSectionPendingMap, FlowSectionStatusMap } from '@/flow/types'
import type { ContractDictOption, ProjectBillMaterialRow } from '../../types'
import { hasNonEmptyValue } from '../../utils/contractManagePure'
import type { ContractCachetNewFormState } from './contractCachetNewFormPure'
import {
  CONTRACT_CACHET_NEW_SIGN_FIELDS,
  buildContractCachetBaseFields,
  buildContractCachetCostFields
} from './contractCachetNewFieldSchema'

const props = defineProps<{
  form: ContractCachetNewFormState
  isFormEdit: boolean
  defaultWfTitle?: string
  sectionStatus: FlowSectionStatusMap
  sectionPendingCounts?: FlowSectionPendingMap
  contractTypeOptions: ContractDictOption[]
  showMaterialSelect: boolean
  materielList: ProjectBillMaterialRow[]
}>()

const emit = defineEmits<{
  (e: 'update-form', next: Partial<ContractCachetNewFormState>): void
  (e: 'pick-project'): void
  (e: 'open-material-dialog'): void
}>()

const baseFields = computed<FlowFieldSchema[]>(() =>
  buildContractCachetBaseFields(props.form.isProject)
)

const costFields = computed<FlowFieldSchema[]>(() =>
  buildContractCachetCostFields({
    contractTypeOptions: props.contractTypeOptions,
    showMaterialSelect: props.showMaterialSelect,
    isContractModel: props.form.isContractModel
  })
)

const signFields = CONTRACT_CACHET_NEW_SIGN_FIELDS

function handleMaterialSelectChange(val: string): void {
  const matched = props.materielList.find((item) => item.materialName === val)
  emit('update-form', {
    materielName: val,
    materielUnit: matched?.unitMaterial ?? ''
  })
}
</script>

<template>
  <!-- 区块 01：基础与项目关联 -->
  <FlowSection
    id="section-base"
    number="01"
    title="基础与项目关联"
    subtitle="项目关联与工程造价"
    :status="props.sectionStatus['section-base']"
    :pending-count="props.sectionPendingCounts?.['section-base']"
  >
    <FlowFieldGrid
      :model-value="props.form"
      :fields="baseFields"
      :is-form-edit="props.isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
    >
      <template #field-projectName>
        <div class="project-picker-row sel-input">
          <el-input
            :model-value="props.form.projectName"
            placeholder="点击选择项目"
            readonly
            class="picker-input"
            @click="emit('pick-project')"
          />
          <el-button type="primary" plain @click="emit('pick-project')">
            <el-icon aria-hidden="true"><Search /></el-icon>
            <span>选择项目</span>
          </el-button>
          <el-button
            v-if="hasNonEmptyValue(props.form.projectId)"
            plain
            class="print-none"
            @click="emit('open-material-dialog')"
          >
            材料归总
          </el-button>
        </div>
      </template>

      <template #field-projectName-readonly>
        <div class="readonly-project-row">
          <span>{{ props.form.projectName || '—' }}</span>
          <el-button
            v-if="hasNonEmptyValue(props.form.projectId)"
            link
            type="primary"
            size="small"
            class="print-none"
            @click="emit('open-material-dialog')"
          >
            查看材料清单归总
          </el-button>
        </div>
      </template>
    </FlowFieldGrid>
  </FlowSection>

  <!-- 区块 02：成本归集与合同主体 -->
  <FlowSection
    id="section-cost"
    number="02"
    title="成本归集与合同主体"
    subtitle="类别、编号与金额"
    :status="props.sectionStatus['section-cost']"
    :pending-count="props.sectionPendingCounts?.['section-cost']"
  >
    <FlowFieldGrid
      :model-value="props.form"
      :fields="costFields"
      :is-form-edit="props.isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
    >
      <template #field-materielName>
        <div class="material-field-wrap">
          <div class="material-picker-row">
            <el-select
              :model-value="props.form.materielName"
              placeholder="请选择材料名称"
              clearable
              filterable
              allow-create
              class="material-select"
              @update:model-value="handleMaterialSelectChange"
            >
              <el-option
                v-for="(item, idx) in props.materielList"
                :key="`${item.materialName ?? ''}-${idx}`"
                :label="item.materialName || ''"
                :value="item.materialName || ''"
              />
            </el-select>
            <el-button
              v-if="hasNonEmptyValue(props.form.projectId)"
              plain
              class="print-none"
              @click="emit('open-material-dialog')"
            >
              归总清单
            </el-button>
          </div>
          <div class="material-ref-tip print-none">材料清单归总仅供审批参照，不随单据落库</div>
        </div>
      </template>

      <template #field-materielName-readonly>
        <div class="material-field-wrap">
          <span>{{ props.form.materielName || '—' }}</span>
          <div class="material-ref-tip print-none">材料清单归总仅供审批参照，不随单据落库</div>
        </div>
      </template>
    </FlowFieldGrid>
  </FlowSection>

  <!-- 区块 03：签约方与履约约定 -->
  <FlowSection
    id="section-sign"
    number="03"
    title="签约方与履约约定"
    subtitle="税务、日期与承包人"
    :status="props.sectionStatus['section-sign']"
    :pending-count="props.sectionPendingCounts?.['section-sign']"
  >
    <FlowFieldGrid
      :model-value="props.form"
      :fields="signFields"
      :is-form-edit="props.isFormEdit"
      @update:model-value="(val) => emit('update-form', val)"
    />
  </FlowSection>
</template>

<style scoped lang="scss">
.material-field-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.material-ref-tip {
  font-size: var(--font-size-mini);
  color: var(--muted);
  line-height: 1.5;
}

.project-picker-row,
.material-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  .picker-input,
  .material-select {
    flex: 1;
    min-width: 0;
  }
}

.readonly-project-row {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
