<script setup lang="ts">
/**
 * 休假统计视图（T-0036，/stat/holiday）
 * 对照旧前端：src/views/stat/holiday/Index.vue:1-375（组件 name 'flow' 重名不复刻，g2·⑲）
 * - 筛选：申请人/部门名称 input + 时间段四件套（旧 :21-64；paramData :145-154
 *   含固定 statType:1；orgName 为模板动态键，非空才携带 g2·⑤）
 * - 明细/统计图表切换：type 0/1 仅切本地视图不重查（旧 :10-13,338-340）
 * - 数据链：POST /rpt/holiday/page → statTrend → statHoliday 链式（旧 :310-336，
 *   契约 #15-#17）；每次查询 initData 清空（旧 :289-296）
 * - 统计视图：走势柱图双序列（休假次数/休假天数）+「休假类别统计」表
 *   （旧 :108-129,315-333；被注释的两个占比饼图与其死数据填充不复刻，g2·⑥）
 * - 起止时间列：拼接 beginDate - endDate（yyyy-MM-dd，容器宽 168px，旧 :82-84）
 * - 导出：显隐 isDownLoad && type==0，权限码 rpt:holiday:export（旧 :16,207-209）；
 *   Blob 鉴权下载 URL 无 token（LI-118②，旧 :360-370 window.open 不复刻）
 */
import { computed, onMounted, ref } from 'vue'
import { usePermission } from '@/core/permission'
import type { PageResult } from '@/types/api'
import OaChart from '@/components/charts/OaChart.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import {
  exportHolidayApi,
  holidayStatApi,
  holidayStatTrendApi,
  pageHolidayApi,
  type HolidayStatItem,
  type HolidayTrendItem,
  type HolidayTypeStatItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, useStatDateRange } from '../composables/useStatDateRange'
import {
  applyReportDateInvertedCheck,
  buildHolidayExportParam,
  buildHolidayQueryParam,
  buildHolidayTrendOption,
  buildStartToEndText,
  formatStatCellDate,
  normalizeReportPageNo,
  REPORT_PAGE_SIZE,
  useAttendanceDateModDict,
  useReportDatePickers,
  type HolidayFilterInput
} from '../composables/attenAllegeReportShared'

/** 导出权限（旧 isDownLoad = checkCurrActionAuthed('rpt:holiday:export')） */
const isDownLoad = usePermission().hasPermission('rpt:holiday:export')

/** 明细/统计图表切换（旧 type，0 明细 / 1 统计图表；切换不重新发请求） */
const type = ref(0)

/** 页面差异筛选（旧 paramData 仅 applyManName；orgName 为动态键） */
const applyManName = ref('')
const orgName = ref('')

/** 时间段四件套 + el-date-picker 包装 + dateMod 字典（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
const range = useStatDateRange()
const { startTimeModel, endTimeModel } = useReportDatePickers(range)
const { dateTypeList } = useAttendanceDateModDict()
const isByYearMode = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)
const isCustomRangeMode = computed(() => !range.dateMod.value)

/** 明细/图表数据（旧 holidayPage/trendLabels/barDatasets/listHolidayType） */
const loading = ref(false)
const exporting = ref(false)
const pageNo = ref(1)
const detailPage = ref<PageResult<HolidayStatItem> | null>(null)
const trendList = ref<HolidayTrendItem[]>([])
const holidayTypeList = ref<HolidayTypeStatItem[]>([])

const detailList = computed(() =>
  Array.isArray(detailPage.value?.list) ? detailPage.value.list : []
)
const total = computed(() => detailPage.value?.total ?? 0)

/** 走势柱图 option（空数据 undefined → OaChart 空态） */
const trendOption = computed(() => buildHolidayTrendOption(trendList.value))

/** 收集筛选输入 */
function collectInput(): HolidayFilterInput {
  return {
    applyManName: applyManName.value,
    orgName: orgName.value,
    dateMod: range.dateMod.value,
    someYear: range.someYear.value,
    startTime: range.startTime.value,
    endTime: range.endTime.value,
    pageNo: pageNo.value,
    pageSize: REPORT_PAGE_SIZE
  }
}

/** 数据初始化（旧 initData :289-296；被注释饼图的死数据不复刻，g2·⑥） */
function initData() {
  detailPage.value = null
  trendList.value = []
  holidayTypeList.value = []
}

/** 查询链：明细 → 走势 → 类别统计（旧 getPageInfo :310-336 链式 then，共用同一 param） */
async function getPageInfo() {
  initData()
  loading.value = true
  const param = buildHolidayQueryParam(collectInput())
  try {
    const page = await pageHolidayApi(param)
    detailPage.value = page
    pageNo.value = normalizeReportPageNo(page?.pageNum, pageNo.value)
    const trend = await holidayStatTrendApi(param)
    // 空串 data 归一（DEFECT-01：Result.success() 无 data 序列化为 data: ""）
    trendList.value = Array.isArray(trend) ? trend : []
    const stat = await holidayStatApi(param)
    holidayTypeList.value = Array.isArray(stat) ? stat : []
  } catch {
    // 错误提示由 http 统一拦截器弹出；旧 catch 仅关闭全局 loading
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页重查（旧 onSearch :347-351） */
function onSearch() {
  pageNo.value = 1
  void getPageInfo()
}

/** 重置：恢复 paramData 默认并重查（旧 reloadData :342-346；orgName 动态键随重置消失） */
function reloadData() {
  applyManName.value = ''
  orgName.value = ''
  range.reset()
  pageNo.value = 1
  void getPageInfo()
}

/** 翻页/跳页（旧 changeCurrPage/goToCurrPage 由 el-pagination 承接） */
function changeCurrPage(currPage: number) {
  pageNo.value = currPage
  void getPageInfo()
}

/** 导出（旧 onOutput :360-370；LI-118② Blob 鉴权下载） */
async function onOutput() {
  exporting.value = true
  try {
    await exportHolidayApi(buildHolidayExportParam(collectInput()))
  } catch {
    // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  void getPageInfo()
})
</script>

<template>
  <div class="stat-holiday-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧 :10-13 明细列表/统计图表按钮组 -->
        <el-radio-group v-model="type">
          <el-radio-button :value="0">明细列表</el-radio-button>
          <el-radio-button :value="1">统计图表</el-radio-button>
        </el-radio-group>
        <!-- 旧 :16 导出按钮显隐 isDownLoad && type==0 -->
        <el-button
          v-if="isDownLoad && type === 0"
          type="success"
          :loading="exporting"
          @click="onOutput"
        >
          导出
        </el-button>
      </template>
      <el-form-item label="申请人">
        <el-input v-model="applyManName" placeholder="请输入.." clearable @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="部门名称">
        <el-input v-model="orgName" placeholder="请输入.." clearable @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="时间段">
        <el-select v-model="range.dateMod.value" placeholder="请选择" @change="range.dateModChange">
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
      <el-form-item v-if="isByYearMode" label="统计年份">
        <el-select v-model="range.someYear.value" placeholder="请选择">
          <el-option v-for="year in range.someYearList" :key="year" :label="year" :value="year" />
        </el-select>
      </el-form-item>
      <template v-if="isCustomRangeMode">
        <el-form-item label="申请时间">
          <el-date-picker
            v-model="startTimeModel"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="请选择开始时间"
            @change="applyReportDateInvertedCheck('startTime', range.startTime, range.endTime)"
          />
        </el-form-item>
        <el-form-item label="至">
          <el-date-picker
            v-model="endTimeModel"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="请选择结束时间"
            @change="applyReportDateInvertedCheck('endTime', range.startTime, range.endTime)"
          />
        </el-form-item>
      </template>
      <el-form-item>
        <el-button type="primary" @click="onSearch">查询</el-button>
        <el-button type="warning" @click="reloadData">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细列表（旧 type==0 分支） -->
    <el-card v-if="type === 0" shadow="never" class="report-table-card">
      <el-table v-loading="loading" :data="detailList" empty-text="没有数据">
        <el-table-column prop="applyManName" label="申请人" min-width="100" />
        <el-table-column prop="orgName" label="部门" min-width="120" />
        <el-table-column prop="holidayTypeName" label="休假类型" min-width="110" />
        <el-table-column prop="tripReason" label="休假原因" min-width="140" />
        <el-table-column label="起止时间" width="180">
          <template #default="{ row }">
            <span class="holiday-start-to-end">
              {{ buildStartToEndText(row.beginDate, row.endDate, false) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="totalDays" label="休假天数" min-width="100" />
        <el-table-column label="申请日期" min-width="120">
          <template #default="{ row }">{{ formatStatCellDate(row.applyDate) }}</template>
        </el-table-column>
      </el-table>
      <div class="report-pagination">
        <el-pagination
          :current-page="pageNo"
          :total="total"
          :page-size="REPORT_PAGE_SIZE"
          layout="prev, pager, next, jumper"
          @current-change="changeCurrPage"
        />
        <span class="report-pagination-total">
          {{ REPORT_PAGE_SIZE }}条/页 | 共 {{ total }} 条
        </span>
      </div>
    </el-card>

    <!-- 统计图表（旧 type==1 分支：走势图 + 休假类别统计表） -->
    <template v-else>
      <el-card shadow="never" class="report-chart-card">
        <template #header>休假统计走势图</template>
        <OaChart :option="trendOption" :empty="!trendOption" height="320px" />
      </el-card>
      <el-card shadow="never" class="report-table-card">
        <template #header>休假类别统计</template>
        <el-table v-loading="loading" :data="holidayTypeList" empty-text="没有数据">
          <el-table-column prop="holidayTypeName" label="休假类别" min-width="140" />
          <el-table-column prop="times" label="休假次数(次)" min-width="120" />
          <el-table-column prop="totalDays" label="休假天数(天)" min-width="120" />
        </el-table>
      </el-card>
    </template>
  </div>
</template>

<style scoped lang="scss">
.stat-holiday-view {
  display: block;
}

.report-table-card,
.report-chart-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
}

/* 旧 :83 起止时间容器定宽 168px */
.holiday-start-to-end {
  display: inline-block;
  width: 168px;
}

.report-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.report-pagination-total {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
