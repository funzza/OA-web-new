<script setup lang="ts">
/**
 * 出差统计视图（T-0036，/stat/trip）
 * 对照旧前端：src/views/stat/trip/Index.vue:1-313（组件 name 'flow' 重名不复刻，g2·⑲）
 * - 单一明细列表页：无明细/统计切换 tab（旧 :9-14 按钮组被注释，type/handleType
 *   死代码不复刻 g2·⑯）、无图表（sealStatTimes/sealStatTrend/getDictValByKeyCode
 *   误映射 action 不承接，LI-118③ / g2·⑮）
 * - 筛选：申请人 input + 时间段四件套（旧 :21-58；paramData :114-122，applyManName
 *   行注释误写「部门名称」不复刻，g2·⑮；无部门筛选）
 * - 明细接口：POST /rpt/trip/page，响应结构特殊：res.data.pageInfo 为分页对象 +
 *   res.data.sumTotalDays 累计天数（旧 :258-276，契约 #22）
 * - 累计天数栏：表格上方「出差累计天数：N 天」红色强调（旧 :66-69，StatSummaryBar）
 * - 列：申请人/申请部门/目的地/出差开始/结束时间（各自独立列，yyyy-MM-dd）/
 *   出差天数/交通工具/出差事由/同行人员（旧 :71-78,123-133）
 * - 分页跳页：旧 isGoOk 误引用 tripPage.pages（恒 undefined）导致跳页按钮永久禁用
 *   （g2·⑭ 真 bug），新仓按 res.data.pageInfo 修复为可跳页
 * - 导出：显隐仅 isDownLoad，权限码 rpt:trip:export（旧 :16,176-178）；
 *   Blob 鉴权下载 URL 无 token（LI-118②，旧 :299-309 window.open 不复刻）
 */
import { computed, onMounted, ref } from 'vue'
import { usePermission } from '@/core/permission'
import StatFilterCard from '../components/StatFilterCard.vue'
import StatSummaryBar from '../components/StatSummaryBar.vue'
import { exportTripApi, pageTripApi, type TripPageResult } from '@/api/stat'
import { DATE_MOD_BY_YEAR, useStatDateRange } from '../composables/useStatDateRange'
import {
  applyReportDateInvertedCheck,
  buildTripExportParam,
  buildTripQueryParam,
  formatStatCellDate,
  normalizeReportPageNo,
  REPORT_PAGE_SIZE,
  useAttendanceDateModDict,
  useReportDatePickers,
  type TripFilterInput
} from '../composables/attenAllegeReportShared'

/** 导出权限（旧 isDownLoad = checkCurrActionAuthed('rpt:trip:export')） */
const isDownLoad = usePermission().hasPermission('rpt:trip:export')

/** 页面差异筛选（旧 paramData 仅 applyManName；无部门筛选） */
const applyManName = ref('')

/** 时间段四件套 + el-date-picker 包装 + dateMod 字典（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
const range = useStatDateRange()
const { startTimeModel, endTimeModel } = useReportDatePickers(range)
const { dateTypeList } = useAttendanceDateModDict()
const isByYearMode = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)
const isCustomRangeMode = computed(() => !range.dateMod.value)

/** 明细数据（旧 tripPage：{ pageInfo, sumTotalDays }，旧 :258-276） */
const loading = ref(false)
const exporting = ref(false)
const pageNo = ref(1)
const tripPage = ref<TripPageResult | null>(null)

const detailList = computed(() =>
  Array.isArray(tripPage.value?.pageInfo?.list) ? tripPage.value.pageInfo.list : []
)
const total = computed(() => tripPage.value?.pageInfo?.total ?? 0)

/** 累计天数汇总栏（旧 :66-69：值可能为空，展示空字符串而非 undefined） */
const summaryItems = computed(() => [
  {
    label: '出差累计天数',
    value: tripPage.value?.sumTotalDays ?? '',
    unit: '天',
    emphasis: true
  }
])

/** 收集筛选输入 */
function collectInput(): TripFilterInput {
  return {
    applyManName: applyManName.value,
    dateMod: range.dateMod.value,
    someYear: range.someYear.value,
    startTime: range.startTime.value,
    endTime: range.endTime.value,
    pageNo: pageNo.value,
    pageSize: REPORT_PAGE_SIZE
  }
}

/** 查询：POST /rpt/trip/page（旧 getPageInfo :258-276；响应取 res.data.pageInfo） */
async function getPageInfo() {
  tripPage.value = null
  loading.value = true
  try {
    const res = await pageTripApi(buildTripQueryParam(collectInput()))
    tripPage.value = res
    pageNo.value = normalizeReportPageNo(res?.pageInfo?.pageNum, pageNo.value)
  } catch {
    // 错误提示由 http 统一拦截器弹出；旧 catch 仅关闭全局 loading
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页重查（旧 onSearch :287-291） */
function onSearch() {
  pageNo.value = 1
  void getPageInfo()
}

/** 重置：恢复 paramData 默认并重查（旧 reloadData :282-286） */
function reloadData() {
  applyManName.value = ''
  range.reset()
  pageNo.value = 1
  void getPageInfo()
}

/** 翻页/跳页（旧 changeCurrPage/goToCurrPage；g2·⑭ 跳页禁用 bug 已随 el-pagination 修复） */
function changeCurrPage(currPage: number) {
  pageNo.value = currPage
  void getPageInfo()
}

/** 导出（旧 onOutput :299-309；LI-118② Blob 鉴权下载） */
async function onOutput() {
  exporting.value = true
  try {
    await exportTripApi(buildTripExportParam(collectInput()))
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
  <div class="stat-trip-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧 :16 导出按钮显隐仅 isDownLoad（本页无 tab，等价恒显） -->
        <el-button v-if="isDownLoad" type="success" :loading="exporting" @click="onOutput">
          导出
        </el-button>
      </template>
      <el-form-item label="申请人">
        <el-input v-model="applyManName" placeholder="请输入.." clearable @keyup.enter="onSearch" />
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

    <el-card shadow="never" class="report-table-card">
      <!-- 旧 :66-69 工具栏「出差累计天数：N 天」（c-red 红色强调） -->
      <StatSummaryBar :items="summaryItems" />
      <el-table v-loading="loading" :data="detailList" empty-text="没有数据">
        <el-table-column prop="applyManName" label="申请人" min-width="100" />
        <el-table-column prop="orgName" label="申请部门" min-width="120" />
        <el-table-column prop="dest" label="目的地" min-width="120" />
        <el-table-column label="出差开始时间" min-width="120">
          <template #default="{ row }">{{ formatStatCellDate(row.beginDate) }}</template>
        </el-table-column>
        <el-table-column label="出差结束时间" min-width="120">
          <template #default="{ row }">{{ formatStatCellDate(row.endDate) }}</template>
        </el-table-column>
        <el-table-column prop="totalDays" label="出差天数(天)" min-width="110" />
        <el-table-column prop="vehicleName" label="交通工具" min-width="100" />
        <el-table-column prop="tripReason" label="出差事由" min-width="140" />
        <el-table-column prop="together" label="同行人员" min-width="120" />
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
  </div>
</template>

<style scoped lang="scss">
.stat-trip-view {
  display: block;
}

.report-table-card {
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
