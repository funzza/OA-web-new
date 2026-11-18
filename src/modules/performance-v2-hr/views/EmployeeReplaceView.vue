<template>
  <div class="employee-replace-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">员工考评人替换</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="canReplace" class="period-selector">
        <HandlingPeriodTypeSwitch
          :active-type="activeHandlingType"
          :periods="periodDiscovery.items"
          :selected-period="selectedPeriod"
          :pending="handlingTypeBusy"
          :disabled="Boolean(replace.unknownCommand.value) || replace.executing.value"
          :monthly-available="handlingTypeAvailable('MONTHLY')"
          :quarterly-available="handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        />
      </div>
    </header>

    <div v-if="!canReplace" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有员工考评人替换的权限">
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
      <el-empty description="当前没有可替换考评人的考核周期">
        <p class="empty-hint">
          请使用系统给出的考核周期，页面不会按今天自动选期，也不会沿用员工配置页的筛选。
        </p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期" />
    </div>

    <template v-else>
      <el-alert
        v-if="replace.unknownCommand.value && !replace.executeModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次替换结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次替换结果未确认，重试不会重复替换。在结果确认前，切换周期、员工或修改内容不会另开一次替换。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="replace.executing.value"
          @click="replace.retryUnknownCommand()"
          >重试原命令</el-button
        >
      </el-alert>

      <el-alert
        v-if="replace.reviewRequired.value"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          replace.reviewRefreshFailed.value
            ? '刷新失败，页面保持冻结'
            : '考评人信息或预览已更新，请重新预览后再替换'
        "
      >
        <p v-if="replace.reviewRefreshInFlight.value" class="frozen-hint">
          正在重新读取本期考评人，完成后才能继续核对。
        </p>
        <p v-else-if="replace.reviewRefreshFailed.value" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          本期考评人已重新读取。请重新预览并确认后再替换；这次会按新的操作处理。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :disabled="!replace.reviewConfirmEnabled.value"
          @click="replace.acknowledgeReview()"
          >我已重新核对</el-button
        >
      </el-alert>

      <EmployeeReplaceQueryCard
        v-model:staff-query="replace.staffQuery.value"
        :selected-staff-id="replace.selectedStaffId.value"
        :selected-staff-name="replace.selectedStaffName.value"
        :snapshot-loading="replace.snapshotLoading.value"
        :can-lookup-now="replace.canLookupNow.value"
        :disabled="replace.inputFrozen.value"
        :unknown-frozen="Boolean(replace.unknownCommand.value)"
        :fetch-suggestions="replace.fetchStaffCandidates"
        @staff-select="replace.handleStaffSelect"
        @search="replace.lookupSnapshot"
        @reset="replace.resetSnapshot"
      />

      <div
        v-if="replace.snapshotLoading.value"
        v-loading="true"
        element-loading-text="正在查询考评人..."
        class="state-block"
      />

      <el-alert
        v-else-if="replace.snapshotError.value"
        :title="replace.snapshotError.value"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="replace.lookupSnapshot">重试</el-button>
      </el-alert>

      <div v-else-if="replace.snapshot.value" class="snapshot-section">
        <EmployeeReplaceSnapshotCard
          :snapshot="replace.snapshot.value"
          :disabled="replace.inputFrozen.value"
          @select-from="replace.selectFromEvaluator"
        />
        <EmployeeReplaceConfirmCard
          v-model:from-evaluator-id="replace.fromEvaluatorId.value"
          v-model:to-query="replace.toQuery.value"
          v-model:form-reason="replace.formReason.value"
          :snapshot="replace.snapshot.value"
          :to-evaluator-id="replace.toEvaluatorId.value"
          :to-evaluator-name="replace.toEvaluatorName.value"
          :disabled="replace.inputFrozen.value"
          :unknown-frozen="Boolean(replace.unknownCommand.value)"
          :review-required="replace.reviewRequired.value"
          :preview="replace.preview.value"
          :preview-view="replace.previewView.value"
          :missing-impact-summary="replace.missingImpactSummary.value"
          :previewing="replace.previewing.value"
          :executing="replace.executing.value"
          :can-preview-button="replace.canPreviewButton.value"
          :can-execute-button="replace.canExecuteButton.value"
          :fetch-suggestions="replace.fetchToCandidates"
          @from-change="replace.onFromChanged"
          @to-select="replace.handleToSelect"
          @reason-input="replace.onReasonInputChanged"
          @reset-context="replace.resetReplaceContext"
          @preview="replace.previewAction"
          @execute="replace.openExecuteModalAction"
        />
      </div>

      <div v-else class="state-block">
        <el-empty description="请输入员工编号后查询。系统只显示该员工本期的考评人，不会猜测。" />
      </div>
    </template>

    <EmployeeReplaceExecuteDialog
      v-model:visible="replace.executeModal.visible"
      v-model:confirmed="replace.executeModal.confirmed"
      :has-snapshot="Boolean(replace.snapshot.value)"
      :preview="replace.preview.value"
      :preview-view="replace.previewView.value"
      :missing-impact-summary="replace.missingImpactSummary.value"
      :form-reason="replace.formReason.value"
      :period-label="formatPeriodLabel(selectedPeriod)"
      :executing="replace.executing.value"
      :unknown-command="replace.unknownCommand.value"
      @confirm="replace.confirmExecuteAction"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考评人替换页（T-0040，/performance/assignment/employee-replace）
 * 对照旧前端：src/views/performance/v2/employeeReplace/EmployeeReplace.vue
 * （只读参照，1034 行，行为零改动；模板拆分为 4 个子组件以符合单文件 ≤400 行）。
 *
 * 装配：usePeriodDiscovery（entryClass=HANDLING，本页路由路径命中）+
 * useEmployeeReplace（快照/预览/执行状态机）。冻结守卫经闭包延迟绑定，
 * 两个 composable 互相依赖时保持旧 mixin + 页面覆写的等价接线。
 */
import { useRoute, useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { discoverEmployeeReplacePeriods } from '@/api/performance-v2-hr/employee-replace'
import {
  formatHandlingPeriodLabel,
  HandlingPeriodTypeSwitch,
  isPermissionError,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import { useEmployeeReplace } from '../composables/useEmployeeReplace'
import type { EmployeeReplaceContext } from '../composables/useEmployeeReplace'
import EmployeeReplaceQueryCard from '../components/EmployeeReplaceQueryCard.vue'
import EmployeeReplaceSnapshotCard from '../components/EmployeeReplaceSnapshotCard.vue'
import EmployeeReplaceConfirmCard from '../components/EmployeeReplaceConfirmCard.vue'
import EmployeeReplaceExecuteDialog from '../components/EmployeeReplaceExecuteDialog.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()
// 按钮级权限（旧 :498-500 checkCurrActionAuthed）
const canReplace = hasPermission('perf:assignment:replace')

// 延迟绑定：周期 composable 需要页面冻结守卫，替换 composable 需要周期状态
let replace: EmployeeReplaceContext | null = null
const period = usePeriodDiscovery({
  discover: discoverEmployeeReplacePeriods,
  route,
  unknownCommand: () => Boolean(replace && replace.unknownCommand.value),
  beforePeriodChange: () => (replace ? replace.beforePeriodChangeGuard() : true),
  onPeriodChanged: () => {
    if (replace) replace.onPeriodChangedReset()
  }
})
replace = useEmployeeReplace({
  canReplace,
  hasValidPeriod: () => period.hasValidPeriod.value,
  selectedPeriod: () => period.selectedPeriod
})

const {
  hasValidPeriod,
  noPeriodsAvailable,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeUnavailableText,
  periodDiscovery,
  selectedPeriod,
  handlingTypeAvailable,
  switchHandlingPeriod,
  switchHandlingPeriodType,
  loadDiscoveredPeriods
} = period

// 旧 created（:491-496）：有权限才发起周期发现（retryDiscovery 仅原样转发，
// 无错误映射，与旧一致——见核对表九-2 登记）
if (canReplace) {
  void loadDiscoveredPeriods().catch(() => undefined)
}

function retryDiscovery(): void {
  void loadDiscoveredPeriods().catch(() => undefined)
}

/** 同页月/季切换（旧 :505-514）：权限失败与普通失败分别落周期错误文案 */
function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
  return switchHandlingPeriodType(periodType).catch(function (error) {
    if (isPermissionError(error)) {
      periodDiscovery.error = '无权限访问员工考评人替换周期'
      return undefined
    }
    periodDiscovery.error = pageErrorText(error, null, '切换考核周期失败，请稍后重试')
    return undefined
  })
}

const formatPeriodLabel = formatHandlingPeriodLabel

function goBack(): void {
  router.go(-1)
}
</script>

<style scoped lang="scss">
.employee-replace-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}

.page-subtitle {
  margin-left: 10px;
  font-size: var(--font-size-caption);
  color: var(--perf-neutral-text);
}

.period-selector {
  display: flex;
  align-items: center;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}

.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.frozen-hint {
  margin: 5px 0 8px 0;
  font-size: var(--font-size-caption);
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}

.mt-15 {
  margin-top: 15px;
}
</style>
