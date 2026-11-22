<script setup lang="ts">
/**
 * 投标项目统计（/stat/bid，T-0036 投标资金组）
 * 对照旧 src/views/stat/bid/Index.vue:1-517（只读）；契约见 docs/checklists/stat.md §4.2
 * - 明细列表/统计图表页签（type 0/1）；明细 POST /busi/bid/page 走 bid 业务端点
 * - 图表经 OaChart + buildBarOption/buildPieOption（LI-118④ 令牌色盘替代旧随机色）
 * - 导出 exportBidStatApi（LI-118② Blob 鉴权下载，URL 无 token；旧导出污染 param 的
 *   行为不承接，g3·bid-3）；按钮显隐与权限码逐字对齐旧页（rpt:bid:export && type==0）
 * - 项目名称列点击打开关联流程弹窗 RelaProcDialog（GET /busi/bid/listBidProc）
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
import { BID_STAT_TYPE_SWITCHES, BID_TREND_SWITCHES } from '../composables/bidStatReportPure'
import { useBidStatView } from '../composables/useBidStatView'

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
  trendInput,
  pieInput,
  dateTypeList,
  projectCateList,
  tenderMethodList,
  provinces,
  cities,
  relaProc,
  hasTrendData,
  hasPieData,
  loadTrend,
  changeStatType,
  loadCities,
  search,
  reset,
  changePage,
  exportData,
  openRelaProc
} = useBidStatView()

// 时间段四件套解构（模板直接 v-model）
const { dateMod, someYear, startTime, endTime, someYearList, dateModChange, checkInverted } = range

/** 按年份查询模式（旧 v-if='param.dateMod == 365' 宽松等价） */
const isByYear = computed(() => Number(dateMod.value) === DATE_MOD_BY_YEAR)

/** 导出按钮显隐（旧 :16 v-if='isDownLoad && type==0'） */
const showExport = computed(() => hasPermission('rpt:bid:export') && type.value === 0)

/** 图表 option 组装（数据形状由 statChartAssembly 纯函数保证） */
const trendOption = computed(() => buildBarOption(trendInput.value))
const pieOption = computed(() => buildStatPieOption(pieInput.value))

/** 登记时间列格式化（旧 createTime | dateFormat('yyyy-MM-dd')） */
function formatRowDate(value: unknown): string {
  return formatStatDate(value as string | Date | null | undefined) ?? ''
}

/** 走势维度切换（旧 getBarDate(type)） */
function onTrendChange(value: string | number | boolean | undefined) {
  void loadTrend(Number(value))
}

/** 占比维度切换（旧 handleStatType(type)） */
function onStatTypeChange(value: string | number | boolean | undefined) {
  changeStatType(Number(value))
}
</script>

<template>
  <div class="stat-bid-view">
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
      <el-form-item label="项目类别：">
        <el-select v-model="state.projectCate" class="query-select" @keyup.enter="search">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in projectCateList"
            :key="item.valueId ?? item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="招标方式：">
        <el-select v-model="state.tenderMethod" class="query-select" @keyup.enter="search">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in tenderMethodList"
            :key="item.valueId ?? item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="省：">
        <el-select v-model="state.province" class="query-select" @change="loadCities">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in provinces"
            :key="item.areaId"
            :label="item.areaName"
            :value="item.areaId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="市：">
        <el-select v-model="state.city" class="query-select">
          <el-option label="请选择" value="" />
          <el-option
            v-for="item in cities"
            :key="item.areaId"
            :label="item.areaName"
            :value="item.areaId"
          />
        </el-select>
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

    <!-- 明细列表（旧 fields :202-213） -->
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
      <el-table-column prop="registrantName" label="登记人" min-width="90" show-overflow-tooltip />
      <el-table-column
        prop="projectCateName"
        label="项目类别"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column prop="projectCode" label="项目编号" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="table-link" @click="openRelaProc(row)">{{ row.projectName }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="projectCost"
        label="工程造价（万元）"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column prop="tenderee" label="招标人" min-width="130" show-overflow-tooltip />
      <el-table-column prop="provinceName" label="省份" min-width="90" show-overflow-tooltip />
      <el-table-column prop="cityName" label="所在地" min-width="100" show-overflow-tooltip />
      <el-table-column label="登记时间" min-width="110" show-overflow-tooltip>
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
            <span>投标项目统计走势图</span>
            <el-radio-group :model-value="trendType" size="small" @change="onTrendChange">
              <el-radio-button
                v-for="item in BID_TREND_SWITCHES"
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
      <el-card shadow="never" class="chart-card">
        <template #header>
          <div class="chart-card-head">
            <span>投标项目类别占比图(个)</span>
            <el-radio-group :model-value="state.statType" size="small" @change="onStatTypeChange">
              <el-radio-button
                v-for="item in BID_STAT_TYPE_SWITCHES"
                :key="item.type"
                :value="item.type"
              >
                {{ item.label }}
              </el-radio-button>
            </el-radio-group>
          </div>
        </template>
        <OaChart :option="pieOption" :loading="pieLoading" :empty="!hasPieData" height="320px" />
      </el-card>
    </template>

    <!-- 关联流程弹窗（旧 rela-proc :176） -->
    <RelaProcDialog v-model="relaProc.visible" :bid-id="relaProc.bidId" :title="relaProc.title" />
  </div>
</template>

<style scoped lang="scss">
.stat-view-tabs {
  margin-bottom: 12px;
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
