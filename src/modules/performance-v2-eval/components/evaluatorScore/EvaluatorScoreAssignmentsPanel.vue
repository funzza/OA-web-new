<template>
  <div class="assignments-panel">
    <div class="assignments-head">
      <span class="assignments-title">{{ page.progressLine }}</span>
      <el-button size="small" :disabled="page.assignmentsLoading" @click="page.loadAssignments()"
        >刷新任务</el-button
      >
    </div>
    <div class="list-toolbar">
      <span class="list-filter-label">只看：</span>
      <el-select v-model="page.listFilter" size="small" class="list-filter">
        <el-option label="全部员工" value="ALL"></el-option>
        <el-option label="待统一报送" value="pendingSubmit"></el-option>
        <el-option label="尚未评分" value="notScored"></el-option>
        <el-option label="等待员工自评" value="waitingSelf"></el-option>
        <el-option label="已报送" value="submitted"></el-option>
      </el-select>
      <span class="list-count">当前显示 {{ page.filteredAssignmentRows.length }} 人</span>
      <span class="list-toolbar-space"></span>
      <el-button
        v-if="page.canSubmit && page.pendingSubmitCount > 0"
        type="success"
        size="small"
        :disabled="!page.canInvokeSubmit"
        :loading="page.submitting"
        @click="page.openSubmitModal()"
        >报送评分（{{ page.pendingSubmitCount }}人待报）</el-button
      >
      <el-button v-else-if="page.canSubmit && page.overview.incomplete" size="small" disabled
        >暂无可报送评分</el-button
      >
      <span v-else-if="!page.canSubmit" class="muted-text">您没有报送评分的权限</span>
    </div>
    <el-table :data="page.filteredAssignmentRows" size="small" highlight-current-row>
      <el-table-column label="员工" min-width="120">
        <template #default="scope">
          <span class="staff-name">{{ page.formatAssigneeName(scope.row) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="员工自评状态" width="170">
        <template #default="scope">
          <el-tag :type="selfReportView(scope.row).tagType" size="small">
            {{ selfReportView(scope.row).label }}
          </el-tag>
          <div v-if="selfReportView(scope.row).submittedAt" class="cell-meta">
            提交于 {{ page.formatDateTime(selfReportView(scope.row).submittedAt) }}
          </div>
        </template>
      </el-table-column>
      <el-table-column label="员工自评分" width="110">
        <template #default="scope">
          <span class="cell-score" :class="'cell-score-' + selfScoreView(scope.row).kind">
            {{ selfScoreView(scope.row).text }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="我的评分状态" width="150">
        <template #default="scope">
          <el-tag :type="myScoreView(scope.row).tagType" size="small">
            {{ myScoreView(scope.row).label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="我的评分" width="110">
        <template #default="scope">
          <span class="cell-score" :class="'cell-score-' + myTotalView(scope.row).kind">
            {{ myTotalView(scope.row).text }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="个人系数" width="110">
        <template #default="scope">
          <span class="cell-score" :class="'cell-score-' + coefficientView(scope.row).kind">
            {{ coefficientView(scope.row).text }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="等级" width="150">
        <template #default="scope">
          <el-tag :type="gradeView(scope.row).tagType" size="small">
            {{ gradeView(scope.row).text }}
          </el-tag>
          <div v-if="gradeView(scope.row).finalMarker" class="cell-meta">
            {{ gradeView(scope.row).finalMarker }}
          </div>
        </template>
      </el-table-column>
      <el-table-column label="报送状态" width="150">
        <template #default="scope">
          <el-tag :type="reportView(scope.row).tagType" size="small">
            {{ reportView(scope.row).label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120">
        <template #default="scope">
          <el-button
            size="small"
            type="primary"
            plain
            :disabled="!!page.unknownCommand || page.detailLoading"
            @click="page.openAssignment(scope.row)"
            >{{ scope.row.status === 'SUBMITTED' ? '查看评分' : '打开评分' }}</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 考核人评分任务列表面板（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` 模板 assignments-panel 段（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :115-219）。行附加列（员工自评分/
 * 我的评分/个人系数/等级）全部来自 assignments 单响应只读投影，缺值 '—'、
 * 形状不可用「状态暂无法确认」，绝不本地重算、绝不逐行发详情请求。
 */
import {
  employeeSelfReportLabel,
  employeeSelfScoreView,
  myScoreStageLabel,
  myScoreTotalView,
  personalCoefficientView,
  personalGradeView,
  reportStatusLabel
} from '../../composables/evaluatorScoreModel'
import type { ScoreAssignmentItem } from '@/api/performance-v2-eval'
import { injectEvaluatorScorePage } from '../../composables/useEvaluatorScore'

const page = injectEvaluatorScorePage()

// el-table 作用域插槽的 row 为宽类型（DefaultRow）；行视图入参收敛为目录项
// 后交由模型只读投影函数消费。
function selfReportView(row: unknown) {
  return employeeSelfReportLabel(row as ScoreAssignmentItem)
}
function selfScoreView(row: unknown) {
  return employeeSelfScoreView(row as ScoreAssignmentItem)
}
function myScoreView(row: unknown) {
  return myScoreStageLabel(row as ScoreAssignmentItem)
}
function myTotalView(row: unknown) {
  return myScoreTotalView(row as ScoreAssignmentItem)
}
function coefficientView(row: unknown) {
  return personalCoefficientView(row as ScoreAssignmentItem)
}
function gradeView(row: unknown) {
  return personalGradeView(row as ScoreAssignmentItem)
}
function reportView(row: unknown) {
  return reportStatusLabel(row as ScoreAssignmentItem)
}
</script>

<style scoped lang="scss">
.assignments-panel {
  margin-bottom: 16px;
  overflow-x: auto;
}
.assignments-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.assignments-title {
  font-weight: 600;
}
.muted-text {
  color: var(--perf-empty-icon);
  font-size: var(--font-size-mini);
}
.list-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.list-filter-label {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.list-filter {
  width: 150px;
}
.list-count {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.list-toolbar-space {
  flex: 1;
}
.cell-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
  margin-top: 2px;
}
/* 附加行事实保持普通数字；仅不可用事实弱化，真实值绝不与缺失/未确认混淆 */
.cell-score {
  font-variant-numeric: tabular-nums;
}
.cell-score-unavailable,
.cell-score-unknown,
.cell-score-pending {
  color: var(--perf-neutral-text);
}
.cell-score-final {
  font-weight: 600;
}
.staff-name {
  font-weight: 600;
}
</style>
