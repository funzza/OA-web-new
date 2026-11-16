<template>
  <div class="section-card">
    <div class="section-card-title">按员工编号查询考评人</div>
    <p class="section-hint">请搜索并选中一名员工，再查询该员工本期的考评人。</p>
    <el-form label-position="top" size="small" :inline="false">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-form-item label="员工（staffId / 姓名）" required>
            <el-autocomplete
              :model-value="staffQuery"
              style="width: 100%"
              :fetch-suggestions="fetchSuggestions"
              placeholder="输入姓名搜索员工"
              :disabled="disabled"
              value-key="staffName"
              @update:model-value="onQueryInput"
              @select="onSelect"
            >
              <template #default="{ item }">
                <span>{{ item.staffName }}</span>
                <span class="cell-sub">（{{ item.staffId }}）</span>
              </template>
            </el-autocomplete>
            <span v-if="selectedStaffId" class="cell-sub">
              已选 staffId: {{ selectedStaffId
              }}{{ selectedStaffName ? ' / ' + selectedStaffName : '' }}
            </span>
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="操作">
            <el-button
              type="primary"
              :loading="snapshotLoading"
              :disabled="disabled || !canLookupNow"
              @click="emit('search')"
              >查询</el-button
            >
            <el-button :disabled="snapshotLoading || unknownFrozen" @click="emit('reset')"
              >重置</el-button
            >
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考评人替换-员工查询卡（T-0040）
 * 对照旧 EmployeeReplace.vue:88-131（Element Plus 适配：mini→small、
 * slot-scope→#default、v-model 拆 model-value/update 事件）。
 * 查询禁用口径：unknownCommand||reviewRequired||!canLookupNow；
 * 重置禁用口径：snapshotLoading||unknownCommand（旧 :119,124）。
 */
import type { StaffSuggestItem } from '../composables/useEmployeeReplace'

defineProps<{
  staffQuery: string
  selectedStaffId: number | null
  selectedStaffName: string
  snapshotLoading: boolean
  canLookupNow: boolean
  /** unknownCommand || reviewRequired */
  disabled: boolean
  /** Boolean(unknownCommand) */
  unknownFrozen: boolean
  fetchSuggestions: (queryString: string, cb: (list: StaffSuggestItem[]) => void) => void
}>()

const emit = defineEmits<{
  (e: 'update:staffQuery', value: string): void
  (e: 'staff-select', item: StaffSuggestItem): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

function onQueryInput(value: string | number): void {
  emit('update:staffQuery', value as string)
}

function onSelect(item: unknown): void {
  emit('staff-select', item as StaffSuggestItem)
}
</script>

<style scoped lang="scss">
.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
  margin-bottom: 15px;
  background: var(--card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.section-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-bottom: 12px;
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
