<template>
  <div class="result-panel">
    <el-table :data="rows" border size="small" empty-text="当前周期暂无员工考核进度">
      <el-table-column type="expand">
        <template #default="scope">
          <ProgressRowDetail
            :row="scope.row as EmployeeProgressRow"
            :selected-evaluator="evaluatorFilterValue"
          />
        </template>
      </el-table-column>
      <el-table-column label="员工" min-width="140">
        <template #default="scope">{{ staffDisplay(scope.row as EmployeeProgressRow) }}</template>
      </el-table-column>
      <el-table-column label="当前部门" min-width="130">
        <template #default="scope">{{
          currentOrgDisplay(scope.row as EmployeeProgressRow)
        }}</template>
      </el-table-column>
      <el-table-column label="考核进度" min-width="150">
        <template #default="scope">
          <el-tag
            :type="employeeProgressStatusTagType(scope.row.progressStatus)"
            :class="[
              employeeProgressStatusTagClass(scope.row.progressStatus),
              'progress-status-tag'
            ]"
            :effect="employeeProgressStatusTagEffect(scope.row.progressStatus)"
            size="small"
            >{{ employeeProgressStatusLabel(scope.row.progressStatus) }}</el-tag
          >
        </template>
      </el-table-column>
      <el-table-column label="自评提交情况" min-width="170">
        <template #default="scope">
          <el-tag
            :type="selfAssessmentStateTagType(scope.row.selfAssessmentState)"
            :class="[
              selfAssessmentStateTagClass(scope.row.selfAssessmentState),
              'self-assessment-tag'
            ]"
            :effect="selfAssessmentStateTagEffect(scope.row.selfAssessmentState)"
            size="small"
            >{{ selfAssessmentStateLabel(scope.row.selfAssessmentState) }}</el-tag
          >
          <span v-if="scope.row.selfScore" class="score-note">{{
            scoreTotalText(scope.row.selfScore)
          }}</span>
        </template>
      </el-table-column>
      <el-table-column label="考核人评分情况" min-width="300">
        <template #default="scope">
          <div class="evaluator-cell">
            <span
              v-for="(ep, index) in scope.row.evaluatorProgress"
              :key="evaluatorKey(ep, index)"
              :class="[
                'evaluator-chip',
                { 'active-evaluator': isSelectedEvaluator(ep.evaluatorId) }
              ]"
              ><span class="evaluator-chip-name">{{ evaluatorNameDisplay(ep) }}：</span
              ><el-tag
                :type="evaluatorStateTagType(ep.state)"
                :class="evaluatorStateTagClass(ep.state)"
                :effect="evaluatorStateTagEffect(ep.state)"
                size="small"
                >{{ evaluatorStateLabel(ep.state) }}</el-tag
              ><span v-if="ep.score" class="evaluator-chip-score"
                >{{ scoreTotalText(ep.score) }}（{{ evaluatorSubmittedLabel(ep.score) }}）</span
              ></span
            >
            <span v-if="scope.row.evaluatorProgress.length === 0" class="empty-hint"
              >暂无考核人评分明细</span
            >
          </div>
        </template>
      </el-table-column>
      <el-table-column label="尚欠事项" min-width="200">
        <template #default="scope">{{ missingReasonsDisplay(scope.row.pendingReasons) }}</template>
      </el-table-column>
    </el-table>
    <div v-if="total > 0" class="pager-bar">
      <el-pagination
        layout="total, prev, pager, next"
        :total="total"
        :page-size="pageSize"
        :current-page="currentPage"
        :disabled="listLoading"
        @current-change="emit('page-change', $event)"
      ></el-pagination>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核进度主表（T-0040，旧 Progress.vue:279-419 模板移植）
 *
 * 展开列 + 员工/当前部门/考核进度(tag)/自评提交情况/考核人评分情况（chip 流）/
 * 尚欠事项；分页 total/prev/pager/next。选中考核人仅高亮（chip/明细行白底
 * 内嵌条 + 「当前筛选考核人」标签），员工整体进度与全部明细保持不变。
 */
import {
  employeeProgressStatusLabel,
  employeeProgressStatusTagClass,
  employeeProgressStatusTagEffect,
  employeeProgressStatusTagType,
  evaluatorStateLabel,
  evaluatorStateTagClass,
  evaluatorStateTagEffect,
  evaluatorStateTagType,
  evaluatorSubmittedLabel,
  formatMissingReasons,
  progressStaffNameDisplay,
  scoreTotalText,
  selfAssessmentStateLabel,
  selfAssessmentStateTagClass,
  selfAssessmentStateTagEffect,
  selfAssessmentStateTagType
} from '../composables/progressLabels'
import type { EmployeeProgressRow, EvaluatorProgressEntry } from '../composables/progressParse'
import ProgressRowDetail from './ProgressRowDetail.vue'

const props = defineProps<{
  rows: EmployeeProgressRow[]
  total: number
  pageSize: number
  currentPage: number
  listLoading: boolean
  evaluatorFilterValue: number | ''
}>()

const emit = defineEmits<{
  (e: 'page-change', page: number): void
}>()

/** 员工单元格（R01：员工名不带工号，旧 :627-633） */
function staffDisplay(row: EmployeeProgressRow): string {
  return progressStaffNameDisplay(row)
}

/** 当前部门展示（旧 :634-639） */
function currentOrgDisplay(row: EmployeeProgressRow): string {
  if (!row) return '暂无部门信息'
  if (row.currentOrgId == null) return '暂无部门信息'
  if (row.currentOrgName == null || row.currentOrgName === '') return '部门信息未维护'
  return row.currentOrgName
}

/** 考核人 chip key（旧 :640-645） */
function evaluatorKey(entry: EvaluatorProgressEntry, index: number): string {
  if (entry && entry.evaluatorId != null) {
    return 'evaluator-' + entry.evaluatorId
  }
  return 'evaluator-index-' + index
}

/** 考核人姓名展示（缺失回落「姓名未维护」，旧 :652-658） */
function evaluatorNameDisplay(entry: EvaluatorProgressEntry): string {
  if (!entry) return '姓名未维护'
  if (entry.evaluatorName != null && entry.evaluatorName !== '') {
    return entry.evaluatorName
  }
  return '姓名未维护'
}

/** 尚欠事项顿号拼接（旧 :668-671） */
function missingReasonsDisplay(reasons: string[]): string {
  return formatMissingReasons(reasons)
}

/** 当前筛选考核人判定（旧 :808-811） */
function isSelectedEvaluator(evaluatorId: number | null): boolean {
  return (
    props.evaluatorFilterValue != null &&
    props.evaluatorFilterValue !== '' &&
    evaluatorId != null &&
    evaluatorId === props.evaluatorFilterValue
  )
}
</script>

<style scoped lang="scss">
.result-panel {
  background: var(--card);
}
/* 草稿令牌：元素级选择器压过 .el-tag--warning，草稿保持靛紫；
   该样式丢失时退化为 warning 橙，绝不退化为已提交的 success 绿
   （旧 Progress.vue:1153-1160；紫值以新仓既有靛紫设计令牌落地）。 */
:deep(.el-tag.progress-tag--draft) {
  color: var(--icon-indigo-text);
  background-color: var(--icon-indigo-bg);
  border-color: var(--icon-indigo-text);
}
.evaluator-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}
.evaluator-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 1px 6px;
  border-radius: var(--radius-button);
  background: var(--table-header-bg);
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
  white-space: nowrap;
}
.evaluator-chip-score,
.score-note {
  color: var(--text);
}
.score-note {
  margin-left: 6px;
  font-size: var(--font-size-mini);
}
.evaluator-chip.active-evaluator {
  background: var(--card);
  color: var(--text);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--blue);
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}
.pager-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
