<script setup lang="ts">
/**
 * 产值情况表格与开累合计（T-0032）
 * 对照旧 Edit.vue:422-471、Detail.vue:441-490。
 */
import { computed } from 'vue'
import { ElMessageBox } from 'element-plus'
import type { ProjectOutputRow } from '@/api/project/coreTypes'
import { sumOutputField } from '../../composables/useProjectCorePure'

const props = withDefaults(defineProps<{ modelValue?: ProjectOutputRow[]; readonly?: boolean }>(), {
  modelValue: () => [],
  readonly: false
})
const emit = defineEmits<{ (e: 'update:modelValue', rows: ProjectOutputRow[]): void }>()
const rows = computed(() => props.modelValue)
const totalOutput = computed(() => sumOutputField(rows.value, 'output'))
const totalMetering = computed(() => sumOutputField(rows.value, 'metering'))
const totalPay = computed(() => sumOutputField(rows.value, 'realRojectfunds'))

function updateRows(next: ProjectOutputRow[]): void {
  emit('update:modelValue', next)
}

function addRow(): void {
  updateRows([...rows.value, { outputMonth: '', output: '', metering: '', realRojectfunds: '' }])
}

async function removeRow(index: number): Promise<void> {
  try {
    await ElMessageBox.confirm('您确定要删除该条数据吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  const next = [...rows.value]
  next.splice(index, 1)
  updateRows(next)
}
</script>

<template>
  <div class="project-table-card">
    <div class="project-table-toolbar">
      <p class="project-table-title">产值情况</p>
      <el-button v-if="!props.readonly" type="primary" size="small" @click="addRow">新增</el-button>
    </div>
    <el-table :data="rows" border size="small" empty-text="没有数据">
      <el-table-column label="产值月份" width="150">
        <template #default="{ row }">
          <el-date-picker
            v-if="!props.readonly"
            v-model="row.outputMonth"
            type="month"
            value-format="YYYY-MM"
            size="small"
            placeholder="产值月份"
          />
          <span v-else>{{ row.outputMonth }}</span>
        </template>
      </el-table-column>
      <el-table-column label="产值" min-width="120">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.output" type="number" size="small" /><span
            v-else
            >{{ row.output }}</span
          ></template
        >
      </el-table-column>
      <el-table-column label="计量" min-width="120">
        <template #default="{ row }"
          ><el-input
            v-if="!props.readonly"
            v-model="row.metering"
            type="number"
            size="small"
          /><span v-else>{{ row.metering }}</span></template
        >
      </el-table-column>
      <el-table-column label="实际支付工程款(元)" min-width="160">
        <template #default="{ row }"
          ><el-input
            v-if="!props.readonly"
            v-model="row.realRojectfunds"
            type="number"
            size="small"
          /><span v-else>{{ row.realRojectfunds }}</span></template
        >
      </el-table-column>
      <el-table-column v-if="!props.readonly" label="操作" width="90">
        <template #default="{ $index }"
          ><el-button type="danger" link size="small" @click="removeRow($index)"
            >删除</el-button
          ></template
        >
      </el-table-column>
    </el-table>
    <div class="output-summary">
      <span>开累产值：{{ totalOutput }}</span>
      <span>累计计量：{{ totalMetering }}</span>
      <span>累计支付：{{ totalPay }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';

.output-summary {
  display: flex;
  gap: 32px;
  margin-top: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
