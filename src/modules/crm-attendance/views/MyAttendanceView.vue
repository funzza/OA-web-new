<script setup lang="ts">
/**
 * 我的考勤打卡记录主视图（/vacation/MyAttendance）
 * 对照旧前端：src/views/vacation/MyAttendance.vue:1-282（基准 commit 87d191f7...）
 *
 * 审查退回后按旧实测重写：旧页无「考勤概览/打卡明细」切换按钮、无分页器，汇总表（28 列）
 * 与打卡明细日历矩阵上下同屏展示（旧 :20-48）；初始化与月份切换时同时请求
 * getSummaryInfo（{ type: "0", month, staffId }）与 getDetailInfo（{ type: "1", month, staffId }），
 * 请求体不带 pageNo/pageSize（旧 :165-195）；页面无查询/重置按钮，月份选择即重查（旧 :254-272）。
 *
 * LI-096 修复：明细动态列对空列表做保护（旧 :202 detailPage[0] 空数组 TypeError）；
 * 顺带修复 allegeCount→replenishCardCount（后端真名，旧 :134 列恒空）。
 */
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import OaTable from '@/components/table/OaTable.vue'
import AttendanceCalendarTable from '../components/AttendanceCalendarTable.vue'
import { useMyAttendance } from '../composables/useMyAttendance'
import { useAuthStore } from '@/stores/auth'
import type { AttendanceSummaryItem } from '@/api/crm/attendance'

/** 当前登录用户（staffId 在请求时动态解析，避免用户信息未就绪时省略该键） */
const authStore = useAuthStore()
const { userInfo } = storeToRefs(authStore)

/** 考勤概览列定义（旧 MyAttendance.vue:101-135，与考勤记录管理一致） */
const SUMMARY_COLUMNS: Array<{ prop: keyof AttendanceSummaryItem; label: string; width?: number }> =
  [
    { prop: 'staffName', label: '姓名', width: 100 },
    { prop: 'orgName', label: '部门', width: 150 },
    { prop: 'stationName', label: '岗位', width: 130 },
    { prop: 'allUnjustifiedAbsenceCount', label: '异常合计（次）', width: 110 },
    { prop: 'lateCount', label: '迟到次数（次）', width: 110 },
    { prop: 'lateMinuteCount', label: '迟到时长（分钟）', width: 140 },
    { prop: 'earlyCount', label: '早退次数（次）', width: 110 },
    { prop: 'earlyMinuteCount', label: '早退时长（分钟）', width: 140 },
    { prop: 'missingInCount', label: '缺上班卡次数', width: 120 },
    { prop: 'missingOutCount', label: '缺下班次数', width: 120 },
    { prop: 'absenteeismCount', label: '旷工次数（次）', width: 110 },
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
    { prop: 'replenishCardCount', label: '补卡次数', width: 100 }
  ]

const { loading, monthValue, summaryList, dayColumns, detailRows, loadAll } = useMyAttendance({
  getStaffId: () => userInfo.value?.staffId
})

onMounted(loadAll)
</script>

<template>
  <div class="my-attendance-view">
    <!-- 旧页仅月份选择器（无查询/重置按钮），切换即重查；保留旧提示文案 -->
    <div class="month-bar card">
      <el-date-picker
        v-model="monthValue"
        type="month"
        placeholder="选择月"
        value-format="YYYY-MM"
        class="query-month"
        @change="loadAll"
      />
      <span class="month-tip">试运行，如数据异常请联系人资部或行政部系统管理员</span>
    </div>

    <!-- 考勤汇总表（旧 :20-23；本页无分页） -->
    <OaTable
      :list="summaryList"
      :loading="loading"
      :show-pagination="false"
      row-key="staffId"
      empty-text="暂无数据"
    >
      <el-table-column
        v-for="col in SUMMARY_COLUMNS"
        :key="String(col.prop)"
        :prop="String(col.prop)"
        :label="col.label"
        :width="col.width"
        align="right"
        show-overflow-tooltip
      />
    </OaTable>

    <!-- 打卡明细日历矩阵（旧 :25-48；LI-096 空数组保护，无分页） -->
    <AttendanceCalendarTable
      :day-columns="dayColumns"
      :rows="detailRows"
      :loading="loading"
      :show-pagination="false"
    />
  </div>
</template>

<style scoped lang="scss">
.month-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-bottom: 16px;
  padding: 16px 20px;
}

.query-month {
  width: 150px;
}

.month-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
