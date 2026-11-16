<template>
  <div class="my-performance-result">
    <el-icon class="unimplemented-icon" :size="48">
      <Warning />
    </el-icon>
    <p class="unimplemented-title">我的考核成绩功能正在建设中</p>
    <p class="unimplemented-desc">该功能暂未开放，请耐心等待后续版本更新</p>
  </div>
</template>

<script setup lang="ts">
/**
 * 我的考核成绩（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Result.vue`（38 行）静态占位
 * 等价迁移：文案逐字一致（:4-5），el-icon-warning-outline 改 Element Plus
 * Warning 图标（:3），硬编码色映射设计令牌（#E6A23C→--perf-warning-hint、
 * #ffffff→--card、#303133→--text、#909399→--perf-neutral-text）。
 * 无接口调用、无按钮、无导出/打印。
 */
import { Warning } from '@element-plus/icons-vue'
</script>

<style scoped lang="scss">
.my-performance-result {
  padding: 60px 20px;
  text-align: center;
  background: var(--card);
  border-radius: var(--radius-button);
}

.unimplemented-icon {
  margin-bottom: 12px;
  color: var(--perf-warning-hint);
}

.unimplemented-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-medium);
  color: var(--text);
}

.unimplemented-desc {
  margin: 0;
  font-size: var(--font-size-small);
  color: var(--perf-neutral-text);
}
</style>
