<script setup lang="ts">
/**
 * 培训管理页（T-0022：/crm/training，左栏培训安排 + 右栏培训记录联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/training/Training.vue（双栏布局、独立分页）
 * LI-094：新增左栏行点击联动（旧两表无行点击绑定、右栏恒为全量）
 */
import { onMounted, ref } from 'vue'
import TrainPlanPanel from '../components/TrainPlanPanel.vue'
import TrainRecordPanel from '../components/TrainRecordPanel.vue'
import TrainPlanEditDialog from '../components/TrainPlanEditDialog.vue'
import TrainRecordEditDialog from '../components/TrainRecordEditDialog.vue'
import { useTrainingManage } from '../composables/useTrainingManage'

const {
  planQuery,
  planList,
  planTotal,
  planLoading,
  planTableRef,
  selectedPlan,
  planDialogVisible,
  editingPlanRow,
  recordQuery,
  recordList,
  recordTotal,
  recordLoading,
  recordDialogVisible,
  editingRecordRow,
  organizerOptions,
  init,
  handlePlanPaginationChange,
  handleRecordPaginationChange,
  handlePlanRowClick,
  clearRecordFilter,
  handlePlanAdd,
  handlePlanEdit,
  handlePlanSubmit,
  handlePlanDelete,
  handleRecordAdd,
  handleRecordEdit,
  handleRecordSubmit,
  handleRecordDelete
} = useTrainingManage()

/** 左栏面板引用（同步表格实例，供清除筛选时取消高亮） */
const planPanelRef = ref<{ tableRef: { setCurrentRow: (row?: unknown) => void } | null } | null>(
  null
)

onMounted(() => {
  planTableRef.value = planPanelRef.value?.tableRef ?? null
  init()
})
</script>

<template>
  <div class="crm-training-view">
    <div class="training-panels">
      <TrainPlanPanel
        ref="planPanelRef"
        class="training-panel-item"
        :loading="planLoading"
        :list="planList"
        :total="planTotal"
        :page-no="planQuery.pageNo"
        :page-size="planQuery.pageSize"
        :selected-plan-id="selectedPlan?.seqId ?? ''"
        @row-click="handlePlanRowClick"
        @add="handlePlanAdd"
        @edit="handlePlanEdit"
        @delete="handlePlanDelete"
        @pagination-change="handlePlanPaginationChange"
      />
      <TrainRecordPanel
        class="training-panel-item"
        :loading="recordLoading"
        :list="recordList"
        :total="recordTotal"
        :page-no="recordQuery.pageNo"
        :page-size="recordQuery.pageSize"
        :train-name-filter="recordQuery.trainNameFilter"
        @add="handleRecordAdd"
        @edit="handleRecordEdit"
        @delete="handleRecordDelete"
        @clear-filter="clearRecordFilter"
        @pagination-change="handleRecordPaginationChange"
      />
    </div>

    <TrainPlanEditDialog
      v-model="planDialogVisible"
      :editing-row="editingPlanRow"
      :organizer-options="organizerOptions"
      @submit="handlePlanSubmit"
    />
    <TrainRecordEditDialog
      v-model="recordDialogVisible"
      :editing-row="editingRecordRow"
      @submit="handleRecordSubmit"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-training-view {
  height: 100%;
}

.training-panels {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.training-panel-item {
  min-width: 0;
}

@media (max-width: 992px) {
  .training-panels {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
