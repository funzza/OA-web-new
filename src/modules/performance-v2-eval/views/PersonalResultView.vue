<template>
  <div class="personal-result-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">考核结果</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          v-model="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="resultLoading || confirmSubmitting || objectionSubmitting"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="item in periodDiscovery.items"
            :key="item.periodType + '|' + item.periodKey"
            :label="formatPeriodLabel(item)"
            :value="item.periodType + '|' + item.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <!-- 主分支互斥优先级与旧页一致：!canRead → 发现 loading/错误/空 → 无有效周期
         → 结果 loading/被拒/周期无效/失败/未开启 → EMPTY/UNPUBLISHED/PUBLISHED -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看个人考核结果的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error || ''"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery()">重试</el-button>
    </el-alert>

    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可查看的个人考核结果周期"></el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <div
        v-if="resultLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载个人考核结果..."
      ></div>

      <div v-else-if="resultDenied" class="state-block">
        <el-result icon="warning" title="无访问权限" sub-title="您没有查看该周期个人考核结果的权限">
          <template #extra>
            <el-button type="primary" @click="goBack">返回</el-button>
          </template>
        </el-result>
      </div>

      <el-alert
        v-else-if="resultPeriodInvalid"
        :title="resultError || ''"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p class="empty-hint">请重新选择考核周期。</p>
        <el-button size="small" @click="retryDiscovery()">重新发现周期</el-button>
      </el-alert>

      <el-alert
        v-else-if="resultError"
        :title="resultError || ''"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="loadResult()">重试</el-button>
      </el-alert>

      <div v-else-if="resultNotOpen" class="state-block">
        <el-empty description="本期员工考核未开启，暂无考核结果">
          <el-button size="small" @click="openFormView()">查看评分详情</el-button>
        </el-empty>
      </div>

      <div v-else-if="view === RESULT_VIEWS.EMPTY" class="state-block">
        <el-empty description="当前周期暂无个人考核结果">
          <el-button size="small" @click="openFormView()">查看评分详情</el-button>
        </el-empty>
      </div>

      <div v-else-if="view === RESULT_VIEWS.UNPUBLISHED && unpublished" class="result-panel">
        <section class="result-card">
          <div class="result-card-main">
            <el-tag :type="resultStatusTagType(unpublished.status)" size="small">
              {{ resultStatusLabel(unpublished.status) }}
            </el-tag>
            <span class="status-meta">结果待发布</span>
          </div>
          <el-alert
            type="info"
            :closable="false"
            show-icon
            class="page-alert"
            :title="unpublishedHint"
          ></el-alert>
          <div class="confirm-actions">
            <el-button size="small" @click="openFormView()">查看评分详情</el-button>
            <el-button size="small" :disabled="resultLoading" @click="loadResult()">刷新</el-button>
          </div>
        </section>
      </div>

      <div v-else-if="view === RESULT_VIEWS.PUBLISHED && published" class="result-panel">
        <PersonalResultPublishedCard
          v-model:objection-reason="objectionReason"
          v-model:objection-evaluator-ids="objectionEvaluatorIds"
          :published="published"
          :reconfirm-hint="reconfirmHint"
          :action-deadline-text="actionDeadlineText"
          :action-closed-note="actionClosedNote"
          :can-offer-confirm="canOfferConfirm"
          :can-offer-objection="canOfferObjection"
          :confirm-submitting="confirmSubmitting"
          :objection-submitting="objectionSubmitting"
          :has-pending-confirm-command="Boolean(pendingConfirmCommand)"
          :has-pending-objection-command="Boolean(pendingObjectionCommand)"
          :objection-form-open="objectionFormOpen"
          :objection-input-disabled="objectionInputDisabled()"
          :objection-candidates="objectionCandidates"
          :show-objection-progress="showObjectionProgress"
          :objections-loading="objectionsLoading"
          :objections-error="objectionsError"
          :own-objections="ownObjections"
          :result-loading="resultLoading"
          @confirm="commands.handleConfirmClick()"
          @open-objection-form="commands.openObjectionForm()"
          @confirm-retry="commands.handleConfirmRetry()"
          @abandon-confirm="commands.abandonConfirmCommand()"
          @submit-objection="commands.handleObjectionClick()"
          @objection-retry="commands.handleObjectionRetry()"
          @abandon-objection="commands.abandonObjectionCommand()"
          @open-form-view="openFormView()"
          @refresh="loadResult()"
          @retry-objections="loadMyObjections()"
        ></PersonalResultPublishedCard>
      </div>
    </template>

    <PersonalResultFormViewDialog
      :visible="formViewState.visible"
      :loading="formViewState.loading"
      :error="formViewState.error"
      :data="formViewState.data"
      @update:visible="formViewState.visible = $event"
      @retry="loadFormView()"
    ></PersonalResultFormViewDialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 个人考核结果页（员工自助，路由 /performance/my/result，T-0039）
 *
 * 对照旧 PersonalResult.vue（只读参照 76d3468 基准，1365 行）重写：视图层
 * 只做状态编排与互斥分支渲染；纯函数/命令生命周期/弹窗状态在 composables/，
 * 卡片与弹窗大块在 components/personalResult/。权限三码在 setup（旧 created）
 * 判定；canRead=false 只渲染无权限视图且不发起周期发现。
 */
import { usePersonalResult } from '../composables/usePersonalResult'
import {
  RESULT_VIEWS,
  resultStatusLabel,
  resultStatusTagType
} from '../composables/personalResultDisplay'
import PersonalResultPublishedCard from '../components/personalResult/PersonalResultPublishedCard.vue'
import PersonalResultFormViewDialog from '../components/personalResult/PersonalResultFormViewDialog.vue'

// <script setup> 模板仅可访问顶层声明绑定：从 composable 解构模板所需全部成员
const {
  canRead,
  resultLoading,
  resultError,
  resultDenied,
  resultPeriodInvalid,
  resultNotOpen,
  view,
  unpublished,
  published,
  ownObjections,
  objectionsLoading,
  objectionsError,
  selectedPeriodValue,
  unpublishedHint,
  canOfferConfirm,
  canOfferObjection,
  reconfirmHint,
  actionDeadlineText,
  actionClosedNote,
  objectionCandidates,
  showObjectionProgress,
  periodReady,
  noPeriodsAvailable,
  hasValidPeriod,
  periodDiscovery,
  selectedPeriod,
  retryDiscovery,
  loadResult,
  loadMyObjections,
  handlePeriodSelectChange,
  formatPeriodLabel,
  goBack,
  commands,
  formView
} = usePersonalResult()

// 模板直用引用（顶层 ref 自动解包，v-model 可写回）
const confirmSubmitting = commands.confirmSubmitting
const objectionSubmitting = commands.objectionSubmitting
const pendingConfirmCommand = commands.pendingConfirmCommand
const pendingObjectionCommand = commands.pendingObjectionCommand
const objectionReason = commands.objectionReason
const objectionEvaluatorIds = commands.objectionEvaluatorIds
const objectionFormOpen = commands.objectionFormOpen
const objectionInputDisabled = commands.objectionInputDisabled
const formViewState = formView.formView
const openFormView = formView.openFormView
const loadFormView = formView.loadFormView
</script>

<style scoped lang="scss">
.personal-result-page {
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
.period-select {
  width: 220px;
}
.state-block {
  min-height: 240px;
  padding: 40px 0;
}
.page-alert {
  margin-bottom: 16px;
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.status-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.result-card {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--bg);
  border-radius: 4px;
}
.result-card-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.confirm-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
</style>
