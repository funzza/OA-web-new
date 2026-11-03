<script setup lang="ts">
/**
 * 标准列表筛选栏组件
 * 视觉对齐样板 styles.css:12,47 卡片与按钮规范
 */
import { Search, Refresh } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    showReset?: boolean
    searchLoading?: boolean
    searchText?: string
    resetText?: string
  }>(),
  {
    showReset: true,
    searchLoading: false,
    searchText: '查询',
    resetText: '重置'
  }
)

const emit = defineEmits<{
  (e: 'search'): void
  (e: 'reset'): void
}>()

function onKeyup(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    emit('search')
  }
}
</script>

<template>
  <div class="oa-search-bar card" @keyup="onKeyup">
    <div class="search-body">
      <div class="search-fields">
        <slot />
      </div>
      <div class="search-actions">
        <el-button
          type="primary"
          :loading="props.searchLoading"
          class="action-btn"
          @click="emit('search')"
        >
          <el-icon><Search /></el-icon>
          <span>{{ props.searchText }}</span>
        </el-button>
        <el-button v-if="props.showReset" class="action-btn reset-btn" @click="emit('reset')">
          <el-icon><Refresh /></el-icon>
          <span>{{ props.resetText }}</span>
        </el-button>
        <slot name="extra" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-search-bar {
  margin-bottom: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
}

.search-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}

.search-fields {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  flex: 1 1 500px;
  min-width: 0;

  :deep(.el-form-item) {
    margin-bottom: 0;
    margin-right: 0;
  }
}

.search-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
  margin-left: auto;
}

.action-btn {
  min-height: 36px;
  font-size: var(--font-size-small);
  border-radius: var(--radius-button);
}

.reset-btn {
  border-color: var(--input-border);
  color: var(--text);

  &:hover {
    border-color: var(--input-border-hover);
    color: var(--blue);
    background-color: var(--blue-pale);
  }
}
</style>
