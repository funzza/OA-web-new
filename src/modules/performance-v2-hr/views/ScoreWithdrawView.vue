<template>
  <div class="score-withdraw-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">评分撤回</h4>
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
          :disabled="!!unknownCommand || candidateLoading || executing"
          :monthly-available="handlingTypeAvailable('MONTHLY')"
          :quarterly-available="handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        />
      </div>
    </header>

    <div v-if="!canWithdraw" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有评分撤回的权限">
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
      <el-empty description="当前没有可撤回评分的考核周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <ScoreWithdrawFrozenAlerts
        :unknown-active="!!unknownCommand && !executeModal.visible"
        :review-required="reviewRequired"
        :review-refresh-in-flight="reviewRefreshInFlight"
        :review-refresh-failed="reviewRefreshFailed"
        :review-confirm-enabled="reviewConfirmEnabled"
        :executing="executing"
        @retry="retryUnknownCommand"
        @acknowledge="acknowledgeReview"
      />

      <div class="section-card">
        <div class="section-card-title">查询撤回目标</div>
        <p class="section-hint">
          按考核周期查询一条撤回目标：可按评分记录、按考核人批次或按员工整表撤回。一次撤回只针对一个目标，请先核对影响范围再执行。
        </p>
        <el-form label-position="top" size="small" :inline="false">
          <el-row :gutter="12">
            <el-col :span="8">
              <el-form-item label="撤回范围" required>
                <el-select
                  v-model="lookupScope"
                  size="small"
                  class="full-width"
                  :disabled="!!unknownCommand || reviewRequired"
                >
                  <el-option label="单条评分记录" value="ONE_COPY"></el-option>
                  <el-option label="按考核人批次" value="BATCH_BY_EVALUATOR"></el-option>
                  <el-option label="按员工整表" value="WHOLE_EMPLOYEE"></el-option>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item :label="lookupLabel" required>
                <el-input
                  v-model="lookupIdInput"
                  size="small"
                  :placeholder="lookupPlaceholder"
                  :disabled="!!unknownCommand || reviewRequired"
                  @input="onLookupInputChanged"
                ></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="操作">
                <el-button
                  size="small"
                  type="primary"
                  :loading="candidateLoading"
                  :disabled="!!unknownCommand || reviewRequired || !canLookupNow"
                  @click="lookupCandidate"
                  >查询</el-button
                >
                <el-button
                  size="small"
                  :disabled="candidateLoading || !!unknownCommand"
                  @click="resetLookup"
                >
                  重置
                </el-button>
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </div>

      <div
        v-if="candidateLoading"
        v-loading="true"
        element-loading-text="查询撤回候选..."
        class="state-block"
      ></div>

      <el-alert
        v-else-if="candidateError"
        :title="candidateError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="lookupCandidate">重试</el-button>
      </el-alert>

      <div v-else-if="candidate" class="candidate-section">
        <div class="section-card">
          <div class="section-card-title">撤回目标与影响范围</div>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="撤回范围">
              {{ scopeLabel(candidate.scope) }}
            </el-descriptions-item>
            <el-descriptions-item label="目标">{{
              formatSelectorText(candidate)
            }}</el-descriptions-item>
            <el-descriptions-item label="条目数">{{ candidate.items.length }}</el-descriptions-item>
          </el-descriptions>
          <div class="mt-15">
            <h6 class="items-title">受影响的评分记录</h6>
            <ScoreWithdrawItemsTable :items="candidate.items" />
          </div>
        </div>

        <div class="section-card mt-15">
          <div class="section-card-title">撤回确认</div>
          <el-form label-position="top" size="small">
            <el-form-item label="撤回原因" required>
              <el-input
                v-model="formReason"
                type="textarea"
                :rows="3"
                placeholder="请填写撤回原因（必填）"
                :disabled="!!unknownCommand || reviewRequired"
                @input="onReasonInputChanged"
              ></el-input>
            </el-form-item>
          </el-form>

          <ScoreWithdrawPreviewCard v-if="preview" :preview="preview" class="mt-15" />

          <div class="drawer-footer mt-15">
            <el-button
              size="small"
              :disabled="previewing || executing"
              @click="resetWithdrawContext"
            >
              重置撤回上下文
            </el-button>
            <el-button
              size="small"
              type="primary"
              plain
              :loading="previewing"
              :disabled="executing || !!unknownCommand || reviewRequired || !canPreviewButton"
              @click="previewAction"
              >预览撤回</el-button
            >
            <el-button
              size="small"
              type="success"
              :loading="executing"
              :disabled="previewing || !!unknownCommand || reviewRequired || !canExecuteButton"
              @click="openExecuteModalAction"
              >确认执行</el-button
            >
          </div>
        </div>
      </div>

      <div v-else class="state-block">
        <el-empty description="请选择撤回范围并输入编号查询撤回目标">
          <p class="empty-hint">撤回目标需精确指定：按评分记录、按考核人批次或按员工整表查询。</p>
        </el-empty>
      </div>
    </template>

    <ScoreWithdrawExecuteDialog
      v-model:visible="executeModal.visible"
      v-model:confirmed="executeModal.confirmed"
      :executing="executing"
      :retrying="!!unknownCommand && unknownCommand.action === 'execute'"
      :show-content="!!candidate && !!preview"
      :period-label="formatPeriodLabel(selectedPeriod)"
      :scope-text="candidate ? scopeLabel(candidate.scope) : ''"
      :selector-text="candidate ? formatSelectorText(candidate) : ''"
      :reason="formReason"
      @confirm="confirmExecuteAction"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 评分撤回页（T-0040）
 *
 * 移植自旧 `src/views/performance/v2/scoreWithdraw/ScoreWithdraw.vue`
 * （只读参照 76d3468 基准，910 行）：本视图只承载模板与装配，状态机见
 * ../composables/useScoreWithdraw.ts（候选读取/执行冻结分见
 * useWithdrawCandidate.ts、useWithdrawExecute.ts），纯函数见
 * scoreWithdrawModel.ts / scoreWithdrawCommand.ts。
 * entryClass=HANDLING，权限 perf:score:withdraw。
 * 适配差异：element-ui slot 语法改 Element Plus 具名插槽；旧页状态列为纯文本
 * （withdrawStatusLabel），不复用 V1 枚举驱动的 PerformanceStatusTag。
 */
import { useRoute, useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import { useScoreWithdraw } from '../composables/useScoreWithdraw'
import { formatSelectorText, scopeLabel } from '../composables/scoreWithdrawModel'
import ScoreWithdrawItemsTable from '../components/ScoreWithdrawItemsTable.vue'
import ScoreWithdrawPreviewCard from '../components/ScoreWithdrawPreviewCard.vue'
import ScoreWithdrawExecuteDialog from '../components/ScoreWithdrawExecuteDialog.vue'
import ScoreWithdrawFrozenAlerts from '../components/ScoreWithdrawFrozenAlerts.vue'

defineOptions({ name: 'PerfV2ScoreWithdraw' })

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()

const {
  periodDiscovery,
  selectedPeriod,
  formatPeriodLabel,
  hasValidPeriod,
  noPeriodsAvailable,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeAvailable,
  handlingTypeUnavailableText,
  canWithdraw,
  lookupScope,
  lookupIdInput,
  candidateLoading,
  candidateError,
  candidate,
  formReason,
  preview,
  previewing,
  executing,
  reviewRequired,
  unknownCommand,
  executeModal,
  lookupLabel,
  lookupPlaceholder,
  canLookupNow,
  canPreviewButton,
  canExecuteButton,
  reviewRefreshInFlight,
  reviewRefreshFailed,
  reviewConfirmEnabled,
  init,
  retryDiscovery,
  onHandlingTypeSwitch,
  switchHandlingPeriod,
  onLookupInputChanged,
  lookupCandidate,
  resetLookup,
  resetWithdrawContext,
  onReasonInputChanged,
  previewAction,
  openExecuteModalAction,
  confirmExecuteAction,
  retryUnknownCommand,
  acknowledgeReview
} = useScoreWithdraw({ route, hasPermission })

init()

function goBack(): void {
  router.go(-1)
}
</script>

<style scoped lang="scss">
.score-withdraw-page {
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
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

.empty-hint {
  margin-top: 5px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.section-card {
  margin-bottom: 15px;
  padding: 15px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--card);
}

.section-card-title {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.section-hint {
  margin-bottom: 12px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.full-width {
  width: 100%;
}

.mt-15 {
  margin-top: 15px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.items-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
}
</style>
