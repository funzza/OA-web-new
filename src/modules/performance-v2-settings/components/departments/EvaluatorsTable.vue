<template>
  <el-table
    :data="rows"
    row-key="orgId"
    border
    stripe
    class="department-table"
    empty-text="没有匹配的组织"
  >
    <el-table-column label="组织" min-width="230" fixed="left">
      <template #default="scope">
        <div class="org-cell" :style="{ paddingLeft: Math.min(scope.row.depth, 5) * 16 + 'px' }">
          <span class="org-name">{{ scope.row.orgName }}</span>
          <el-tag v-if="!scope.row.enabled" size="small">未参与</el-tag>
        </div>
      </template>
    </el-table-column>
    <el-table-column label="未来考评人（按顺序）" min-width="360">
      <template #default="scope">
        <div v-if="scope.row.evaluators.length" class="evaluator-tags">
          <el-tag
            v-for="(evaluator, index) in scope.row.evaluators"
            :key="String(evaluator.staffId)"
            size="small"
          >
            {{ index + 1 }}. {{ evaluator.name || '员工 ' + evaluator.staffId }}
          </el-tag>
        </div>
        <span v-else class="muted">未配置</span>
      </template>
    </el-table-column>
    <el-table-column label="根版本" width="100" align="center">
      <template #default="scope">{{
        scope.row.persisted ? scope.row.configRoot.version : '0'
      }}</template>
    </el-table-column>
    <el-table-column label="状态" width="130" align="center">
      <template #default="scope">
        <el-tag v-if="scope.row.enabled && scope.row.evaluators.length" type="success" size="small"
          >已配置</el-tag
        >
        <el-tag v-else-if="scope.row.enabled" type="warning" size="small">待配置</el-tag>
        <el-tag v-else type="info" size="small">不可编辑</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="112" fixed="right" align="center">
      <template #default="scope">
        <el-button
          link
          type="primary"
          size="small"
          :disabled="!canConfigure(scope.row as DirectoryRow)"
          @click="emit('configure', scope.row as DirectoryRow)"
          >配置考评人</el-button
        >
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
/**
 * 未来考评人表（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :243-290 的
 * evaluators 视图表格拆出（只读参照 76d3468 基准，零改动）：组织列深度
 * 缩进 + 未参与标记、考评人按序标签（序号. 姓名，缺名回退"员工 id"）、
 * 根版本（未持久化显示 0）、状态三态（已配置/待配置/不可编辑）、操作列
 * "配置考评人"（canConfigure=false 禁用，仅参与部门可配置）。
 */
import type { DirectoryRow } from '../../models/department-config-tree'

defineProps<{
  /** 筛选后的部门行 */
  rows: DirectoryRow[]
  /** 行可配置判定（canEditEvaluators：canEditRow + row.enabled） */
  canConfigure: (row: DirectoryRow) => boolean
}>()

const emit = defineEmits<{
  /** 点击"配置考评人"（openEditor(row, 'evaluators') 由页面承接） */
  (e: 'configure', row: DirectoryRow): void
}>()
</script>

<style scoped>
.org-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
}
.org-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--perf-neutral-text);
}
.evaluator-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.department-table {
  width: 100%;
}
</style>
