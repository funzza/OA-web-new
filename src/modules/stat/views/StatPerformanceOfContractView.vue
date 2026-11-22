<script setup lang="ts">
/**
 * 履约出场费用统计视图（T-0036，/stat/PerformanceOfContract · name PerformanceOfContract，
 * 含小写别名 /stat/performanceOfContract，见模块 routes.ts）
 * 对照旧前端：src/views/stat/PerformanceOfContract/Index.vue:1-368（组件 name 'Index'）：
 * - 筛选（旧④:8-75）：申请人/申请人所在部门/项目名称 input + 事由下拉 + 时间段四件套
 *   （旧未注册 datepicker 换 el-date-picker，LI-118①/g4·G-03；cause 动态键，g4·G-11）；
 *   查询不回第 1 页（旧④:337-339）
 * - 主表 9 列（旧④:80-88,202-212）+ 分页（旧跳页 NaN 缺陷按 D17 修复）
 * - 行按钮「查看费用明细」「查看附件」（旧④:82-87）分别开明细/附件弹窗
 * - 本页无导出、无权限码、无图表（核对表 5.5.3-5.5.6）
 * 状态与请求在 usePerformanceOfContract。
 */
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import PerformanceOfContractDetailDialog from '../components/PerformanceOfContractDetailDialog.vue'
import PerformanceOfContractAttachDialog from '../components/PerformanceOfContractAttachDialog.vue'
import { createProcCostRowKey } from '../composables/processRollbackReportShared'
import {
  PERFORMANCE_CAUSE_OPTIONS,
  usePerformanceOfContract
} from '../composables/usePerformanceOfContract'

/** 行唯一键（旧 b-table 无 key；行数据无可靠唯一字段） */
const rowKey = createProcCostRowKey()

const {
  loading,
  pageNo,
  pageSize,
  filter,
  range,
  startTimeModel,
  endTimeModel,
  dateTypeList,
  dataList,
  total,
  isByYear,
  isShowDetail,
  detailList,
  isShowAttach,
  attaches,
  onSearch,
  reloadData,
  changePage,
  showDetail,
  showAttach,
  onPreview,
  onDownload
} = usePerformanceOfContract()
</script>

<template>
  <div class="stat-performance-of-contract-view">
    <StatFilterCard>
      <div class="performance-filter-items">
        <el-form-item label="申请人">
          <el-input
            v-model="filter.applyManName"
            placeholder="请输入.."
            clearable
            class="performance-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="申请人所在部门">
          <el-input
            v-model="filter.orgName"
            placeholder="请输入.."
            clearable
            class="performance-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="项目名称">
          <el-input
            v-model="filter.projectName"
            placeholder="请输入.."
            clearable
            class="performance-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="事由">
          <el-select v-model="filter.cause" placeholder="请选择" class="performance-filter-select">
            <el-option
              v-for="item in PERFORMANCE_CAUSE_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="时间段">
          <el-select
            v-model="range.dateMod.value"
            placeholder="请选择"
            class="performance-filter-select"
            @change="range.dateModChange()"
          >
            <el-option label="请选择" value="" />
            <!-- 旧④:48 按年份查询为数字字面量 365 -->
            <el-option label="按年份查询" :value="365" />
            <el-option
              v-for="item in dateTypeList"
              :key="String(item.keyValue)"
              :label="item.valueName"
              :value="item.keyValue ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="isByYear" label="统计年份">
          <el-select
            v-model="range.someYear.value"
            placeholder="请选择"
            class="performance-filter-select"
          >
            <el-option v-for="year in range.someYearList" :key="year" :label="year" :value="year" />
          </el-select>
        </el-form-item>
        <template v-if="!range.dateMod.value">
          <el-form-item label="申请时间">
            <el-date-picker
              v-model="startTimeModel"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择开始时间"
              class="performance-filter-date"
            />
          </el-form-item>
          <el-form-item label="至">
            <el-date-picker
              v-model="endTimeModel"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择结束时间"
              class="performance-filter-date"
            />
          </el-form-item>
        </template>
        <el-form-item>
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button @click="reloadData">重置</el-button>
        </el-form-item>
      </div>
    </StatFilterCard>

    <!-- 主表（旧④:80-88；fields 旧④:202-212；旧 striped 默认 true，旧④:178-181） -->
    <OaTable
      :list="dataList"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      :page-sizes="[pageSize]"
      :row-key="rowKey"
      stripe
      empty-text="没有数据"
      @pagination-change="changePage"
    >
      <el-table-column prop="applyManName" label="申请人" min-width="100" show-overflow-tooltip />
      <el-table-column
        prop="orgName"
        label="申请人所在部门"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="createTime" label="申请时间" min-width="160" show-overflow-tooltip />
      <el-table-column prop="projectName" label="履约项目" min-width="150" show-overflow-tooltip />
      <el-table-column prop="causeName" label="履约事由" min-width="130" show-overflow-tooltip />
      <el-table-column prop="users" label="出场人" min-width="120" show-overflow-tooltip />
      <el-table-column prop="totalCost" label="总费用" min-width="100" show-overflow-tooltip />
      <el-table-column label="费用明细" width="130" align="center">
        <template #default="{ row }">
          <el-button type="primary" link size="small" @click="showDetail(row.wfInstId)">
            查看费用明细
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="附件" width="110" align="center">
        <template #default="{ row }">
          <el-button type="primary" link size="small" @click="showAttach(row.wfInstId)">
            查看附件
          </el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 费用明细弹窗（旧④:112-119） -->
    <PerformanceOfContractDetailDialog v-model="isShowDetail" :list="detailList" />

    <!-- 附件弹窗（旧④:121-137） -->
    <PerformanceOfContractAttachDialog
      v-model="isShowAttach"
      :attaches="attaches"
      @preview="onPreview"
      @download="onDownload"
    />
  </div>
</template>

<style scoped lang="scss">
.stat-performance-of-contract-view {
  display: block;
}

/* 筛选项行内自动换行（骨架 StatFilterCard 的 el-form 未设 inline，此处自带弹性容器） */
.performance-filter-items {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0 16px;
  width: 100%;
}

.performance-filter-input,
.performance-filter-select {
  width: 180px;
}

.performance-filter-date {
  width: 160px;
}
</style>
