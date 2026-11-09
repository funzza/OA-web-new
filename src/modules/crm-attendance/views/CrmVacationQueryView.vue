<script setup lang="ts">
/**
 * 假期查询主视图（/crm/vacation）
 * 对照旧前端：src/views/crm/staff/Vacation.vue:1-751（基准 commit 87d191f7...）
 * 页面为 5 个 Tab 的假期余额统计列表（工龄年假/外派调休/加班调休/评优奖励假/月休假），
 * 筛选仅姓名/部门两个文本框（旧 :6-16、:260-261，无 year/orgId/state），
 * 仅工龄年假 Tab 有启用/停用年假操作列（旧 :43-46）。
 *
 * LI-095：重置完整清空姓名与部门（旧 :445-477 只重置 param 不清输入框）；
 * 启用年假确认文案修正（旧 :740 误用停用话术）；导出改 Blob 下载（旧 :639-651 明文 token URL）。
 */
import { onMounted } from 'vue'
import { Download } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  useVacationBalanceQuery,
  VACATION_BALANCE_TABS
} from '../composables/useVacationBalanceQuery'
import type { VacationBalanceTabKey, VacationCollectItem } from '@/api/crm/attendance'

const {
  activeTab,
  loading,
  exporting,
  list,
  total,
  pageSize,
  pageNo,
  staffName,
  orgName,
  loadData,
  search,
  reset,
  changePage,
  changePageSize,
  switchTab,
  enableAnnualVacation,
  disableAnnualVacation,
  exportCurrent
} = useVacationBalanceQuery()

/** OaTable 分页变化（含页码与页容量） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  if (params.pageSize !== pageSize.value) {
    changePageSize(params.pageSize)
    return
  }
  changePage(params.pageNo)
}

/** 操作列按钮显隐（旧 :44-45：haveAnnualVacation===0 显示启用，===1 显示停用） */
function showEnable(row: VacationCollectItem): boolean {
  return Number(row.haveAnnualVacation) === 0
}

/** Tab 切换（el-radio-group change 事件入参为宽类型，收敛为假期 Tab 键） */
function handleTabChange(value: unknown) {
  if (typeof value === 'string') {
    switchTab(value as VacationBalanceTabKey)
  }
}

onMounted(loadData)
</script>

<template>
  <div class="crm-vacation-query-view">
    <OaSearchBar :search-loading="loading" @search="search" @reset="reset">
      <el-form-item label="姓名：">
        <el-input
          v-model="staffName"
          placeholder="请输入姓名"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="部门：">
        <el-input
          v-model="orgName"
          placeholder="请输入部门名称"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <template #extra>
        <el-button :icon="Download" :loading="exporting" @click="exportCurrent">导出记录</el-button>
      </template>
    </OaSearchBar>

    <!-- 5 个 Tab（旧 :30-34 按钮组） -->
    <div class="balance-tabs">
      <el-radio-group v-model="activeTab" @change="handleTabChange">
        <el-radio-button v-for="tab in VACATION_BALANCE_TABS" :key="tab.key" :value="tab.key">
          {{ tab.label }}
        </el-radio-button>
      </el-radio-group>
    </div>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="staffId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="serialNumber" label="序号" width="70" align="center" />
      <el-table-column prop="staffName" label="姓名" min-width="110" show-overflow-tooltip />
      <el-table-column prop="orgName" label="所属部门" min-width="160" show-overflow-tooltip />
      <el-table-column prop="total" label="可休" min-width="90" align="right" />
      <el-table-column prop="used" label="已休" min-width="90" align="right" />
      <el-table-column prop="residue" label="剩余" min-width="90" align="right" />
      <el-table-column
        v-if="activeTab === 'annual'"
        label="操作"
        width="140"
        align="center"
        fixed="right"
      >
        <template #default="{ row }">
          <el-button
            v-if="showEnable(row)"
            link
            type="primary"
            @click="enableAnnualVacation(row.staffId)"
          >
            启用
          </el-button>
          <el-button v-else link type="danger" @click="disableAnnualVacation(row.staffId)">
            停用
          </el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.balance-tabs {
  margin-bottom: 16px;
}

.query-input {
  width: 180px;
}
</style>
