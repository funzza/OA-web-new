<template>
  <div class="department-replace-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门考评人替换</h4>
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
          :disabled="!!unknownCommand || executing"
          :monthly-available="handlingTypeAvailable('MONTHLY')"
          :quarterly-available="handlingTypeAvailable('QUARTERLY')"
          :unavailable-text="handlingTypeUnavailableText"
          @switch="onHandlingTypeSwitch"
          @period-change="switchHandlingPeriod"
        />
      </div>
    </header>

    <!-- 无权限整页块（旧 :24-30） -->
    <div v-if="!canReplace" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有部门考评人替换的权限">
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

    <!-- 空态：绝不按今天自动选期、不沿用员工配置页筛选（旧 :45-49） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可替换部门考评人的考核周期">
        <p class="empty-hint">
          请使用系统给出的考核周期，页面不会按今天自动选期，也不会沿用员工配置页的筛选。
        </p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <!-- 结果未知冻结：保留原命令同键重试（旧 :56-66） -->
      <el-alert
        v-if="unknownCommand && !executeModal.visible"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        title="上次替换结果未知，已冻结"
      >
        <p class="frozen-hint">
          上次替换结果未确认，重试不会重复替换。在结果确认前，切换周期、候选或修改内容不会另开一次替换。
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

      <!-- 候选已刷新，要求重新预览核对（旧 :68-86） -->
      <el-alert
        v-if="reviewRequired"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="
          reviewRefreshFailed ? '刷新失败，页面保持冻结' : '候选或预览已更新，请重新预览后再替换'
        "
      >
        <p v-if="reviewRefreshInFlight" class="frozen-hint">
          正在重新读取候选，完成后才能继续核对。
        </p>
        <p v-else-if="reviewRefreshFailed" class="frozen-hint">
          刷新未完成，无法核对新数据；请先重试刷新。
        </p>
        <p v-else class="frozen-hint">
          候选已重新读取。请重新预览并确认后再替换；这次会按新的操作处理。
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
        v-if="candidatesLoading"
        v-loading="true"
        element-loading-text="加载可替换部门考评人..."
        class="state-block"
      ></div>

      <el-alert
        v-else-if="candidatesError"
        :title="candidatesError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="refreshCandidates">重试</el-button>
      </el-alert>

      <!-- 候选空态：当期互评开放且未锁定，含 NOT_STARTED/DRAFT/SUBMITTED 批次（旧 :101-105） -->
      <div v-else-if="candidates.length === 0" class="state-block">
        <el-empty description="当前周期没有可替换的部门考评人">
          <p class="empty-hint">
            本页只列出当期互评开放且未锁定的可替换候选；包含 NOT_STARTED、DRAFT 与 SUBMITTED 批次。
          </p>
        </el-empty>
      </div>

      <div v-else class="candidates-container">
        <div class="list-toolbar">
          <span class="toolbar-title">当期可替换候选 (共 {{ candidates.length }} 个)</span>
          <el-button
            size="small"
            :disabled="candidatesLoading || !!unknownCommand"
            @click="refreshCandidates"
            >刷新候选</el-button
          >
        </div>

        <el-table :data="candidates" size="small" border>
          <el-table-column prop="evaluatingOrgName" label="评价部门" min-width="160">
            <template #default="scope">
              <strong>{{ scope.row.evaluatingOrgName }}</strong>
              <div class="cell-sub">orgId: {{ scope.row.evaluatingOrgId }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="evaluatorName" label="考评人" min-width="120">
            <template #default="scope">
              <span>{{ scope.row.evaluatorName }}</span>
              <div class="cell-sub">ID: {{ scope.row.evaluatorId }}</div>
            </template>
          </el-table-column>
          <el-table-column label="分配版本" width="110">
            <template #default="scope">{{ scope.row.assignmentVersion }}</template>
          </el-table-column>
          <el-table-column label="批次" width="110">
            <template #default="scope">
              <span>{{ scope.row.batchId }}</span>
              <div class="cell-sub">v{{ scope.row.batchVersion }}</div>
              <div class="cell-sub">{{ scope.row.batchState }}</div>
            </template>
          </el-table-column>
          <el-table-column label="部门周期" width="120">
            <template #default="scope">
              <span>{{ scope.row.deptPeriod.id }}</span>
              <div class="cell-sub">v{{ scope.row.deptPeriod.version }}</div>
            </template>
          </el-table-column>
          <el-table-column label="阶段状态" width="100">
            <template #default="scope">{{ scope.row.stageState }}</template>
          </el-table-column>
          <el-table-column label="成员数" width="80">
            <template #default="scope">{{ scope.row.memberCount }}</template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right">
            <template #default="scope">
              <el-button
                size="small"
                type="primary"
                :disabled="!!unknownCommand"
                @click="openCandidate(scope.row as DepartmentReplaceTarget)"
                >替换</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <DepartmentReplaceDrawer
      v-model:visible="drawerVisible"
      v-model:to-query="toQuery"
      v-model:form-reason="formReason"
      :title="drawerTitle"
      :candidate="openCandidateItem"
      :preview="preview"
      :preview-view="previewView"
      :to-evaluator-id="toEvaluatorId"
      :to-evaluator-name="toEvaluatorName"
      :input-frozen="inputFrozen"
      :frozen="inputFrozen"
      :previewing="previewing"
      :executing="executing"
      :can-preview="canPreviewButton"
      :can-execute="canExecuteButton"
      :missing-impact-summary="missingImpactSummary"
      :fetch-suggestions="fetchToSuggestions"
      @select-staff="handleToSelect"
      @reason-input="onReasonInputChanged"
      @preview="previewAction"
      @execute="openExecuteModalAction"
    />

    <DepartmentReplaceExecuteDialog
      v-model:visible="executeModal.visible"
      :ready="Boolean(openCandidateItem && preview)"
      :confirmed="executeModal.confirmed"
      :executing="executing"
      :frozen="!!unknownCommand"
      :retrying="!!unknownCommand"
      :period-label="formatPeriodLabel(selectedPeriod)"
      :reason="formReason"
      :preview-view="previewView"
      :missing-impact-summary="missingImpactSummary"
      @update:confirmed="executeModal.confirmed = $event"
      @execute="confirmExecuteAction"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 部门考评人替换页（T-0040 移植）
 *
 * 迁移自旧 src/views/performance/v2/departmentReplace/DepartmentReplace.vue
 * （组件 name: 'PerfV2DepartmentReplace'，只读参照 76d3468 基准，989 行）：
 * 本页无筛选条件，候选整页展示；周期经共享 usePeriodDiscovery（本页
 * entryClass=HANDLING，HandlingPeriodTypeSwitch 同页月/季切换）；信封解析
 * 与命令构造在 composables/departmentReplaceModel，预览投影在
 * composables/departmentReplacePreview，状态机在
 * composables/useDepartmentReplace，抽屉/弹窗在 components/。
 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import {
  HandlingPeriodTypeSwitch,
  formatHandlingPeriodLabel,
  isPermissionError,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import type { UsePeriodDiscoveryReturn } from '@/modules/performance-shared'
import { discoverDepartmentReplacePeriods } from '@/api/performance-v2-hr/department-replace'
import { useDepartmentReplace } from '../composables/useDepartmentReplace'
import type { DepartmentReplaceContext } from '../composables/useDepartmentReplace'
import type { DepartmentReplaceTarget } from '../composables/departmentReplaceModel'
import DepartmentReplaceDrawer from '../components/DepartmentReplaceDrawer.vue'
import DepartmentReplaceExecuteDialog from '../components/DepartmentReplaceExecuteDialog.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()
/** 按钮权限一次性判定（旧 :476 checkCurrActionAuthed） */
const canReplace = hasPermission('perf:assignment:replace')

// 先建替换上下文再建周期发现（回调互相延迟引用，与旧 mixin+页面装配等价）
let discovery: UsePeriodDiscoveryReturn
const ctx: DepartmentReplaceContext = useDepartmentReplace({
  canReplace,
  hasValidPeriod: () => discovery.hasValidPeriod.value,
  selectedPeriod: () => discovery.selectedPeriod
})
discovery = usePeriodDiscovery({
  discover: (params?: Record<string, unknown>) => discoverDepartmentReplacePeriods(params),
  route,
  beforePeriodChange: () => ctx.beforePeriodChange(),
  onPeriodChanged: () => ctx.onPeriodChanged(),
  unknownCommand: () => Boolean(ctx.unknownCommand.value)
})

const {
  candidates,
  candidatesLoading,
  candidatesError,
  openCandidateItem,
  toQuery,
  toEvaluatorId,
  toEvaluatorName,
  formReason,
  preview,
  previewing,
  executing,
  reviewRequired,
  unknownCommand,
  drawerVisible,
  executeModal,
  drawerTitle,
  canPreviewButton,
  canExecuteButton,
  reviewRefreshInFlight,
  reviewRefreshFailed,
  reviewConfirmEnabled,
  previewView,
  missingImpactSummary,
  inputFrozen,
  fetchToSuggestions,
  loadCandidates,
  handleToSelect,
  openCandidate,
  onReasonInputChanged,
  previewAction,
  openExecuteModalAction,
  confirmExecuteAction,
  retryUnknownCommand,
  acknowledgeReview
} = ctx

const {
  periodDiscovery,
  selectedPeriod,
  hasValidPeriod,
  noPeriodsAvailable,
  activeHandlingType,
  handlingTypeBusy,
  handlingTypeUnavailableText,
  handlingTypeAvailable,
  switchHandlingPeriod,
  loadDiscoveredPeriods
} = discovery

function formatPeriodLabel(period: unknown): string {
  return formatHandlingPeriodLabel(period)
}

function goBack(): void {
  router.back()
}

/** 周期发现失败重试（旧 :479-481 原样转发） */
function retryDiscovery(): void {
  void loadDiscoveredPeriods()
}

/** 同页月/季切换失败文案（旧 :482-491） */
function onHandlingTypeSwitch(periodType: string): void {
  discovery.switchHandlingPeriodType(periodType).catch((error: unknown) => {
    if (isPermissionError(error)) {
      discovery.periodDiscovery.error = '无权限访问部门考评人替换周期'
      return
    }
    discovery.periodDiscovery.error = pageErrorText(error, null, '切换考核周期失败，请稍后重试')
  })
}

/** 刷新候选（模板重试/刷新按钮共用，失败态已在 loadCandidates 内落定） */
function refreshCandidates(): void {
  void loadCandidates()
}

// 权限判定与首屏周期发现（旧 created :468-473）
onMounted(() => {
  if (canReplace) {
    void loadDiscoveredPeriods()
  }
})
</script>

<style scoped lang="scss">
.department-replace-page {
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
  color: var(--text);
}

.page-subtitle {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.period-selector {
  display: flex;
  align-items: center;
}

.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.page-alert {
  margin-bottom: 15px;
}

.frozen-hint {
  margin: 5px 0 8px;
  font-size: var(--font-size-caption);
}

.empty-hint {
  margin: 8px 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.candidates-container {
  background: var(--card);
  padding: 15px;
  border-radius: 4px;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.toolbar-title {
  font-size: var(--font-size-small);
  color: var(--text);
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
