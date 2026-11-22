<script setup lang="ts">
/**
 * 环节配置主视图（/flow/tache）
 * 对照旧前端：src/views/flow/manage/tache/Index.vue:1-369
 * 交互口径：查询/重置、添加/编辑弹窗、单行删除与启停、批量删除/启用/停用，
 * 提示文案与接口参数与旧页面保持一致（后端 TfmTache 实体无 memo/seqId）。
 */
import { onMounted } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import TacheEditDialog from '../components/TacheEditDialog.vue'
import { useTacheManage } from '../composables/useTacheManage'
import { getTacheGridStateLabel } from '../composables/engineManagePure'

const {
  query,
  stateOptions,
  loading,
  tacheList,
  total,
  selectedRows,
  tableRef,
  dialogVisible,
  currentTache,
  loadTacheData,
  handleSearch,
  handleReset,
  handlePaginationChange,
  handleSelectionChange,
  handleAdd,
  handleEdit,
  handleSaved,
  handleBatchOption,
  handleToggleState,
  handleDelete
} = useTacheManage()

onMounted(() => {
  loadTacheData()
})
</script>

<template>
  <div class="flow-tache-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="环节名称：">
        <el-input
          v-model="query.tacheName"
          placeholder="环节名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="启用状态：">
        <el-select v-model="query.state" placeholder="请选择..." clearable class="query-select">
          <el-option
            v-for="item in stateOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value ?? ''"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <!-- 环节数据表格 -->
    <OaTable
      ref="tableRef"
      :list="tacheList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="tacheId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            type="danger"
            plain
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(1)"
          >
            批量删除
          </el-button>
          <el-button
            type="primary"
            plain
            :icon="Check"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(2)"
          >
            批量启用
          </el-button>
          <el-button
            type="warning"
            plain
            :icon="Close"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(3)"
          >
            批量停用
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="tacheName" label="环节名称" min-width="140" />
      <el-table-column prop="tacheDesc" label="环节简介" min-width="220" />
      <el-table-column prop="state" label="启用状态" min-width="100">
        <template #default="{ row }">
          <span>{{ getTacheGridStateLabel(row.state) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="200" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button
              v-if="Number(row.state) === 1"
              link
              type="warning"
              @click="handleToggleState(row)"
            >
              停用
            </el-button>
            <el-button
              v-else-if="Number(row.state) === 0"
              link
              type="success"
              @click="handleToggleState(row)"
            >
              启用
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 环节新增/编辑弹窗 -->
    <TacheEditDialog v-model="dialogVisible" :tache="currentTache" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-select {
  width: 140px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
