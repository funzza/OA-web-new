<script setup lang="ts">
/**
 * 保证金返还统计（/stat/depositback，T-0036 投标资金组）
 * 对照旧 src/views/stat/depositBack/Index.vue:1-435（只读）；契约见 docs/checklists/stat.md §4.5
 * - 与保证金支付统计完全同构（paramData 一致，statType:1 固定值照抄公章模板注释）
 * - 图表经 OaChart 令牌色盘（LI-118④）：走势 2 维（申请次数/返还金额，labels 取
 *   xAxis || '未知'）+ 保证金类型占比 2 维（times/backAmount）
 * - 导出 exportDepositBackApi（LI-118② Blob 鉴权下载；旧 Date.toString() URL 形态
 *   不承接，g3·depositBack-2，日期对齐明细 yyyy-MM-dd 形态）
 * - 项目名称列点击打开关联流程弹窗；orgLabels/orgData 死数据不承接（g3·depositBack-2 注）
 */
import { computed } from 'vue'
import OaChart from '@/components/charts/OaChart.vue'
import { buildBarOption } from '@/components/charts/chartPresets'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import { RelaProcDialog } from '@/flow'
import { usePermission } from '@/core/permission'
import { formatStatDate, DATE_MOD_BY_YEAR } from '../composables/useStatDateRange'
import { buildStatPieOption } from '../composables/statChartAssembly'
import { useDepositPayBackStatView } from '../composables/useDepositPayBackStatView'

const { hasPermission } = usePermission()

const {
  range,
  state,
  type,
  loading,
  trendLoading,
  pieLoading,
  exporting,
  list,
  total,
  trendType,
  pieType,
  trendInput,
  pieInput,
  trendSwitches,
  pieSwitches,
  dateTypeList,
  relaProc,
  hasTrendData,
  hasPieData,
  loadTrend,
  loadPie,
  search,
  reset,
  changePage,
  exportData,
  openRelaProc
} = useDepositPayBackStatView('back')

const { dateMod, someYear, startTime, endTime, someYearList, dateModChange, checkInverted } = range

const isByYear = computed(() => Number(dateMod.value) === DATE_MOD_BY_YEAR)

/** 导出按钮显隐（旧 :16 v-if='isDownLoad && type==0'，权限码 rpt:depositBack:export） */
const showExport = computed(() => hasPermission('rpt:depositBack:export') && type.value === 0)

const trendOption = computed(() => buildBarOption(trendInput.value))
const pieOption = computed(() => buildStatPieOption(pieInput.value))

function formatRowDate(value: unknown): string {
  return formatStatDate(value as string | Date | null | undefined) ?? ''
}

/** 走势维度切换（旧 getBarDate(type)） */
function onTrendChange(value: string | number | boolean | undefined) {
  void loadTrend(Number(value))
}

/** 占比维度切换（旧 getPieData(type)） */
function onPieChange(value: string | number | boolean | undefined) {
  void loadPie(Number(value))
}
</script>

<template>
  <div class="stat-deposit-back-view">
    <div class="stat-view-tabs">
      <el-radio-group v-model="type">
        <el-radio-button :value="0">明细列表</el-radio-button>
        <el-radio-button :value="1">统计图表</el-radio-button>
      </el-radio-group>
    </div>

    <StatFilterCard>
      <template #actions>
        <el-button v-if="showExport" :loading="exporting" @click="exportData">导出</el-button>
      </template>
      <el-form-item label="项目名称：">
        <el-input
          v-model="state.projectName"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="项目编号：">
        <el-input
          v-model="state.projectCode"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="申请人：">
        <el-input
          v-model="state.applyManName"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="时间段：">
        <el-select v-model="dateMod" class="query-select" @change="dateModChange">
          <el-option label="请选择" value="" />
          <el-option label="按年份查询" :value="DATE_MOD_BY_YEAR" />
          <el-option
            v-for="item in dateTypeList"
            :key="item.valueId ?? item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="isByYear" label="统计年份：">
        <el-select v-model="someYear" class="query-select">
          <el-option v-for="year in someYearList" :key="year" :label="year" :value="year" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="!dateMod" label="申请时间：">
        <el-date-picker
          v-model="startTime"
          type="date"
          clearable
          placeholder="请选择开始时间"
          class="query-date"
          @change="checkInverted('startTime')"
        />
      </el-form-item>
      <el-form-item v-if="!dateMod" label="至：">
        <el-date-picker
          v-model="endTime"
          type="date"
          clearable
          placeholder="请选择结束时间"
          class="query-date"
          @change="checkInverted('endTime')"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细列表（旧 fields :167-176） -->
    <OaTable
      v-if="type === 0"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="state.pageNo"
      :page-size="state.pageSize"
      row-key="projectCode"
      @pagination-change="changePage"
    >
      <el-table-column prop="applyManName" label="申请人" min-width="90" show-overflow-tooltip />
      <el-table-column prop="projectCode" label="项目编号" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="table-link" @click="openRelaProc(row)">{{ row.bidName }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="depositTypeName"
        label="保证金类型"
        min-width="110"
        show-overflow-tooltip
      />
      <el-table-column
        prop="backAmount"
        label="返还金额（万元）"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column label="返还日期" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatRowDate(row.backDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="projectCateName"
        label="工程类型"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column label="申请时间" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatRowDate(row.applyDate) }}</span>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 统计图表 -->
    <template v-else>
      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="chart-card-head">
            <span>保证金返还统计走势图</span>
            <el-radio-group :model-value="trendType" size="small" @change="onTrendChange">
              <el-radio-button v-for="item in trendSwitches" :key="item.type" :value="item.type">
                {{ item.label }}
              </el-radio-button>
            </el-radio-group>
          </div>
        </template>
        <OaChart
          :option="trendOption"
          :loading="trendLoading"
          :empty="!hasTrendData"
          height="320px"
        />
      </el-card>
      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="chart-card-head">
            <span>保证金类型占比图</span>
            <el-radio-group :model-value="pieType" size="small" @change="onPieChange">
              <el-radio-button v-for="item in pieSwitches" :key="item.type" :value="item.type">
                {{ item.label }}
              </el-radio-button>
            </el-radio-group>
          </div>
        </template>
        <OaChart :option="pieOption" :loading="pieLoading" :empty="!hasPieData" height="320px" />
      </el-card>
    </template>

    <!-- 关联流程弹窗（旧 rela-proc :143） -->
    <RelaProcDialog v-model="relaProc.visible" :bid-id="relaProc.bidId" :title="relaProc.title" />
  </div>
</template>

<style scoped lang="scss">
.stat-view-tabs {
  margin-bottom: 12px;
}

.query-input {
  width: 180px;
}

.query-select {
  width: 160px;
}

.query-date {
  width: 160px;
}

.chart-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
}

.chart-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-weight: 600;
  color: var(--text);
}

.table-link {
  color: var(--blue);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}
</style>
