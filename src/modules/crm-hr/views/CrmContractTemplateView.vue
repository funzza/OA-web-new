<script setup lang="ts">
/**
 * 合同管理页（T-0022：/crm/contract，左栏合同模板 + 右栏合同种类联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/Contract.vue（双栏布局、行点击联动、右栏无分页）
 */
import { onMounted, ref } from 'vue'
import ContractTplPanel from '../components/ContractTplPanel.vue'
import ContractCatePanel from '../components/ContractCatePanel.vue'
import ContractTplEditDialog from '../components/ContractTplEditDialog.vue'
import ContractCateEditDialog from '../components/ContractCateEditDialog.vue'
import { useContractTemplate } from '../composables/useContractTemplate'

const {
  tplQuery,
  tplList,
  tplTotal,
  tplLoading,
  selectedTplRows,
  tplTableRef,
  selectedTpl,
  tplDialogVisible,
  editingTplRow,
  cateList,
  cateLoading,
  selectedCateRows,
  cateTableRef,
  cateDialogVisible,
  editingCateRow,
  tplTypeOptions,
  init,
  handleTplSelectionChange,
  handleCateSelectionChange,
  handleTplPaginationChange,
  handleTplRowClick,
  handleTplAdd,
  handleTplEdit,
  handleTplSubmit,
  handleTplDelete,
  handleTplEnable,
  handleTplDisable,
  handleTplBatch,
  handleCateAdd,
  handleCateEdit,
  handleCateSubmit,
  handleCateDelete,
  handleCateBatchDelete
} = useContractTemplate()

/** 双栏面板引用（同步表格实例，供批量操作后清除勾选态） */
const tplPanelRef = ref<{ tableRef: { clearSelection: () => void } | null } | null>(null)
const catePanelRef = ref<{ tableRef: { clearSelection: () => void } | null } | null>(null)

onMounted(() => {
  tplTableRef.value = tplPanelRef.value?.tableRef ?? null
  cateTableRef.value = catePanelRef.value?.tableRef ?? null
  init()
})
</script>

<template>
  <div class="crm-contract-view">
    <div class="contract-panels">
      <ContractTplPanel
        ref="tplPanelRef"
        class="contract-panel-item"
        :loading="tplLoading"
        :list="tplList"
        :total="tplTotal"
        :page-no="tplQuery.pageNo"
        :page-size="tplQuery.pageSize"
        :selected-tpl-id="selectedTpl?.tplId ?? ''"
        :selected-rows="selectedTplRows"
        @row-click="handleTplRowClick"
        @add="handleTplAdd"
        @edit="handleTplEdit"
        @delete="handleTplDelete"
        @enable="handleTplEnable"
        @disable="handleTplDisable"
        @batch-delete="handleTplBatch('delete')"
        @batch-enable="handleTplBatch('enable')"
        @batch-disable="handleTplBatch('disable')"
        @selection-change="handleTplSelectionChange"
        @pagination-change="handleTplPaginationChange"
      />
      <ContractCatePanel
        ref="catePanelRef"
        class="contract-panel-item"
        :loading="cateLoading"
        :list="cateList"
        :selected-rows="selectedCateRows"
        :has-selected-tpl="Boolean(selectedTpl)"
        @add="handleCateAdd"
        @edit="handleCateEdit"
        @delete="handleCateDelete"
        @batch-delete="handleCateBatchDelete"
        @selection-change="handleCateSelectionChange"
      />
    </div>

    <ContractTplEditDialog
      v-model="tplDialogVisible"
      :editing-row="editingTplRow"
      :tpl-type-options="tplTypeOptions"
      @submit="handleTplSubmit"
    />
    <ContractCateEditDialog
      v-model="cateDialogVisible"
      :editing-row="editingCateRow"
      :selected-tpl-id="selectedTpl?.tplId ?? ''"
      @submit="handleCateSubmit"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-contract-view {
  height: 100%;
}

.contract-panels {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.contract-panel-item {
  min-width: 0;
}

@media (max-width: 992px) {
  .contract-panels {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
