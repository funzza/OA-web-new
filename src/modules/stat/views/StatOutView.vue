<script setup lang="ts">
/**
 * 外出统计视图（T-0036，/stat/out）
 * 对照旧前端：src/views/stat/out/Index.vue:1-317（组件 name 'flow' 重名不复刻，g2·⑲）
 * - 筛选：申请人/部门名称 input + 时间段四件套（旧 :21-63；paramData :117-125，
 *   orgName 为模板动态键非空才携带，g2·⑪）
 * - 明细/统计列表切换：type 0/1 仅切本地视图不重查（旧 :10-13,283-285）
 * - 数据链：GET /rpt/busiOut/page → stat 链式（旧 :262-282，契约 #20-#21，
 *   两接口均走 query string；统计接口响应取 res.data.list，字段名 sumTotalHours）
 * - 本页无图表（旧 BarChart/PieChart 死代码不复刻，g2·⑫）
 * - 起止时间列：拼接 beginDate - endDate（yyyy-MM-dd hh:mm 两位补零，旧 :76-78）
 * - 分页：仅上/下页 + 条数展示，无跳页输入（旧 :80-90，g2·⑬ 按本页无跳页承接）
 * - 导出：显隐 isDownLoad && type==0，权限码 rpt:busiOut:export（旧 :16,173-175）；
 *   Blob 鉴权下载 URL 无 token（LI-118②，旧 :302-312 window.open 不复刻）
 */
import { computed, onMounted, ref } from 'vue'
import { usePermission } from '@/core/permission'
import type { PageResult } from '@/types/api'
import StatFilterCard from '../components/StatFilterCard.vue'
import {
  exportOutApi,
  outStatApi,
  pageOutApi,
  type OutStatItem,
  type OutStatSummaryItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, useStatDateRange } from '../composables/useStatDateRange'
import {
  applyReportDateInvertedCheck,
  buildOutExportParam,
  buildOutQueryParam,
  buildStartToEndText,
  formatStatCellDate,
  normalizeReportPageNo,
  REPORT_PAGE_SIZE,
  useAttendanceDateModDict,
  useReportDatePickers,
  type OutFilterInput
} from '../composables/attenAllegeReportShared'

/** 导出权限（旧 isDownLoad = checkCurrActionAuthed('rpt:busiOut:export')） */
const isDownLoad = usePermission().hasPermission('rpt:busiOut:export')

/** 明细/统计列表切换（旧 type，0 明细 / 1 统计列表；切换不重新发请求） */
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

/** 明细/统计数据（旧 outPage/listOut） */
const loading = ref(false)
const exporting = ref(false)
const pageNo = ref(1)
const detailPage = ref<PageResult<OutStatItem> | null>(null)
const statList = ref<OutStatSummaryItem[]>([])

const detailList = computed(() =>
  Array.isArray(detailPage.value?.list) ? detailPage.value.list : []
)
const total = computed(() => detailPage.value?.total ?? 0)

/** 收集筛选输入 */
function collectInput(): OutFilterInput {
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

/** 数据初始化（旧 initData :254-260；图表死数据不复刻，g2·⑫） */
function initData() {
  detailPage.value = null
  statList.value = []
}

/** 查询链：明细 → 统计（旧 getPageInfo :262-282 链式 then，共用同一 param） */
async function getPageInfo() {
  initData()
  loading.value = true
  const param = buildOutQueryParam(collectInput())
  try {
    const page = await pageOutApi(param)
    detailPage.value = page
    pageNo.value = normalizeReportPageNo(page?.pageNum, pageNo.value)
    const stat = await outStatApi(param)
    // 空串 data 归一（DEFECT-01）：防止空串流入表格数据
    statList.value = Array.isArray(stat?.list) ? stat.list : []
  } catch {
    // 错误提示由 http 统一拦截器弹出；旧 catch 仅关闭全局 loading
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页重查（旧 onSearch :291-294） */
function onSearch() {
  pageNo.value = 1
  void getPageInfo()
}

/** 重置：恢复 paramData 默认并重查（旧 reloadData :287-290；orgName 动态键随重置消失） */
function reloadData() {
  applyManName.value = ''
  orgName.value = ''
  range.reset()
  pageNo.value = 1
  void getPageInfo()
}

/** 翻页（旧 changeCurrPage :297-300；本页无跳页控件） */
function changeCurrPage(currPage: number) {
  pageNo.value = currPage
  void getPageInfo()
}

/** 导出（旧 onOutput :302-312；LI-118② Blob 鉴权下载） */
async function onOutput() {
  exporting.value = true
  try {
    await exportOutApi(buildOutExportParam(collectInput()))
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
  <div class="stat-out-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧 :10-13 明细列表/统计列表按钮组 -->
        <el-radio-group v-model="type">
          <el-radio-button :value="0">明细列表</el-radio-button>
          <el-radio-button :value="1">统计列表</el-radio-button>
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
        <el-table-column prop="outReason" label="外出原因" min-width="140" />
        <el-table-column label="起止时间" min-width="180">
          <template #default="{ row }">
            {{ buildStartToEndText(row.beginDate, row.endDate, true) }}
          </template>
        </el-table-column>
        <el-table-column prop="totalHours" label="外出时长(小时)" min-width="130" />
        <el-table-column label="申请日期" min-width="120">
          <template #default="{ row }">{{ formatStatCellDate(row.applyDate) }}</template>
        </el-table-column>
      </el-table>
      <div class="report-pagination">
        <!-- 本页无跳页输入（旧 :80-90），layout 不含 jumper -->
        <el-pagination
          :current-page="pageNo"
          :total="total"
          :page-size="REPORT_PAGE_SIZE"
          layout="prev, pager, next"
          @current-change="changeCurrPage"
        />
        <span class="report-pagination-total">
          {{ REPORT_PAGE_SIZE }}条/页 | 共 {{ total }} 条
        </span>
      </div>
    </el-card>

    <!-- 统计列表（旧 type==1 分支，本页无图表） -->
    <el-card v-else shadow="never" class="report-table-card">
      <template #header>外出统计</template>
      <el-table v-loading="loading" :data="statList" empty-text="没有数据">
        <el-table-column prop="applyManName" label="申请人" min-width="120" />
        <el-table-column prop="orgName" label="申请部门" min-width="140" />
        <el-table-column prop="times" label="外出次数(次)" min-width="120" />
        <el-table-column prop="sumTotalHours" label="外出总时长(小时)" min-width="150" />
      </el-table>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.stat-out-view {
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
