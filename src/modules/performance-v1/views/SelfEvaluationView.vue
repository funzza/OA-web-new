<script setup lang="ts">
/**
 * 部门自评（T-0037 department-eval 组，/performance/SelfEvaluation）
 * 对照旧 src/views/performance/departmentEvaluation/SelfEvaluation.vue（基准 76d3468）：
 * - 启用时为建设中占位卡片（旧 :2-8）；未启用时提示 + 3 秒倒计时返回（旧 :9-14、47-66）
 * - created 中设置与自评列表两请求并发、互不 await（旧 :32-35）
 * - selfEvaluationOrgList 调用后返回值被丢弃，属旧可观察行为原样保留
 *   （旧 :73-76，疑似问题表已登记候选）
 */
import { computed, onMounted } from 'vue'
import { CircleClose, Warning } from '@element-plus/icons-vue'
import { selfEvaluationOrgList } from '@/api/performance-v1'
import { useCountdownGuard } from '../composables/useCountdownGuard'
import { usePerformanceSettings } from '../composables/usePerformanceSettings'
import { isDepartmentEvalEnabled } from '../composables/departmentEvaluationPure'

const GUARD_MESSAGE = '当前未启用部门工作情况自评'

const { settings, loadPerformanceSettings } = usePerformanceSettings()
const { seconds, startCountdown } = useCountdownGuard(GUARD_MESSAGE)

const enabled = computed(() =>
  isDepartmentEvalEnabled(settings.value, [
    'enableDepartmentPerformance',
    'enableDepartmentSelfEvaluation'
  ])
)

onMounted(() => {
  // 与旧 created（SelfEvaluation.vue:32-35）一致：两请求并发、互不 await
  void loadPerformanceSettings()
    .then(() => {
      if (!enabled.value) {
        startCountdown()
      }
    })
    .catch(() => {
      // 与旧一致：设置加载失败不启动倒计时，页面维持默认启用展示
    })
  // 旧 :73-76：调用后返回值被丢弃（接口契约零改动，原样保留该调用行为）
  void selfEvaluationOrgList().catch(() => undefined)
})
</script>

<template>
  <div v-if="enabled">
    <div class="state-container">
      <el-icon class="unimplemented-icon" :size="48"><Warning /></el-icon>
      <p class="state-title">部门自评功能正在建设中</p>
      <p class="state-desc">该功能暂未开放，请耐心等待后续版本更新</p>
    </div>
  </div>
  <div v-else class="state-container">
    <el-icon class="state-icon" :size="48"><CircleClose /></el-icon>
    <p class="state-title">{{ GUARD_MESSAGE }}</p>
    <p class="state-desc">请联系管理员确认部门考核时间安排</p>
    <p class="countdown-text">{{ seconds }}秒后自动返回</p>
  </div>
</template>

<style scoped lang="scss">
.state-container {
  text-align: center;
  padding: 40px 20px;
  background-color: var(--card);
  border-radius: var(--radius-card);
}

.state-icon {
  margin-bottom: 12px;
  color: var(--perf-neutral-text);
}

.unimplemented-icon {
  margin-bottom: 12px;
  color: var(--perf-warning-hint);
}

.state-title {
  font-size: var(--font-size-medium);
  margin: 0 0 8px 0;
  color: var(--text);
}

.state-desc {
  font-size: var(--font-size-small);
  margin: 0 0 16px 0;
  color: var(--perf-neutral-text);
}

.countdown-text {
  font-size: var(--font-size-caption);
  margin: 0;
  color: var(--perf-empty-icon);
}
</style>
