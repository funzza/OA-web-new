<template>
  <div class="mutual-batch-section">
    <div class="batch-header-card">
      <div class="batch-header-main">
        <span class="batch-title">评价部门：{{ batch.evaluatingOrgName }}</span>
        <el-tag :type="batchStatusTagType(batch.batchState)" size="small" class="batch-tag">
          {{ batchStatusLabel(batch.batchState) }}
        </el-tag>
        <el-tag
          :type="completionStatusTagType(batch.departmentCompletionState)"
          size="small"
          class="batch-tag"
        >
          {{ completionStatusLabel(batch.departmentCompletionState) }}
        </el-tag>
      </div>
      <div class="batch-header-meta">
        <span class="meta-item">批次版本 batchVersion: {{ batch.batchVersion }}</span>
        <el-button size="small" :disabled="refreshDisabled" @click="emit('refresh')"
          >刷新任务</el-button
        >
      </div>
    </div>

    <div v-if="batchSubmitted" class="submitted-notice">
      <el-alert type="success" :closable="false" show-icon title="该互评批次已报送，处于只读状态" />
    </div>

    <div class="cards-table-container">
      <el-table :data="batch.cards" size="small" border>
        <el-table-column label="被评价部门" width="180">
          <template #default="{ row }">
            <strong>{{ row.evaluatedOrgName }}</strong>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="cardStatusTagType(row.state)" size="small">
              {{ cardStatusLabel(row.state) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="评定等级" width="260">
          <template #default="{ row }">
            <el-select
              class="grade-select"
              :model-value="editOf(rowOf(row)).levelCode"
              size="small"
              placeholder="请选择等级"
              :disabled="inputsDisabled"
              @change="(value: unknown) => onLevelChange(rowOf(row), value)"
            >
              <el-option
                v-for="opt in row.gradeOptions"
                :key="opt.code"
                :label="opt.name + ' (' + opt.code + ') - 系数: ' + opt.coefficient"
                :value="opt.code"
              >
                <span class="option-name">{{ opt.name }} ({{ opt.code }})</span>
                <span class="option-coefficient">系数: {{ opt.coefficient }}</span>
              </el-option>
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="评语 (必填)" min-width="260">
          <template #default="{ row }">
            <el-input
              type="textarea"
              :model-value="editOf(rowOf(row)).comment"
              :rows="2"
              placeholder="请填写评语（必填）"
              size="small"
              :disabled="inputsDisabled"
              @update:model-value="(value: string) => onCommentInput(rowOf(row), value)"
            />
          </template>
        </el-table-column>
        <el-table-column label="版本" width="110">
          <template #default="{ row }">
            <span class="muted-text">v{{ row.cardVersion }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              size="small"
              type="primary"
              plain
              :loading="savingOrgId === row.evaluatedOrgId"
              :disabled="!canSaveCard(rowOf(row))"
              @click="emit('save', rowOf(row))"
              >保存草稿</el-button
            >
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="batch-footer-actions">
      <div class="footer-status-text">
        <span :class="MUTUAL_BATCH_FOOTER_CLASS[footerKind]">
          {{ MUTUAL_BATCH_FOOTER_TEXT[footerKind] }}
        </span>
      </div>
      <el-button
        type="success"
        :disabled="submitDisabled"
        :loading="submitting"
        @click="emit('submit')"
        >报送互评</el-button
      >
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门互评批次区块（T-0039）
 *
 * 承接旧 MutualEvaluation.vue 模板的批次循环体（旧 :108-220）：批次头
 * （评价部门 + batchState/departmentCompletionState 标签 + batchVersion +
 * 刷新任务）、已报送 success 横幅、卡片表格（等级下拉含系数展示、评语、
 * 版本、保存草稿）与底部文案六分支 + 报送互评按钮。
 *
 * 行内编辑经事件上抛由页面 composable 落 cardEdits/dirtyMap（组件不持有
 * 可变业务状态）；等级/评语完整性、只读与报送门均由页面计算后传入。
 */
import { computed } from 'vue'
import {
  batchStatusLabel,
  batchStatusTagType,
  cardStatusLabel,
  cardStatusTagType,
  completionStatusLabel,
  completionStatusTagType,
  isBatchSubmitted,
  MUTUAL_BATCH_FOOTER_CLASS,
  MUTUAL_BATCH_FOOTER_TEXT,
  type MutualBatchFooterKind
} from '../../composables/mutualEvaluationModel'
import type { MutualCardEdit, MutualCardView } from '../../types/mutualEvaluation'
import type { MutualBatchView, MutualCardEditMap } from '../../types/mutualEvaluation'

const props = withDefaults(
  defineProps<{
    /** 批次（服务端权威投影行） */
    batch: MutualBatchView
    /** 行内编辑映射（页面 composable 持有） */
    cardEdits: MutualCardEditMap
    /** 行内等级/评语输入禁用（批次只读或冻结或待重新核对） */
    inputsDisabled?: boolean
    /** 单卡保存草稿门（页面计算） */
    canSaveCard?: (card: MutualCardView) => boolean
    /** 报送互评按钮禁用（批次整体报送门取反） */
    submitDisabled?: boolean
    /** 刷新任务按钮禁用（读取中或冻结） */
    refreshDisabled?: boolean
    /** 行内保存中卡片（loading 指示） */
    savingOrgId?: number | null
    /** 报送在途 */
    submitting?: boolean
    /** 底部文案分支（页面按序判定） */
    footerKind?: MutualBatchFooterKind
  }>(),
  {
    inputsDisabled: false,
    canSaveCard: () => false,
    submitDisabled: true,
    refreshDisabled: false,
    savingOrgId: null,
    submitting: false,
    footerKind: 'incomplete'
  }
)

const emit = defineEmits<{
  /** 等级变更（evaluatedOrgId, levelCode） */
  (e: 'edit-level', evaluatedOrgId: number, levelCode: string): void
  /** 评语输入（evaluatedOrgId, comment） */
  (e: 'edit-comment', evaluatedOrgId: number, comment: string): void
  /** 保存草稿（目标卡片） */
  (e: 'save', card: MutualCardView): void
  /** 刷新任务 */
  (e: 'refresh'): void
  /** 打开报送弹窗 */
  (e: 'submit'): void
}>()

const batchSubmitted = computed(() => isBatchSubmitted(props.batch))

// el-table 作用域插槽的 row 为宽类型（DefaultRow）；按行契约断言后消费
// （写法同 EvaluatorScoreAssignmentsPanel 的目录项收敛口径）。
function rowOf(row: unknown): MutualCardView {
  return row as MutualCardView
}

/** 行内编辑工作副本（映射缺项时回退空串，与旧 cardEdits 回填口径一致） */
function editOf(row: MutualCardView): MutualCardEdit {
  return props.cardEdits[row.evaluatedOrgId] || { levelCode: '', comment: '' }
}

function onLevelChange(row: MutualCardView, value: unknown): void {
  emit('edit-level', row.evaluatedOrgId, String(value))
}

function onCommentInput(row: MutualCardView, value: unknown): void {
  emit('edit-comment', row.evaluatedOrgId, String(value))
}
</script>

<style scoped lang="scss">
.mutual-batch-section {
  margin-bottom: 30px;
}
.batch-header-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background-color: var(--table-header-bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  margin-bottom: 16px;
}
.batch-header-main {
  display: flex;
  align-items: center;
  gap: 12px;
}
.batch-title {
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}
.batch-header-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}
.meta-item {
  font-size: var(--font-size-caption);
  color: var(--perf-neutral-text);
}
.submitted-notice {
  margin-bottom: 16px;
}
.cards-table-container {
  margin-bottom: 16px;
}
.grade-select {
  width: 100%;
}
.option-name {
  float: left;
}
.option-coefficient {
  float: right;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.muted-text {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.batch-footer-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background-color: var(--input-readonly-bg);
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
}
.footer-status-text {
  font-size: var(--font-size-small);
}
.text-success {
  color: var(--green);
}
.text-warning {
  color: var(--perf-warning-hint);
}
.text-muted {
  color: var(--perf-neutral-text);
}
.text-info {
  color: var(--blue);
}
</style>
