<script setup lang="ts">
/**
 * 员工状态管理页（T-0022：/crm/staffstate）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/state/StaffState.vue（无查询栏：工具栏 + 表格 + 分页）
 */
import { onMounted } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import StaffStateEditDialog from '../components/StaffStateEditDialog.vue'
import { useStaffState } from '../composables/useStaffState'
import type { StaffStateItem } from '@/api/crm/hr'

const {
  query,
  list,
  total,
  loading,
  selectedRows,
  tableRef,
  dialogVisible,
  editingRow,
  loadData,
  handleSelectionChange,
  handlePaginationChange,
  handleAdd,
  handleEdit,
  handleSubmit,
  handleDelete,
  handleEnable,
  handleDisable,
  handleBatch
} = useStaffState()

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="crm-staff-state-view">
    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="stateId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
        <el-button
          type="danger"
          plain
          :icon="Delete"
          :disabled="selectedRows.length === 0"
          @click="handleBatch('delete')"
        >
          批量删除
        </el-button>
        <el-button
          type="success"
          plain
          :icon="Check"
          :disabled="selectedRows.length === 0"
          @click="handleBatch('enable')"
        >
          批量启用
        </el-button>
        <el-button
          type="warning"
          plain
          :icon="Close"
          :disabled="selectedRows.length === 0"
          @click="handleBatch('disable')"
        >
          批量停用
        </el-button>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column label="序号" type="index" width="70" align="center" />
      <el-table-column prop="stateName" label="状态名称" min-width="160" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="100" align="center" />
      <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="handleEdit(row as StaffStateItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="handleDelete(row as StaffStateItem)"
            >删除</el-button
          >
          <el-button
            v-if="String(row.state) === '1'"
            link
            type="warning"
            size="small"
            @click="handleDisable(row as StaffStateItem)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            size="small"
            @click="handleEnable(row as StaffStateItem)"
          >
            启用
          </el-button>
        </template>
      </el-table-column>
    </OaTable>

    <StaffStateEditDialog
      v-model="dialogVisible"
      :editing-row="editingRow"
      @submit="handleSubmit"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-staff-state-view {
  height: 100%;
}
</style>
