<template>
  <div class="progress-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">员工考核进度</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{ assessmentContextLabel }}</span>
        <span class="page-subtitle">按员工当前所属部门归组，展示自评与考核人评分提交情况。</span>
      </div>
      <div v-if="periodReady && period.periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          :model-value="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="list.listLoading"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="item in period.periodDiscovery.items"
            :key="item.periodType + '|' + item.periodKey"
            :label="formatPeriodLabel(item)"
            :value="item.periodType + '|' + item.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看员工考核进度的权限">
        <template #extra>
          <el-button type="primary" @click="router.go(-1)">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="period.periodDiscovery.loading"
      v-loading="true"
      element-loading-text="加载周期信息..."
      class="state-block"
    ></div>

    <el-alert
      v-else-if="period.periodDiscovery.error"
      :title="period.periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可查看员工考核进度的考核周期">
        <p class="empty-hint">请联系管理员确认考核周期已建立并配置。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <ProgressOverviewCard :rows="list.rows" :total-count="list.listTotal" />

      <ProgressReminderPanel
        v-if="canUrge"
        v-model:event-type="reminder.reminderEventType"
        :submitting="reminder.reminderSubmitting"
        :error="reminder.reminderError"
        :unknown="reminder.reminderUnknown"
        :result="reminder.reminderResult"
        :retry-available="reminder.reminderRetryAvailable"
        :failure-detail="reminder.reminderFailureDetail"
        :failure-text="reminder.reminderFailureText"
        :failure-rows="reminder.reminderFailureRows"
        :event-options="reminder.reminderEventOptions"
        @dispatch="reminder.requestReminderDispatch()"
        @retry="reminder.retryReminderDispatch()"
      />

      <ProgressFilterBar
        v-model:org-value="list.orgFilterValue"
        v-model:progress-value="list.progressFilterValue"
        v-model:evaluator-value="list.evaluatorFilterValue"
        :org-options="list.orgOptions"
        :evaluator-options="list.evaluatorOptions"
        :options-loading="list.optionsLoading"
        :options-error="list.optionsError"
        :list-loading="list.listLoading"
        @changed="list.loadFirstPage()"
        @reset="list.handleResetFilters()"
      />

      <el-alert
        v-if="list.optionsError"
        :title="list.optionsError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p class="empty-hint">
          部门与考核人筛选选项加载失败；当前周期员工列表仍可查看。请重试加载选项。
        </p>
        <el-button size="small" @click="list.loadEmployeeOptions()">重试</el-button>
      </el-alert>

      <el-alert
        v-if="list.evaluatorFilterSet() && !list.listLoading && !list.listError"
        title="已按考核人筛选：仅展示该考核人负责的员工；员工整体考核进度与全部考核人评分明细保持不变。"
        type="info"
        :closable="false"
        show-icon
        class="page-alert"
      ></el-alert>

      <div
        v-if="list.listLoading"
        v-loading="true"
        element-loading-text="加载员工考核进度..."
        class="state-block"
      ></div>

      <div v-else-if="list.listDenied" class="state-block">
        <el-result icon="warning" title="无访问权限" sub-title="您没有查看该周期员工考核进度的权限">
          <template #extra>
            <el-button type="primary" @click="router.go(-1)">返回</el-button>
          </template>
        </el-result>
      </div>

      <el-alert
        v-else-if="list.listPeriodInvalid"
        :title="list.listError || ''"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p class="empty-hint">所选考核周期无效或不可用，请重新发现并选择有效的考核周期。</p>
        <el-button size="small" @click="retryDiscovery">重新发现周期</el-button>
      </el-alert>

      <el-alert
        v-else-if="list.listError"
        :title="list.listError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p v-if="list.listFilterInvalid" class="empty-hint">筛选条件无效，请重新选择。</p>
        <el-button v-if="list.listFilterInvalid" size="small" @click="list.handleResetFilters()"
          >重置筛选</el-button
        >
        <el-button v-else size="small" @click="list.loadFirstPage()">重试</el-button>
      </el-alert>

      <div v-else-if="list.rows.length === 0" class="state-block">
        <el-empty
          v-if="list.hasActiveEmployeeFilters()"
          description="没有匹配当前筛选条件的员工考核进度"
        >
          <p class="empty-hint">可调整或重置筛选条件后重新查看；重置不会改变任何完成标签。</p>
          <el-button size="small" @click="list.handleResetFilters()">重置筛选</el-button>
        </el-empty>
        <el-empty v-else description="当前周期暂无员工考核进度">
          <p class="empty-hint">当前周期的授权范围内暂无员工考核进度数据。</p>
        </el-empty>
      </div>

      <ProgressEmployeeTable
        v-else
        :rows="list.rows"
        :total="list.listTotal"
        :page-size="list.pageSize"
        :current-page="list.currentPage"
        :list-loading="list.listLoading"
        :evaluator-filter-value="list.evaluatorFilterValue"
        @page-change="list.handlePageChange"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 考核进度页（T-0040，/performance/progress，旧 Progress.vue 1254 行移植）
 *
 * 页面装配：usePeriodDiscovery（entryClass=HISTORY，由共享层按路由解析）+
 * useProgressList（列表/options 状态机）+ useReminderDispatch（人工催办幂等
 * 语义）+ 三个展示子组件。权限：读 perf:progress:read、催办
 * perf:reminder:dispatch（旧 :588-589 checkCurrActionAuthed）。
 */
import { computed, onMounted, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { discoverProgressPeriods } from '@/api/performance-v2-hr/progress'
import { usePeriodDiscovery } from '@/modules/performance-shared/usePeriodDiscovery'
import {
  formatHandlingPeriodLabel,
  formatPeriodSuffixLabel
} from '@/modules/performance-shared/periodDiscovery'
import { isProgressDeniedError } from '@/modules/performance-shared/resultReasons'
import type { DiscoveredPeriod } from '@/modules/performance-shared/periodDiscoveryTypes'
import { useProgressList, type ProgressListController } from '../composables/useProgressList'
import {
  useReminderDispatch,
  type ReminderDispatchController
} from '../composables/useReminderDispatch'
import ProgressOverviewCard from '../components/ProgressOverviewCard.vue'
import ProgressReminderPanel from '../components/ProgressReminderPanel.vue'
import ProgressFilterBar from '../components/ProgressFilterBar.vue'
import ProgressEmployeeTable from '../components/ProgressEmployeeTable.vue'

// 旧组件 name: 'PerfV2Progress'（Progress.vue:481），与本模块兄弟页面惯例一致
defineOptions({ name: 'PerfV2Progress' })

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()
const canRead = hasPermission('perf:progress:read')
const canDispatch = hasPermission('perf:reminder:dispatch')

/** 周期切换：作废催办/选项/列表三面并重载（旧 onPeriodChanged :686-692） */
function handlePeriodChanged(): void {
  reminder.resetReminderSurface()
  list.resetOptionsSurface()
  list.resetListSurface()
  list.loadEmployeeOptions()
  list.loadProgress(1)
}

let list!: ProgressListController
let reminder!: ReminderDispatchController
const period = reactive(
  usePeriodDiscovery({
    discover: discoverProgressPeriods,
    route,
    onPeriodChanged: handlePeriodChanged
  })
)
list = useProgressList({
  hasValidPeriod: () => period.hasValidPeriod,
  getPeriodParams: () => period.getPeriodParams()
})
reminder = useReminderDispatch({
  canUrge: () => canDispatch && period.hasValidPeriod,
  getPeriodParams: () => period.getPeriodParams(),
  reloadListFirstPage: () => {
    list.loadProgress(1)
  }
})

const hasValidPeriod = computed(() => period.hasValidPeriod)
const periodReady = computed(() => period.periodReady)
const noPeriodsAvailable = computed(() => period.noPeriodsAvailable)
const canUrge = computed(() => canDispatch && period.hasValidPeriod)

/** 页头周期语境（旧 assessmentContextLabel = formatHandlingPeriodLabel，:615） */
const assessmentContextLabel = computed(() => formatHandlingPeriodLabel(period.selectedPeriod))

/** 选中周期下拉值（periodType|periodKey 拼接，旧 :579-585） */
const selectedPeriodValue = computed(() => {
  if (!period.selectedPeriod.periodType || !period.selectedPeriod.periodKey) return ''
  return period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
})

/** 下拉项文案（label 优先，月度/季度后缀兜底） */
function formatPeriodLabel(item: DiscoveredPeriod): string {
  return formatPeriodSuffixLabel(item)
}

/** 周期下拉切换：按拼接值回发现项应用（旧 :680-685） */
function handlePeriodSelectChange(value: string | number | boolean | object): void {
  if (!value) return
  const parts = String(value).split('|')
  period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
}

/** 周期发现重试：拒绝读取映射为无权限文案（旧 retryDiscovery :672-679） */
function retryDiscovery(): Promise<unknown> {
  return period.loadDiscoveredPeriods().catch((error: unknown) => {
    if (isProgressDeniedError(error)) {
      period.periodDiscovery.error = '无权限访问考核进度周期'
    }
  })
}

onMounted(() => {
  if (canRead) {
    retryDiscovery()
  }
})
</script>

<style scoped lang="scss">
.progress-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.page-title {
  margin: 0 0 4px;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}
.page-subtitle {
  display: block;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.period-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}
.period-select {
  width: 220px;
}
.state-block {
  min-height: 240px;
  padding: 40px 24px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.page-alert {
  margin-bottom: 0;
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}
</style>
