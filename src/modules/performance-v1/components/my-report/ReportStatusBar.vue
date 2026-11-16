<template>
  <div class="report-status-bar">
    <div class="status-bar-item">
      <span class="status-label">考核周期：</span>
      <el-tag size="small" :type="cycleMonthly ? 'primary' : 'warning'">
        {{ cycleMonthly ? '月度考核' : '季度考核' }}
      </el-tag>
    </div>
    <div class="status-bar-item">
      <span class="status-label">填报截止：</span>
      <span class="status-value">{{ deadlineText }}</span>
    </div>
    <div class="status-bar-item">
      <span class="status-label">当前状态：</span>
      <el-tag size="small" :type="statusTagType">{{ statusText }}</el-tag>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 填报页状态信息栏（T-0037 report 组，仅员工本人模式展示）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:18-31`：
 * 周期 tag（0 月度考核默认色 / 1 季度考核 warning）、填报截止（周期对应
 * 截止时间）、当前状态 tag（文案与 tag 色由页面按 STATUS_DISPLAY_TEXT/
 * STATUS_TAG_TYPE 计算）。状态文案与 tag 色计算抽在
 * myReportGuardState.resolveCurrentStatus（旧 :238-263）。
 * 硬编码色映射令牌：#909399→--perf-neutral-text、#303133→--text、
 * #f5f7fa→--bg。
 */
import { computed } from 'vue'

const props = defineProps<{
  /** 考核周期：0 月度 / 1 季度（可为后端原始字符串值） */
  performanceCycle: number | string | undefined
  /** 周期对应填报截止时间 */
  deadlineText: string
  /** 当前状态文案（STATUS_DISPLAY_TEXT 兜底「待填写」） */
  statusText: string
  /** 当前状态 tag 类型（STATUS_TAG_TYPE 兜底 info） */
  statusTagType?: 'primary' | 'success' | 'warning' | 'info' | 'danger'
}>()

const cycleMonthly = computed(() => props.performanceCycle == 0)
</script>

<style scoped lang="scss">
.report-status-bar {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: var(--bg);
  border-radius: var(--radius-button);
}

.status-bar-item {
  display: flex;
  align-items: center;
}

.status-label {
  font-size: var(--font-size-small);
  color: var(--perf-neutral-text);
}

.status-value {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
