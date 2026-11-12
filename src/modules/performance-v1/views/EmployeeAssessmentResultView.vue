<template>
  <div class="result-view">
    <!-- 筛选区（旧 :5-72） -->
    <div class="filter-card">
      <div class="filter-row">
        <el-select
          v-model="queryForm.performanceCycle"
          class="control-width"
          placeholder="考核周期"
          @change="onCycleChange"
        >
          <el-option
            v-for="item in cycleOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="queryForm.contentType"
          class="control-width"
          placeholder="内容结构"
          clearable
        >
          <el-option
            v-for="item in contentTypeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select v-model="queryForm.evaluationType" class="control-width" placeholder="评价方式">
          <el-option
            v-for="item in evaluationTypeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select v-model="queryForm.orgId" class="control-width" placeholder="全部部门">
          <el-option label="全部部门" value="" />
          <el-option
            v-for="item in orgList"
            :key="item.orgId"
            :label="item.orgName"
            :value="item.orgId!"
          />
        </el-select>
        <el-input v-model="queryForm.staffName" class="control-width" placeholder="员工姓名" />
        <el-select
          v-if="queryForm.performanceCycle === PERFORMANCE_CYCLE.QUARTERLY"
          v-model="queryForm.resultCategory"
          class="control-width"
          placeholder="季度结果分类"
          clearable
        >
          <el-option
            v-for="item in resultCategoryOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </div>
      <div class="filter-row filter-row-second">
        <!-- 月度时间控件 -->
        <el-date-picker
          v-if="queryForm.performanceCycle === PERFORMANCE_CYCLE.MONTHLY"
          v-model="selectedMonth"
          class="control-width"
          type="month"
          placeholder="选择考核月份"
          value-format="YYYY-MM"
          @change="onMonthChange"
        />
        <!-- 季度时间控件 -->
        <el-select
          v-if="queryForm.performanceCycle === PERFORMANCE_CYCLE.QUARTERLY"
          v-model="queryForm.year"
          class="control-width"
          placeholder="年份"
        >
          <el-option v-for="y in yearOptions" :key="y" :label="y" :value="y" />
        </el-select>
        <el-select
          v-if="queryForm.performanceCycle === PERFORMANCE_CYCLE.QUARTERLY"
          v-model="queryForm.quarter"
          class="control-width"
          placeholder="季度"
        >
          <el-option v-for="q in [1, 2, 3, 4]" :key="q" :label="`第${q}季度`" :value="q" />
        </el-select>
        <div class="button-area">
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button type="warning" @click="handleReset">重置</el-button>
        </div>
      </div>
    </div>

    <!-- 结果表格（旧 :75-126） -->
    <div class="table-card">
      <el-table
        ref="tableRef"
        :data="resultList"
        border
        :empty-text="loading ? '正在加载' : '暂无符合条件的考核结果'"
        @sort-change="onSortChange"
        @header-click="onHeaderClick"
      >
        <el-table-column
          v-for="col in currentColumns"
          :key="col.key"
          :prop="col.key"
          :label="col.label"
          :sortable="col.sortable ? 'custom' : false"
        >
          <template #default="{ row }">
            <span v-if="col.key === 'performanceCycle'">{{ cycleText(row.performanceCycle) }}</span>
            <span v-else-if="col.key === 'contentType'">{{
              contentTypeText(row.contentType)
            }}</span>
            <span v-else-if="col.key === 'evaluationType'">{{
              evaluationTypeText(row.evaluationType)
            }}</span>
            <span v-else-if="col.key === 'employeeFormState'">{{ getResultStateText(row) }}</span>
            <el-button
              v-else-if="col.key === 'detail'"
              type="success"
              size="small"
              :disabled="!canViewResultDetail(row)"
              @click="onShowDetail(row)"
            >
              查看
            </el-button>
            <span v-else>{{ row[col.key] }}</span>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页（旧 :115-125，仅 total>0 显示） -->
      <div v-if="total > 0" class="pagination-bar">
        <el-pagination
          background
          layout="prev, pager, next, total"
          :total="total"
          :page-size="queryForm.pageSize"
          :current-page="queryForm.pageNo"
          @current-change="onPageChange"
        />
      </div>
    </div>

    <!-- 考核明细弹窗（旧 :128-142） -->
    <AssessmentDetailDialog
      v-model="showDetailDialog"
      :item="pendingItem"
      :selected-month="selectedMonth"
      :year="queryForm.year"
      :quarter="queryForm.quarter"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核结果（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/resultManagement/EmployeeAssessmentResult.vue
 * （561 行，只读基准 76d3468）。旧路由 ResultManagement 与
 * EmployeeAssessmentResult 复用本组件（旧 index.js:175-182/247-254），
 * MonthlyEvaluation/QuarterlyEvaluation 仅重定向至此（routes.ts 已接线）。
 * 纯逻辑抽至 composables/assessmentResultPure.ts（可单测）。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, type TableInstance } from 'element-plus'
import {
  canViewResultDetail,
  CONTENT_TYPE_TEXT,
  EVALUATION_TYPE_TEXT,
  getResultStateText,
  getResultTableColumns,
  PERFORMANCE_CYCLE,
  PERFORMANCE_CYCLE_TEXT,
  RESULT_CATEGORY_TEXT
} from '@/modules/performance-shared'
import { listOrg, pageEmployeeAssessmentResult } from '@/api/performance-v1'
import type { EmployeeAssessmentResultItem, OrgSimpleItem } from '@/api/performance-v1'
import AssessmentDetailDialog from '../components/AssessmentDetailDialog.vue'
import {
  buildCycleSwitchPatch,
  buildQueryParams,
  clearServerSort,
  contentTypeText,
  createDefaultQueryForm,
  createYearOptions,
  cycleText,
  evaluationTypeText,
  getCurrentMonthValue,
  mapSortChange,
  shouldSyncFiltersFromNameQuery,
  syncFiltersFromRecord,
  type CycleSwitchPatch,
  type ResultQueryForm,
  type SortState,
  type SyncedFilters
} from '../composables/assessmentResultPure'

/** 结果表格实例（重置时清空排序箭头，旧 sortDesc=false 等价） */
const tableRef = ref<TableInstance | null>(null)

const queryForm = reactive<ResultQueryForm>(createDefaultQueryForm())
const resultList = ref<EmployeeAssessmentResultItem[]>([])
const total = ref(0)
const orgList = ref<OrgSimpleItem[]>([])
/** 月份选择器数据源（旧 selectedMonth，yyyy-MM；季度时为 ''） */
const selectedMonth = ref(getCurrentMonthValue())
const loading = ref(false)

// ===== 详情弹窗（旧 :198-204） =====
const showDetailDialog = ref(false)
const pendingItem = ref<EmployeeAssessmentResultItem | null>(null)

// ===== 选项集合（旧 computed :219-234） =====
const cycleOptions = Object.entries(PERFORMANCE_CYCLE_TEXT).map(([value, label]) => ({
  label,
  value: Number(value)
}))
const contentTypeOptions = Object.entries(CONTENT_TYPE_TEXT).map(([value, label]) => ({
  label,
  value: Number(value)
}))
const evaluationTypeOptions = Object.entries(EVALUATION_TYPE_TEXT).map(([value, label]) => ({
  label,
  value: Number(value)
}))
const resultCategoryOptions = Object.entries(RESULT_CATEGORY_TEXT).map(([value, label]) => ({
  label,
  value
}))
const yearOptions = createYearOptions()

/** 表格列配置（旧 currentFields :211-217） */
const currentColumns = computed(() =>
  getResultTableColumns({
    evaluationType: queryForm.evaluationType,
    performanceCycle: queryForm.performanceCycle,
    contentType: queryForm.contentType
  })
)

onMounted(() => {
  getOrgList()
  fetchData()
})

// 弹窗关闭后清理目标行（旧 opened 流程结束置 null，行为等价：详情数据流结束后不再引用）
watch(showDetailDialog, (visible) => {
  if (!visible) pendingItem.value = null
})

// ===== 部门列表（旧 getOrgList :271-275） =====
async function getOrgList(): Promise<void> {
  orgList.value = (await listOrg()) || []
}

// ===== 查询（旧 fetchData :278-292） =====
async function fetchData(): Promise<void> {
  loading.value = true
  try {
    const params = buildQueryParams(queryForm, selectedMonth.value)
    const res = await pageEmployeeAssessmentResult(params)
    resultList.value = res?.list ?? []
    total.value = res?.total ? res.total : 0
    // 姓名定位模式：查询成功且返回非空时，把筛选栏同步为首条员工实际周期/评价方式。
    // 仅在首页同步，翻页不重复同步；只赋值不二次查询，避免循环（旧 :284-286）。
    syncFiltersFromNameQuery(resultList.value)
  } catch {
    ElMessage.error('查询失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

/** 姓名定位回填（旧 syncFiltersFromNameQuery :332-339） */
function syncFiltersFromNameQuery(list: EmployeeAssessmentResultItem[]): void {
  if (!shouldSyncFiltersFromNameQuery(queryForm.staffName, queryForm.pageNo, list)) return
  applySyncedFilters(syncFiltersFromRecord(list[0] as Record<string, unknown>))
}

/** 回填补丁写回响应式状态（旧 syncFiltersFromRecord :341-366） */
function applySyncedFilters(synced: SyncedFilters): void {
  queryForm.performanceCycle = synced.performanceCycle as number
  queryForm.evaluationType = synced.evaluationType as number
  queryForm.year = synced.year
  queryForm.month = synced.month
  queryForm.quarter = synced.quarter
  queryForm.resultCategory = synced.resultCategory
  selectedMonth.value = synced.selectedMonth
}

function handleQuery(): void {
  queryForm.pageNo = 1
  void fetchData()
}

/** 重置（旧 handleReset :373-379）：恢复默认筛选 + 清空排序箭头 + 重查 */
function handleReset(): void {
  Object.assign(queryForm, createDefaultQueryForm())
  tableRef.value?.clearSort()
  selectedMonth.value = getCurrentMonthValue()
  void fetchData()
}

function onPageChange(page: number): void {
  queryForm.pageNo = page
  void fetchData()
}

/** 服务端排序（旧 onHeadClicked :386-405 的 sortable 分支 → el-table @sort-change） */
function onSortChange({ prop, order }: { prop: string | null; order: string | null }): void {
  applySortState(mapSortChange(queryForm.sortBy, prop, order))
}

/** 点非排序列头清空服务端排序（旧 onHeadClicked else 分支 :397-400） */
function onHeaderClick(column: { sortable?: boolean | string }): void {
  if (column.sortable === 'custom') return
  const cleared = clearServerSort(queryForm.sortBy)
  if (cleared) applySortState(cleared)
}

/** 排序状态写回 + 回到第一页重查（旧 :403-404） */
function applySortState(state: SortState): void {
  queryForm.sortBy = state.sortBy
  queryForm.sortOrder = state.sortOrder
  queryForm.pageNo = 1
  void fetchData()
}

/** 周期切换联动（旧 onCycleChange :408-426） */
function onCycleChange(cycle: number): void {
  queryForm.pageNo = 1
  applyCyclePatch(buildCycleSwitchPatch(cycle))
}

function applyCyclePatch(patch: CycleSwitchPatch): void {
  queryForm.performanceCycle = patch.performanceCycle
  queryForm.evaluationType = patch.evaluationType
  queryForm.year = patch.year
  queryForm.month = patch.month
  queryForm.quarter = patch.quarter
  if (patch.resultCategory !== undefined) {
    queryForm.resultCategory = patch.resultCategory
  }
  selectedMonth.value = patch.selectedMonth
}

/** 月份变更仅写回 year/month，不触发查询（旧 onMonthChange :428-434） */
function onMonthChange(val: string | null): void {
  if (!val) return
  const parts = val.split('-')
  queryForm.year = parseInt(parts[0], 10)
  queryForm.month = parseInt(parts[1], 10)
}

/** 查看考核详情（旧 onShowDetail :455-460） */
function onShowDetail(item: EmployeeAssessmentResultItem): void {
  pendingItem.value = item
  showDetailDialog.value = true
}
</script>

<style scoped lang="scss">
.result-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filter-card,
.table-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.filter-row-second {
  margin-top: 8px;
}

.control-width {
  width: 180px;
}

.button-area {
  display: flex;
  gap: 8px;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
