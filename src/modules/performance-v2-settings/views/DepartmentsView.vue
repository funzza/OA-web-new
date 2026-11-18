<template>
  <div class="department-config-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门考核设置</h4>
        <span v-if="page.hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(page.selectedPeriod)
        }}</span>
      </div>
      <div v-if="page.periodReady && page.periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          :model-value="page.selectedPeriodValue"
          size="small"
          class="period-select"
          @change="page.handlePeriodChange"
        >
          <el-option
            v-for="period in page.periodDiscovery.items"
            :key="period.periodType + '|' + period.periodKey"
            :label="formatPeriodLabel(period)"
            :value="period.periodType + '|' + period.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <div v-if="!page.canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门考核设置的权限">
        <template #extra>
          <el-button type="primary" @click="router.back()">返回</el-button>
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
      <el-button size="small" @click="page.retryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="page.noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可读取的部门配置周期"></el-empty>
    </div>

    <div v-else-if="!page.hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <template v-else>
      <el-alert
        v-if="page.readPermissionDenied"
        title="当前数据范围不允许读取部门配置"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      ></el-alert>

      <el-alert
        v-else-if="page.loadError"
        :title="page.loadError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="page.loadPageData">重试</el-button>
      </el-alert>

      <!-- 目录树失败 fail-closed：全局拦截器已展示一次后端 message；本通用
           状态只阻止把失败渲染成合法空目录，并提供重试入口（旧 :74-87 注释口径） -->
      <el-alert
        v-else-if="page.treeError"
        :title="page.treeError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="page.loadPageData">重试</el-button>
      </el-alert>

      <div
        v-else-if="page.pageLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载部门配置..."
      ></div>

      <main v-else class="main-content">
        <div class="summary-band">
          <div class="summary-item">
            <span>可见组织</span><strong>{{ page.summary.total }}</strong>
          </div>
          <div class="summary-item">
            <span>参与</span><strong>{{ page.summary.enabled }}</strong>
          </div>
          <div class="summary-item">
            <span>未配置</span><strong>{{ page.summary.unconfigured }}</strong>
          </div>
          <div class="summary-item" :class="{ warning: page.summary.conflicts > 0 }">
            <span>层级冲突</span><strong>{{ page.summary.conflicts }}</strong>
          </div>
          <el-button :icon="Refresh" size="small" @click="page.loadPageData">刷新</el-button>
        </div>

        <el-alert
          v-if="!page.canWriteSelectedPeriod"
          :title="page.writeStateMessage"
          type="info"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>
        <el-alert
          v-if="page.unknownDirectoryCount"
          :title="page.unknownDirectoryCount + ' 个组织的详情无法验证，相关操作已禁用'"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>
        <el-alert
          v-if="page.schemeLoadError"
          title="部门方案加载失败；参与状态可查看，方案相关保存已禁用"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>

        <div v-if="page.departments.length === 0" class="state-block compact-state">
          <el-empty description="当前组织范围没有可显示的部门"></el-empty>
        </div>

        <template v-else>
          <el-tabs v-model="page.activeView" class="business-tabs" @tab-click="handleTabChange">
            <el-tab-pane label="参与配置" name="participation"></el-tab-pane>
            <el-tab-pane label="未来考评人" name="evaluators"></el-tab-pane>
            <el-tab-pane label="互评关系" name="relations"></el-tab-pane>
          </el-tabs>

          <template v-if="page.activeView === 'relations'">
            <MutualRelationMatrixPanel
              ref="relationMatrixRef"
              :loading="page.relationLoading"
              :load-error="page.relationLoadError"
              :permission-denied="page.relationPermissionDenied"
              :participants="page.relationParticipants"
              :relations="page.relationItems"
              :completeness="page.relationCompleteness"
              :relation-version="page.relationVersion"
              :is-first-create="page.relationIsFirstCreate"
              :can-write="page.canWriteSelectedPeriod && !page.relationUnknownCommand"
              :read-only-message="page.writeStateMessage"
              :saving="page.relationSaving"
              :unknown-command="page.relationUnknownCommand"
              @retry="page.loadMutualRelations"
              @save="page.handleRelationSave"
              @retry-unknown="page.retryRelationUnknown"
              @refresh-unknown="page.refreshRelationUnknown"
            ></MutualRelationMatrixPanel>
          </template>

          <template v-else>
            <div class="filter-bar">
              <el-input
                v-model="page.filters.keyword"
                size="small"
                clearable
                :prefix-icon="Search"
                placeholder="搜索组织"
                class="keyword-filter"
              ></el-input>
              <el-select
                v-model="page.filters.state"
                size="small"
                clearable
                placeholder="全部状态"
                class="state-filter"
              >
                <el-option label="参与" value="enabled"></el-option>
                <el-option label="未配置" value="unconfigured"></el-option>
                <el-option label="层级冲突" value="conflict"></el-option>
                <el-option label="不可配置" value="unavailable"></el-option>
              </el-select>
            </div>

            <ParticipationTable
              v-if="page.activeView === 'participation'"
              :rows="page.filteredDepartments"
              :can-configure="page.canEditRow"
              :scheme-name-of="page.schemeName"
              :evaluator-summary-of="page.evaluatorSummary"
              @configure="(row) => page.openEditor(row, 'participation')"
            ></ParticipationTable>

            <EvaluatorsTable
              v-else
              :rows="page.filteredDepartments"
              :can-configure="page.canEditEvaluators"
              @configure="(row) => page.openEditor(row, 'evaluators')"
            ></EvaluatorsTable>
          </template>
        </template>
      </main>
    </template>

    <DepartmentConfigEditorDialog
      v-model:visible="page.editorVisible"
      :mode="page.editorMode"
      :row="page.editorRow"
      :period="page.selectedPeriod"
      :schemes="page.schemes"
      :can-write="page.canWriteSelectedPeriod"
      :saving="page.editorSaving"
      :errors="page.editorErrors"
      :field-errors="page.editorFieldErrors"
      :initial-draft="page.editorSeedDraft"
      :unknown-result="Boolean(page.unknownCommand)"
      @draft-change="page.handleEditorDraftChange"
      @submit="page.submitEditor"
      @retry-unknown="page.retryUnknownCommand"
      @refresh-unknown="page.refreshAfterUnknown"
    ></DepartmentConfigEditorDialog>

    <StaleReviewDialog
      v-model:visible="page.staleReview.visible"
      :review="page.staleReview"
      :draft-summary="page.staleDraftSummary"
      @review-latest="page.reviewLatestAfterStale"
    ></StaleReviewDialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门考核设置主视图（T-0038，/performance/settings/departments）
 *
 * 对照旧前端：src/views/performance/v2/departments/Departments.vue:1-338
 * 模板（只读参照 76d3468 基准）。页头/周期选择器/状态块链/告警带/汇总带/
 * 三 Tab 编排在本视图，参与表/考评人表/编辑器弹窗/互评矩阵/stale 复核弹窗
 * 拆至 components/departments/*；数据流与提交管道在 composables/
 * useDepartments.ts 与 useDepartmentEditor.ts。视图经 page 对象直接引用
 * composable 返回面（不散包解构，保持单一状态源，亦为守住单文件上限）。
 *
 * 周期选择器（旧 :8-23,446-453）：value 为 periodType|periodKey 组合串；
 * change → handlePeriodChange 拆分回发现项（旧 v-model 的 set 为空函数，
 * 选择回写完全由 applyPeriodFromDiscovery 驱动，此处等价改 :model-value）。
 * 互评 Tab 懒加载（旧 :532-536）：首次切到 relations 且未加载过才请求。
 */
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Refresh, Search } from '@element-plus/icons-vue'
import type { TabsPaneContext } from 'element-plus'
import ParticipationTable from '../components/departments/ParticipationTable.vue'
import EvaluatorsTable from '../components/departments/EvaluatorsTable.vue'
import DepartmentConfigEditorDialog from '../components/departments/DepartmentConfigEditorDialog.vue'
import MutualRelationMatrixPanel from '../components/departments/MutualRelationMatrixPanel.vue'
import StaleReviewDialog from '../components/departments/StaleReviewDialog.vue'
import {
  formatPeriodLabel,
  useDepartments,
  type RelationMatrixExpose
} from '../composables/useDepartments'

const router = useRouter()

/** 互评矩阵面板模板 ref（stale 分流回调 showStaleDialog，旧 :137-155 ref="relationMatrix"） */
const relationMatrixRef = ref<RelationMatrixExpose | null>(null)

// reactive 包裹返回面：嵌套 ref/computed 在模板与脚本中统一解包（可写）
const page = reactive(useDepartments({ relationMatrixRef }))

/** 互评 Tab 首次进入懒加载（旧 :532-536 handleTabChange） */
function handleTabChange(pane: TabsPaneContext): void {
  if (pane.paneName === 'relations' && !page.relationLoaded) {
    page.loadMutualRelations()
  }
}
</script>

<style scoped>
.department-config-page {
  padding: 16px 24px 28px;
  color: var(--text);
}
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 46px;
  margin-bottom: 14px;
}
.page-title {
  margin: 0;
  font-weight: 600;
}
.page-subtitle {
  display: block;
  margin-top: 3px;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
.period-selector {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
.period-select {
  width: 210px;
}
.state-block {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 360px;
}
.compact-state {
  min-height: 260px;
}
.page-alert {
  margin-bottom: 12px;
}
.summary-band {
  display: grid;
  grid-template-columns: repeat(4, minmax(100px, 150px)) 1fr;
  align-items: center;
  min-height: 58px;
  margin-bottom: 12px;
  padding: 0 14px;
  border: 1px solid var(--line);
  background: var(--bg);
}
.summary-band > .el-button {
  justify-self: end;
}
.summary-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
}
.summary-item strong {
  color: var(--text);
  font-size: 20px;
  font-weight: 600;
}
.summary-item.warning strong {
  color: var(--perf-warning-hint);
}
.business-tabs {
  margin-top: 2px;
}
.filter-bar {
  display: flex;
  gap: 10px;
  margin: 4px 0 12px;
}
.keyword-filter {
  width: 260px;
}
.state-filter {
  width: 150px;
}
@media (max-width: 760px) {
  .department-config-page {
    padding: 12px;
  }
  .page-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }
  .period-selector,
  .period-select {
    width: 100%;
  }
  .summary-band {
    grid-template-columns: repeat(2, minmax(100px, 1fr));
    gap: 10px;
    padding: 10px 12px;
  }
  .summary-band > .el-button {
    justify-self: start;
  }
  .filter-bar {
    flex-direction: column;
  }
  .keyword-filter,
  .state-filter {
    width: 100%;
  }
}
</style>
