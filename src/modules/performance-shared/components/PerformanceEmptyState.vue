<template>
  <div class="performance-empty-state">
    <el-icon class="empty-icon" :size="48">
      <component :is="iconComponent" />
    </el-icon>
    <p class="empty-title">{{ title }}</p>
    <p v-if="description" class="empty-description">{{ description }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * 绩效空状态组件（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/shared/PerformanceEmptyState.vue`（只读
 * 参照 76d3468 基准，69 行，行为零改动）。适配差异（核对表五-4）：
 * - element-ui 图标字体类（el-icon-*）改为 Element Plus 图标组件（语义
 *   一一对应：warning-outline→Warning、time→Clock、document-delete→DocumentDelete、
 *   info→InfoFilled）；
 * - 硬编码颜色 #909399/#c0c4cc/#606266 改设计令牌 --perf-empty-*（D18）。
 * 旧库中该组件当前零页面引用（核对表六-8），按任务卡要求原样移植供
 * T-0037~T-0041 使用。
 */
import { computed, type Component } from 'vue'
import { Clock, DocumentDelete, InfoFilled, Warning } from '@element-plus/icons-vue'
import { PERFORMANCE_STATUS, STATUS_DISPLAY_TEXT } from '../performanceStatus'

const props = defineProps<{
  /** 绩效状态枚举值（PERFORMANCE_STATUS） */
  status: string
  /** 补充描述文案 */
  description?: string
}>()

// 状态 → 图标映射（仅对需要空状态展示的状态生效，旧 :13-20）
const STATUS_ICON_MAP: Record<string, Component> = {
  [PERFORMANCE_STATUS.DISABLED_GLOBAL]: Warning,
  [PERFORMANCE_STATUS.DISABLED_STAFF]: Warning,
  [PERFORMANCE_STATUS.DISABLED_OUT_OF_CYCLE]: Clock,
  [PERFORMANCE_STATUS.NOT_CONFIGURED_FORM]: DocumentDelete,
  [PERFORMANCE_STATUS.NOT_STARTED]: Clock,
  [PERFORMANCE_STATUS.EXPIRED]: Clock
}

const title = computed(() => STATUS_DISPLAY_TEXT[props.status] || '暂无数据')
const iconComponent = computed(() => STATUS_ICON_MAP[props.status] || InfoFilled)
</script>

<style scoped lang="scss">
.performance-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--perf-neutral-text);
}

.empty-icon {
  margin-bottom: 16px;
  color: var(--perf-empty-icon);
}

.empty-title {
  font-size: var(--font-size-medium);
  margin: 0 0 8px 0;
  color: var(--perf-muted-title);
}

.empty-description {
  font-size: var(--font-size-small);
  margin: 0;
  color: var(--perf-neutral-text);
}
</style>
