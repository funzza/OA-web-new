<template>
  <div class="checks-band">
    <div class="checks-summary">
      <div class="check-item">
        <span class="check-label">未分组员工</span>
        <strong :class="checks.unassignedStaffCount > 0 ? 'text-warning' : 'text-ok'">
          {{ checks.unassignedStaffCount }}
        </strong>
        <span v-if="checks.unassignedStaffCount > 0" class="check-hint text-warning"
          >待分配到发布组</span
        >
      </div>
      <div class="check-item">
        <span class="check-label">重复归组员工</span>
        <strong :class="checks.duplicateMemberStaffIds.length > 0 ? 'text-danger' : 'text-ok'">
          {{ checks.duplicateMemberStaffIds.length }}
        </strong>
      </div>
    </div>

    <div v-if="unassignedStaff.length" class="check-detail">
      <span class="check-detail-title">未分组员工明细</span>
      <div class="check-rows">
        <div v-for="staff in unassignedStaff" :key="'u-' + String(staff.staffId)" class="check-row">
          <span>{{ displayPersonName(staff) }}</span>
          <el-button
            v-if="canWrite"
            link
            type="primary"
            size="small"
            @click="emit('createFor', staff.staffId)"
            >新建发布组并分配</el-button
          >
        </div>
      </div>
    </div>

    <div v-if="duplicateRows.length" class="check-detail">
      <span class="check-detail-title">重复归组员工明细</span>
      <div class="check-rows">
        <div
          v-for="row in duplicateRows"
          :key="'d-' + String(row.staffId) + '-' + String(row.group.groupId)"
          class="check-row"
        >
          <span>{{ displayPersonName(row) }}</span>
          <el-tag size="small" class="group-tag">{{ row.group.name }}</el-tag>
          <el-button
            v-if="canWrite && row.row"
            link
            type="primary"
            size="small"
            @click="emit('edit', row.row)"
            >编辑</el-button
          >
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 权威诊断 checks 区（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:102-150：周期级未分组/重复归组汇总与明细动作。
 * 汇总属于业务优先扫描路径，无需处理时也保持可见（旧 :102-104 注释口径）。
 * 编辑动作仅在 canWriteSelectedPeriod 下渲染（旧 :124/:143 的模板闸门）；
 * 重复归组行的组不在当前列表页时 row 为 null，不渲染编辑（旧 :143）。
 */
import { computed } from 'vue'
import {
  displayPersonName,
  type ExpandedDuplicateMembershipRow,
  type ListChecksView
} from '../../models/publication-group-core'

const props = defineProps<{
  /** 列表返回的周期级权威诊断（parseListChecks 视图） */
  checks: ListChecksView
  /** 重复入组展开行（expandDuplicateMemberships 产物） */
  duplicateRows: ExpandedDuplicateMembershipRow[]
  /** 写闸门（canWriteSelectedPeriod）：控制明细动作渲染 */
  canWrite: boolean
}>()

const emit = defineEmits<{
  /** 「新建发布组并分配」（携带未分组 staffId 预填） */
  (e: 'createFor', staffId: unknown): void
  /** 重复归组行「编辑」（携带当前列表页组行） */
  (e: 'edit', row: unknown): void
}>()

const unassignedStaff = computed(
  () => props.checks.unassignedStaff as Array<{ staffId?: unknown; name?: unknown }>
)
</script>

<style scoped>
.checks-band {
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: var(--bg);
}

.checks-summary {
  display: flex;
  gap: 32px;
}

.check-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.check-label {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.check-hint {
  font-size: var(--font-size-mini);
}

.text-warning {
  color: var(--perf-warning-hint);
}

.text-danger {
  color: var(--red);
}

.text-ok {
  color: var(--green);
}

.check-detail {
  margin-top: 8px;
}

.check-detail-title {
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
  font-weight: 600;
}

.check-rows {
  margin-top: 4px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 4px 16px;
  max-height: 180px;
  overflow-y: auto;
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 0;
  font-size: var(--font-size-caption);
  flex-wrap: wrap;
}

.group-tag {
  margin-left: 4px;
}
</style>
