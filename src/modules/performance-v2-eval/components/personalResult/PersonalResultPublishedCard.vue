<template>
  <section class="result-card">
    <div class="result-card-main">
      <div class="result-fact">
        <span class="result-fact-label">本期总分</span>
        <strong>{{ formatResultScore(published.weightedRawScore) }}</strong>
      </div>
      <div class="result-fact">
        <span class="result-fact-label">个人等级</span>
        <strong>{{ displayOrDash(published.personalGrade) }}</strong>
      </div>
      <el-tag :type="resultStatusTagType(published.status)" size="small">
        {{ resultStatusLabel(published.status) }}
      </el-tag>
    </div>
    <p v-if="reconfirmHint" class="result-note" data-test="reconfirmation-round-hint">
      结果已更新，请重新确认
    </p>
    <p v-if="actionDeadlineText" class="result-note">确认截止：{{ actionDeadlineText }}</p>
    <div v-if="canOfferConfirm || canOfferObjection" class="confirm-actions">
      <el-button
        v-if="canOfferConfirm"
        type="primary"
        size="small"
        :loading="confirmSubmitting"
        :disabled="hasPendingConfirmCommand"
        @click="emit('confirm')"
        >确认结果</el-button
      >
      <el-button
        v-if="canOfferObjection && !objectionFormOpen"
        size="small"
        :disabled="hasPendingObjectionCommand"
        @click="emit('open-objection-form')"
        >我有异议</el-button
      >
    </div>
    <p v-if="actionClosedNote" class="result-note" data-test="confirm-window-blocked">
      {{ actionClosedNote }}
    </p>
    <div v-if="hasPendingConfirmCommand && !confirmSubmitting" class="confirm-actions">
      <el-button size="small" type="warning" @click="emit('confirm-retry')"
        >重试确认（同一请求）</el-button
      >
      <el-button size="small" @click="emit('abandon-confirm')">放弃该请求</el-button>
      <span class="status-meta">上次确认没有得到结果，请再试一次</span>
    </div>
    <div v-if="hasPendingObjectionCommand && !objectionSubmitting" class="confirm-actions">
      <el-button size="small" type="warning" @click="emit('objection-retry')"
        >重试提交异议（同一请求）</el-button
      >
      <el-button size="small" @click="emit('abandon-objection')">放弃该请求</el-button>
      <span class="status-meta">上次异议没有得到结果，请再试一次</span>
    </div>
    <div class="confirm-actions">
      <el-button size="small" @click="emit('open-form-view')">查看评分详情</el-button>
      <el-button size="small" :disabled="resultLoading" @click="emit('refresh')">刷新</el-button>
    </div>
  </section>

  <section v-if="objectionFormOpen && canOfferObjection" class="result-section">
    <h5>提出异议</h5>
    <div class="objection-form">
      <div class="objection-field">
        <span class="objection-label">异议原因（必填）</span>
        <el-input
          v-model="objectionReasonModel"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          :disabled="objectionInputDisabled"
          placeholder="请填写对本期个人考核结果的异议原因"
        ></el-input>
      </div>
      <div class="objection-field">
        <span class="objection-label">本期考核人（至少一名，可多选）</span>
        <el-select
          v-model="objectionEvaluatorIdsModel"
          multiple
          size="small"
          class="objection-evaluators"
          :disabled="objectionInputDisabled"
          placeholder="请选择本期考核人"
        >
          <el-option
            v-for="candidate in objectionCandidates"
            :key="candidate.evaluatorId"
            :label="candidate.displayName"
            :value="candidate.evaluatorId"
          ></el-option>
        </el-select>
      </div>
      <div class="confirm-actions">
        <el-button
          type="primary"
          size="small"
          :loading="objectionSubmitting"
          :disabled="hasPendingObjectionCommand"
          @click="emit('submit-objection')"
          >提交异议</el-button
        >
      </div>
    </div>
  </section>

  <section v-if="showObjectionProgress" class="result-section">
    <h5>本人异议进度</h5>
    <div
      v-if="objectionsLoading"
      v-loading="true"
      class="state-inline"
      element-loading-text="加载异议进度..."
    ></div>
    <el-alert
      v-else-if="objectionsError"
      :title="objectionsError || ''"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="emit('retry-objections')">重试</el-button>
    </el-alert>
    <el-table v-else :data="ownObjections" border size="small">
      <el-table-column label="状态" min-width="150">
        <template #default="scope">{{ objectionMasterStatusLabel(scope.row.status) }}</template>
      </el-table-column>
      <el-table-column label="提交时间" min-width="160">
        <template #default="scope">{{ formatBusinessDateTime(scope.row.submittedAt) }}</template>
      </el-table-column>
      <el-table-column label="完成时间" min-width="160">
        <template #default="scope">{{ formatBusinessDateTime(scope.row.finalizedAt) }}</template>
      </el-table-column>
    </el-table>
  </section>
</template>

<script setup lang="ts">
/**
 * 已发布结果卡片：总分/等级/状态/重确认提示/确认截止/确认与异议操作/
 * 保留命令恢复区/异议表单/本人异议进度（T-0039）
 *
 * 移植自旧 PersonalResult.vue 模板 :124-244。按钮显隐 = 权限码严格 true &&
 * published.actions.canConfirm/canObject 严格 true（由父级 canOffer* 传入）。
 */
import {
  displayOrDash,
  formatBusinessDateTime,
  formatResultScore,
  objectionMasterStatusLabel,
  resultStatusLabel,
  resultStatusTagType
} from '../../composables/personalResultDisplay'
import type { OwnObjectionRow, PublishedDisplay } from '../../composables/personalResultModel'

defineProps<{
  published: PublishedDisplay
  reconfirmHint: boolean
  actionDeadlineText: string
  actionClosedNote: string | null
  canOfferConfirm: boolean
  canOfferObjection: boolean
  confirmSubmitting: boolean
  objectionSubmitting: boolean
  hasPendingConfirmCommand: boolean
  hasPendingObjectionCommand: boolean
  objectionFormOpen: boolean
  objectionInputDisabled: boolean
  objectionCandidates: Array<{ evaluatorId: number; displayName: string }>
  showObjectionProgress: boolean
  objectionsLoading: boolean
  objectionsError: string | null
  ownObjections: OwnObjectionRow[]
  resultLoading: boolean
}>()

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'open-objection-form'): void
  (e: 'confirm-retry'): void
  (e: 'abandon-confirm'): void
  (e: 'submit-objection'): void
  (e: 'objection-retry'): void
  (e: 'abandon-objection'): void
  (e: 'open-form-view'): void
  (e: 'refresh'): void
  (e: 'retry-objections'): void
}>()

const objectionReasonModel = defineModel<string>('objectionReason', { default: '' })
const objectionEvaluatorIdsModel = defineModel<number[]>('objectionEvaluatorIds', {
  default: () => []
})
</script>

<style scoped lang="scss">
.result-card {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--bg);
  border-radius: 4px;
}
.result-card-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
}
.result-fact {
  display: flex;
  flex-direction: column;
  gap: 4px;

  strong {
    font-size: 22px;
    line-height: 1.2;
  }
}
.result-fact-label,
.result-note {
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
.result-note {
  margin: 12px 0 0;
}
.status-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.result-section {
  margin: 16px 0;

  h5 {
    margin: 0 0 8px;
    font-size: var(--font-size-small);
  }
}
.confirm-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.objection-field {
  margin-bottom: 12px;
}
.objection-label {
  display: block;
  margin-bottom: 4px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
.objection-evaluators {
  width: 100%;
}
.state-inline {
  min-height: 80px;
}
</style>
