<script setup lang="ts">
/**
 * 员工自评任务选择器（T-0039）
 * 对照旧 `SelfForm.vue` 模板任务选择区（:61-92）：仅渲染 pending 条目；
 * 周期标签缺省「考核期未返回」，不可打开条目显示缺考核期提示（fail-closed）。
 */
import { formatHandlingPeriodLabel } from '@/modules/performance-shared'
import { isOpenableEntry } from '../../composables/selfFormEntries'
import type { SelfFormEntryMeta } from '../../composables/selfFormEntries'
import { formStateLabel, formStateTagType } from '../../composables/selfFormModel'
import { formatDateTime } from '../../composables/selfFormTexts'

defineProps<{
  /** 选择器条目（仅 pending，经 markEntry 归一） */
  entries: SelfFormEntryMeta[]
}>()

const emit = defineEmits<{
  (e: 'open', entry: SelfFormEntryMeta): void
}>()
</script>

<template>
  <div class="task-chooser">
    <div v-if="entries.length === 0" class="state-block">
      <el-empty description="当前没有可办理的本人任务">
        <p class="empty-hint">不会按企业周期或当前日期推测任务，也不会新建考核表。</p>
      </el-empty>
    </div>
    <div v-else>
      <h5 class="task-chooser-title">请选择要办理的任务</h5>
      <div
        v-for="(entry, entryIndex) in entries"
        :key="entry.listKind + '|' + entry.periodType + '|' + entry.periodKey + '|' + entryIndex"
        class="task-row"
      >
        <div class="task-row-main">
          <strong>{{ formatHandlingPeriodLabel(entry) || '考核期未返回' }}</strong>
          <el-tag size="small" :type="formStateTagType(entry.state)">{{
            formStateLabel(entry.state)
          }}</el-tag>
          <span v-if="entry.readOnlyReason" class="status-meta">{{ entry.readOnlyReason }}</span>
        </div>
        <div class="task-row-side">
          <span v-if="entry.selfReportDeadlineAt"
            >填报截止：{{ formatDateTime(entry.selfReportDeadlineAt) }}</span
          >
        </div>
        <el-button
          v-if="isOpenableEntry(entry)"
          size="small"
          type="primary"
          plain
          @click="emit('open', entry)"
          >{{ entry.listKind === 'history' ? '查看' : '办理' }}</el-button
        >
        <span v-else class="status-meta">该任务缺少考核期，暂不能打开</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.task-chooser-title {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
}

.task-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}

.task-row-main,
.task-row-side {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.task-row-side {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.status-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
</style>
