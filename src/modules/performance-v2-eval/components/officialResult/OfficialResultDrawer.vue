<script setup lang="ts">
/**
 * 部门正式结果抽屉外壳（T-0039）
 * 对照旧 OfficialResult.vue:173-196 与页脚动作行 :331-353。旧 Element UI
 * Drawer（2.15.10）只消费 title 与默认 body 插槽，动作行必须留在默认 body
 * 内才渲染（源码注释 OR.vue:331-334）；本实现保持动作行在默认 body 内。
 * 显隐/禁用全部由 canPreviewButton/canExecuteButton 与状态量派生。
 */
import type { OfficialResultPage } from '../../composables/useOfficialResultPage'
import OfficialDrawerContent from './OfficialDrawerContent.vue'

defineProps<{ page: OfficialResultPage }>()
</script>

<template>
  <el-drawer
    :model-value="page.drawerVisible"
    :title="page.drawerTitle"
    size="680px"
    direction="rtl"
    custom-class="official-result-drawer"
    @update:model-value="page.setDrawerVisible"
  >
    <div
      v-if="page.drawerLoading"
      v-loading="true"
      element-loading-text="加载正式结果详情..."
      class="drawer-loading"
    ></div>
    <div v-else-if="page.drawerError" class="drawer-error">
      <el-alert :title="page.drawerError" type="error" :closable="false" show-icon>
        <el-button size="small" @click="page.reloadOpenItem()">重试</el-button>
      </el-alert>
    </div>
    <OfficialDrawerContent v-else-if="page.openItem" :page="page" />

    <!-- 动作行必须留在默认 body 插槽（旧 Element UI Drawer 2.15.10 仅消费
         title + 默认插槽，见旧源码注释 OfficialResult.vue:331-334） -->
    <div v-if="page.openItem" class="drawer-footer">
      <el-button
        size="small"
        :disabled="page.previewing || page.executing"
        @click="page.setDrawerVisible(false)"
        >关闭</el-button
      >
      <el-button
        v-if="page.canPreviewButton"
        size="small"
        type="primary"
        plain
        :loading="page.previewing"
        :disabled="page.executing || !!page.unknownCommand || page.reviewRequired"
        @click="page.previewAction()"
        >预览更正</el-button
      >
      <el-button
        v-if="page.canExecuteButton"
        size="small"
        type="success"
        :loading="page.executing"
        :disabled="page.previewing || !!page.unknownCommand || page.reviewRequired"
        @click="page.openExecuteModalAction()"
        >确认执行</el-button
      >
    </div>
  </el-drawer>
</template>

<style scoped lang="scss">
.drawer-loading,
.drawer-error {
  padding: 40px 20px;
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 15px 20px 20px 20px;
  padding-top: 15px;
  border-top: 1px solid var(--line);
}
</style>
