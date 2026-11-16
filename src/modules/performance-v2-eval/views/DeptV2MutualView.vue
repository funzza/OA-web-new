<template>
  <div class="mutual-evaluation-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门互评</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="canRead" class="period-selector">
        <HandlingPeriodTypeSwitch
          :active-type="activeHandlingType"
          :periods="periodDiscovery.items"
          :selected-period="selectedPeriod"
          :pending="handlingTypeBusy"
          :disabled="!!unknownCommand || savingCard || submitting"
          :monthly-available="handlingTypeAvailable('MONTHLY')"
          :quarterly-available="handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        />
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门互评任务的权限">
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
      <el-empty description="当前没有可办理的互评周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期" />
    </div>

    <template v-else>
      <el-alert
        v-if="unknownCommand && !submitModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次操作结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次操作结果未确认，重试不会重复执行。在结果确认前，切换周期或修改内容不会另开一次操作。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="savingCard || submitting"
          @click="onRetryUnknownCommand"
          >重试原命令</el-button
        >
      </el-alert>

      <el-alert
        v-if="reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '互评任务或卡片已被更新，请重新核对后再操作'
        "
      >
        <p v-if="reviewRefreshInFlight" class="frozen-hint">
          正在重新读取互评任务和卡片，完成后才能继续核对。
        </p>
        <p v-else-if="reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          互评任务和卡片已重新读取。请确认当前内容后再保存或报送；这次会按新的操作处理。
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

      <div
        v-if="evaluationsLoading"
        v-loading="true"
        element-loading-text="加载互评任务..."
        class="state-block"
      />

      <el-alert
        v-else-if="evaluationsError"
        :title="evaluationsError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="retryEvaluations">重试</el-button>
      </el-alert>

      <div v-else-if="!batches || batches.length === 0" class="state-block">
        <el-empty description="当前周期没有分配给您的互评任务">
          <p class="empty-hint">这里只显示分配给您的互评任务。</p>
        </el-empty>
      </div>

      <template v-else>
        <MutualBatchSection
          v-for="batch in batches"
          :key="batch.batchId"
          :batch="batch"
          :card-edits="cardEdits"
          :inputs-disabled="inputsDisabledFor(batch)"
          :can-save-card="(card: MutualCardView) => canSaveCardFor(batch, card)"
          :submit-disabled="!canSubmitBatchFor(batch)"
          :refresh-disabled="refreshDisabled"
          :saving-org-id="savingOrgId"
          :submitting="submitting"
          :footer-kind="footerKindFor(batch)"
          @edit-level="(orgId: number, levelCode: string) => setCardLevel(orgId, levelCode)"
          @edit-comment="(orgId: number, comment: string) => setCardComment(orgId, comment)"
          @save="(card: MutualCardView) => saveCard(batch, card)"
          @refresh="retryEvaluations"
          @submit="openSubmitModal(batch)"
        />
      </template>
    </template>

    <MutualSubmitDialog
      :visible="submitModal.visible"
      :batch="activeBatch"
      :confirmed="submitModal.confirmed"
      :submitting="submitting"
      :unknown-submit="isUnknownSubmit"
      :unknown-command-active="!!unknownCommand"
      @update:visible="submitModal.visible = $event"
      @update:confirmed="submitModal.confirmed = $event"
      @confirm="confirmSubmit"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 部门互评视图（任务卡 T-0039，路由 /performance/department/mutual）
 *
 * 对照旧 src/views/performance/v2/mutualEvaluation/MutualEvaluation.vue
 * （只读参照，808 行）：主状态是一条严格顺序的 v-else-if 链（无权限→周期
 * 发现 loading→发现 error→无周期→未选周期→主内容，旧 :24-55），主内容内
 * 依次叠加冻结横幅与待重新核对横幅（旧 :56-86）；批次/卡片表格与报送弹窗
 * 拆入 components/mutualEvaluation/ 子组件，状态编排全部下沉
 * useMutualEvaluation composable（本组件尽量薄）。
 */
import { useRouter } from 'vue-router'
import { HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import MutualBatchSection from '../components/mutualEvaluation/MutualBatchSection.vue'
import MutualSubmitDialog from '../components/mutualEvaluation/MutualSubmitDialog.vue'
import { useMutualEvaluation } from '../composables/useMutualEvaluation'
import type { MutualCardView } from '../types/mutualEvaluation'

const router = useRouter()

const {
  canRead,
  periodDiscovery,
  selectedPeriod,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeAvailable,
  handlingTypeUnavailableText,
  switchHandlingPeriod,
  noPeriodsAvailable,
  hasValidPeriod,
  unknownCommand,
  savingCard,
  submitting,
  savingOrgId,
  batches,
  cardEdits,
  evaluationsLoading,
  evaluationsError,
  reviewRequired,
  reviewRefreshInFlight,
  reviewRefreshFailed,
  reviewConfirmEnabled,
  refreshDisabled,
  isUnknownSubmit,
  activeBatch,
  submitModal,
  formatPeriodLabel,
  retryDiscovery,
  onHandlingTypeSwitch,
  retryEvaluations,
  setCardLevel,
  setCardComment,
  inputsDisabledFor,
  footerKindFor,
  canSaveCardFor,
  canSubmitBatchFor,
  saveCard,
  openSubmitModal,
  confirmSubmit,
  retryUnknownCommand,
  acknowledgeReview
} = useMutualEvaluation()

/** 无权限态返回按钮（旧 $router.go(-1)，页面 :27） */
function goBack(): void {
  router.back()
}

/** 「重试原命令」按钮：save 以同 body+同 key 重放；submit 重开弹窗（旧 :651-682） */
function onRetryUnknownCommand(): void {
  void retryUnknownCommand()
}
</script>

<style scoped lang="scss">
.mutual-evaluation-page {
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
  font-size: 20px;
  font-weight: 600;
  color: var(--text);
}
.page-subtitle {
  font-size: var(--font-size-caption);
  color: var(--perf-neutral-text);
  margin-top: 4px;
  display: block;
}
.period-selector {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}
.state-block {
  padding: 40px 0;
}
.page-alert {
  margin-bottom: 16px;
}
.frozen-hint,
.empty-hint {
  margin: 4px 0 8px 0;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}
</style>
