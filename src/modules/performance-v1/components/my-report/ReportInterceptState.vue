<template>
  <div class="report-intercept-state">
    <el-icon class="intercept-icon" :size="48">
      <component :is="meta.icon" />
    </el-icon>
    <p class="intercept-title">{{ meta.title }}</p>
    <p v-if="descriptionText" class="intercept-desc">{{ descriptionText }}</p>
    <p class="intercept-countdown">{{ seconds }}秒后自动返回...</p>
  </div>
</template>

<script setup lang="ts">
/**
 * 填报页四拦截态展示（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:63-89`：
 * 图标/标题/描述/倒计时文案逐一对齐（warning-outline→Warning、
 * remove-outline→Remove、circle-close→CircleClose、time→Clock）；
 * 硬编码色映射设计令牌（#909399→--perf-neutral-text、#303133→--text、
 * #C0C4CC→--perf-empty-icon、#ffffff→--card）。
 */
import { computed, type Component } from 'vue'
import { CircleClose, Clock, Remove, Warning } from '@element-plus/icons-vue'

const props = defineProps<{
  /** 拦截态类型（与旧模板 v-else-if 展示顺序分支一一对应） */
  kind: 'notConfigured' | 'disabled' | 'performanceDisable' | 'timeOut'
  /** 倒计时剩余秒数（useCountdownGuard.seconds） */
  seconds: number
  /** timeOut 态展示的填报截止时间（周期对应 employeeReportDeadline/managerReportDeadline） */
  deadline?: string
}>()

const META: Record<string, { icon: Component; title: string; description: string }> = {
  notConfigured: {
    icon: Warning,
    title: '未配置绩效考核表',
    description: '请联系人资部或管理员协助处理'
  },
  disabled: {
    icon: Remove,
    title: '您无需参与绩效考核',
    description: '如需参与，请联系管理员开启考核权限'
  },
  performanceDisable: {
    icon: CircleClose,
    title: '当前未启用绩效考核',
    description: '请联系管理员确认考核时间安排'
  },
  timeOut: {
    icon: Clock,
    title: '当前不在绩效考核填报时间内',
    description: ''
  }
}

const meta = computed(() => META[props.kind])
const descriptionText = computed(() =>
  props.kind === 'timeOut' ? `填报截止时间：${props.deadline ?? ''}` : meta.value.description
)
</script>

<style scoped lang="scss">
.report-intercept-state {
  padding: 40px 20px;
  text-align: center;
  background: var(--card);
  border-radius: var(--radius-button);
}

.intercept-icon {
  margin-bottom: 12px;
  color: var(--perf-neutral-text);
}

.intercept-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-medium);
  color: var(--text);
}

.intercept-desc {
  margin: 0 0 16px 0;
  font-size: var(--font-size-small);
  color: var(--perf-neutral-text);
}

.intercept-countdown {
  margin: 0;
  font-size: var(--font-size-caption);
  color: var(--perf-empty-icon);
}
</style>
