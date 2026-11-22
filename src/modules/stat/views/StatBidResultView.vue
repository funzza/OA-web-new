<script setup lang="ts">
/**
 * 中标项目统计（/stat/bidresult，T-0036 投标资金组）
 * 对照旧 src/views/stat/bidResult/Index.vue:1-503（只读）；契约见 docs/checklists/stat.md §4.3
 * - 明细/图表页签；明细 POST /rpt/bidResult/page（响应 res.data.pageInfo + sumBidPrice 合计）
 * - 图表：走势柱图（labels 取 xAxis || '未知'）+ 开标人员统计表 + 开标人员占比饼图
 *   （统计表与饼图同一 statBidResult 响应，一鱼两吃），均经 OaChart 令牌色盘（LI-118④）
 * - 中标金额预设联动（bidMoneyList + 自定义区间；「自定义」不改动区间，g3·bidResult-4）
 * - 导出 exportBidResultApi（LI-118② Blob 鉴权下载；旧 Date.toString() URL 形态不承接，
 *   g3·bidResult-2，日期对齐明细 yyyy-MM-dd 形态）
 * - 项目名称列点击打开关联流程弹窗；listBusiDepartStaff 死映射不承接（g3·bidResult-1）
 */
import { computed } from 'vue'
import OaChart from '@/components/charts/OaChart.vue'
import { buildBarOption } from '@/components/charts/chartPresets'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import StatSummaryBar from '../components/StatSummaryBar.vue'
import { RelaProcDialog } from '@/flow'
import { usePermission } from '@/core/permission'
import { formatStatDate, DATE_MOD_BY_YEAR } from '../composables/useStatDateRange'
import { buildStatPieOption } from '../composables/statChartAssembly'
import { BID_RESULT_TREND_SWITCHES } from '../composables/bidStatReportPure'
import { useBidResultStatView } from '../composables/useBidResultStatView'

const { hasPermission } = usePermission()

const {
  range,
  state,
  type,
  loading,
  trendLoading,
  statLoading,
  exporting,
  list,
  total,
  sumBidPrice,
  trendType,
  trendInput,
  pieInput,
  listOpenBid,
  dateTypeList,
  bidMoney,
  bidMoneyList,
  relaProc,
  hasTrendData,
  hasPieData,
  loadTrend,
  changeBidMoney,
  search,
  reset,
  changePage,
  exportData,
  openRelaProc
} = useBidResultStatView()

const { dateMod, someYear, startTime, endTime, someYearList, dateModChange, checkInverted } = range

const isByYear = computed(() => Number(dateMod.value) === DATE_MOD_BY_YEAR)

/** 导出按钮显隐（旧 :16 v-if='isDownLoad && type==0'，权限码 rpt:bidResult:export） */
const showExport = computed(() => hasPermission('rpt:bidResult:export') && type.value === 0)

/** 是否自定义金额区间（旧 v-if='!bidMoney' 显示 min/max 输入） */
const isCustomMoney = computed(() => bidMoney.value === '')

const trendOption = computed(() => buildBarOption(trendInput.value))
const pieOption = computed(() => buildStatPieOption(pieInput.value))

/** 汇总条（旧工具栏「中标金额合计：N 万元」，红色强调） */
const summaryItems = computed(() => [
  { label: '中标金额合计', value: sumBidPrice.value, unit: '万元', emphasis: true }
])

function formatRowDate(value: unknown): string {
  return formatStatDate(value as string | Date | null | undefined) ?? ''
}

/** 走势维度切换（旧 getBarDate(type)） */
function onTrendChange(value: string | number | boolean | undefined) {
  void loadTrend(Number(value))
}

/** 中标金额预设切换（旧 bidMoneyChange(e)） */
function onBidMoneyChange(value: string | number | boolean | undefined) {
  changeBidMoney(value as number | '')
}
</script>

<template>
  <div class="stat-bid-result-view">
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
          v-model="state.bidName"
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
      <el-form-item label="本公司中标：">
        <el-select v-model="state.isBided" class="query-select">
          <el-option label="请选择" value="" />
          <el-option label="是" value="1" />
          <el-option label="否" value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="省内外：">
        <el-select v-model="state.isProvince" class="query-select">
          <el-option label="请选择" value="" />
          <el-option label="省内" value="1" />
          <el-option label="省外" value="0" />
        </el-select>
      </el-form-item>
      <el-form-item label="开标人员：">
        <el-input
          v-model="state.bidOpenManName"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="中标单位：">
        <el-input
          v-model="state.bidedOrg"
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
      <el-form-item label="中标金额：">
        <el-select :model-value="bidMoney" class="query-select" @change="onBidMoneyChange">
          <el-option
            v-for="item in bidMoneyList"
            :key="item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="isCustomMoney" label="金额区间：">
        <el-input
          v-model="state.minPrice"
          type="number"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
          @wheel.prevent
        />
      </el-form-item>
      <el-form-item v-if="isCustomMoney" label="至：">
        <el-input
          v-model="state.maxPrice"
          type="number"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
          @wheel.prevent
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细列表（旧 fields :223-234） -->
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
      <template #toolbar-right>
        <StatSummaryBar :items="summaryItems" />
      </template>
      <el-table-column prop="projectCode" label="项目编号" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="table-link" @click="openRelaProc(row)">{{ row.bidName }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="bidedOrg" label="中标单位" min-width="150" show-overflow-tooltip />
      <el-table-column
        prop="bidPrice"
        label="中标价格（万元）"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column
        prop="bidOpenManName"
        label="开标人员"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column label="开标时间" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatRowDate(row.finalOpenDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="provinceName" label="省" min-width="90" show-overflow-tooltip />
      <el-table-column prop="cityName" label="市" min-width="90" show-overflow-tooltip />
      <el-table-column label="创建日期" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatRowDate(row.createTime) }}</span>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 统计图表 -->
    <template v-else>
      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="chart-card-head">
            <span>中标项目统计走势图</span>
            <el-radio-group :model-value="trendType" size="small" @change="onTrendChange">
              <el-radio-button
                v-for="item in BID_RESULT_TREND_SWITCHES"
                :key="item.type"
                :value="item.type"
              >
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
      <el-row :gutter="16">
        <el-col :span="12">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <span>开标人员统计</span>
            </template>
            <el-table v-loading="statLoading" :data="listOpenBid" border empty-text="没有数据">
              <el-table-column prop="bidOpenManName" label="开标人员" min-width="100" />
              <el-table-column prop="num" label="开标次数(次)" min-width="100" />
              <el-table-column prop="bidPrice" label="合计中标价格(万元)" min-width="140" />
            </el-table>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card shadow="never" class="chart-card">
            <template #header>
              <span>开标人员占比图(次)</span>
            </template>
            <OaChart
              :option="pieOption"
              :loading="statLoading"
              :empty="!hasPieData"
              height="320px"
            />
          </el-card>
        </el-col>
      </el-row>
    </template>

    <!-- 关联流程弹窗（旧 rela-proc :194） -->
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
