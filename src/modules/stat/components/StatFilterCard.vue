<script setup lang="ts">
/**
 * 统计报表筛选栏壳件（T-0036 骨架阶段最小提供，迁移组可直接使用）
 *
 * 承接 15 个报表页共用的「高级筛选折叠面板 + 查询/重置/导出按钮区」布局
 * （旧页 b-collapse + el-form 内联筛选项结构，核对表 2.2.1 等）：
 * - 默认插槽：筛选项（el-form-item / 控件逐个放入，inline 布局自动换行）
 * - actions 插槽：右侧操作区（查询/重置/导出按钮，导出按钮由页面按权限码控制显隐）
 * 样式全走设计令牌；不含任何业务逻辑与接口调用。
 */
defineProps<{
  /** 面板标题（旧「高级筛选」，可按页覆写） */
  title?: string
}>()
</script>

<template>
  <el-card :body-style="{ padding: '16px' }" class="stat-filter-card">
    <div class="stat-filter-head">
      <span class="stat-filter-title">{{ title ?? '高级筛选' }}</span>
      <div class="stat-filter-actions">
        <slot name="actions" />
      </div>
    </div>
    <el-form inline class="stat-filter-form" label-width="auto" @submit.prevent>
      <slot />
    </el-form>
  </el-card>
</template>

<style scoped lang="scss">
.stat-filter-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
}

.stat-filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.stat-filter-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.stat-filter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stat-filter-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 16px;

  :deep(.el-form-item) {
    margin-right: 0;
    margin-bottom: 12px;
  }

  :deep(> div:not(.el-form-item)) {
    width: 100%;
  }

  :deep(:where(.el-input, .el-select, .el-date-editor.el-input)) {
    width: 176px;
  }
}
</style>
