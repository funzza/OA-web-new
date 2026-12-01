<script setup lang="ts">
/**
 * 考勤记录管理主视图（/crm/AttendanceMange，别名 /crm/attendanceManage）
 * 对照旧前端：src/views/crm/attendanceManage/index.vue:1-477（基准 commit 87d191f7...）
 *
 * 页面为月度考勤双视图：考勤概览（28 列汇总统计）+ 打卡明细（动态日列表格矩阵）。
 *
 * LI-096 修复：明细动态列对空列表/空 checkinDayDataVoList 做保护（旧 :295 读
 * detailPage.list[0].checkinDayDataVoList，空数组即 TypeError）；
 * 顺带修复 allegeCount→replenishCardCount（旧 :207 读了后端不存在的字段，补卡次数列恒空）、
 * 跳转按钮 pages 来源（旧 :244-249 读 this.params.pages 恒 undefined）、
 * this.toPage 死代码、表头硬编码色值（旧 :86 #f5f7fa/#606266，改设计令牌）。
 */
import { onMounted } from 'vue'
import { Download } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import AttendanceCalendarTable from '../components/AttendanceCalendarTable.vue'
import { useMonthAttendance } from '../composables/useMonthAttendance'
import type { AttendanceSummaryItem } from '@/api/crm/attendance'
import type { AttendanceViewMode } from '../types'

/** 考勤概览列定义（旧 summaryFields :174-208；被注释未启用的 5 列不迁移） */
const SUMMARY_COLUMNS: Array<{
  prop: keyof AttendanceSummaryItem
  label: string
  width?: number
  align?: 'left' | 'right' | 'center'
}> = [
  { prop: 'staffName', label: '姓名', width: 100, align: 'left' },
  { prop: 'orgName', label: '部门', width: 150, align: 'left' },
  { prop: 'stationName', label: '岗位', width: 130, align: 'left' },
  { prop: 'allUnjustifiedAbsenceCount', label: '异常合计（次）', width: 124 },
  { prop: 'lateCount', label: '迟到次数（次）', width: 124 },
  { prop: 'lateMinuteCount', label: '迟到时长（分钟）', width: 140 },
  { prop: 'earlyCount', label: '早退次数（次）', width: 124 },
  { prop: 'earlyMinuteCount', label: '早退时长（分钟）', width: 140 },
  { prop: 'missingInCount', label: '缺上班卡次数', width: 120 },
  { prop: 'missingOutCount', label: '缺下班次数', width: 120 },
  { prop: 'absenteeismCount', label: '旷工次数（次）', width: 124 },
  { prop: 'vacationCountDayType1', label: '评优奖励假', width: 100 },
  { prop: 'vacationCountDayType2', label: '事假', width: 80 },
  { prop: 'vacationCountDayType3', label: '病假', width: 80 },
  { prop: 'vacationCountDayType4', label: '产假', width: 80 },
  { prop: 'vacationCountDayType5', label: '年假', width: 80 },
  { prop: 'vacationCountDayType6', label: '婚假', width: 80 },
  { prop: 'vacationCountDayType7', label: '冬休假', width: 90 },
  { prop: 'vacationCountDayType8', label: '外派调休假', width: 100 },
  { prop: 'vacationCountDayType9', label: '丧假', width: 80 },
  { prop: 'vacationCountDayType10', label: '加班调休假', width: 100 },
  { prop: 'vacationCountDayType11', label: '居家办公假', width: 100 },
  { prop: 'vacationCountDayType12', label: '月休假', width: 90 },
  { prop: 'vacationCountDayType13', label: '路程假', width: 90 },
  { prop: 'tripDayCount', label: '出差天数', width: 100 },
  { prop: 'outCount', label: '外出次数', width: 100 },
  { prop: 'outHourCount', label: '外出时长（小时）', width: 140 },
  // 旧 :207 列键 allegeCount 非后端字段（真名 replenishCardCount），按后端契约修复
  { prop: 'replenishCardCount', label: '补卡次数', width: 100 }
]

const {
  viewMode,
  loading,
  loadError,
  exporting,
  staffName,
  orgName,
  monthValue,
  summaryList,
  summaryTotal,
  pageSize,
  pageNo,
  detailTotal,
  dayColumns,
  detailRows,
  search,
  reset,
  retryLoad,
  loadByViewMode,
  changeViewMode,
  changeSummaryPage,
  changeDetailPage,
  exportReport
} = useMonthAttendance()

/** 视图切换（旧 :7-12 按钮组；el-radio-group change 入参为宽类型，收敛为视图模式） */
function isAttendanceViewMode(value: unknown): value is AttendanceViewMode {
  return value === 'summary' || value === 'detail'
}

function handleViewModeChange(value: unknown) {
  if (isAttendanceViewMode(value)) {
    changeViewMode(value)
  }
}

/** 概览分页变化 */
function handleSummaryPaginationChange(next: { pageNo: number; pageSize: number }) {
  changeSummaryPage(next.pageNo, next.pageSize)
}

/** 明细分页变化 */
function handleDetailPaginationChange(next: { pageNo: number; pageSize: number }) {
  changeDetailPage(next.pageNo, next.pageSize)
}

onMounted(loadByViewMode)
</script>

<template>
  <div class="crm-attendance-manage-view">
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
      <el-form-item label="选择月：">
        <el-date-picker
          v-model="monthValue"
          type="month"
          placeholder="选择月"
          value-format="YYYY-MM"
          class="query-month"
        />
      </el-form-item>
      <template #extra>
        <el-button :icon="Download" :loading="exporting" @click="exportReport">下载</el-button>
      </template>
    </OaSearchBar>

    <!-- 视图切换：考勤概览 / 打卡明细（旧 :7-12） -->
    <div class="view-mode-switch">
      <el-radio-group :model-value="viewMode" @change="handleViewModeChange">
        <el-radio-button value="summary">考勤概览</el-radio-button>
        <el-radio-button value="detail">打卡明细</el-radio-button>
      </el-radio-group>
    </div>

    <!-- 考勤概览（旧 viewMode==0 b-table） -->
    <OaTable
      v-if="viewMode === 'summary'"
      :list="summaryList"
      :total="summaryTotal"
      :loading="loading"
      :error="loadError"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="staffId"
      @pagination-change="handleSummaryPaginationChange"
      @retry="retryLoad"
    >
      <el-table-column
        v-for="col in SUMMARY_COLUMNS"
        :key="String(col.prop)"
        :prop="String(col.prop)"
        :label="col.label"
        :width="col.width"
        :align="col.align ?? 'right'"
        show-overflow-tooltip
      />
    </OaTable>
    <!-- 打卡明细（旧 viewMode!=0 el-table 动态日列；LI-096 空数组保护） -->
    <AttendanceCalendarTable
      v-else
      :day-columns="dayColumns"
      :rows="detailRows"
      :loading="loading"
      :error="loadError"
      :page-no="pageNo"
      :page-size="pageSize"
      :total="detailTotal"
      @pagination-change="handleDetailPaginationChange"
      @retry="retryLoad"
    />
  </div>
</template>

<style scoped lang="scss">
.view-mode-switch {
  margin-bottom: 16px;
}

.query-input {
  width: 180px;
}

.query-month {
  width: 150px;
}
</style>
