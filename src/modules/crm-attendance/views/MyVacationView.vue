<script setup lang="ts">
/**
 * 我的假期主视图（/vacation/MyVacation）
 * 对照旧前端：src/views/vacation/MyVacation.vue:1-554（基准 commit 87d191f7...）
 *
 * 页面结构：个人假期统计卡（休假次数/已休天数/13 类已休假期）+ 可休假期余额卡（5 类）
 * + 3 个 Tab（休假记录 / 销假记录 / 我的假期）。
 *
 * LI-096 修复：
 * - 先 await 假期类型字典加载完成再渲染销假记录 typeName（旧 :381-385 未 await 字典即
 *   并发初始化，首次进销假页签 typeName 竞态为 undefined）；
 * - 销假记录"相关销假流程"列修复 <templage slot="wfInstId"> 拼错（旧 :150），
 *   "查看"按钮正常渲染；
 * - 组件 name 旧误写为 "LeaveRecord"（旧 :197），新实现不再复现。
 */
import { onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { useMyVacation } from '../composables/useMyVacation'
import type { HolidayCountInfo } from '@/api/crm/attendance'
import type { MyVacationTabKey } from '../types'

const {
  activeTab,
  loading,
  countInfo,
  annualVacationResidue,
  awardVacationResidue,
  workVacationResidue,
  expatriateVacationResidue,
  monthlyVacationResidue,
  leaveTab,
  vacationTab,
  resumptionTab,
  init,
  switchTab,
  changePage,
  showFlow
} = useMyVacation()

/** 已休假期 13 类标签（旧 :23-60；type10/type9 顺序与旧模板一致） */
const USED_HOLIDAY_LABELS: Array<{ key: keyof HolidayCountInfo; label: string }> = [
  { key: 'usedHolidayType1', label: '评优奖励' },
  { key: 'usedHolidayType2', label: '事假' },
  { key: 'usedHolidayType3', label: '病假' },
  { key: 'usedHolidayType4', label: '产假' },
  { key: 'usedHolidayType5', label: '年假' },
  { key: 'usedHolidayType6', label: '婚假' },
  { key: 'usedHolidayType7', label: '冬休假' },
  { key: 'usedHolidayType8', label: '外派调休' },
  { key: 'usedHolidayType10', label: '加班调休' },
  { key: 'usedHolidayType9', label: '丧假' },
  { key: 'usedHolidayType11', label: '居家办公' },
  { key: 'usedHolidayType12', label: '自营月休' },
  { key: 'usedHolidayType13', label: '路程假' }
]

/** 可休假期 5 类余额（旧 :67-81） */
const RESIDUE_CARDS: Array<{
  key: 'annual' | 'award' | 'work' | 'expatriate' | 'monthly'
  label: string
}> = [
  { key: 'award', label: '评优奖励' },
  { key: 'work', label: '加班调休' },
  { key: 'annual', label: '年假' },
  { key: 'expatriate', label: '外派调休' },
  { key: 'monthly', label: '自营月休' }
]

const RESIDUE_MAP = {
  annual: annualVacationResidue,
  award: awardVacationResidue,
  work: workVacationResidue,
  expatriate: expatriateVacationResidue,
  monthly: monthlyVacationResidue
} as const

/** Tab 切换（旧 :85-89 按钮组：休假记录 / 销假记录 / 我的假期） */
function isMyVacationTabKey(value: unknown): value is MyVacationTabKey {
  return value === 'leave' || value === 'vacation' || value === 'resumption'
}

function handleTabChange(value: unknown) {
  if (isMyVacationTabKey(value)) {
    switchTab(value)
  }
}

onMounted(init)
</script>

<template>
  <div class="my-vacation-view">
    <el-alert type="info" :closable="false" show-icon>
      只显示本年度休假记录，其他记录请查看已申请考勤流程
    </el-alert>

    <!-- 统计卡（旧 :6-82） -->
    <div class="stat-card card">
      <div class="stat-row">
        <span class="stat-title">休假次数:{{ countInfo.count }}次</span>
        <span class="stat-title">已休假期:{{ countInfo.days }}天</span>
      </div>
      <el-divider />
      <div class="stat-row stat-wrap">
        <span class="stat-group-title">已休假期:</span>
        <span v-for="item in USED_HOLIDAY_LABELS" :key="item.key" class="stat-item">
          {{ item.label }}:{{ countInfo[item.key] }}天
        </span>
      </div>
      <div class="stat-row stat-wrap">
        <span class="stat-group-title">可休假期:</span>
        <span v-for="item in RESIDUE_CARDS" :key="item.key" class="stat-item">
          {{ item.label }}:{{ RESIDUE_MAP[item.key] }}天
        </span>
      </div>
    </div>

    <!-- 3 个 Tab（旧 :85-89） -->
    <div class="vacation-tabs">
      <el-radio-group :model-value="activeTab" @change="handleTabChange">
        <el-radio-button value="leave">休假记录</el-radio-button>
        <el-radio-button value="resumption">销假记录</el-radio-button>
        <el-radio-button value="vacation">我的假期</el-radio-button>
      </el-radio-group>
    </div>

    <!-- 休假记录（旧 flag===1） -->
    <OaTable
      v-if="activeTab === 'leave'"
      :list="leaveTab.list"
      :total="leaveTab.total"
      :loading="loading"
      :page-no="leaveTab.pageNo"
      :page-size="leaveTab.pageSize"
      row-key="wfInstId"
      @pagination-change="changePage"
    >
      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="type" label="休假类型" min-width="110" show-overflow-tooltip />
      <el-table-column prop="days" label="休假天数" min-width="100" align="center" />
      <el-table-column prop="dateStart" label="休假开始时间" min-width="160" />
      <el-table-column prop="dateEnd" label="休假结束时间" min-width="160" />
      <el-table-column prop="applyTime" label="申请时间" min-width="160" />
      <el-table-column prop="remark" label="事由" min-width="160" show-overflow-tooltip />
      <el-table-column label="相关流程" width="90" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="showFlow(row.wfInstId)">查看</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 销假记录（旧 flag===3；LI-096 修复拼错槽位后"查看"按钮正常渲染） -->
    <OaTable
      v-else-if="activeTab === 'resumption'"
      :list="resumptionTab.list"
      :total="resumptionTab.total"
      :loading="loading"
      :page-no="resumptionTab.pageNo"
      :page-size="resumptionTab.pageSize"
      row-key="wfInstId"
      @pagination-change="changePage"
    >
      <el-table-column prop="index" label="序号" width="70" align="center" />
      <!-- typeName 由 holidayType 字典映射（字典就绪后才加载本 Tab） -->
      <el-table-column prop="typeName" label="假期类别" min-width="110" show-overflow-tooltip />
      <el-table-column prop="totalDays" label="销假天数" min-width="100" align="center" />
      <el-table-column prop="dateStart" label="销假开始时间" min-width="160" />
      <el-table-column prop="dateEnd" label="销假结束时间" min-width="160" />
      <el-table-column prop="applyDate" label="申请时间" min-width="160" />
      <el-table-column prop="reason" label="事由" min-width="160" show-overflow-tooltip />
      <el-table-column label="相关销假流程" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="showFlow(row.wfInstId)">查看</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 我的假期（旧 flag===2） -->
    <OaTable
      v-else
      :list="vacationTab.list"
      :total="vacationTab.total"
      :loading="loading"
      :page-no="vacationTab.pageNo"
      :page-size="vacationTab.pageSize"
      row-key="seqId"
      @pagination-change="changePage"
    >
      <el-table-column prop="index" label="序号" width="70" align="center" />
      <el-table-column prop="staffName" label="姓名" min-width="100" show-overflow-tooltip />
      <el-table-column prop="orgName" label="所属部门" min-width="150" show-overflow-tooltip />
      <el-table-column prop="holidayType" label="休假类型" min-width="110" show-overflow-tooltip />
      <el-table-column prop="holDay" label="休假天数(天)" min-width="110" align="right" />
      <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
      <el-table-column prop="editDate" label="录入时间" min-width="160" />
      <el-table-column prop="cutOffDate" label="截止时间" min-width="160" />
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

.stat-group-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.stat-item {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.vacation-tabs {
  margin-bottom: 16px;
}
</style>
