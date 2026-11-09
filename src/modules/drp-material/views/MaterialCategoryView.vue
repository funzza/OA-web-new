<script setup lang="ts">
/**
 * 材料类别（T-0027，/material/category）
 * 对照旧前端 src/views/material/MaterialCategory.vue（305 行）
 *
 * 页面仅承载标题与说明，类别树的增删改查、展开折叠、搜索全部由
 * MaterialCategoryTreePanel 承载（旧组件的全部 show* 属性取默认值 true）。
 */
import MaterialCategoryTreePanel from '../components/MaterialCategoryTreePanel.vue'
</script>

<template>
  <div class="material-category-view">
    <div class="page-card">
      <MaterialCategoryTreePanel />
    </div>
  </div>
</template>

<style scoped lang="scss">
.material-category-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-card {
  min-height: 560px;
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}
</style>
