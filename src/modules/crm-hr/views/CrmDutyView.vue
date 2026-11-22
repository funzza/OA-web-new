<script setup lang="ts">
/**
 * 职务管理页（T-0022：/crm/duty，左栏职务类型 + 右栏职务联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue（双栏布局、行点击联动、独立分页）
 */
import { onMounted, ref } from 'vue'
import PostCatePanel from '../components/PostCatePanel.vue'
import PostPanel from '../components/PostPanel.vue'
import PostCateEditDialog from '../components/PostCateEditDialog.vue'
import PostEditDialog from '../components/PostEditDialog.vue'
import { useDutyManage } from '../composables/useDutyManage'

const {
  cateQuery,
  cateList,
  cateTotal,
  cateLoading,
  selectedCateRows,
  cateTableRef,
  selectedCate,
  cateDialogVisible,
  editingCateRow,
  postQuery,
  postList,
  postTotal,
  postLoading,
  selectedPostRows,
  postTableRef,
  postDialogVisible,
  editingPostRow,
  init,
  handleCateSelectionChange,
  handlePostSelectionChange,
  handleCatePaginationChange,
  handlePostPaginationChange,
  handleCateRowClick,
  handleCateAdd,
  handleCateEdit,
  handleCateSubmit,
  handleCateDelete,
  handleCateBatchDelete,
  handlePostAdd,
  handlePostEdit,
  handlePostSubmit,
  handlePostBatchDelete,
  handlePostBatch,
  handlePostDelete,
  handlePostEnable,
  handlePostDisable
} = useDutyManage()

/** 双栏面板引用（同步表格实例，供批量操作后清除勾选态） */
const catePanelRef = ref<{ tableRef: { clearSelection: () => void } | null } | null>(null)
const postPanelRef = ref<{ tableRef: { clearSelection: () => void } | null } | null>(null)

onMounted(() => {
  cateTableRef.value = catePanelRef.value?.tableRef ?? null
  postTableRef.value = postPanelRef.value?.tableRef ?? null
  init()
})
</script>

<template>
  <div class="crm-duty-view">
    <div class="duty-panels">
      <PostCatePanel
        ref="catePanelRef"
        class="duty-panel-item"
        :loading="cateLoading"
        :list="cateList"
        :total="cateTotal"
        :page-no="cateQuery.pageNo"
        :page-size="cateQuery.pageSize"
        :selected-cate-id="selectedCate?.postCateId ?? ''"
        :selected-rows="selectedCateRows"
        @row-click="handleCateRowClick"
        @add="handleCateAdd"
        @edit="handleCateEdit"
        @delete="handleCateDelete"
        @batch-delete="handleCateBatchDelete"
        @selection-change="handleCateSelectionChange"
        @pagination-change="handleCatePaginationChange"
      />
      <PostPanel
        ref="postPanelRef"
        class="duty-panel-item"
        :loading="postLoading"
        :list="postList"
        :total="postTotal"
        :page-no="postQuery.pageNo"
        :page-size="postQuery.pageSize"
        :selected-rows="selectedPostRows"
        :has-selected-cate="Boolean(selectedCate)"
        @add="handlePostAdd"
        @edit="handlePostEdit"
        @delete="handlePostDelete"
        @enable="handlePostEnable"
        @disable="handlePostDisable"
        @batch-delete="handlePostBatchDelete"
        @batch-enable="handlePostBatch('enable')"
        @batch-disable="handlePostBatch('disable')"
        @selection-change="handlePostSelectionChange"
        @pagination-change="handlePostPaginationChange"
      />
    </div>

    <PostCateEditDialog
      v-model="cateDialogVisible"
      :editing-row="editingCateRow"
      @submit="handleCateSubmit"
    />
    <PostEditDialog
      v-model="postDialogVisible"
      :editing-row="editingPostRow"
      @submit="handlePostSubmit"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-duty-view {
  height: 100%;
}

.duty-panels {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  gap: 16px;
  align-items: start;
}

.duty-panel-item {
  min-width: 0;
}

@media (max-width: 992px) {
  .duty-panels {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
