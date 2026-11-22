<template>
  <div class="summary-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">当期考核结果汇总</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{ assessmentContextLabel }}</span>
      </div>
      <div class="header-actions">
        <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
          <span>考核周期</span>
          <!-- 旧 :424-429 computed 空 setter：选中值只读派生，选择经 @change→applyPeriodFromDiscovery 驱动 -->
          <el-select
            :model-value="selectedPeriodValue"
            size="small"
            class="period-select"
            :disabled="listState.listLoading"
            @change="handlePeriodSelectChange"
          >
            <el-option
              v-for="item in periodDiscovery.items"
              :key="item.periodType + '|' + item.periodKey"
              :label="formatPeriodLabel(item)"
              :value="item.periodType + '|' + item.periodKey"
            />
          </el-select>
        </div>
        <!-- 按钮可见性仅镜像平台权限；服务端门禁对每次导出保持权威 -->
        <el-button
          v-if="canExport && hasValidPeriod"
          type="primary"
          size="small"
          :loading="exportState.exportLoading"
          @click="handleExport"
        >
          导出汇总表
        </el-button>
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看当期考核结果汇总的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      element-loading-text="加载周期信息..."
      class="state-block"
    />

    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可汇总的考核周期">
        <p class="empty-hint">仅显示已提供的结果查询周期，不会按当前日期推断。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期" />
    </div>

    <template v-else>
      <el-alert
        v-if="exportState.exportError"
        :title="exportState.exportError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <template v-if="exportState.exportBlockerLines.length">
          <p class="empty-hint">以下事项全部完成后，本周期才能导出汇总表：</p>
          <p v-for="line in exportState.exportBlockerLines" :key="line" class="blocker-line">
            {{ line }}
          </p>
        </template>
      </el-alert>

      <p v-if="canExport" class="export-scope-hint">
        导出范围为所选周期全部匹配人员（按部门分
        Sheet），不受当前分页限制。可下载当前汇总；缺分留空，并以备注识别状态。
      </p>

      <div
        v-if="listState.listLoading"
        v-loading="true"
        element-loading-text="加载当期结果汇总..."
        class="state-block"
      />

      <div v-else-if="listState.listDenied" class="state-block">
        <el-result icon="warning" title="无访问权限" sub-title="您没有查看该周期考核结果汇总的权限">
          <template #extra>
            <el-button type="primary" @click="goBack">返回</el-button>
          </template>
        </el-result>
      </div>

      <el-alert
        v-else-if="listState.listPeriodInvalid"
        :title="listState.listError ?? ''"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p class="empty-hint">未使用当前月份推断周期，请重新发现并选择已授权周期。</p>
        <el-button size="small" @click="retryDiscovery">重新发现周期</el-button>
      </el-alert>

      <el-alert
        v-else-if="listState.listError"
        :title="listState.listError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="loadFirstPage">重试</el-button>
      </el-alert>

      <div v-else-if="listState.rows.length === 0" class="state-block">
        <el-empty description="当前周期暂无考核结果汇总">
          <p class="empty-hint">
            当前没有可查看的结果时如实展示，不推断结果，也不显示其他周期的数据。
          </p>
        </el-empty>
      </div>

      <div v-else class="result-panel">
        <el-table :data="listState.rows" border size="small" empty-text="当前周期暂无考核结果汇总">
          <el-table-column type="expand">
            <template #default="scope">
              <SummaryExpandPanel
                :row="scope.row as SummaryRowDisplay"
                :form-view-loading="formViewState.loading"
                @open-form-view="openFormView"
              />
            </template>
          </el-table-column>
          <el-table-column
            v-for="col in SUMMARY_TABLE_COLUMNS"
            :key="col.key"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
          >
            <template #default="scope">
              <el-tag
                v-if="col.key === 'status'"
                :type="summaryStatusTagType(scope.row.status)"
                size="small"
              >
                {{ summaryStatusLabel(scope.row.status) }}
              </el-tag>
              <template v-else>{{
                summaryCellText(col.key, scope.row as SummaryRowDisplay)
              }}</template>
            </template>
          </el-table-column>
        </el-table>
        <div v-if="listState.listTotal > 0" class="pager-bar">
          <el-pagination
            layout="total, prev, pager, next"
            :total="listState.listTotal"
            :page-size="listState.pageSize"
            :current-page="listState.currentPage"
            :disabled="listState.listLoading"
            @current-change="handlePageChange"
          />
        </div>
      </div>
    </template>

    <SummaryFormViewDialog
      v-model:visible="formViewState.visible"
      :loading="formViewState.loading"
      :error="formViewState.error"
      :data="formViewState.data"
      :period-label="assessmentContextLabel"
      @retry="retryFormView"
      @close="resetFormViewSurface"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 当期考核结果汇总页（T-0040：/performance/summaries，name PerfV2Summary）
 *
 * 对照旧 `src/views/performance/v2/summary/Summary.vue`（934 行，基准 76d3468）：
 * 查询条件仅「考核周期」一个下拉，列表请求只带 { page, pageSize }；状态机 /
 * 行分类 / 信封校验 / 评语解析在 composables/summaryModel；导出交付在
 * composables/useSummaryExport + api（公共下载通道）；考核表弹窗为只读快照
 * （VFormJsonRenderer）。周期发现 entryClass=HISTORY（按路由 path 推导）。
 */
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { discoverPeriods } from '@/api/performance-v2-hr/summary'
import { usePermission } from '@/core/permission'
import { formatHandlingPeriodLabel } from '@/modules/performance-shared/periodDiscovery'
import { isSummaryDeniedError, pageErrorText } from '@/modules/performance-shared/resultReasons'
import { usePeriodDiscovery } from '@/modules/performance-shared/usePeriodDiscovery'
import SummaryExpandPanel from '../components/SummaryExpandPanel.vue'
import SummaryFormViewDialog from '../components/SummaryFormViewDialog.vue'
import {
  formatPeriodLabel,
  summaryCellText,
  SUMMARY_TABLE_COLUMNS
} from '../composables/summaryDisplay'
import {
  summaryStatusLabel,
  summaryStatusTagType,
  type SummaryRowDisplay
} from '../composables/summaryModel'
import { SUMMARY_ERROR_TEXTS, useSummaryList } from '../composables/useSummaryList'
import { useSummaryExport } from '../composables/useSummaryExport'
import { useSummaryFormView } from '../composables/useSummaryFormView'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()

// 旧组件 name: 'PerfV2Summary'（Summary.vue:389）
defineOptions({ name: 'PerfV2Summary' })

// 权限（旧 :461-467）：导出按钮叠加独立导出权限，仅读权限永不显示
const canRead = hasPermission('perf:result:read')
const canExport = canRead && hasPermission('perf:result:export')

// 周期发现（HISTORY）：选中周期只能来自发现结果，绝不按当天推断
const period = usePeriodDiscovery({
  discover: discoverPeriods,
  route,
  onPeriodChanged: handlePeriodChanged
})

const {
  state: listState,
  resetListSurface,
  loadFirstPage,
  handlePageChange
} = useSummaryList({
  getPeriod: () => period.getPeriodParams(),
  hasValidPeriod: () => period.hasValidPeriod.value
})
const {
  state: exportState,
  resetExportSurface,
  handleExportSummaries
} = useSummaryExport({
  hasValidPeriod: () => period.hasValidPeriod.value
})
const {
  state: formViewState,
  openFormView,
  retryFormView,
  resetFormViewSurface
} = useSummaryFormView({
  getPeriod: () => period.getPeriodParams(),
  hasValidPeriod: () => period.hasValidPeriod.value
})

const periodDiscovery = period.periodDiscovery
const periodReady = period.periodReady
const noPeriodsAvailable = period.noPeriodsAvailable
const hasValidPeriod = period.hasValidPeriod
const assessmentContextLabel = computed(() => formatHandlingPeriodLabel(period.selectedPeriod))

const selectedPeriodValue = computed(() => {
  if (!period.selectedPeriod.periodType || !period.selectedPeriod.periodKey) return ''
  return period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
})

function goBack(): void {
  router.go(-1)
}

/** 周期切换：作废在途列表/导出/考核表并回第 1 页（旧 :614-618） */
function handlePeriodChanged(): void {
  resetListSurface()
  resetExportSurface()
  resetFormViewSurface()
  void loadFirstPage()
}

function handlePeriodSelectChange(value: string | number | boolean | object): void {
  if (!value) return
  const parts = String(value).split('|')
  period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
}

/** 周期发现重试：页面自持用户文案（旧 :596-607） */
function retryDiscovery(): Promise<unknown> {
  return period.loadDiscoveredPeriods().catch((error: unknown) => {
    if (isSummaryDeniedError(error)) {
      periodDiscovery.error = '无权限访问当期考核结果汇总周期'
      return
    }
    periodDiscovery.error = pageErrorText(error, SUMMARY_ERROR_TEXTS, '周期发现失败，请稍后重试')
  })
}

function handleExport(): void {
  void handleExportSummaries(() => period.getPeriodParams())
}

onMounted(() => {
  if (canRead) void retryDiscovery()
})
</script>

<style scoped lang="scss">
.summary-page {
  padding: 16px 20px 32px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 16px;
}

.page-title {
  margin: 0 0 4px;
}

.page-subtitle {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.period-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.period-select {
  width: 220px;
}

.page-alert {
  margin-bottom: 16px;
}

.export-scope-hint {
  margin: 0 0 12px;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.blocker-line {
  margin: 4px 0 0;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}

.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.result-panel {
  background: var(--card);
}

.pager-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
