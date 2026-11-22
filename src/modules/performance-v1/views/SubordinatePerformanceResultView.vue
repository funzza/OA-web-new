<template>
  <div class="perf-result-view">
    <!-- 控制卡（旧 Result.vue:3-107 b-card） -->
    <div class="perf-card">
      <!-- 视图切换 + 年月下拉 + 年度/月度切换 + 导出（旧 :4-40） -->
      <div class="control-row">
        <el-button :type="viewMode == 0 ? 'primary' : 'default'" @click="changeViewMode(0)"
          >明细列表</el-button
        >
        <el-button :type="viewMode == 1 ? 'primary' : 'default'" @click="changeViewMode(1)"
          >统计图表</el-button
        >

        <!-- 年份下拉：空选项 + 2024..2050（旧 :15-18、:374-376；初始''显示「请选择年份」而数据为当月，怪异行为保留） -->
        <el-select v-model="selectedYear" class="select-year" :placeholder="'请选择年份'">
          <el-option label="请选择年份" value="" />
          <el-option v-for="item in yearOptions" :key="item" :label="item" :value="item" />
        </el-select>

        <!-- 月份下拉（旧 :20-25：仅月度模式显示） -->
        <el-select
          v-if="!isAnnualDateMode"
          v-model="selectedMonth"
          class="select-month"
          :placeholder="'请选择月份'"
        >
          <el-option label="请选择月份" value="" />
          <el-option v-for="item in monthOptions" :key="item" :label="item" :value="item" />
        </el-select>

        <!-- 年度/月度数据切换（旧 :29-32） -->
        <el-button v-if="!isAnnualDateMode" type="primary" plain @click="changeDateMode"
          >年度数据</el-button
        >
        <el-button v-else type="primary" plain @click="changeDateMode">月度数据</el-button>

        <!-- 导出（旧 :35-37：仅明细列表视图显示；LI-119 Blob 鉴权下载） -->
        <el-button
          v-if="viewMode == 0 && !isAnnualDateMode"
          type="primary"
          :disabled="!canExport"
          @click="exportMonthlyData"
        >
          导出数据
        </el-button>
        <el-button
          v-else-if="viewMode == 0"
          type="primary"
          :disabled="!canExport"
          @click="exportAnnualData"
        >
          导出数据
        </el-button>
      </div>

      <el-divider />

      <!-- 统计指标条（旧 :43-57）：平均/中位/最高/最低仅月度+分数制显示 -->
      <div class="stats-row">
        <span class="stat-label">部门人数: {{ staffNumber }}</span>
        <span v-if="!isAnnualDateMode && !isGradeMode" class="stat-label"
          >平均分: {{ avgScore }}</span
        >
        <span v-if="!isAnnualDateMode && !isGradeMode" class="stat-label"
          >中位值: {{ medianScore }}</span
        >
        <span v-if="!isAnnualDateMode && !isGradeMode" class="stat-label"
          >最高分: {{ maxScore }}</span
        >
        <span v-if="!isAnnualDateMode && !isGradeMode" class="stat-label"
          >最低分: {{ minScore }}</span
        >
      </div>

      <!-- 年度图例（旧 :64-78：全选 + 逐员工，文字色令牌循环，title 提示保留） -->
      <div v-if="isAnnualDateMode && viewMode == 1" class="legend-row">
        <el-checkbox :model-value="annualListCheckAll" @change="toggleAllEmployeePerformance"
          >全选</el-checkbox
        >
        <div v-for="(employee, index) in annualList" :key="index" class="legend-item">
          <el-checkbox
            :model-value="Boolean(employee.checked)"
            :title="`点击查看 ${employee.staffName} 年度绩效走势图`"
            :style="{ color: legendColor(index) }"
            @change="toggleEmployeePerformance(employee)"
          >
            {{ employee.orgName }} - {{ employee.stationName }} - {{ employee.staffName }}
          </el-checkbox>
        </div>
      </div>

      <!-- 过滤快捷链接五态（旧 :80-96；above >= / below < 保留） -->
      <div class="filter-row">
        <template v-if="!isAnnualDateMode && !isGradeMode">
          <a class="filter-link" title="点击查看绩效考核最高分人员" @click="showMaxScore()">
            最高分 <span class="color-box box-high-score"></span>
          </a>
          <a class="filter-link" title="点击查看绩效考核最低分人员" @click="showMinScore()">
            最低分 <span class="color-box box-low-score"></span>
          </a>
          <a class="filter-link" title="点击查看高于绩效考核平均分人员" @click="showAboveAverage()">
            高于平均值 <span class="color-box box-above-average"></span>
          </a>
          <a class="filter-link" title="点击查看低于绩效考核平均分人员" @click="showBelowAverage()">
            低于平均值 <span class="color-box box-below-average"></span>
          </a>
        </template>
        <a v-if="!isAnnualDateMode" class="filter-link" title="点击查看所有数据" @click="showAll()"
          >全部</a
        >
      </div>

      <!-- 显示分数/显示员工信息（旧 :103-104：@change 二次取反 bug 按旧保留） -->
      <div v-if="isAnnualDateMode && viewMode == 1 && !isGradeMode" class="toggle-row">
        <el-checkbox v-model="annualDrawShowScore" @change="checkAnnualDrawShowScore"
          >显示分数</el-checkbox
        >
        <el-checkbox v-model="annualDrawShowName" @change="checkAnnualDrawShowName"
          >显示员工信息</el-checkbox
        >
      </div>
    </div>

    <!-- 明细卡片（旧 :109-135：viewMode==0 且非「等级制年度」） -->
    <div v-if="viewMode == 0 && (!isGradeMode || !isAnnualDateMode)" class="perf-card">
      <!-- 月度明细表（旧 :110-123） -->
      <OaTable
        v-if="!isAnnualDateMode"
        :list="monthlyList"
        :show-pagination="false"
        empty-text="没有数据"
      >
        <template v-if="isGradeMode">
          <el-table-column
            v-for="field in currentMonthFields"
            :key="field.key"
            :prop="field.key"
            :label="field.label"
            :sortable="field.sortable"
            :sort-method="sortMethodFor(field)"
            :sort-orders="field.sortable ? SORT_ORDERS : undefined"
            min-width="100"
          >
            <template #default="{ row }">
              <span>{{ getGradeMonthCellText(row, field.key) }}</span>
            </template>
          </el-table-column>
        </template>
        <template v-else>
          <el-table-column
            v-for="field in currentMonthFields"
            :key="field.key"
            :prop="field.key"
            :label="field.label"
            :sortable="field.sortable"
            :sort-method="sortMethodFor(field)"
            :sort-orders="field.sortable ? SORT_ORDERS : undefined"
            min-width="110"
          >
            <template #default="{ row }">
              <span
                :class="getMonthCellDisplay(row, field.key, monthStats, showDifference).classes"
              >
                {{ getMonthCellDisplay(row, field.key, monthStats, showDifference).text }}
              </span>
              <span
                v-if="getMonthCellDisplay(row, field.key, monthStats, showDifference).difference"
              >
                {{
                  ' ' + getMonthCellDisplay(row, field.key, monthStats, showDifference).difference
                }}
              </span>
            </template>
          </el-table-column>
        </template>
      </OaTable>

      <!-- 年度分数明细表（旧 :126-134） -->
      <OaTable v-else :list="annualList" :show-pagination="false" empty-text="没有数据">
        <el-table-column
          v-for="field in YEAR_FIELDS"
          :key="field.key"
          :prop="field.key"
          :label="field.label"
          :sortable="field.sortable"
          :sort-method="sortMethodFor(field)"
          :sort-orders="field.sortable ? SORT_ORDERS : undefined"
          min-width="90"
        >
          <template #default="{ row }">
            <span :class="getAnnualCellDisplay(row, field.key).classes">
              {{ getAnnualCellDisplay(row, field.key).text }}
            </span>
          </template>
        </el-table-column>
      </OaTable>
    </div>

    <!-- 等级制年度明细卡（旧 :136-151） -->
    <div v-if="viewMode == 0 && isGradeMode && isAnnualDateMode" class="perf-card">
      <OaTable :list="annualGradeList" :show-pagination="false" empty-text="没有数据">
        <el-table-column
          v-for="field in GRADE_YEAR_FIELDS"
          :key="field.key"
          :prop="field.key"
          :label="field.label"
          min-width="90"
        >
          <template #default="{ row }">
            <span :class="getAnnualGradeCellDisplay(row, field.key).classes">
              {{ getAnnualGradeCellDisplay(row, field.key).text }}
            </span>
          </template>
        </el-table-column>
      </OaTable>
    </div>

    <!-- 图表卡片（旧 :153-159：v-if 仅 !isGradeMode，不含 viewMode——明细视图下图表仍渲染，怪异行为保留） -->
    <div v-if="!isGradeMode" class="perf-card">
      <OaChart v-if="isAnnualDateMode" :option="annualLineOption" height="520px" />
      <OaChart v-else :option="monthlyBarOption" height="520px" />
    </div>
    <div v-else class="perf-card">
      <p class="grade-chart-tip">等级制评价方式暂不支持统计图表，请使用明细列表查看</p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 下属绩效管理（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Result.vue（901 行，拆分至
 * composables/subordinateResultPure / subordinateResultChart / subordinateResultState /
 * useSubordinateResultFetch / useSubordinateResult）：
 * - 视图切换、年月下拉、年度/月度切换、导出（:4-40）
 * - 统计指标条、年度图例、过滤五态链接、显示分数/员工信息（:43-107）
 * - 三套明细表与单元格着色/文案（:109-151）
 * - 月度柱状图 / 年度折线图（经 OaChart，option 形状对照旧 charts/BarChart.vue:46-114、
 *   charts/LineChart.vue:40-104；旧 30 色硬编码改令牌色盘循环）
 * - 初始加载即当月数据而下拉显示「请选择」、未选月份 month=0、明细视图下图表仍渲染、
 *   「显示分数/显示员工信息」二次取反失效等怪异行为均按旧可观察行为保留（核对表差异说明）
 */
import OaTable from '@/components/table/OaTable.vue'
import OaChart from '@/components/charts/OaChart.vue'
import { watch } from 'vue'
import {
  bTableSortCompare,
  getAnnualCellDisplay,
  getAnnualGradeCellDisplay,
  getGradeMonthCellText,
  getMonthCellDisplay,
  GRADE_YEAR_FIELDS,
  YEAR_FIELDS,
  type AnnualTableRow,
  type MonthlyItem,
  type ResultTableField
} from '../composables/subordinateResultPure'
import { useSubordinateResult } from '../composables/useSubordinateResult'

const {
  viewMode,
  selectedYear,
  selectedMonth,
  yearOptions,
  monthOptions,
  staffNumber,
  avgScore,
  medianScore,
  maxScore,
  minScore,
  monthlyList,
  annualList,
  annualGradeList,
  showDifference,
  isAnnualDateMode,
  isGradeMode,
  currentMonthFields,
  annualListCheckAll,
  annualDrawShowScore,
  annualDrawShowName,
  canExport,
  monthStats,
  monthlyBarOption,
  annualLineOption,
  legendColor,
  initPage,
  changeDate,
  changeDateMode,
  changeViewMode,
  showMaxScore,
  showMinScore,
  showAboveAverage,
  showBelowAverage,
  showAll,
  toggleAllEmployeePerformance,
  toggleEmployeePerformance,
  checkAnnualDrawShowScore,
  checkAnnualDrawShowName,
  exportMonthlyData,
  exportAnnualData
} = useSubordinateResult()

/** el-table 点击排序仅升/降双态循环（与 b-table 点击行为一致，无「取消排序」） */
const SORT_ORDERS: Array<'ascending' | 'descending' | null> = ['ascending', 'descending']

/** 可排序列的数值感知比较器（bootstrap-vue defaultSortCompare 等价，见 pure 层注释） */
function sortMethodFor(field: ResultTableField) {
  return field.sortable
    ? (a: MonthlyItem | AnnualTableRow, b: MonthlyItem | AnnualTableRow) =>
        bTableSortCompare(a, b, field.key)
    : undefined
}

// selectedYear/selectedMonth 变化触发查询（旧 :328-333 两个 watch → changeDate）；
// 一次仅改一个下拉，与旧两独立 watch 行为一致
watch([selectedYear, selectedMonth], () => {
  void changeDate()
})

// created（旧 :370-378）：取当前年月并立即查当月数据
initPage()
</script>

<style scoped lang="scss">
.perf-result-view {
  .perf-card {
    background-color: var(--card);
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 16px;
    margin-bottom: 12px;
  }

  .control-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .select-year,
  .select-month {
    width: 140px;
  }

  .stats-row {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
  }

  .stat-label {
    font-weight: 600;
    color: var(--text);
  }

  .legend-row {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    margin-top: 8px;
  }

  .legend-item {
    margin-left: 30px;
    cursor: pointer;
  }

  .filter-row {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    margin-top: 8px;
  }

  .filter-link {
    cursor: pointer;
    color: var(--text);
  }

  .color-box {
    display: inline-block;
    width: 1em;
    height: 1em;
    margin-right: 8px;
    vertical-align: middle;
  }

  /* 图例色块与月度着色语义同源：旧 #4CAF50/#F44336/#FFC107/#9C27B0 → 令牌映射（pure 层注释） */
  .box-high-score {
    background-color: var(--chart-color-2);
  }

  .box-low-score {
    background-color: var(--chart-color-6);
  }

  .box-above-average {
    background-color: var(--chart-color-3);
  }

  .box-below-average {
    background-color: var(--chart-color-4);
  }

  .toggle-row {
    display: flex;
    justify-content: flex-end;
    gap: 16px;
  }

  .grade-chart-tip {
    text-align: center;
    padding: 40px 0;
    color: var(--muted);
  }

  /* 月度着色语义类（顺序对齐旧 :881-895：后定义覆盖；max==min 同挂时显示最低分红） */
  .perf-color-high-score {
    color: var(--chart-color-2);
  }

  .perf-color-low-score {
    color: var(--chart-color-6);
  }

  .perf-color-above-average {
    color: var(--chart-color-3);
  }

  .perf-color-below-average {
    color: var(--chart-color-4);
  }

  .perf-color-disable {
    color: var(--muted);
  }
}
</style>
