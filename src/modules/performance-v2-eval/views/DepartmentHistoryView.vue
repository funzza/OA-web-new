<script setup lang="ts">
/**
 * 部门正式结果历史（T-0039，/performance/department/history）
 * 对照旧 DepartmentHistory.vue（只读参照 76d3468 基准，666 行）：
 * - 纯只读历史查询页：无写操作按钮、无打印导出；按钮全集=返回/重试(发现)/
 *   重新发现周期×2/刷新首页×2/重试(错误)/加载下一页/详情/周期选择
 * - 状态分支链优先级（旧 :27-58）：!canRead → 发现loading → 发现error →
 *   noPeriodsAvailable → !hasValidPeriod → 主内容
 * - 权限：created 时 checkCurrActionAuthed('perf:final:read') 决定 canRead，
 *   无权限整页替换为「无访问权限」且不发起任何请求（旧 :349-358）
 * - 状态机/游标分页/竞态防护抽入 useDepartmentHistory composable
 */
import { useRoute, useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { formatPeriodLabel } from '../composables/departmentHistoryModel'
import { useDepartmentHistory } from '../composables/useDepartmentHistory'
import DepartmentHistoryTable from '../components/departmentHistory/DepartmentHistoryTable.vue'
import DepartmentHistoryDetailDrawer from '../components/departmentHistory/DepartmentHistoryDetailDrawer.vue'

const router = useRouter()
const route = useRoute()

/** 页面级读权限：与旧 created 同步判定，无权限时不发起任何数据请求 */
const { hasPermission } = usePermission()
const canRead = hasPermission('perf:final:read')

const {
  periodDiscovery,
  selectedPeriod,
  periodReady,
  noPeriodsAvailable,
  hasValidPeriod,
  historyLoading,
  historyError,
  historyItems,
  historyPeriodSelectorInvalid,
  historyNeedsFirstPage,
  openItem,
  drawerVisible,
  selectedPeriodValue,
  drawerTitle,
  historyCursorAlertTitle,
  historyPeriodSelectorAlertTitle,
  historyReachedLastPage,
  historyErrorVisible,
  historyEmptyVisible,
  historyCanLoadNext,
  loadDiscoveredPeriods,
  retryDiscovery,
  handlePeriodSelectChange,
  loadHistoryFirstPage,
  loadHistoryNextPage,
  openHistoryItem
} = useDepartmentHistory({ route })

// 旧 created（:349-353）：仅 canRead 时发现周期；发现成功自动选中初始周期并
// 经 onPeriodChanged 联动拉取历史首页。旧页同样忽略该返回 Promise 的 reject
// 分支（失败态已在 loader 内部落定），此处挂 noop catch 仅消除等价的未处理
// Promise 控制台噪音，UI 行为零差异。
if (canRead) {
  loadDiscoveredPeriods().catch(function () {
    /* 失败态已落 periodDiscovery.error，无需上抛 */
  })
}

/** 无权限态返回（旧 :30 $router.go(-1)） */
function goBack(): void {
  router.go(-1)
}

function onRetryDiscovery(): void {
  retryDiscovery().catch(function () {
    /* 失败态已落 periodDiscovery.error */
  })
}

function onReloadFirstPage(): void {
  loadHistoryFirstPage().catch(function () {
    /* 失败态已落 historyError */
  })
}

function onLoadNextPage(): void {
  loadHistoryNextPage().catch(function () {
    /* 失败态已落 historyError */
  })
}
</script>

<template>
  <div class="department-history-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">部门正式结果历史</h4>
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
          :disabled="historyLoading"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="period in periodDiscovery.items"
            :key="period.periodType + '|' + period.periodKey"
            :label="formatPeriodLabel(period)"
            :value="period.periodType + '|' + period.periodKey"
          />
        </el-select>
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门正式结果历史的权限">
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
    />

    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="onRetryDiscovery">重试</el-button>
    </el-alert>

    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可查看的正式结果历史周期">
        <p class="empty-hint">请使用系统给出的考核周期，页面不会按今天自动选期。</p>
      </el-empty>
    </div>

    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期" />
    </div>

    <template v-else>
      <el-alert
        v-if="historyPeriodSelectorInvalid"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="historyPeriodSelectorAlertTitle"
      >
        <p class="empty-hint">
          当前周期选择已失效，不会使用同一无效周期重新请求。请重新发现周期，或从已发现列表中选择有效周期。
        </p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="periodDiscovery.loading"
          @click="onRetryDiscovery"
        >
          重新发现周期
        </el-button>
      </el-alert>

      <el-alert
        v-else-if="historyNeedsFirstPage"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
        :title="historyCursorAlertTitle"
      >
        <p class="empty-hint">不会继续使用已失效的游标。请刷新首页后再查看后续页。</p>
        <el-button
          size="small"
          type="primary"
          plain
          :loading="historyLoading"
          @click="onReloadFirstPage"
        >
          刷新首页
        </el-button>
      </el-alert>

      <el-alert
        v-if="historyErrorVisible"
        :title="historyError ?? undefined"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="onReloadFirstPage">重试</el-button>
      </el-alert>

      <div
        v-if="historyLoading && historyItems.length === 0"
        v-loading="true"
        class="state-block"
        element-loading-text="加载部门正式结果历史..."
      />

      <div v-else-if="historyEmptyVisible" class="state-block">
        <el-empty description="暂无历史绩效数据">
          <p class="empty-hint">
            这里显示往期已发布的正式绩效结果；当前还没有已发布的历史结果，发布后会显示在这里。
          </p>
        </el-empty>
      </div>

      <template v-else-if="historyItems.length">
        <div class="history-container">
          <div class="list-toolbar">
            <span class="toolbar-title"
              >正式结果版本历史 (已加载 {{ historyItems.length }} 条)</span
            >
            <el-button
              v-if="historyPeriodSelectorInvalid"
              size="small"
              :disabled="periodDiscovery.loading"
              @click="onRetryDiscovery"
            >
              重新发现周期
            </el-button>
            <el-button v-else size="small" :disabled="historyLoading" @click="onReloadFirstPage">
              刷新首页
            </el-button>
          </div>

          <DepartmentHistoryTable :items="historyItems" @detail="openHistoryItem" />

          <div class="pager-row">
            <el-button
              v-if="historyCanLoadNext"
              size="small"
              :loading="historyLoading"
              @click="onLoadNextPage"
            >
              加载下一页
            </el-button>
            <span v-else-if="historyReachedLastPage" class="meta-muted">已到末页</span>
          </div>
        </div>
      </template>
    </template>

    <DepartmentHistoryDetailDrawer
      v-model:visible="drawerVisible"
      :item="openItem"
      :title="drawerTitle"
    />
  </div>
</template>

<style scoped lang="scss">
.department-history-page {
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
  color: var(--muted);
}

.period-selector {
  display: flex;
  align-items: center;
  font-size: var(--font-size-small);
  color: var(--text);

  span {
    margin-right: 8px;
  }
}

.period-select {
  width: 200px;
}

.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.empty-hint {
  font-size: var(--font-size-mini);
  color: var(--muted);
  margin-top: 5px;
}

.history-container {
  background: var(--card);
  padding: 15px;
  border-radius: var(--radius-button);
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.toolbar-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.meta-muted {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.pager-row {
  margin-top: 12px;
}
</style>
