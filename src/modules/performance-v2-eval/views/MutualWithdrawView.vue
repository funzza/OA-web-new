<template>
  <div class="mutual-withdraw-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门互评撤回</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="canWithdraw" class="period-selector">
        <HandlingPeriodTypeSwitch
          :active-type="activeHandlingType"
          :periods="periodDiscovery.items"
          :selected-period="selectedPeriod"
          :pending="handlingTypeBusy"
          :disabled="!!unknownCommand || candidatesLoading || executing"
          :monthly-available="handlingTypeAvailable('MONTHLY')"
          :quarterly-available="handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        ></HandlingPeriodTypeSwitch>
      </div>
    </header>

    <!-- 主状态链顺序固定（旧 MutualWithdraw.vue:24-55）：
         无权限 → 发现 loading → 发现 error → 无可办理周期 → 未选中周期 → 主内容 -->
    <div v-if="!canWithdraw" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有部门互评撤回的权限">
        <template #extra>
          <el-button type="primary" @click="router.go(-1)">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      element-loading-text="加载周期信息..."
      class="state-block"
    ></div>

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
      <el-empty description="当前没有可撤回互评的考核周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <!-- unknownCommand 冻结横幅（旧 :56-66）：仅「重试原命令」可走 -->
      <el-alert
        v-if="unknownCommand && !executeModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次互评撤回结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次撤回结果未确认，重试不会重复撤回。在结果确认前，切换周期或修改内容不会另开一次撤回。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="executing"
          @click="retryUnknownCommand"
          >重试原命令</el-button
        >
      </el-alert>

      <!-- reviewRequired 横幅（旧 :68-86）：标题与提示按刷新状态三分支 -->
      <el-alert
        v-if="reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '互评批次或预览已更新，请重新预览后再撤回'
        "
      >
        <p v-if="reviewRefreshInFlight" class="frozen-hint">
          正在重新读取撤回候选，完成后才能继续核对。
        </p>
        <p v-else-if="reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          撤回候选已重新读取。请重新预览并确认后再撤回；这次会按新的操作处理。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :disabled="!reviewConfirmEnabled"
          @click="acknowledgeReview"
          >我已重新核对</el-button
        >
      </el-alert>

      <WithdrawCandidatesCard
        :candidates="candidates"
        :loading="candidatesLoading"
        :error="candidatesError"
        :unknown-command="!!unknownCommand"
        @retry="retryLoadCandidates"
        @refresh="retryLoadCandidates"
        @open="openCandidate"
      />
    </template>

    <WithdrawDetailDrawer
      :visible="drawerVisible"
      :title="drawerTitle"
      :item="openCandidateItem"
      :reason="formReason"
      :reason-disabled="!!unknownCommand || reviewRequired"
      :preview="preview"
      :can-preview-button="canPreviewButton"
      :can-execute-button="canExecuteButton"
      :previewing="previewing"
      :executing="executing"
      :unknown-command="!!unknownCommand"
      :review-required="reviewRequired"
      @update:visible="drawerVisible = $event"
      @update:reason="formReason = $event"
      @reason-input="onReasonInputChanged"
      @close="drawerVisible = false"
      @preview="previewAction"
      @open-execute-modal="openExecuteModalAction"
    />

    <WithdrawExecuteDialog
      :visible="executeModal.visible"
      :confirmed="executeModal.confirmed"
      :item="openCandidateItem"
      :period-label="formatPeriodLabel(selectedPeriod)"
      :reason="formReason"
      :preview="preview"
      :executing="executing"
      :unknown-command-action="unknownCommand ? unknownCommand.action : null"
      @update:visible="executeModal.visible = $event"
      @update:confirmed="executeModal.confirmed = $event"
      @cancel="executeModal.visible = false"
      @confirm="confirmExecuteAction"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 部门互评撤回视图（任务卡 T-0039，路由 /performance/department/mutual-withdraw）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * （只读参照 76d3468 基准，884 行），状态编排收口至
 * composables/useMutualWithdrawPage.ts，模板大块拆入
 * components/mutualWithdraw/ 子组件，本视图仅做状态链与装配（视图薄化）。
 * 无权限整页 el-result 且不发起任何请求；无打印、无导出行为。
 */
import { useRouter } from 'vue-router'
import { HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import WithdrawCandidatesCard from '../components/mutualWithdraw/WithdrawCandidatesCard.vue'
import WithdrawDetailDrawer from '../components/mutualWithdraw/WithdrawDetailDrawer.vue'
import WithdrawExecuteDialog from '../components/mutualWithdraw/WithdrawExecuteDialog.vue'
import { useMutualWithdrawPage } from '../composables/useMutualWithdrawPage'

// 组件名与旧页面 name 逐字一致（旧 MutualWithdraw.vue:358）
defineOptions({ name: 'PerfV2MutualWithdraw' })

const router = useRouter()

const {
  // 周期发现面
  periodDiscovery,
  selectedPeriod,
  hasValidPeriod,
  noPeriodsAvailable,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeUnavailableText,
  handlingTypeAvailable,
  switchHandlingPeriod,
  // 页面状态
  canWithdraw,
  candidates,
  candidatesLoading,
  candidatesError,
  openCandidateItem,
  formReason,
  preview,
  previewing,
  executing,
  reviewRequired,
  unknownCommand,
  drawerVisible,
  executeModal,
  // 展示计算属性
  drawerTitle,
  canPreviewButton,
  canExecuteButton,
  reviewRefreshInFlight,
  reviewRefreshFailed,
  reviewConfirmEnabled,
  // 动作
  retryDiscovery,
  retryLoadCandidates,
  onHandlingTypeSwitch,
  openCandidate,
  previewAction,
  openExecuteModalAction,
  confirmExecuteAction,
  retryUnknownCommand,
  acknowledgeReview,
  onReasonInputChanged,
  // 格式化
  formatPeriodLabel
} = useMutualWithdrawPage()
</script>

<style scoped lang="scss">
.mutual-withdraw-page {
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--table-border);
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
  margin-top: 5px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
