<template>
  <div class="result-query-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">员工考核结果查询</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          v-model="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="listLoading"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="item in periodDiscovery.items"
            :key="item.periodType + '|' + item.periodKey"
            :label="formatPeriodLabel(item)"
            :value="item.periodType + '|' + item.periodKey"
          />
        </el-select>
      </div>
    </header>

    <!-- 无读权限整页块（旧 :27-33） -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查询员工考核结果的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      element-loading-text="加载周期信息..."
      class="state-block"
    ></div>

    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery">重试</el-button>
    </el-alert>

    <!-- 空态：绝不按今天自动选期（旧 :48-56） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可查询的员工考核结果周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <div
        v-if="listLoading"
        v-loading="true"
        element-loading-text="加载员工考核结果..."
        class="state-block"
      ></div>

      <!-- 周期数据范围拒绝（旧 :61-67） -->
      <div v-else-if="listDenied" class="state-block">
        <el-result icon="warning" title="无访问权限" sub-title="您没有查询该周期员工考核结果的权限">
          <template #extra>
            <el-button type="primary" @click="goBack">返回</el-button>
          </template>
        </el-result>
      </div>

      <!-- 周期失效：重新发现并选择已授权周期（旧 :69-79） -->
      <el-alert
        v-else-if="listPeriodInvalid"
        :title="listError || ''"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p class="empty-hint">未使用当前月份推断周期，请重新发现并选择已授权周期。</p>
        <el-button size="small" @click="retryDiscovery">重新发现周期</el-button>
      </el-alert>

      <el-alert
        v-else-if="listError"
        :title="listError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="loadFirstPage">重试</el-button>
      </el-alert>

      <div v-else-if="rows.length === 0" class="state-block">
        <el-empty description="当前筛选条件下暂无员工考核结果">
          <p class="empty-hint">
            筛选和排序已在您有权查看的全部结果上完成，再分页显示。如果结果太少，请放宽或重置筛选。
          </p>
          <el-button size="small" @click="handleResetFilters">重置筛选</el-button>
        </el-empty>
      </div>

      <div v-else class="result-panel">
        <ResultQueryFilterBar
          v-model:org="orgFilterValue"
          v-model:staff-text="staffFilterText"
          v-model:status="statusFilterValue"
          v-model:grade="gradeFilterValue"
          v-model:sort="sortValue"
          :org-tree-options="orgTreeOptions"
          :org-cascader-props="orgCascaderProps"
          :status-options="statusFilterOptions"
          :sort-options="sortOptions"
          :disabled="listLoading"
          :fetch-staff-candidates="fetchStaffCandidates"
          @org-change="handleOrgFilterChange"
          @filter-change="handleFilterChange"
          @grade-commit="handleGradeFilterCommit"
          @staff-select="handleStaffSelect"
          @staff-input="handleStaffInput"
          @reset="handleResetFilters"
        />

        <!-- 部门选项失败：只禁用部门筛选，可重试（旧 :180-189） -->
        <el-alert
          v-if="orgOptionsError"
          :title="orgOptionsError"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert options-alert"
        >
          <el-button size="small" @click="loadDepartmentOptions">重试</el-button>
        </el-alert>

        <ResultQueryTable
          :rows="rows"
          :total="listTotal"
          :page-size="pageSize"
          :current-page="currentPage"
          :loading="listLoading"
          @open-detail="openDetail"
          @page-change="handlePageChange"
        />
      </div>
    </template>

    <ResultQueryDetailDialog
      v-model:visible="detailVisible"
      :loading="detailLoading"
      :denied="detailDenied"
      :error="detailError"
      :retry-id="detailRetryId"
      :detail="detail"
      @retry="loadDetail"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核结果查询页（T-0040 移植）
 *
 * 迁移自旧 src/views/performance/v2/resultQuery/ResultQuery.vue（组件
 * name: 'PerfV2ResultQuery'，只读参照 76d3468 基准，855 行）：本页只读，
 * 无导出、无写操作、无幂等键；周期经共享 usePeriodDiscovery（本页
 * entryClass=HISTORY）；状态机/行分类/信封校验在 composables/resultQueryModel，
 * 竞态与错误分类在 composables/useResultQuery，详情弹窗在
 * components/ResultQueryDetailDialog。
 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useResultQuery } from '../composables/useResultQuery'
import { formatPeriodLabel } from '../composables/resultQueryModel'
import ResultQueryDetailDialog from '../components/ResultQueryDetailDialog.vue'
import ResultQueryFilterBar from '../components/ResultQueryFilterBar.vue'
import ResultQueryTable from '../components/ResultQueryTable.vue'

const route = useRoute()
const router = useRouter()

const {
  canRead,
  period,
  selectedPeriodValue,
  retryDiscovery,
  handlePeriodSelectChange,
  pageSize,
  currentPage,
  listLoading,
  listError,
  listDenied,
  listPeriodInvalid,
  listTotal,
  rows,
  orgTreeOptions,
  orgFilterValue,
  orgOptionsError,
  orgCascaderProps,
  staffFilterText,
  statusFilterValue,
  gradeFilterValue,
  sortValue,
  statusFilterOptions,
  sortOptions,
  loadDepartmentOptions,
  handleFilterChange,
  handleOrgFilterChange,
  handleGradeFilterCommit,
  fetchStaffCandidates,
  handleStaffSelect,
  handleStaffInput,
  handleResetFilters,
  loadFirstPage,
  handlePageChange,
  openDetail,
  loadDetail,
  detailVisible,
  detailLoading,
  detailError,
  detailDenied,
  detailRetryId,
  detail
} = useResultQuery({ route })

// 周期 computeds 解构至顶层供模板自动解包
const { periodDiscovery, selectedPeriod, periodReady, noPeriodsAvailable, hasValidPeriod } = period

/** 无权限块返回上一页（旧 $router.go(-1)） */
function goBack(): void {
  router.back()
}

// 权限判定与首屏加载（旧 created :480-486：有权限才发周期发现与部门选项）
onMounted(() => {
  if (canRead) {
    retryDiscovery()
    loadDepartmentOptions()
  }
})
</script>

<style scoped lang="scss">
.result-query-page {
  padding: 16px 20px 32px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 16px;
}

.page-title {
  margin: 0 0 4px;
  color: var(--text);
}

.page-subtitle {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.period-selector {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
}

.period-select {
  width: 220px;
}

.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.page-alert {
  margin-bottom: 16px;
}

.empty-hint {
  margin: 8px 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.result-panel {
  background: var(--card);
}

.options-alert {
  margin-bottom: 12px;
}
</style>
