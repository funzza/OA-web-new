<script setup lang="ts">
/**
 * 社保种类明细表（动态增删）
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C「社保增减员明细表动态增删」
 * 等价实现说明：旧代码（SocialSecurityTransfer.vue:135、789-821）仅有 selected 多选，
 * 由 6 个勾选项直接驱动提交时的 6 个 0/1 标志位，并无明细行；为满足任务卡要求的
 * 「明细表动态增删」能力，此处把「勾选哪些险种」等价落为可增删的明细行：
 * 每行选择一个险种，提交时由 collectSelectedInsuranceKeys 汇总为 selected 键集合，
 * 再严格产出旧契约的 6 个 0/1 字段（提交载荷组装见 socialSecurityPure.ts）。
 */

import { Plus } from '@element-plus/icons-vue'
import {
  filterAvailableInsuranceOptions,
  resolveInsuranceLabel,
  type HrStaffInsuranceRow
} from '../../composables/socialSecurityPure'

const props = withDefaults(
  defineProps<{
    /** 明细行（每行一个险种选择） */
    rows: HrStaffInsuranceRow[]
    /** 是否可编辑（跟随流程 isFormEdit） */
    isFormEdit: boolean
  }>(),
  {}
)

const emit = defineEmits<{
  (e: 'add-row'): void
  (e: 'remove-row', index: number): void
}>()

function onRowKeyChange(row: HrStaffInsuranceRow, value: unknown) {
  row.key = (value ?? '') as HrStaffInsuranceRow['key']
}

function labelOf(key: string): string {
  return key ? resolveInsuranceLabel(key) : '—'
}
</script>

<template>
  <div class="insurance-table-wrap">
    <div class="table-header-bar">
      <span class="table-title">社保种类明细</span>
      <el-button v-if="props.isFormEdit" link type="primary" size="small" @click="emit('add-row')">
        <el-icon><Plus /></el-icon> 添加险种
      </el-button>
    </div>

    <el-table
      v-if="props.rows.length > 0"
      :data="props.rows"
      stripe
      border
      size="small"
      class="insurance-table"
    >
      <el-table-column type="index" label="序号" width="70" align="center" />
      <el-table-column label="险种名称" min-width="200">
        <template #default="{ row, $index }">
          <el-select
            v-if="props.isFormEdit"
            :model-value="row.key"
            placeholder="请选择险种"
            clearable
            style="width: 100%"
            @update:model-value="(val) => onRowKeyChange(row as HrStaffInsuranceRow, val)"
          >
            <el-option
              v-for="option in filterAvailableInsuranceOptions(props.rows, $index)"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
          <span v-else>{{ labelOf(row.key) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="props.isFormEdit" label="操作" width="80" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" size="small" @click="emit('remove-row', $index)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <div v-else class="empty-tip">暂无社保种类</div>

    <!-- 打印专用：办理险种清单 -->
    <div class="print-area print-insurance-list">
      <span>办理险种：</span>
      <span v-if="props.rows.length === 0">无</span>
      <span v-for="(row, index) in props.rows" :key="index" class="print-item">
        {{ row.key ? resolveInsuranceLabel(row.key) : '未选择' }}
      </span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.insurance-table-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 17px;
}

.table-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .table-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--blue);
  }
}

.insurance-table {
  width: 100%;
}

.empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
  padding: 8px 0;
}

.print-area {
  display: none;
}

.print-insurance-list {
  font-size: var(--font-size-small);
  color: var(--text);

  .print-item {
    margin-right: 12px;
  }
}

@media print {
  .print-area {
    display: block !important;
  }
}
</style>
