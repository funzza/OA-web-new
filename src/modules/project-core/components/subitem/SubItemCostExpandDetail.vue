<script setup lang="ts">
/**
 * 成本/工作量清单 - 展开明细（T-0032）
 * 对照旧 CostAndWorkTable.vue:142-233（材料费/人工费/机械费三组展开字段）。
 */
import type { ProjectCostWorkRow } from '@/api/project/coreTypes'

/** 展开明细字段键（对应后端 ProjectWorkItems.java:10-247，与成本工作表行同构） */
type CostWorkFieldKey = keyof ProjectCostWorkRow & string

interface DetailField {
  key: CostWorkFieldKey
  label: string
}
interface DetailGroup {
  title: string
  fields: DetailField[]
}

const props = withDefaults(defineProps<{ row: ProjectCostWorkRow; editing?: boolean }>(), {
  editing: false
})
const emit = defineEmits<{ (e: 'update:field', key: CostWorkFieldKey, value: string): void }>()
const groups: DetailGroup[] = [
  {
    title: '材料费（不含税）',
    fields: [
      { key: 'materialName', label: '材料名称' },
      { key: 'unitMaterial', label: '单位' },
      { key: 'quantityMaterial', label: '数量' },
      { key: 'preTaxUnitPriceMaterial', label: '不含税综合单价' },
      { key: 'totalAmountMaterial', label: '合价' }
    ]
  },
  {
    title: '人工费（不含税）',
    fields: [
      { key: 'laborSequenceNumber', label: '序号' },
      { key: 'laborWorkDescription', label: '工作内容' },
      { key: 'unitLabor', label: '单位' },
      { key: 'quantityLabor', label: '数量' },
      { key: 'preTaxUnitPriceLabor', label: '不含税综合单价' },
      { key: 'totalAmountLabor', label: '合价' }
    ]
  },
  {
    title: '机械费（不含税）',
    fields: [
      { key: 'machineSequenceNumber', label: '序号' },
      { key: 'machineWorkDescription', label: '工作内容' },
      { key: 'unitMachine', label: '单位' },
      { key: 'quantityMachine', label: '数量' },
      { key: 'preTaxUnitPriceMachine', label: '不含税综合单价' },
      { key: 'totalAmountMachine', label: '合价' }
    ]
  }
]

/** 取单元格文本（Jackson2Object：null -> ""，空串/null 统一展示为空串） */
function valueOf(row: ProjectCostWorkRow, key: CostWorkFieldKey): string {
  const value = row[key]
  return value === null || value === undefined ? '' : String(value)
}
</script>

<template>
  <div class="cost-expand-detail">
    <div v-for="group in groups" :key="group.title" class="expand-group">
      <p class="expand-title">{{ group.title }}</p>
      <div class="expand-fields">
        <div v-for="field in group.fields" :key="field.key" class="expand-field">
          <span class="expand-label">{{ field.label }}：</span>
          <el-input
            v-if="props.editing"
            :model-value="valueOf(props.row, field.key)"
            size="small"
            @update:model-value="(value: string) => emit('update:field', field.key, value)"
          />
          <span v-else>{{ valueOf(props.row, field.key) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.cost-expand-detail {
  padding: 8px 16px;
}
.expand-group + .expand-group {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.expand-title {
  margin: 0 0 8px;
  text-align: center;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--blue);
}
.expand-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.expand-field {
  display: flex;
  align-items: center;
  width: calc(33.33% - 11px);
  font-size: var(--font-size-small);
  color: var(--text);
}
.expand-label {
  flex: 0 0 110px;
  text-align: right;
  color: var(--muted);
}
</style>
