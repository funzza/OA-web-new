<template>
  <div class="publication-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">结果待发布</h4>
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
          :disabled="!!state.unknownCommand || state.previewing || state.executing"
          :monthly-available="period.handlingTypeAvailable('MONTHLY')"
          :quarterly-available="period.handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        />
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有结果待发布页面的访问权限">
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
      <el-empty description="当前没有可办理发布的考核周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期" />
    </div>

    <template v-else>
      <el-alert
        v-if="state.unknownCommand && !state.dialog.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次发布结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次发布结果未确认，重试不会重复发布。在结果确认前，切换周期、发布组或修改选择不会另开一次发布。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="state.executing"
          @click="retryUnknownCommand"
          >重试原命令</el-button
        >
      </el-alert>

      <el-alert
        v-if="state.reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          reviewRefreshFailed
            ? '刷新失败，页面保持冻结'
            : '发布集合或预览已更新，请重新预览后再发布'
        "
      >
        <p v-if="reviewRefreshInFlight" class="frozen-hint">
          正在重新读取就绪结果，完成后才能核对。
        </p>
        <p v-else-if="reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          就绪结果已重新读取。请重新预览并确认后再执行；这次会按新的操作处理。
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

      <div class="group-section">
        <div class="section-card">
          <div class="section-card-title">发布组（本人当期发布组）</div>
          <p class="section-hint">
            系统按所选考核周期列出您负责的发布组；只能加载本人当期发布组的就绪结果。
          </p>
          <el-alert
            v-if="noGroupCandidates && !state.groupCandidatesLoading && !state.groupCandidatesError"
            title="当前周期没有您负责的发布组"
            type="info"
            :closable="false"
            show-icon
            class="page-alert"
          />
          <div
            v-if="state.groupCandidatesLoading"
            v-loading="true"
            element-loading-text="加载发布组..."
            class="state-block"
          />
          <el-alert
            v-else-if="state.groupCandidatesError"
            :title="state.groupCandidatesError"
            type="error"
            :closable="false"
            show-icon
            class="page-alert"
          >
            <el-button size="small" @click="loadGroupCandidates().catch(() => null)"
              >重试</el-button
            >
          </el-alert>
          <el-form v-else label-position="top" size="small" :inline="false">
            <el-row :gutter="12">
              <el-col :span="8">
                <el-form-item label="发布组" required>
                  <el-select
                    v-model="state.selectedGroupId"
                    size="small"
                    placeholder="请选择您的发布组"
                    class="group-select"
                    :disabled="
                      state.readySetLoading ||
                      state.previewing ||
                      state.executing ||
                      !!state.unknownCommand ||
                      state.reviewRequired
                    "
                    @change="onSelectedGroupChanged"
                  >
                    <el-option
                      v-for="option in state.groupCandidates"
                      :key="option.publisherGroupId"
                      :label="option.label"
                      :value="option.publisherGroupId"
                    />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="操作">
                  <el-button
                    size="small"
                    type="primary"
                    :loading="state.readySetLoading"
                    :disabled="
                      !!state.unknownCommand ||
                      state.reviewRequired ||
                      !canLoadReadySet ||
                      state.previewing ||
                      state.executing
                    "
                    @click="loadReadySet().catch(() => null)"
                    >加载就绪结果</el-button
                  >
                  <el-button
                    size="small"
                    :disabled="state.readySetLoading || !!state.unknownCommand"
                    @click="resetGroupContext"
                    >重置</el-button
                  >
                </el-form-item>
              </el-col>
            </el-row>
          </el-form>
        </div>
      </div>

      <PublicationReadyPanel
        v-model:mode="state.mode"
        :loading="state.readySetLoading"
        :error="state.readySetError"
        :ready-set="state.readySet"
        :group-name="selectedGroupName"
        :available="publicationAvailable"
        :unavailable-hint="publicationUnavailableHint"
        :mode-disabled="
          state.previewing || state.executing || !!state.unknownCommand || state.reviewRequired
        "
        :selected-count="state.selectedResultIds.length"
        :has-abnormal-selected="hasAbnormalSelected"
        :abnormal-count="abnormalSelectionCount"
        :can-preview="canPreviewButton"
        :previewing="state.previewing"
        :executing="state.executing"
        :frozen="!!state.unknownCommand"
        :review-required="state.reviewRequired"
        :selectable="tableItemSelectable"
        @mode-change="onModeChanged"
        @selection-change="onSelectionChange"
        @preview="openConfirmDialog"
        @retry="loadReadySet().catch(() => null)"
      />
    </template>

    <PublicationConfirmDialog
      v-model:visible="state.dialog.visible"
      v-model:abnormal-reason="state.abnormalReason"
      v-model:confirmed="state.dialog.confirmed"
      :ready-set-present="!!state.readySet"
      :period-label="hasValidPeriod ? formatPeriodLabel(selectedPeriod) : ''"
      :group-name="selectedGroupName"
      :mode="state.mode"
      :selected-count="state.selectedResultIds.length"
      :has-abnormal-selected="hasAbnormalSelected"
      :abnormal-reason-present="abnormalReasonPresent"
      :preview="state.preview"
      :matches-contract="previewMatchesContract"
      :composition-text="previewCompositionText"
      :execute-blocker-text="executeBlockerText"
      :can-preview-button="canPreviewButton"
      :can-execute-button="canExecuteButton"
      :previewing="state.previewing"
      :executing="state.executing"
      :has-unknown-execute="state.unknownCommand?.action === 'execute'"
      @reason-input="onReasonInputChanged"
      @preview="previewAction()"
      @execute="confirmExecuteAction()"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 结果待发布页（T-0040：/performance/results/publication，隐藏载体路由）
 *
 * 对照旧前端基准（只读参照）：src/views/performance/v2/publication/
 * Publication.vue（1147 行）。门禁 perf:publication:read（无权限整页块），
 * 预览/执行另需 perf:publication:publish（旧 :608-609，不借用
 * perf:progress:read / perf:result:read）；entryClass=HANDLING（周期发现
 * 精确命中路由表项，不落入 results 前缀的 HISTORY）。
 * 状态机与接口契约见 composables/usePublicationPage.ts 与
 * src/api/performance-v2-hr/publication.ts。
 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HandlingPeriodTypeSwitch } from '@/modules/performance-shared'
import { usePermission } from '@/core/permission'
import { usePublicationPage } from '../composables/usePublicationPage'
import PublicationConfirmDialog from '../components/PublicationConfirmDialog.vue'
import PublicationReadyPanel from '../components/PublicationReadyPanel.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()

/** 权限一次性判定（旧 created syncPermissions :607-610） */
const canRead = hasPermission('perf:publication:read')
const canPublish = hasPermission('perf:publication:publish')

// 旧组件 name: 'PerfV2Publication'（Publication.vue:421）
defineOptions({ name: 'PerfV2Publication' })

const {
  state,
  period,
  hasValidPeriod,
  noPeriodsAvailable,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeUnavailableText,
  publicationAvailable,
  publicationUnavailableHint,
  selectedGroupName,
  noGroupCandidates,
  canLoadReadySet,
  hasAbnormalSelected,
  abnormalSelectionCount,
  abnormalReasonPresent,
  canPreviewButton,
  canExecuteButton,
  executeBlockerText,
  previewCompositionText,
  previewMatchesContract,
  reviewRefreshInFlight,
  reviewRefreshFailed,
  reviewConfirmEnabled,
  formatPeriodLabel,
  loadGroupCandidates,
  resetGroupContext,
  loadReadySet,
  openConfirmDialog,
  previewAction,
  confirmExecuteAction,
  retryUnknownCommand,
  acknowledgeReview,
  onSelectedGroupChanged,
  onModeChanged,
  onSelectionChange,
  onReasonInputChanged,
  tableItemSelectable,
  retryDiscovery,
  onHandlingTypeSwitch
} = usePublicationPage({ route, canPublish: () => canPublish })

const selectedPeriod = period.selectedPeriod
const periodDiscovery = period.periodDiscovery
const switchHandlingPeriod = period.switchHandlingPeriod

function goBack() {
  router.go(-1)
}

onMounted(function onPublicationMounted() {
  // 旧 created（:600-605）：无读权限不发周期发现
  if (canRead) {
    void period.loadDiscoveredPeriods().catch(() => undefined)
  }
})
</script>

<style scoped lang="scss">
.publication-page {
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
  margin: 5px 0 8px;
  font-size: var(--font-size-caption);
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-top: 5px;
}

.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
  margin-bottom: 15px;
  background: var(--card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.section-hint {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
  margin-bottom: 12px;
}

.group-select {
  width: 100%;
}
</style>
