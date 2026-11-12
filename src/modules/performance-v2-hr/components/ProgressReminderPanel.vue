<template>
  <section class="reminder-panel">
    <div class="reminder-bar">
      <span class="reminder-title">人工催办</span>
      <el-select
        :model-value="eventType"
        size="small"
        class="reminder-event-select"
        placeholder="选择催办事件类型"
        :disabled="submitting"
        @update:model-value="emit('update:eventType', $event)"
      >
        <el-option
          v-for="option in eventOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        ></el-option>
      </el-select>
      <el-button
        type="primary"
        size="small"
        :loading="submitting"
        :disabled="!eventType"
        @click="emit('dispatch')"
        >发起催办</el-button
      >
      <el-button
        v-if="retryAvailable"
        type="warning"
        size="small"
        :loading="submitting"
        @click="emit('retry')"
        >重试同一催办</el-button
      >
    </div>
    <p class="empty-hint">
      催办将按当前授权范围向对应待办人员发送站内提醒；具体待办对象与业务日期由系统按当前考核进度确定。
    </p>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    ></el-alert>
    <el-alert
      v-if="unknown"
      title="催办结果未知（网络中断），请重试；不会重复发送新催办"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert"
    ></el-alert>
    <el-descriptions v-if="result" :column="5" border size="small" class="reminder-result">
      <el-descriptions-item label="业务日期">{{ result.businessDate }}</el-descriptions-item>
      <el-descriptions-item label="实际待办">{{ result.actualPendingCount }}</el-descriptions-item>
      <el-descriptions-item label="新建提醒">{{ result.createdOutboxCount }}</el-descriptions-item>
      <el-descriptions-item label="当日已有">{{
        result.existingSameDayCount
      }}</el-descriptions-item>
      <el-descriptions-item label="跳过已完成">{{
        result.skippedCompletedCount
      }}</el-descriptions-item>
    </el-descriptions>
    <template v-if="result && failureDetail">
      <div class="reminder-failure-alert">
        <p class="reminder-failure-summary">{{ failureText }}</p>
      </div>
      <dl v-for="(failed, index) in failureRows" :key="index" class="reminder-failure-detail">
        <dt>异常对象类型</dt>
        <dd>{{ subjectTypeText(failed.subjectType) }}</dd>
        <dt>无法完成原因</dt>
        <dd>{{ failedSubjectReason(failed.code) }}</dd>
        <dt>对象编号</dt>
        <dd>{{ subjectIdDisplay(failed.rootId) }}</dd>
        <dt>待办编号</dt>
        <dd>{{ subjectIdDisplay(failed.subjectId) }}</dd>
        <dt>说明</dt>
        <dd>{{ failed.message }}</dd>
      </dl>
    </template>
  </section>
</template>

<script setup lang="ts">
/**
 * 人工催办面板（T-0040，旧 Progress.vue:60-137 模板移植）
 *
 * 仅展示与动作转发：事件类型选择、发起/重试、错误/未知提示、五计数结果与
 * 异常对象明细（中文标签经 progressLabels，原始线值绝不进 UI）。
 */
import type { ReminderEventType } from '@/api/performance-v2-hr/progress'
import {
  reminderFailedSubjectReason,
  reminderSubjectTypeLabel,
  type ReminderDispatchResult
} from '../composables/progressReminderParse'

defineProps<{
  eventType: ReminderEventType | null
  submitting: boolean
  error: string | null
  unknown: boolean
  result: ReminderDispatchResult | null
  retryAvailable: boolean
  failureDetail: boolean
  failureText: string
  failureRows: ReminderDispatchResult['failedSubjects']
  eventOptions: { value: ReminderEventType; label: string }[]
}>()

const emit = defineEmits<{
  (e: 'update:eventType', value: ReminderEventType | null): void
  (e: 'dispatch'): void
  (e: 'retry'): void
}>()

/** 异常对象类型中文标签（实例方法包装，绝不裸调 import，旧 :835-837） */
function subjectTypeText(subjectType: string): string {
  return reminderSubjectTypeLabel(subjectType)
}

/** 可见业务原因文案：线值码仅是定位细节，绝不向 HR 泄漏原始 PERF_* 码（旧 :846-848） */
function failedSubjectReason(code: string): string {
  return reminderFailedSubjectReason(code)
}

/**
 * 可空服务端编号的展示（旧 :854-857）：缺失编号显示显式中性标记「未提供」——
 * 内部编号绝不呈现为人名，缺失绝不静默留白。
 */
function subjectIdDisplay(id: string | null): string {
  if (id === null || id === undefined || id === '') return '未提供'
  return String(id)
}
</script>

<style scoped lang="scss">
.reminder-panel {
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}
.reminder-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.reminder-title {
  font-weight: 600;
}
.reminder-event-select {
  width: 200px;
}
.page-alert {
  margin-bottom: 16px;
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}
.reminder-result {
  margin-top: 12px;
}
.reminder-failure-alert {
  margin-top: 12px;
  padding: 8px 12px;
  background: var(--icon-amber-bg);
  border: 1px solid var(--perf-warning-hint);
  border-radius: var(--radius-button);
  color: var(--icon-amber-text);
}
.reminder-failure-summary {
  margin: 0;
  font-weight: 600;
}
.reminder-failure-detail {
  margin: 12px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  font-size: var(--font-size-small);
}
.reminder-failure-detail dt {
  color: var(--perf-neutral-text);
}
.reminder-failure-detail dd {
  margin: 2px 0 8px;
  word-break: break-all;
}
</style>
