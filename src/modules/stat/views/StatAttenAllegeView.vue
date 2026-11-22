<script setup lang="ts">
/**
 * 考勤异常统计视图（T-0036，/stat/attenallege）
 * 对照旧前端：src/views/stat/attenAllege/Index.vue:1-360（组件 name 'flow' 重名不复刻，g2·⑲）
 * - 筛选：申请人/原因/部门名称 input + 时间段四件套（旧 :22-64；paramData :140-150）
 * - 明细/统计图表切换：type 0/1 仅切本地视图不重查（旧 :10-13,323-325）
 * - 数据链：POST /rpt/attenAllege/page → statTrend → statTimes 链式（旧 :299-320，
 *   契约 #12-#14）；每次查询 initData 清空（旧 :277-285）
 * - 走势柱图「考勤异常走势图(次)」单序列 + 部门占比饼图「部门考勤异常占比图(次)」
 *   （旧 :113-123，LI-118④ 改 OaChart 预设）
 * - 导出：显隐 isDownLoad && type==0，权限码 rpt:attenAllege:export（旧 :16,201-203）；
 *   Blob 鉴权下载 URL 无 token（LI-118②，旧 :346-355 window.open 拼明文 token 不复刻）
 */
import { computed, onMounted, ref } from 'vue'
import { usePermission } from '@/core/permission'
import type { PageResult } from '@/types/api'
import OaChart from '@/components/charts/OaChart.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import {
  attenAllegeStatTimesApi,
  attenAllegeStatTrendApi,
  exportAttenAllegeApi,
  pageAttenAllegeApi,
  type AttenAllegeStatItem,
  type AttenAllegeTimesItem,
  type AttenAllegeTrendItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, useStatDateRange } from '../composables/useStatDateRange'
import {
  applyReportDateInvertedCheck,
  buildAttenAllegeExportParam,
  buildAttenAllegeOrgPieOption,
  buildAttenAllegeQueryParam,
  buildAttenAllegeTrendOption,
  formatStatCellDate,
  normalizeReportPageNo,
  REPORT_PAGE_SIZE,
  useAttendanceDateModDict,
  useReportDatePickers,
  type AttenAllegeFilterInput
} from '../composables/attenAllegeReportShared'

/** 导出权限（旧 isDownLoad = checkCurrActionAuthed('rpt:attenAllege:export')） */
const isDownLoad = usePermission().hasPermission('rpt:attenAllege:export')

/** 明细/统计图表切换（旧 type，0 明细 / 1 统计图表；切换不重新发请求） */
const type = ref(0)

/** 页面差异筛选（旧 paramData：applyManName/orgName/reason 三 input） */
const applyManName = ref('')
const reason = ref('')
const orgName = ref('')

/** 时间段四件套 + el-date-picker 包装 + dateMod 字典（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
const range = useStatDateRange()
const { startTimeModel, endTimeModel } = useReportDatePickers(range)
const { dateTypeList } = useAttendanceDateModDict()
const isByYearMode = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)
const isCustomRangeMode = computed(() => !range.dateMod.value)

/** 明细/图表数据（旧 sealUsePage/trendLabels/barDatasets/orgLabels/orgData） */
const loading = ref(false)
const exporting = ref(false)
const pageNo = ref(1)
const detailPage = ref<PageResult<AttenAllegeStatItem> | null>(null)
const trendList = ref<AttenAllegeTrendItem[]>([])
const orgList = ref<AttenAllegeTimesItem[]>([])

const detailList = computed(() =>
  Array.isArray(detailPage.value?.list) ? detailPage.value.list : []
)
const total = computed(() => detailPage.value?.total ?? 0)

/** 走势/占比图 option（空数据 undefined → OaChart 空态，等价旧 v-if 长度判断） */
const trendOption = computed(() => buildAttenAllegeTrendOption(trendList.value))
const orgPieOption = computed(() => buildAttenAllegeOrgPieOption(orgList.value))

/** 收集筛选输入（纯函数入参形态，见 attenAllegeReportShared） */
function collectInput(): AttenAllegeFilterInput {
  return {
    applyManName: applyManName.value,
    orgName: orgName.value,
    reason: reason.value,
    dateMod: range.dateMod.value,
    someYear: range.someYear.value,
    startTime: range.startTime.value,
    endTime: range.endTime.value,
    pageNo: pageNo.value,
    pageSize: REPORT_PAGE_SIZE
  }
}

/** 数据初始化（旧 initData：清空分页与全部图表数据） */
function initData() {
  detailPage.value = null
  trendList.value = []
  orgList.value = []
}

/** 查询链：明细 → 走势 → 部门占比（旧 getPageInfo :299-320 链式 then，共用同一 param） */
async function getPageInfo() {
  initData()
  loading.value = true
  const param = buildAttenAllegeQueryParam(collectInput())
  try {
    const page = await pageAttenAllegeApi(param)
    detailPage.value = page
    pageNo.value = normalizeReportPageNo(page?.pageNum, pageNo.value)
    const trend = await attenAllegeStatTrendApi(param)
    // 空串 data 归一（DEFECT-01：Result.success() 无 data 序列化为 data: ""）
    trendList.value = Array.isArray(trend) ? trend : []
    const orgs = await attenAllegeStatTimesApi(param)
    orgList.value = Array.isArray(orgs) ? orgs : []
  } catch {
    // 错误提示由 http 统一拦截器弹出；旧 catch 仅关闭全局 loading
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页重查（旧 onSearch :332-336） */
function onSearch() {
  pageNo.value = 1
  void getPageInfo()
}

/** 重置：恢复 paramData 默认并重查（旧 reloadData :327-331） */
function reloadData() {
  applyManName.value = ''
  reason.value = ''
  orgName.value = ''
  range.reset()
  pageNo.value = 1
  void getPageInfo()
}

/** 翻页/跳页（旧 changeCurrPage/goToCurrPage 合并由 el-pagination 承接） */
function changeCurrPage(currPage: number) {
  pageNo.value = currPage
  void getPageInfo()
}

/** 导出（旧 onOutput :346-355；LI-118② Blob 鉴权下载） */
async function onOutput() {
  exporting.value = true
  try {
    await exportAttenAllegeApi(buildAttenAllegeExportParam(collectInput()))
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
  <div class="stat-atten-allege-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧 :10-13 明细列表/统计图表按钮组（切换仅切本地 type） -->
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
      <el-form-item label="原因">
        <el-input v-model="reason" placeholder="请输入.." clearable @keyup.enter="onSearch" />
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
      <el-table
        v-loading="loading"
        :data="detailList"
        empty-text="没有数据"
        :border="false"
        :stripe="false"
        :highlight-current-row="false"
      >
        <el-table-column prop="applyManName" label="申请人" min-width="100" />
        <el-table-column prop="orgName" label="部门" min-width="120" />
        <el-table-column label="考勤异常日期" min-width="120">
          <template #default="{ row }">{{ formatStatCellDate(row.clockDate) }}</template>
        </el-table-column>
        <el-table-column prop="clockTime" label="未打卡时间" min-width="100" />
        <el-table-column prop="clockReason" label="原因" min-width="140" />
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

    <!-- 统计图表（旧 type==1 分支） -->
    <template v-else>
      <el-card shadow="never" class="report-chart-card">
        <template #header>考勤异常走势图(次)</template>
        <OaChart :option="trendOption" :empty="!trendOption" height="320px" />
      </el-card>
      <el-card shadow="never" class="report-chart-card">
        <template #header>部门考勤异常占比图(次)</template>
        <OaChart :option="orgPieOption" :empty="!orgPieOption" height="320px" />
      </el-card>
    </template>
  </div>
</template>

<style scoped lang="scss">
.stat-atten-allege-view {
  display: block;
}

.report-table-card,
.report-chart-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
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
