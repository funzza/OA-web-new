<script setup lang="ts">
/**
 * 我的休假记录主视图（/vacation/LeaveRecord）
 * 对照旧前端：src/views/vacation/LeaveRecord.vue:1-353（基准 commit 87d191f7...）
 *
 * LI-096 修复：
 * - 未注册组件 vue-datepicker-local（旧 :56/:61）统一改为 el-date-picker；
 * - 查询参数对齐：旧模板绑 param.keyword/param.dateMod（:9/:41）而 paramData 正名为
 *   keyWord/dateMode（:150-160），请求时双套键并存；新实现统一采用 paramData 正名单套键；
 * - 假期类型下拉按字典 holidayType 全量 1-13 对齐（旧 :15-26 硬编码 1-9 缺 10-13，
 *   且第 8 项标签"调休"与字典"外派调休"不一致，按字典口径修正）。
 */
import { onMounted } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { useLeaveRecordQuery } from '../composables/useLeaveRecordQuery'
import type { LeaveRecordCountInfo } from '../types'

const {
  param,
  loading,
  list,
  total,
  countInfo,
  dateTypeList,
  holidayTypeList,
  someYearList,
  showSomeYear,
  showDateRange,
  init,
  search,
  reset,
  changePage,
  onDateModChange,
  showFlow
} = useLeaveRecordQuery()

onMounted(init)

/**
 * 统计卡 9 类假期标签与键名（旧 LeaveRecord.vue:81-105 硬编码顺序）
 * 键名为旧前端自有键（后端 HolidayCountDto 不下发 holidayType*，恒空展示，按 D17 登记不擅改），
 * 标签沿用旧文案（第 8 项旧为「调休假」）
 */
const LEAVE_TYPE_STATS: Array<{ key: keyof LeaveRecordCountInfo; label: string }> = [
  { key: 'holidayType1', label: '评优奖励假' },
  { key: 'holidayType2', label: '事假' },
  { key: 'holidayType3', label: '病假' },
  { key: 'holidayType4', label: '产假' },
  { key: 'holidayType5', label: '年假' },
  { key: 'holidayType6', label: '婚假' },
  { key: 'holidayType7', label: '冬休假' },
  { key: 'holidayType8', label: '调休假' },
  { key: 'holidayType9', label: '丧假' }
]
</script>

<template>
  <div class="leave-record-view">
    <OaSearchBar :search-loading="loading" @search="search" @reset="reset">
      <el-form-item label="关键字：">
        <el-input
          v-model="param.keyWord"
          placeholder="请输入休假事宜关键字"
          clearable
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="类型：">
        <el-select v-model="param.holType" placeholder="请选择" clearable class="query-select">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in holidayTypeList"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="时间段：">
        <el-select
          v-model="param.dateMod"
          placeholder="请选择"
          clearable
          class="query-select"
          @change="onDateModChange"
        >
          <el-option label="请选择" value="" />
          <el-option label="按年份查询" :value="365" />
          <el-option
            v-for="item in dateTypeList"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="showSomeYear()" label="年份：">
        <el-select v-model="param.someYear" placeholder="请选择" class="query-year">
          <el-option v-for="year in someYearList" :key="year" :label="String(year)" :value="year" />
        </el-select>
      </el-form-item>
      <template v-if="showDateRange()">
        <el-form-item label="申请时间：">
          <el-date-picker
            v-model="param.startTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择开始时间"
            class="query-date"
          />
        </el-form-item>
        <el-form-item label="至：">
          <el-date-picker
            v-model="param.endTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择结束时间"
            class="query-date"
          />
        </el-form-item>
      </template>
    </OaSearchBar>

    <!-- 统计卡（旧 :70-107：休假次数/天数 + holidayType1..9） -->
    <div class="stat-card card">
      <div class="stat-row">
        <span class="stat-title">休假次数:{{ countInfo.count }}次</span>
        <span class="stat-title">休假天数:{{ countInfo.days }}天</span>
      </div>
      <el-divider />
      <div class="stat-row stat-wrap">
        <span v-for="item in LEAVE_TYPE_STATS" :key="item.key" class="stat-item">
          {{ item.label }}:{{ countInfo[item.key] }}天
        </span>
      </div>
    </div>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="wfInstId"
      @pagination-change="(p) => changePage(p.pageNo)"
    >
      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="type" label="休假类型" min-width="110" show-overflow-tooltip />
      <el-table-column prop="days" label="休假天数" min-width="100" align="right" />
      <el-table-column prop="dateStart" label="休假开始时间" min-width="160" />
      <el-table-column prop="dateEnd" label="休假结束时间" min-width="160" />
      <el-table-column prop="applyTime" label="申请时间" min-width="160" />
      <el-table-column prop="remark" label="事由" min-width="160" show-overflow-tooltip />
      <el-table-column label="相关流程" width="90" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="success" @click="showFlow(row.wfInstId)">查看</el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.stat-card {
  margin-bottom: 16px;
  padding: 16px 20px;
}

.stat-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
}

.stat-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.stat-item {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.query-input {
  width: 200px;
}

.query-select {
  width: 160px;
}

.query-year {
  width: 120px;
}

.query-date {
  width: 150px;
}
</style>
