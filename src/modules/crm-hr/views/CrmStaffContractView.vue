<script setup lang="ts">
/**
 * 员工合同页（T-0022：/crm/staffContract）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/contract_manage/StaffContract.vue（查询栏 + 表格 + 大弹窗）
 */
import { onMounted, ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import StaffContractEditDialog from '../components/StaffContractEditDialog.vue'
import { useStaffContract } from '../composables/useStaffContract'
import { STAFF_CONTRACT_TYPE_OPTIONS } from '../types'
import { formatContractTypeName, formatDateSafe } from '../composables/crmHrPure'
import type { StaffContractAttachItem, StaffContractItem } from '@/api/crm/hr'

const {
  query,
  list,
  total,
  loading,
  tableRef,
  dialogVisible,
  editingRow,
  loadData,
  handleSearch,
  handleReset,
  handlePaginationChange,
  handleAdd,
  handleEdit,
  handleSubmit,
  handleDelete,
  loadAttachments
} = useStaffContract()

/** 弹窗引用（编辑态装载附件；载荷元素为 StaffContractAttachItem，禁留 unknown[]） */
const dialogRef = ref<{ setAttachments: (items: StaffContractAttachItem[]) => void } | null>(null)

async function handleLoadAttachments(staffContractId: number | string) {
  const items = await loadAttachments(staffContractId)
  // 附件异步竞态守卫：慢响应返回时弹窗可能已关闭、或已切换到其他合同的新增/编辑态，
  // 仅当仍是同一合同的编辑弹窗才装载，杜绝旧合同附件灌入新弹窗
  if (dialogVisible.value && editingRow.value?.staffContractId === staffContractId) {
    dialogRef.value?.setAttachments(items)
  }
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="crm-staff-contract-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="姓名：">
        <el-input
          v-model="query.staffName"
          placeholder="请输入姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="类型：">
        <el-select v-model="query.contractType" placeholder="请选择" clearable class="query-select">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in STAFF_CONTRACT_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="staffContractId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
      </template>

      <el-table-column label="序号" type="index" width="70" align="center" />
      <el-table-column prop="staffName" label="签署人" min-width="110" show-overflow-tooltip />
      <el-table-column prop="orgName" label="部门" min-width="140" show-overflow-tooltip />
      <el-table-column label="合同类型" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          {{ formatContractTypeName(row.contractType) }}
        </template>
      </el-table-column>
      <el-table-column label="开始日期" min-width="130" align="center">
        <template #default="{ row }">
          {{ formatDateSafe(row.startDate) }}
        </template>
      </el-table-column>
      <el-table-column label="截至日期" min-width="130" align="center">
        <template #default="{ row }">
          {{ formatDateSafe(row.endDate) }}
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="handleEdit(row as StaffContractItem)"
            >编辑</el-button
          >
          <el-button link type="danger" size="small" @click="handleDelete(row as StaffContractItem)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </OaTable>

    <StaffContractEditDialog
      ref="dialogRef"
      v-model="dialogVisible"
      :editing-row="editingRow"
      @submit="handleSubmit"
      @load-attachments="handleLoadAttachments"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-staff-contract-view {
  height: 100%;
}

.query-input {
  width: 200px;
}

.query-select {
  width: 200px;
}
</style>
