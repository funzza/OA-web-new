<template>
  <div class="result-panel">
    <el-table
      :data="rows"
      border
      size="small"
      class="progress-table"
      :row-class-name="resolveRowClassName"
      empty-text="当前周期暂无员工考核进度"
    >
      <el-table-column type="expand">
        <template #default="scope">
          <ProgressRowDetail
            :row="scope.row as EmployeeProgressRow"
            :selected-evaluator="evaluatorFilterValue"
          />
        </template>
      </el-table-column>
      <el-table-column label="员工" min-width="120" show-overflow-tooltip>
        <template #default="scope">{{ staffDisplay(scope.row as EmployeeProgressRow) }}</template>
      </el-table-column>
      <el-table-column label="当前部门" min-width="136" show-overflow-tooltip>
        <template #default="scope">{{
          currentOrgDisplay(scope.row as EmployeeProgressRow)
        }}</template>
      </el-table-column>
      <el-table-column label="考核进度" min-width="160">
        <template #default="scope">
          <span
            class="status-dot-badge progress-status-tag"
            :class="[
              `is-${employeeProgressStatusTagType(scope.row.progressStatus)}`,
              employeeProgressStatusTagClass(scope.row.progressStatus)
            ]"
          >
            <span class="status-dot" aria-hidden="true" />
            <span class="status-label">{{
              employeeProgressStatusLabel(scope.row.progressStatus)
            }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column label="自评提交情况" min-width="180">
        <template #default="scope">
          <span
            class="status-dot-badge self-assessment-tag"
            :class="[
              `is-${selfAssessmentStateTagType(scope.row.selfAssessmentState)}`,
              selfAssessmentStateTagClass(scope.row.selfAssessmentState)
            ]"
          >
            <span class="status-dot" aria-hidden="true" />
            <span class="status-label">{{
              selfAssessmentStateLabel(scope.row.selfAssessmentState)
            }}</span>
          </span>
          <span v-if="scope.row.selfScore" class="score-note">{{
            scoreTotalText(scope.row.selfScore)
          }}</span>
        </template>
      </el-table-column>
      <el-table-column label="考核人评分情况" min-width="310">
        <template #default="scope">
          <div class="evaluator-cell">
            <span
              v-for="(ep, index) in scope.row.evaluatorProgress"
              :key="evaluatorKey(ep, index)"
              :class="[
                'evaluator-chip',
                { 'active-evaluator': isSelectedEvaluator(ep.evaluatorId) }
              ]"
            >
              <span class="evaluator-chip-name">{{ evaluatorNameDisplay(ep) }}：</span>
              <span
                class="status-dot-badge is-inline"
                :class="[`is-${evaluatorStateTagType(ep.state)}`, evaluatorStateTagClass(ep.state)]"
              >
                <span class="status-dot" aria-hidden="true" />
                <span class="status-label">{{ evaluatorStateLabel(ep.state) }}</span>
              </span>
              <span v-if="ep.score" class="evaluator-chip-score"
                >{{ scoreTotalText(ep.score) }}（{{ evaluatorSubmittedLabel(ep.score) }}）</span
              >
            </span>
            <span v-if="scope.row.evaluatorProgress.length === 0" class="empty-hint"
              >暂无考核人评分明细</span
            >
          </div>
        </template>
      </el-table-column>
      <el-table-column label="尚欠事项" min-width="200" show-overflow-tooltip>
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
 * 员工考核进度主表（T-0040；D28 收敛三列大胶囊为柔和色点+文字并突出滞后异常行）
 */
import {
  employeeProgressStatusLabel,
  employeeProgressStatusTagClass,
  employeeProgressStatusTagType,
  evaluatorStateLabel,
  evaluatorStateTagClass,
  evaluatorStateTagType,
  evaluatorSubmittedLabel,
  formatMissingReasons,
  progressStaffNameDisplay,
  scoreTotalText,
  selfAssessmentStateLabel,
  selfAssessmentStateTagClass,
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

function resolveRowClassName(payload: { row: EmployeeProgressRow }): string {
  const status = payload.row?.progressStatus
  if (status === 'CONFIG_INCOMPLETE') return 'progress-row--blocked'
  if (status === 'SELF_PENDING') return 'progress-row--lagging'
  return ''
}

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
  padding: 18px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.progress-table {
  :deep(.el-table__header .cell) {
    white-space: nowrap;
  }

  :deep(tr.progress-row--blocked > td) {
    background-color: var(--red-soft);
  }

  :deep(tr.progress-row--lagging > td) {
    background-color: var(--warn-soft);
  }
}

.status-dot-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-caption);
  line-height: 1.4;
  color: var(--text-2);

  .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background-color: var(--muted);
  }

  &.is-success {
    color: var(--text-2);

    .status-dot {
      background-color: var(--green);
    }
  }

  &.is-primary {
    color: var(--blue);

    .status-dot {
      background-color: var(--blue);
    }
  }

  &.is-warning {
    color: var(--warn-dark-2);
    font-weight: 500;

    .status-dot {
      background-color: var(--warn);
    }
  }

  &.is-danger {
    color: var(--red);
    font-weight: 600;

    .status-dot {
      background-color: var(--red);
    }
  }

  &.is-info {
    color: var(--muted);
  }

  &.progress-tag--draft {
    color: var(--icon-indigo-text);
    font-weight: 500;

    .status-dot {
      background-color: var(--icon-indigo-text);
    }
  }
}

.evaluator-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.evaluator-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: var(--radius-button);
  background: var(--surface-2);
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
  white-space: nowrap;
}

.evaluator-chip-score,
.score-note {
  color: var(--muted);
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
  margin-top: 14px;
}
</style>
