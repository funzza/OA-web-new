<script setup lang="ts">
/**
 * 个人考核系数设置页（T-0038 G1，/performance/settings/personal-schemes）
 *
 * 对照旧前端 `src/views/performance/v2/schemes/PersonalSchemes.vue`
 * （只读参照基准 commit 76d3468，575 行）与旧路由
 * `src/router/performance/index.js:256-263`（name=PersonalSchemes、
 * label=个人考核系数设置）。页面级逻辑在 composables/usePersonalSchemes.ts
 * （周期发现/列表守卫/生命周期分流）；本组件承载模板与 Element Plus 形态：
 * - 页头 + 周期选择器（旧 :2-23）；加载/错误/空周期/无权限四态（旧 :25-54）；
 * - 筛选栏（状态 DRAFT/ENABLED/DISABLED + 新建方案 + 刷新，旧 :58-76）；
 * - 方案表：名称链接、状态 tag、版本 v{n}(启用/草稿)、关联人数表头 tooltip
 *   （旧 :302-309 的 render-header 在 Element Plus 下改用 #header 插槽，见
 *   核对表差异汇总 D17）、生效周期、操作列（查看/复制/编辑新版本/更多）；
 * - 详情抽屉/编辑器弹窗/生命周期确认弹窗（旧 :155-207 → 抽屉/编辑器组件 +
 *   地基 SchemeLifecycleDialog）。
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDown, QuestionFilled } from '@element-plus/icons-vue'
import SchemeLifecycleDialog from '../components/schemes/SchemeLifecycleDialog.vue'
import PersonalSchemeDetailDrawer from '../components/schemes/PersonalSchemeDetailDrawer.vue'
import PersonalSchemeEditorDialog from '../components/schemes/PersonalSchemeEditorDialog.vue'
import {
  formatPeriodLabel,
  schemeStatusLabel,
  schemeStatusType,
  usePersonalSchemes
} from '../composables/usePersonalSchemes'
import type { SchemeRecord } from '@/api/performance-v2-settings'

const route = useRoute()
const router = useRouter()

const page = usePersonalSchemes({ route })
const {
  canRead,
  canWriteSelectedPeriod,
  periodDiscovery: discovery,
  selectedPeriodValue,
  handlePeriodSelectChange,
  schemes,
  listLoading,
  filters,
  pagination,
  associatedCountHint,
  loadSchemes,
  refresh,
  handleFilterChange,
  handleSizeChange,
  handleCurrentChange,
  detailVisible,
  currentSchemeId,
  handleViewDetail,
  handleLifecycleFromDetail,
  openLifecycle,
  editorVisible,
  editorSchemeId,
  copyFromId,
  handleCreate,
  handleCopy,
  handleEdit,
  handleEditorSaved,
  handleEditFromDetail,
  handleCopyFromDetail,
  lifecycleDialogRef,
  lifecycle
} = page

/** 周期发现响应式状态（items/loading/error；共享层 UsePeriodDiscoveryReturn.periodDiscovery） */
const periodState = discovery.periodDiscovery
/** 顶层解构 ComputedRef，避免 Vue 3 模板访问普通对象嵌套 Ref 未自动解包（W3-10B P0-2） */
const { periodReady, noPeriodsAvailable, hasValidPeriod } = discovery
const {
  visible: lifecycleVisible,
  action: lifecycleAction,
  schemeName: lifecycleSchemeName,
  handleConfirm: handleLifecycleConfirm
} = lifecycle

/** 传给子组件的周期参数（主内容区被 hasValidPeriod 门控，恒为有效双键） */
const periodParams = computed(() => ({
  periodType: discovery.selectedPeriod.periodType || '',
  periodKey: discovery.selectedPeriod.periodKey || ''
}))

/** 生命周期弹窗的周期辅助行（地基展示 prop；无有效周期时留空不渲染） */
const lifecyclePeriodLabel = computed(() =>
  formatPeriodLabel(discovery.selectedPeriod.periodType ? discovery.selectedPeriod : null)
)

/** 无权限态的返回按钮（旧 :51 $router.go(-1)） */
function handleGoBack(): void {
  router.go(-1)
}

/** 操作列「更多」下拉命令分发（旧 :425-430 handleCommand） */
function handleCommand(command: string, record: SchemeRecord): void {
  if (command === 'edit') handleEdit(record)
  else if (command === 'enable') openLifecycle('enable', record)
  else if (command === 'disable') openLifecycle('disable', record)
  else if (command === 'delete') openLifecycle('delete', record)
}

/** el-table 默认槽位行（DefaultRow）统一收窄为方案行类型 */
function rowOf(row: unknown): SchemeRecord {
  return row as SchemeRecord
}
</script>

<template>
  <div class="personal-schemes-view">
    <div class="page-header">
      <h4 class="page-title">个人考核系数设置</h4>
      <div v-if="periodReady && periodState.items.length > 0" class="period-selector">
        <span class="period-label">考核周期：</span>
        <el-select
          :model-value="selectedPeriodValue"
          class="period-select"
          :disabled="!canRead"
          size="small"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="p in periodState.items"
            :key="p.periodType + '|' + p.periodKey"
            :label="formatPeriodLabel(p)"
            :value="p.periodType + '|' + p.periodKey"
          ></el-option>
        </el-select>
      </div>
    </div>

    <!-- 周期发现加载态（旧 :26） -->
    <div
      v-if="periodState.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <!-- 周期发现失败（可重试，旧 :29-38） -->
    <el-alert
      v-else-if="periodState.error"
      :title="periodState.error"
      type="error"
      :closable="false"
      show-icon
      class="error-alert"
    >
      <el-button size="small" @click="discovery.loadDiscoveredPeriods()">重试</el-button>
    </el-alert>

    <!-- 显式空周期（旧 :41-45） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前无可用考核周期">
        <p class="empty-hint">请联系管理员配置考核周期</p>
      </el-empty>
    </div>

    <!-- 无访问权限（旧 :48-54） -->
    <div v-else-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看个人考核系数方案的权限">
        <template #extra>
          <el-button type="primary" @click="handleGoBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <!-- 主内容（旧 :57-153） -->
    <div v-else-if="periodReady && hasValidPeriod" class="main-content">
      <div class="filter-bar">
        <el-select
          v-model="filters.status"
          placeholder="状态筛选"
          clearable
          size="small"
          class="status-filter"
          @change="handleFilterChange"
        >
          <el-option label="草稿" value="DRAFT"></el-option>
          <el-option label="已启用" value="ENABLED"></el-option>
          <el-option label="已停用" value="DISABLED"></el-option>
        </el-select>
        <el-button v-if="canWriteSelectedPeriod" type="primary" size="small" @click="handleCreate">
          新建方案
        </el-button>
        <el-button size="small" @click="refresh">刷新</el-button>
      </div>

      <el-table
        v-loading="listLoading"
        :data="schemes"
        border
        stripe
        class="scheme-table"
        empty-text="暂无方案数据"
      >
        <el-table-column prop="name" label="方案名称" min-width="160">
          <template #default="{ row }">
            <el-link type="primary" @click="handleViewDetail(rowOf(row))">{{ row.name }}</el-link>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="schemeStatusType(row.status)" size="small">
              {{ schemeStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="170">
          <template #default="{ row }">
            <span>v{{ row.version }}</span>
            <span v-if="row.activeVersion" class="version-info"
              >(启用: v{{ row.activeVersion }})</span
            >
            <span v-if="row.currentDraftVersion" class="version-info">
              (草稿: v{{ row.currentDraftVersion }})
            </span>
          </template>
        </el-table-column>
        <!-- 旧 :302-309 render-header 在 Element Plus 下等价改用 #header 插槽 -->
        <el-table-column prop="associatedCount" width="110">
          <template #header>
            <span class="associated-header">
              关联人数
              <el-tooltip placement="top" :content="associatedCountHint">
                <el-icon class="header-hint-icon"><QuestionFilled /></el-icon>
              </el-tooltip>
            </span>
          </template>
          <template #default="{ row }">{{ row.associatedCount || 0 }} 人</template>
        </el-table-column>
        <el-table-column prop="effectiveFromPeriod" label="生效周期" width="120">
          <template #default="{ row }">
            <span v-if="row.effectiveFromPeriod && formatPeriodLabel(row.effectiveFromPeriod)">{{
              formatPeriodLabel(row.effectiveFromPeriod)
            }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="handleViewDetail(rowOf(row))">查看</el-button>
            <el-button
              v-if="canWriteSelectedPeriod"
              link
              type="primary"
              @click="handleCopy(rowOf(row))"
            >
              复制
            </el-button>
            <el-button
              v-if="canWriteSelectedPeriod && rowOf(row).status === 'DISABLED'"
              link
              type="primary"
              class="new-draft-action"
              @click="handleEdit(rowOf(row))"
            >
              编辑新版本
            </el-button>
            <el-dropdown
              v-if="canWriteSelectedPeriod && rowOf(row).status === 'DRAFT'"
              trigger="click"
              @command="(cmd: string | number | object) => handleCommand(String(cmd), rowOf(row))"
            >
              <span class="more-link"
                >更多<el-icon><ArrowDown /></el-icon
              ></span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="enable">启用</el-dropdown-item>
                  <el-dropdown-item command="delete">删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <el-dropdown
              v-else-if="canWriteSelectedPeriod && rowOf(row).status === 'ENABLED'"
              trigger="click"
              @command="(cmd: string | number | object) => handleCommand(String(cmd), rowOf(row))"
            >
              <span class="more-link"
                >更多<el-icon><ArrowDown /></el-icon
              ></span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="disable">停用</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-if="pagination.total > 0"
        v-model:current-page="pagination.current"
        v-model:page-size="pagination.pageSize"
        class="pagination"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        :total="pagination.total"
        @size-change="handleSizeChange(pagination.pageSize)"
        @current-change="handleCurrentChange(pagination.current)"
      ></el-pagination>
    </div>

    <!-- 详情抽屉（旧 :155-173；destroy-on-close 打开即重建） -->
    <PersonalSchemeDetailDrawer
      v-model:visible="detailVisible"
      :scheme-id="currentSchemeId"
      :period="periodParams"
      :can-write="canWriteSelectedPeriod"
      @refresh="loadSchemes"
      @edit="handleEditFromDetail"
      @copy="handleCopyFromDetail"
      @lifecycle="handleLifecycleFromDetail"
    />

    <!-- 编辑器弹窗（旧 :175-182） -->
    <PersonalSchemeEditorDialog
      v-model:visible="editorVisible"
      :scheme-id="editorSchemeId"
      :copy-from-id="copyFromId"
      :period="periodParams"
      @saved="handleEditorSaved"
    />

    <!-- 生命周期确认弹窗（旧 :184-207 → 地基组件；关闭走 close 复位弹窗态） -->
    <SchemeLifecycleDialog
      ref="lifecycleDialogRef"
      :visible="lifecycleVisible"
      :action="lifecycleAction"
      :scheme-name="lifecycleSchemeName"
      :period-label="lifecyclePeriodLabel"
      @update:visible="(value: boolean) => (value ? undefined : lifecycle.close())"
      @confirm="handleLifecycleConfirm"
    />
  </div>
</template>

<style scoped>
.personal-schemes-view {
  padding: 16px 24px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-weight: 600;
}

.period-select {
  width: 200px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.status-filter {
  width: 150px;
}

.state-block {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}

.error-alert {
  margin-bottom: 16px;
}

.scheme-table {
  width: 100%;
}

.version-info {
  color: var(--muted);
  font-size: var(--font-size-mini);
  margin-left: 4px;
}

.associated-header {
  display: inline-flex;
  align-items: center;
}

.header-hint-icon {
  color: var(--perf-empty-icon);
  margin-left: 2px;
  cursor: help;
}

.more-link {
  display: inline-flex;
  align-items: center;
  color: var(--blue);
  font-size: var(--font-size-mini);
  cursor: pointer;
}

.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}

.empty-hint {
  color: var(--muted);
  margin-top: 8px;
}
</style>
