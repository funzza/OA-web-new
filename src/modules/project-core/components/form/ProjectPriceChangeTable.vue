<script setup lang="ts">
/**
 * 工程变更价格情况表格（T-0032）
 * 对照旧 Edit.vue:392-421、Detail.vue:408-440、fieldsPriceChanges:1303-1312。
 */
import { computed } from 'vue'
import { ElMessageBox } from 'element-plus'
import type { ProjectPriceChangeRow } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{ modelValue?: ProjectPriceChangeRow[]; readonly?: boolean }>(),
  { modelValue: () => [], readonly: false }
)
const emit = defineEmits<{ (e: 'update:modelValue', rows: ProjectPriceChangeRow[]): void }>()
const rows = computed(() => props.modelValue)

function updateRows(next: ProjectPriceChangeRow[]): void {
  emit('update:modelValue', next)
}

function addRow(): void {
  updateRows([...rows.value, { changeTime: '', changeReason: '', changePrice: '', remark: '' }])
}

async function removeRow(index: number): Promise<void> {
  try {
    await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', {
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
      <p class="project-table-title">工程变更价格情况</p>
      <el-button v-if="!props.readonly" type="primary" size="small" @click="addRow">新增</el-button>
    </div>
    <el-table :data="rows" border size="small" empty-text="没有数据">
      <el-table-column label="变更时间" width="150">
        <template #default="{ row }">
          <el-date-picker
            v-if="!props.readonly"
            v-model="row.changeTime"
            type="date"
            value-format="YYYY-MM-DD"
            size="small"
            placeholder="变更时间"
          />
          <span v-else>{{ row.changeTime }}</span>
        </template>
      </el-table-column>
      <el-table-column label="变更原因" min-width="220">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.changeReason" size="small" /><span
            v-else
            >{{ row.changeReason }}</span
          ></template
        >
      </el-table-column>
      <el-table-column label="变更费用" width="140">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.changePrice" size="small" /><span v-else>{{
            row.changePrice
          }}</span></template
        >
      </el-table-column>
      <el-table-column label="备注" min-width="160">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.remark" size="small" /><span v-else>{{
            row.remark
          }}</span></template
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
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
