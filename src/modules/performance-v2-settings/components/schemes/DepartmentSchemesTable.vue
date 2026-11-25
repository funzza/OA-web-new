<template>
  <el-table
    v-loading="loading"
    :data="schemes"
    border
    stripe
    class="oa-w-full"
    empty-text="暂无方案数据"
  >
    <el-table-column prop="name" label="方案名称" min-width="160">
      <template #default="scope">
        <el-link type="primary" @click="emit('view-detail', scope.row)">{{
          scope.row.name
        }}</el-link>
      </template>
    </el-table-column>
    <el-table-column prop="status" label="状态" width="90">
      <template #default="scope">
        <el-tag :type="getStatusType(scope.row.status)" size="small">{{
          getStatusLabel(scope.row.status)
        }}</el-tag>
      </template>
    </el-table-column>
    <el-table-column prop="version" label="版本" width="170">
      <template #default="scope">
        <span>v{{ scope.row.version }}</span>
        <span v-if="scope.row.activeVersion" class="version-info"
          >(启用: v{{ scope.row.activeVersion }})</span
        >
        <span v-if="scope.row.currentDraftVersion" class="version-info"
          >(草稿: v{{ scope.row.currentDraftVersion }})</span
        >
      </template>
    </el-table-column>
    <el-table-column prop="rootVersion" label="根版本" width="100"></el-table-column>
    <el-table-column prop="threshold" label="连续月阈值" width="100">
      <template #default="scope">{{
        isPresentValue(scope.row.threshold) ? `${scope.row.threshold} 个月` : '-'
      }}</template>
    </el-table-column>
    <el-table-column prop="associatedCount" label="关联部门" width="90">
      <template #default="scope">{{ scope.row.associatedCount || 0 }} 个</template>
    </el-table-column>
    <el-table-column prop="effectiveFromPeriod" label="生效周期" width="120">
      <template #default="scope">{{
        formatPeriodLabel(scope.row.effectiveFromPeriod) || '-'
      }}</template>
    </el-table-column>
    <el-table-column label="操作" width="190" fixed="right">
      <template #default="scope">
        <el-button link type="primary" size="small" @click="emit('view-detail', scope.row)"
          >查看</el-button
        >
        <el-button
          v-if="canWriteSelectedPeriod"
          link
          type="primary"
          size="small"
          @click="emit('copy', scope.row)"
          >复制</el-button
        >
        <el-dropdown
          v-if="canWriteSelectedPeriod && rowCommands(scope.row).length > 0"
          trigger="click"
          @command="(cmd: string | number | object) => emit('command', String(cmd), scope.row)"
        >
          <el-button link type="primary" size="small">
            更多<el-icon><arrow-down /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="item in rowCommands(scope.row)"
                :key="item.command"
                :command="item.command"
              >
                {{ item.label }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
    </el-table-column>
  </el-table>

  <el-pagination
    v-if="pagination.total > 0"
    class="pagination"
    :current-page="pagination.current"
    :page-sizes="[10, 20, 50, 100]"
    :page-size="pagination.pageSize"
    layout="total, sizes, prev, pager, next, jumper"
    :total="pagination.total"
    @size-change="(size: number) => emit('size-change', size)"
    @current-change="(page: number) => emit('current-change', page)"
  ></el-pagination>
</template>

<script setup lang="ts">
/**
 * 部门考核系数方案列表与分页子组件
 */
import { ArrowDown } from '@element-plus/icons-vue'
import {
  formatPeriodLabel,
  getStatusLabel,
  getStatusType,
  type SchemeRowLike
} from '../../composables/useDepartmentSchemes'
import { isPresentValue } from '../../models/valueGuards'

export interface DepartmentSchemesPagination {
  current: number
  pageSize: number
  total: number
}

defineProps<{
  schemes: SchemeRowLike[]
  loading: boolean
  canWriteSelectedPeriod: boolean
  pagination: DepartmentSchemesPagination
}>()

const emit = defineEmits<{
  (e: 'view-detail', row: SchemeRowLike): void
  (e: 'copy', row: SchemeRowLike): void
  (e: 'command', command: string, row: SchemeRowLike): void
  (e: 'size-change', size: number): void
  (e: 'current-change', page: number): void
}>()

/** 行内「更多」下拉命令：DRAFT → 编辑/启用/删除；ENABLED → 停用 */
function rowCommands(record: SchemeRowLike): Array<{ command: string; label: string }> {
  const status = record.status as string | undefined
  return [
    { command: 'edit', label: '编辑', visible: status === 'DRAFT' },
    { command: 'enable', label: '启用', visible: status === 'DRAFT' },
    { command: 'delete', label: '删除', visible: status === 'DRAFT' },
    { command: 'disable', label: '停用', visible: status === 'ENABLED' }
  ].filter((item) => item.visible)
}
</script>

<style scoped>
.version-info {
  color: var(--muted);
  font-size: var(--font-size-mini);
  margin-left: 4px;
}

.pagination {
  margin-top: 16px;
  text-align: right;
}
</style>
