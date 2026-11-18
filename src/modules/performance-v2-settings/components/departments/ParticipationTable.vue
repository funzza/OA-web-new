<template>
  <el-table
    :data="rows"
    row-key="orgId"
    border
    stripe
    class="department-table"
    empty-text="没有匹配的组织"
  >
    <el-table-column label="组织" min-width="220" fixed="left">
      <template #default="scope">
        <div class="org-cell" :style="{ paddingLeft: Math.min(scope.row.depth, 5) * 16 + 'px' }">
          <span class="org-name">{{ scope.row.orgName }}</span>
          <span v-if="scope.row.orgCode" class="org-code">{{ scope.row.orgCode }}</span>
        </div>
      </template>
    </el-table-column>
    <el-table-column label="参与状态" width="112">
      <template #default="scope">
        <el-tag v-if="scope.row.enabled" type="success" size="small">参与</el-tag>
        <el-tag v-else-if="scope.row.persisted" type="info" size="small">不参与</el-tag>
        <el-tag v-else size="small">未配置</el-tag>
      </template>
    </el-table-column>
    <el-table-column label="部门方案" min-width="160">
      <template #default="scope">
        <span v-if="isPresentValue(scope.row.schemeId)">
          {{ schemeNameOf(scope.row.schemeId) }}
        </span>
        <span v-else class="muted">未选择</span>
      </template>
    </el-table-column>
    <el-table-column label="考评人" min-width="180">
      <template #default="scope">
        <span v-if="scope.row.evaluators.length">{{
          evaluatorSummaryOf(scope.row.evaluators)
        }}</span>
        <span v-else class="muted">未配置</span>
      </template>
    </el-table-column>
    <el-table-column label="根版本" width="90" align="center">
      <template #default="scope">{{
        scope.row.persisted ? scope.row.configRoot.version : '0'
      }}</template>
    </el-table-column>
    <el-table-column label="关系完整度" width="112" align="center">
      <template #default="scope">
        <el-tag :type="scope.row.relationComplete ? 'success' : 'warning'" size="small">
          {{ scope.row.relationComplete ? '完整' : '待完善' }}
        </el-tag>
      </template>
    </el-table-column>
    <el-table-column label="检查" min-width="190">
      <template #default="scope">
        <el-tag v-if="scope.row.conflictOrgNames.length" type="danger" size="small">
          冲突：{{ joinNames(scope.row.conflictOrgNames) }}
        </el-tag>
        <el-tag v-else-if="!scope.row.selectable" type="warning" size="small">
          {{ scope.row.directoryReason }}
        </el-tag>
        <span v-else class="muted">通过</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="96" fixed="right" align="center">
      <template #default="scope">
        <el-button
          link
          type="primary"
          size="small"
          :disabled="!canConfigure(scope.row as DirectoryRow)"
          @click="emit('configure', scope.row as DirectoryRow)"
          >配置</el-button
        >
      </template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
/**
 * 参与配置表（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :176-241 的
 * participation 视图表格拆出（只读参照 76d3468 基准，列结构/文案/禁用口径
 * 零改动）：组织列按深度缩进（Math.min(depth,5)*16px）、参与状态三态、
 * 部门方案（enabledVersionId 显示名）、考评人摘要、根版本（未持久化显示
 * 0）、关系完整度、检查列（冲突名单 / directoryReason / 通过）、操作列
 * "配置"（canConfigure=false 禁用）。
 *
 * 方案名与考评人摘要依赖页面状态（schemes 名册），经函数 prop 注入
 * （schemeNameOf / evaluatorSummaryOf），组件自身不持有名册。
 */
import type { DirectoryRow } from '../../models/department-config-tree'
import type { EvaluatorPerson } from '../../models/department-shared'
import { isPresentValue } from '../../models/valueGuards'

defineProps<{
  /** 筛选后的部门行（displayDepartments → filteredDepartments） */
  rows: DirectoryRow[]
  /** 行可配置判定（canEditRow：写能力 + selectable + 无未知命令） */
  canConfigure: (row: DirectoryRow) => boolean
  /** 方案显示名（按 enabledVersionId 匹配，页面注入） */
  schemeNameOf: (schemeId: unknown) => string
  /** 考评人摘要（≤2 全列 / 等 N 人，页面注入） */
  evaluatorSummaryOf: (evaluators: EvaluatorPerson[]) => string
}>()

const emit = defineEmits<{
  /** 点击"配置"（openEditor(row, 'participation') 由页面承接） */
  (e: 'configure', row: DirectoryRow): void
}>()

/** 冲突名单展示（旧 conflictOrgNames.join('、')） */
function joinNames(names: unknown[]): string {
  return names
    .map(function (name) {
      return String(name)
    })
    .join('、')
}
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
.org-code {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.muted {
  color: var(--perf-neutral-text);
}
.department-table {
  width: 100%;
}
</style>
