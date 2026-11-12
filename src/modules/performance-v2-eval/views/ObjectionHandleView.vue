<template>
  <div class="objection-handle-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">我的异议处理</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(periodControl.selectedPeriod)
        }}</span>
      </div>
      <!-- 周期选择按旧样保真用裸 el-select（本页路由归 HISTORY，不套 HANDLING 类型切换器） -->
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          :model-value="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="page.itemsLoading || page.writeSubmitting"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="period in periodDiscovery.items"
            :key="period.periodType + '|' + period.periodKey"
            :label="formatPeriodLabel(period)"
            :value="period.periodType + '|' + period.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <div v-if="!page.canHandle" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有处理员工绩效异议的权限">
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
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可办理的异议处理周期">
        <p class="empty-hint">请使用系统给出的异议处理周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <el-alert
        v-if="!evaluatorStaffIdValid"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="无法确认本人考核人编号，页面只读"
        description="处理命令路径需要本人（登录考核人）的考核人编号；当前登录信息缺少有效编号时不提供任何写入。"
      ></el-alert>

      <el-alert
        v-if="page.pendingWrite"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="retainedWriteTitle"
      >
        <div>
          <p class="empty-hint">
            上一次提交结果未确认。请用完全相同的内容重试，重试不会重复提交；放弃后本次操作作废。
          </p>
          <el-button
            size="small"
            type="primary"
            :disabled="page.writeSubmitting || !retainedWriteReplayable"
            @click="handleWriteRetry"
            >按原请求重试</el-button
          >
          <el-button size="small" :disabled="page.writeSubmitting" @click="clearRetainedWrite"
            >放弃该命令</el-button
          >
        </div>
      </el-alert>

      <div v-if="page.outcome" class="state-block outcome-block">
        <el-alert
          :type="page.outcome.kind === 'late' ? 'info' : 'success'"
          :closable="true"
          show-icon
          @close="page.outcome = null"
        >
          <template #title>
            {{ page.outcome.title }}
          </template>
          {{ page.outcome.detail }}
          <div v-if="outcomeCorrection" class="correction-diff">
            <p class="diff-title">更正前后差异</p>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="更正前 KPI 合计">{{
                outcomeCorrection.previous?.kpiScore
              }}</el-descriptions-item>
              <el-descriptions-item label="更正后 KPI 合计">{{
                outcomeCorrection.corrected?.kpiScore
              }}</el-descriptions-item>
              <el-descriptions-item label="更正前加分">{{
                outcomeCorrection.previous?.bonus
              }}</el-descriptions-item>
              <el-descriptions-item label="更正后加分">{{
                outcomeCorrection.corrected?.bonus
              }}</el-descriptions-item>
              <el-descriptions-item label="更正前减分">{{
                outcomeCorrection.previous?.deduction
              }}</el-descriptions-item>
              <el-descriptions-item label="更正后减分">{{
                outcomeCorrection.corrected?.deduction
              }}</el-descriptions-item>
              <el-descriptions-item label="更正前总分">{{
                outcomeCorrection.previous?.totalScore
              }}</el-descriptions-item>
              <el-descriptions-item label="更正后总分">{{
                outcomeCorrection.corrected?.totalScore
              }}</el-descriptions-item>
              <el-descriptions-item label="更正前评分版本">{{
                outcomeCorrection.previous?.scoreVersionNo
              }}</el-descriptions-item>
              <el-descriptions-item label="更正后评分版本">{{
                outcomeCorrection.corrected?.scoreVersionNo
              }}</el-descriptions-item>
            </el-descriptions>
          </div>
        </el-alert>
      </div>

      <ObjectionItemsPanel
        :items="page.items"
        :items-total="page.itemsTotal"
        :items-loading="page.itemsLoading"
        :items-error="page.itemsError"
        :items-denied="page.itemsDenied"
        :items-has-next="page.itemsHasNext"
        :write-submitting="page.writeSubmitting"
        :handle-writes-available="handleWritesAvailable"
        :evaluator-staff-id-valid="evaluatorStaffIdValid"
        :has-pending-write="Boolean(page.pendingWrite)"
        @reload="loadItems()"
        @load-more="loadMoreItems()"
        @open-handle="openHandleDialog"
        @open-late="openLateDialog"
      />
    </template>

    <HandleItemDialog
      :open="page.handleDialog.open"
      :row="page.handleDialog.row"
      :write-submitting="page.writeSubmitting"
      @cancel="closeHandleDialog"
      @submit="submitHandleFromDialog"
    />

    <LateNoteDialog
      :open="page.lateDialog.open"
      :row="page.lateDialog.row"
      :write-submitting="page.writeSubmitting"
      @cancel="closeLateDialog"
      @submit="submitLateFromDialog"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 我的异议处理（T-0039，路由 /performance/employee/objections，旧
 * PerfV2ObjectionHandle）。本视图为薄壳：顶层互斥状态分支（无权限 → 周期
 * 发现 loading → 发现错误 → 无可办周期 → 未选中周期 → 主面板，旧
 * VUE:27-58）、保留命令横幅与成功详情横幅在此渲染；列表区与两个对话框
 * 拆入 components/objectionHandle/，状态编排与幂等命令机在
 * composables/useObjectionHandle.ts，纯函数在 composables/objectionHandleModel.ts。
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useObjectionHandle } from '../composables/useObjectionHandle'
import ObjectionItemsPanel from '../components/objectionHandle/ObjectionItemsPanel.vue'
import HandleItemDialog from '../components/objectionHandle/HandleItemDialog.vue'
import LateNoteDialog from '../components/objectionHandle/LateNoteDialog.vue'
import { formatPeriodLabel } from '../composables/objectionHandleModel'

const router = useRouter()
const {
  page,
  periodControl,
  evaluatorStaffIdValid,
  handleWritesAvailable,
  selectedPeriodValue,
  retainedWriteTitle,
  retainedWriteReplayable,
  handlePeriodSelectChange,
  retryDiscovery,
  loadItems,
  loadMoreItems,
  openHandleDialog,
  closeHandleDialog,
  openLateDialog,
  closeLateDialog,
  submitHandleFromDialog,
  submitLateFromDialog,
  handleWriteRetry,
  clearRetainedWrite
} = useObjectionHandle()

const periodDiscovery = periodControl.periodDiscovery
const periodReady = periodControl.periodReady
const noPeriodsAvailable = periodControl.noPeriodsAvailable
const hasValidPeriod = periodControl.hasValidPeriod

/**
 * 更正前后差异（旧 VUE:90-104）：原样渲染服务器返回的 previous/corrected
 * 事实，绝不本地推导。
 */
const outcomeCorrection = computed(() => {
  const correction = page.outcome && page.outcome.correction
  if (!correction || typeof correction !== 'object') return null
  return correction as {
    previous?: Record<string, unknown> | null
    corrected?: Record<string, unknown> | null
  }
})

function goBack(): void {
  router.go(-1)
}
</script>

<style scoped>
.objection-handle-page {
  padding: 12px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.page-title {
  margin: 0;
}
.page-subtitle {
  color: var(--muted);
  font-size: var(--font-size-mini);
  margin-left: 8px;
}
.period-selector {
  display: flex;
  align-items: center;
  font-size: var(--font-size-small);
  color: var(--text);
}
.period-select {
  margin-left: 8px;
  width: 200px;
}
.state-block {
  min-height: 120px;
}
.outcome-block {
  min-height: 0;
  margin-bottom: 8px;
}
.correction-diff {
  margin-top: 8px;
}
.diff-title {
  font-size: var(--font-size-mini);
  color: var(--text);
  margin: 0 0 4px;
}
.empty-hint {
  color: var(--muted);
  font-size: var(--font-size-mini);
}
.page-alert {
  margin-bottom: 8px;
}
</style>
