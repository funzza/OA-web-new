<script setup lang="ts">
/**
 * 部门正式结果历史列表表格（T-0039 子组件）
 * 对照旧 DepartmentHistory.vue :115-172 的 11 列定义逐字承接：
 * 目标部门（粗体 + orgId 副行）/ 周期 / 状态 tag / 版本号 / 结果版本 / 等级 /
 * 系数 / 类别 / 连续月 / 评语 / 操作（详情，固定右侧）。纯展示组件。
 */
import {
  formatItemPeriod,
  historyRowKey,
  statusLabel,
  statusTagType
} from '../../composables/departmentHistoryModel'
import type { DepartmentHistoryItem } from '../../composables/departmentHistoryModel'

defineProps<{
  items: DepartmentHistoryItem[]
}>()

const emit = defineEmits<{
  (e: 'detail', row: DepartmentHistoryItem): void
}>()

/** 行键与旧页同源：orgId|deptResultVersion|versionNo|status（旧 :383-385） */
function rowKey(row: DepartmentHistoryItem): string {
  return historyRowKey(row)
}

/** 版本号/连续月：null 显示 '-'（旧 :134,159） */
function dashWhenNull(value: number | null): string | number {
  return value != null ? value : '-'
}

/** 等级：levelName 优先回退 levelCode，再 '-'（旧 :144） */
function levelText(row: DepartmentHistoryItem): string {
  return row.levelName || row.levelCode || '-'
}
</script>

<template>
  <el-table :data="items" size="small" border style="width: 100%" :row-key="rowKey">
    <el-table-column prop="orgName" label="目标部门" min-width="160">
      <template #default="{ row }">
        <strong>{{ row.orgName }}</strong>
        <div class="meta-muted">orgId: {{ row.orgId }}</div>
      </template>
    </el-table-column>
    <el-table-column label="周期" min-width="120">
      <template #default="{ row }">
        <span>{{ formatItemPeriod(row.period) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="状态" width="110">
      <template #default="{ row }">
        <el-tag size="small" :type="statusTagType(row.status)">{{
          statusLabel(row.status)
        }}</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="版本号" width="80">
      <template #default="{ row }">
        <span>{{ dashWhenNull(row.versionNo) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="结果版本" width="120">
      <template #default="{ row }">
        <span>{{ row.deptResultVersion }}</span>
      </template>
    </el-table-column>
    <el-table-column label="等级" min-width="140">
      <template #default="{ row }">
        <span>{{ levelText(row as DepartmentHistoryItem) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="系数" width="90">
      <template #default="{ row }">
        <span>{{ row.rawCoefficient || '-' }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="category" label="类别" width="100">
      <template #default="{ row }">
        <span>{{ row.category || '-' }}</span>
      </template>
    </el-table-column>
    <el-table-column label="连续月" width="80">
      <template #default="{ row }">
        <span>{{ dashWhenNull(row.streakCount) }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="comment" label="评语" min-width="160">
      <template #default="{ row }">
        <span>{{ row.comment || '-' }}</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="90" fixed="right">
      <template #default="{ row }">
        <el-button size="small" @click="emit('detail', row as DepartmentHistoryItem)"
          >详情</el-button
        >
      </template>
    </el-table-column>
  </el-table>
</template>
