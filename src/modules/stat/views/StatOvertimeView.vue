<script setup lang="ts">
/**
 * 加班统计视图（T-0036，/stat/overtime）
 * 对照旧前端：src/views/stat/workOvertime/Index.vue:1-357（组件 name 'flow' 重名不复刻，g2·⑲）
 * - 筛选：申请人/部门名称 input + 是否节假日下拉（''/1/0 数字字面量，g2·⑳）+
 *   时间段四件套（旧 :21-72；paramData :134-143，orgName 为动态键非空才携带）
 * - 明细/统计列表切换：type 0/1 仅切本地视图不重查（旧 :10-13,316-318）
 * - 数据链：GET /rpt/overtime/pageDetail → pageStat 链式（旧 :299-314，契约 #18-#19，
 *   两接口均走 query string；统计接口响应取 res.data.list，无独立分页）
 * - 本页无图表（旧 BarChart/PieChart 导入注册未使用的死代码不复刻，g2·⑨；
 *   误映射他页的 holidayTrend action 不承接，g2·⑧）
 * - 起止时间列：拼接 beginTime - endTime（yyyy-MM-dd hh:mm 两位补零，容器宽 168px，旧 :85-87）
 * - 导出：显隐仅 isDownLoad（两 tab 均显示，g2·⑩ 逐字一致），权限码
 *   rpt:overtime:exportDetail；端点按 type 分流 exportDetail/exportStat（旧 :338-352）；
 *   Blob 鉴权下载 URL 无 token（LI-118②，旧 window.open 不复刻）
 */
import { computed, onMounted, ref } from 'vue'
import { usePermission } from '@/core/permission'
import type { PageResult } from '@/types/api'
import StatFilterCard from '../components/StatFilterCard.vue'
import {
  exportOvertimeDetailApi,
  exportOvertimeStatApi,
  overtimeStatApi,
  pageOvertimeApi,
  type OvertimeStatItem,
  type OvertimeStatSummaryItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, useStatDateRange } from '../composables/useStatDateRange'
import {
  applyReportDateInvertedCheck,
  buildOvertimeExportParam,
  buildOvertimeQueryParam,
  buildStartToEndText,
  formatStatCellDate,
  normalizeReportPageNo,
  REPORT_PAGE_SIZE,
  useAttendanceDateModDict,
  useReportDatePickers,
  type OvertimeFilterInput
} from '../composables/attenAllegeReportShared'

/** 是否节假日下拉选项（旧 :34-38：'' 请选择 / 1 是 / 0 否，数字字面量） */
const IS_HOLIDAY_OPTIONS: Array<{ label: string; value: string | number }> = [
  { label: '请选择', value: '' },
  { label: '是', value: 1 },
  { label: '否', value: 0 }
]

/** 导出权限（旧 isDownLoad = checkCurrActionAuthed('rpt:overtime:exportDetail')） */
const isDownLoad = usePermission().hasPermission('rpt:overtime:exportDetail')

/** 明细/统计列表切换（旧 type，0 明细 / 1 统计列表；切换不重新发请求） */
const type = ref(0)

/** 页面差异筛选（旧 paramData：applyManName/isHoliday；orgName 为动态键） */
const applyManName = ref('')
const orgName = ref('')
const isHoliday = ref<string | number>('')

/** 时间段四件套 + el-date-picker 包装 + dateMod 字典（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
const range = useStatDateRange()
const { startTimeModel, endTimeModel } = useReportDatePickers(range)
const { dateTypeList } = useAttendanceDateModDict()
const isByYearMode = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)
const isCustomRangeMode = computed(() => !range.dateMod.value)

/** 明细/统计数据（旧 overtimePage/listWorkOvertime） */
const loading = ref(false)
const exporting = ref(false)
const pageNo = ref(1)
const detailPage = ref<PageResult<OvertimeStatItem> | null>(null)
const statList = ref<OvertimeStatSummaryItem[]>([])

const detailList = computed(() =>
  Array.isArray(detailPage.value?.list) ? detailPage.value.list : []
)
const total = computed(() => detailPage.value?.total ?? 0)

/** 收集筛选输入 */
function collectInput(): OvertimeFilterInput {
  return {
    applyManName: applyManName.value,
    orgName: orgName.value,
    isHoliday: isHoliday.value,
    dateMod: range.dateMod.value,
    someYear: range.someYear.value,
    startTime: range.startTime.value,
    endTime: range.endTime.value,
    pageNo: pageNo.value,
    pageSize: REPORT_PAGE_SIZE
  }
}

/** 数据初始化（旧 initData :278-284；图表死数据不复刻，g2·⑨） */
function initData() {
  detailPage.value = null
  statList.value = []
}

/** 查询链：明细 → 统计（旧 getPageInfo :299-314 链式 then，共用同一 param） */
async function getPageInfo() {
  initData()
  loading.value = true
  const param = buildOvertimeQueryParam(collectInput())
  try {
    const page = await pageOvertimeApi(param)
    detailPage.value = page
    pageNo.value = normalizeReportPageNo(page?.pageNum, pageNo.value)
    const stat = await overtimeStatApi(param)
    // 空串 data 归一（DEFECT-01）：防止空串流入表格数据
    statList.value = Array.isArray(stat?.list) ? stat.list : []
  } catch {
    // 错误提示由 http 统一拦截器弹出；旧 catch 仅关闭全局 loading
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页重查（旧 onSearch :325-329） */
function onSearch() {
  pageNo.value = 1
  void getPageInfo()
}

/** 重置：恢复 paramData 默认并重查（旧 reloadData :320-324；orgName 动态键随重置消失） */
function reloadData() {
  applyManName.value = ''
  orgName.value = ''
  isHoliday.value = ''
  range.reset()
  pageNo.value = 1
  void getPageInfo()
}

/** 翻页/跳页（旧 changeCurrPage/goToCurrPage 由 el-pagination 承接） */
function changeCurrPage(currPage: number) {
  pageNo.value = currPage
  void getPageInfo()
}

/** 导出：端点按 type 分流（旧 onOutput :338-352；LI-118② Blob 鉴权下载） */
async function onOutput() {
  exporting.value = true
  const param = buildOvertimeExportParam(collectInput())
  try {
    if (type.value === 0) {
      await exportOvertimeDetailApi(param)
    } else {
      await exportOvertimeStatApi(param)
    }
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
  <div class="stat-overtime-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧 :10-13 明细列表/统计列表按钮组 -->
        <el-radio-group v-model="type">
          <el-radio-button :value="0">明细列表</el-radio-button>
          <el-radio-button :value="1">统计列表</el-radio-button>
        </el-radio-group>
        <!-- 旧 :16 导出按钮显隐仅 isDownLoad（不限 type==0，g2·⑩ 逐字一致） -->
        <el-button v-if="isDownLoad" type="success" :loading="exporting" @click="onOutput">
          导出
        </el-button>
      </template>
      <el-form-item label="申请人">
        <el-input v-model="applyManName" placeholder="请输入.." clearable @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="部门名称">
        <el-input v-model="orgName" placeholder="请输入.." clearable @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="是否节假日">
        <el-select v-model="isHoliday" placeholder="请选择">
          <el-option
            v-for="item in IS_HOLIDAY_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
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
        <el-table-column prop="workReason" label="加班原因" min-width="140" />
        <el-table-column prop="isHolidayName" label="是否法定假日" min-width="120" />
        <el-table-column label="起止时间" width="180">
          <template #default="{ row }">
            <span class="overtime-start-to-end">
              {{ buildStartToEndText(row.beginTime, row.endTime, true) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="workHours" label="加班时长(小时)" min-width="130" />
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

    <!-- 统计列表（旧 type==1 分支，本页无图表） -->
    <el-card v-else shadow="never" class="report-table-card">
      <template #header>加班统计</template>
      <el-table v-loading="loading" :data="statList" empty-text="没有数据">
        <el-table-column prop="applyManName" label="申请人" min-width="120" />
        <el-table-column prop="orgName" label="申请部门" min-width="140" />
        <el-table-column prop="times" label="加班次数(次)" min-width="120" />
        <el-table-column prop="totalHours" label="加班总时长(小时)" min-width="140" />
      </el-table>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.stat-overtime-view {
  display: block;
}

.report-table-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
}

/* 旧 :86 起止时间容器定宽 168px */
.overtime-start-to-end {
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
