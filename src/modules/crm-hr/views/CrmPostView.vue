<script setup lang="ts">
/**
 * 岗位管理页（T-0022：/crm/post）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/post_manage/Post.vue（工具栏 + 表格 + 分页 + 编辑弹窗）
 */
import { onMounted } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import StationEditDialog from '../components/StationEditDialog.vue'
import { useStationManage } from '../composables/useStationManage'
import { formatStationType } from '../composables/crmHrPure'
import type { StationItem } from '@/api/crm/hr'

const {
  query,
  list,
  total,
  loading,
  selectedRows,
  tableRef,
  dutyList,
  dialogVisible,
  editingRow,
  init,
  handleSelectionChange,
  handlePaginationChange,
  handleAdd,
  handleEdit,
  handleSubmit,
  handleDelete,
  handleEnable,
  handleDisable,
  handleBatch
} = useStationManage()

onMounted(() => {
  init()
})
</script>

<template>
  <div class="crm-post-view">
    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="stationId"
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
      <el-table-column prop="postName" label="职务名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="shortName" label="岗位简称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="fullName" label="岗位全称" min-width="160" show-overflow-tooltip />
      <el-table-column label="岗位类别" width="120" align="center">
        <template #default="{ row }">
          {{ formatStationType(row.type) }}
        </template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="90" align="center" />
      <el-table-column prop="stationDuty" label="岗位职责" min-width="140" show-overflow-tooltip />
      <el-table-column
        prop="qualifications"
        label="任职资格"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="handleEdit(row as StationItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="handleDelete(row as StationItem)"
            >删除</el-button
          >
          <el-button
            v-if="String(row.state) === '1'"
            link
            type="warning"
            size="small"
            @click="handleDisable(row as StationItem)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            size="small"
            @click="handleEnable(row as StationItem)"
          >
            启用
          </el-button>
        </template>
      </el-table-column>
    </OaTable>

    <StationEditDialog
      v-model="dialogVisible"
      :editing-row="editingRow"
      :duty-list="dutyList"
      @submit="handleSubmit"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-post-view {
  height: 100%;
}
</style>
