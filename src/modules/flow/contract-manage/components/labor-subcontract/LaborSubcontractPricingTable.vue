<script setup lang="ts">
/**
 * 劳务分包合同动态子表 1：劳务计价清单
 * 对照旧前端 LaborSubcontract.vue:829-874、1145-1157、2340-2345、2937-2958。
 */
import { computed } from 'vue'
import { Delete, Plus } from '@element-plus/icons-vue'
import type { LaborPricingItem } from '@/api/flow/contract-manage/labor-subcontract-types'
import { calculateLaborPricingTotal } from '../../utils/laborSubcontractPure'

const props = defineProps<{
  items: LaborPricingItem[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update:items', next: LaborPricingItem[]): void
}>()

const totalAmountText = computed(() => calculateLaborPricingTotal(props.items))

function handleAddRow(): void {
  const next: LaborPricingItem[] = [
    ...props.items,
    {
      jjqd_index: props.items.length + 1,
      jjqd_gcmc: '',
      jjqd_gznr: '',
      jjqd_cbdjbhdfy: '',
      jjqd_dw: '',
      jjqd_sl: '',
      jjqd_dj: '',
      jjqd_je: '',
      jjqd_bz: ''
    }
  ]
  emit('update:items', next)
}

function handleDeleteRow(index: number): void {
  const next = props.items
    .filter((_, idx) => idx !== index)
    .map((item, idx) => ({ ...item, jjqd_index: idx + 1 }))
  emit('update:items', next)
}

function handleCellUpdate(index: number, field: keyof LaborPricingItem, value: string): void {
  const next = props.items.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
  emit('update:items', next)
}
</script>

<template>
  <div class="labor-table-block">
    <div class="labor-table-header">
      <div class="labor-table-title-group">
        <h4 class="labor-table-title">劳务计价清单</h4>
        <span class="labor-table-summary">合计金额：{{ totalAmountText }} 元</span>
      </div>
      <el-button
        v-if="props.isFormEdit"
        type="primary"
        link
        size="small"
        class="print-none"
        @click="handleAddRow"
      >
        <el-icon aria-hidden="true"><Plus /></el-icon>
        <span>新增</span>
      </el-button>
    </div>

    <el-table :data="props.items" border size="small" empty-text="没有数据" class="labor-table">
      <el-table-column label="序号" width="58" align="center">
        <template #default="{ $index }">{{ $index + 1 }}</template>
      </el-table-column>

      <el-table-column label="工程名称" min-width="150">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_gcmc"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_gcmc', val)"
          />
          <span v-else>{{ row.jjqd_gcmc || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="工作内容" min-width="150">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_gznr"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_gznr', val)"
          />
          <span v-else>{{ row.jjqd_gznr || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="承包单价包含的费用" min-width="150">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_cbdjbhdfy"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_cbdjbhdfy', val)"
          />
          <span v-else>{{ row.jjqd_cbdjbhdfy || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="单位" width="84">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_dw"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_dw', val)"
          />
          <span v-else>{{ row.jjqd_dw || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="数量" width="90">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_sl"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_sl', val)"
          />
          <span v-else>{{ row.jjqd_sl || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="单价" width="94">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_dj"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_dj', val)"
          />
          <span v-else>{{ row.jjqd_dj || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="金额" width="100">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_je"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_je', val)"
          />
          <span v-else>{{ row.jjqd_je || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="备注" min-width="120">
        <template #default="{ row, $index }">
          <el-input
            v-if="props.isFormEdit"
            :model-value="row.jjqd_bz"
            size="small"
            @update:model-value="(val) => handleCellUpdate($index, 'jjqd_bz', val)"
          />
          <span v-else>{{ row.jjqd_bz || '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column v-if="props.isFormEdit" label="操作" width="76" align="center" fixed="right">
        <template #default="{ $index }">
          <el-button
            type="danger"
            link
            size="small"
            class="print-none"
            @click="handleDeleteRow($index)"
          >
            <el-icon aria-hidden="true"><Delete /></el-icon>
            <span>删除</span>
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';
</style>
