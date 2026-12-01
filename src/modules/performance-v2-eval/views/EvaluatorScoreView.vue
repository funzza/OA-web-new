<template>
  <div :ref="page.setPageRef" class="evaluator-score-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">员工绩效评分</h4>
        <span v-if="page.hasValidPeriod" class="page-subtitle">{{
          formatHandlingPeriodLabel(page.selectedPeriodItem || page.selectedPeriod)
        }}</span>
      </div>
      <div v-if="page.canRead" class="period-context">
        <HandlingPeriodTypeSwitch
          :active-type="page.activeHandlingType"
          :periods="page.periodDiscovery.items"
          :selected-period="page.selectedPeriod"
          :pending="page.handlingTypeBusy"
          :disabled="!!page.unknownCommand || page.saving || page.rejecting || page.submitting"
          :monthly-available="page.handlingTypeAvailable('MONTHLY')"
          :quarterly-available="page.handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="page.handlingTypeUnavailableText"
          @switch="page.onHandlingTypeSwitch"
          @period-change="page.switchHandlingPeriod"
        ></HandlingPeriodTypeSwitch>
      </div>
    </header>

    <div v-if="!page.canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看考核人评分任务的权限">
        <template #extra>
          <el-button type="primary" @click="router.go(-1)">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="page.periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <el-alert
      v-else-if="page.periodDiscovery.error"
      :title="page.periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="page.retryDiscovery()">重试</el-button>
    </el-alert>

    <div v-else-if="page.noPeriodsAvailable" class="state-block empty-card">
      <el-empty description="当前没有可办理的评分周期">
        <p class="empty-hint">仅显示已分配给您的评分周期，不会按当前日期推断。</p>
        <div class="empty-actions">
          <el-button type="primary" plain size="small" @click="goToHistoryResults">
            查看历史考核结果
          </el-button>
          <el-button size="small" @click="page.retryDiscovery()">重新刷新周期</el-button>
        </div>
      </el-empty>
    </div>

    <div v-else-if="page.periodAuthorityUnavailable" class="state-block">
      <el-empty :description="page.periodDiscovery.authorityUnavailableMessage || ''">
        <p class="empty-hint">当前办理周期已确定，不会改用其他周期。</p>
        <el-button size="small" @click="page.retryDiscovery()">重试</el-button>
      </el-empty>
    </div>

    <div v-else-if="!page.hasValidPeriod" class="state-block">
      <el-empty description="当前考核办理周期不可用"></el-empty>
    </div>

    <template v-else>
      <el-alert
        v-if="page.unknownCommand && !page.submitModal.visible && !page.rejectModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次操作结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次操作尚未确认。请重试这一次操作；切换员工或修改内容不会改成另一次操作。
        </p>
        <el-button size="small" type="primary" plain @click="page.retryUnknownCommand()"
          >重试这一次操作</el-button
        >
      </el-alert>

      <el-alert
        v-if="page.reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          page.reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '评分任务或表单已被更新，请重新核对后再操作'
        "
      >
        <p v-if="page.reviewRefreshInFlight" class="frozen-hint">
          正在重新读取评分任务和评分内容，完成后才能核对。
        </p>
        <p v-else-if="page.reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          已重新读取评分任务和评分内容。请确认当前内容后再保存、驳回或报送。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :disabled="!page.reviewConfirmEnabled"
          @click="page.acknowledgeReview()"
          >我已重新核对</el-button
        >
      </el-alert>

      <div
        v-if="page.assignmentsLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载评分任务..."
      ></div>

      <el-alert
        v-else-if="page.assignmentsError"
        :title="page.assignmentsError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="page.loadAssignments()">重试</el-button>
      </el-alert>

      <div
        v-else-if="!page.assignments || page.assignments.items.length === 0"
        class="state-block empty-card"
      >
        <el-empty description="当前周期没有分配给您的评分任务">
          <p class="empty-hint">可切换其他考核周期，或前往查看历史考核结果。</p>
          <div class="empty-actions">
            <el-button
              v-if="alternateHandlingType"
              type="primary"
              plain
              size="small"
              @click="switchToAlternateHandlingType"
            >
              切换至{{ alternateHandlingType === 'QUARTERLY' ? '季度' : '月度' }}周期
            </el-button>
            <el-button type="primary" plain size="small" @click="goToHistoryResults">
              查看历史考核结果
            </el-button>
          </div>
        </el-empty>
      </div>

      <template v-else>
        <EvaluatorScoreAssignmentsPanel v-if="!page.scoreViewOpen" />
        <EvaluatorScoreDetailPanel v-else />

        <el-alert
          v-if="page.serverScoreIssues.length"
          type="error"
          :closable="false"
          show-icon
          class="page-alert validation-alert"
          title="报送未完成，以下员工需补齐后重新报送（点击可打开对应评分）"
        >
          <ul class="validation-list">
            <li v-for="(entry, index) in page.serverScoreIssues" :key="index">
              <button type="button" class="issue-link" @click="page.openServerIssue(entry)">
                {{ entry.name }}：{{ entry.text }}
              </button>
            </li>
          </ul>
        </el-alert>
        <el-alert
          v-if="page.submitBlockers.length"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert validation-alert"
          title="报送被以下已勾选任务阻断（点击可打开对应评分）"
        >
          <ul class="validation-list">
            <li v-for="(blocker, index) in page.submitBlockers" :key="index">
              <button
                v-if="blocker.staffId != null"
                type="button"
                class="issue-link"
                @click="page.openBlocker(blocker)"
              >
                {{ blocker.name }}：{{ blocker.reasons.join('；') }}
              </button>
              <span v-else>{{ blocker.name }}：{{ blocker.reasons.join('；') }}</span>
            </li>
          </ul>
        </el-alert>
        <el-alert
          v-if="page.serverValidationDetails.length"
          type="error"
          :closable="false"
          show-icon
          class="page-alert validation-alert"
          title="校验未通过"
        >
          <ul class="validation-list">
            <li v-for="(line, index) in page.serverValidationDetails" :key="index">{{ line }}</li>
          </ul>
        </el-alert>
      </template>
    </template>

    <EvaluatorScoreRejectDialog />
    <EvaluatorScoreSubmitDialog />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工绩效评分视图（T-0039，/performance/evaluator/score）
 *
 * 对应旧 `EvaluatorScore.vue` 模板外壳与页面级状态链（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :1-112,338-385,389-484）：无权限
 * 页 → 周期发现五态（loading/错误/无周期/权威不可用/无效期）→ unknownCommand
 * 与 reviewRequired 冻结条 → 任务三态 → 列表/详情互斥 + 三类服务端校验条
 * → 驳回/报送弹窗。状态编排全部经 useEvaluatorScore 装配层（provide 注入）。
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { formatHandlingPeriodLabel, HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import { provideEvaluatorScorePage, useEvaluatorScore } from '../composables/useEvaluatorScore'
import EvaluatorScoreAssignmentsPanel from '../components/evaluatorScore/EvaluatorScoreAssignmentsPanel.vue'
import EvaluatorScoreDetailPanel from '../components/evaluatorScore/EvaluatorScoreDetailPanel.vue'
import EvaluatorScoreRejectDialog from '../components/evaluatorScore/EvaluatorScoreRejectDialog.vue'
import EvaluatorScoreSubmitDialog from '../components/evaluatorScore/EvaluatorScoreSubmitDialog.vue'

const router = useRouter()
const { hasPermission } = usePermission()
const page = useEvaluatorScore()
provideEvaluatorScorePage(page)

const alternateHandlingType = computed<'MONTHLY' | 'QUARTERLY' | null>(() => {
  const nextType = page.activeHandlingType === 'QUARTERLY' ? 'MONTHLY' : 'QUARTERLY'
  return page.handlingTypeAvailable(nextType) ? nextType : null
})

function switchToAlternateHandlingType(): void {
  if (!alternateHandlingType.value) return
  page.onHandlingTypeSwitch(alternateHandlingType.value)
}

function goToHistoryResults(): void {
  const target = hasPermission('perf:result:read')
    ? '/performance/results'
    : '/performance/my/result'
  void router.push(target)
}

// 测试接缝（兄弟页同款）：单测经 wrapper.vm.page 直读页面 API
defineExpose({ page })
</script>

<style scoped lang="scss">
.evaluator-score-page {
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
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.period-context {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
.state-block {
  min-height: 240px;
  padding: 40px 24px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.empty-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}
.page-alert {
  margin-bottom: 16px;
}
.empty-hint,
.frozen-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.issue-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--blue);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.issue-link:hover {
  text-decoration: underline;
}
.validation-alert {
  margin-top: 12px;
}
.validation-list {
  margin: 6px 0 0;
  padding-left: 18px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
  line-height: 1.8;
}
</style>

<style>
/* 非 scoped：持久定位环落在 v-form-render 渲染的 vendor widget DOM 上，
   不携带页面 scoped 属性（旧 :2461-2469 同口径）。 */
.perf-locate-highlight {
  outline: 2px solid var(--blue);
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
