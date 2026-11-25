<template>
  <div class="templates-page container-fluid">
    <!-- 页头：管理模式切换 + 周期选择器（母版区跨周期，选择器仅模板模式显示） -->
    <header class="page-header">
      <div class="page-header-left">
        <h4 class="page-title">考核表模板管理</h4>
        <el-radio-group
          v-model="pageMode"
          size="small"
          class="page-mode-switch"
          :disabled="!canRead"
        >
          <el-radio-button value="TEMPLATE">考核模板</el-radio-button>
          <el-radio-button value="PRESET">标准母版</el-radio-button>
        </el-radio-group>
      </div>
      <div
        v-if="pageMode === 'TEMPLATE' && periodReady && periodDiscovery.items.length"
        class="period-selector"
      >
        <span class="period-label">考核周期：</span>
        <el-select
          v-model="selectedPeriodValue"
          class="period-select"
          size="small"
          :disabled="!canRead"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="p in periodDiscovery.items"
            :key="p.periodType + '|' + p.periodKey"
            :label="formatPeriodLabel(p)"
            :value="p.periodType + '|' + p.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <!-- 无读取权限（旧 :57-63） -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看考核表模板的权限">
        <template #extra>
          <el-button type="primary" @click="routerBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <!-- 周期发现三态（旧 :35-54） -->
    <template v-else-if="pageMode === 'TEMPLATE'">
      <div
        v-if="periodDiscovery.loading"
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
        class="error-alert"
      >
        <el-button size="small" @click="retryDiscovery">重试</el-button>
      </el-alert>
      <div v-else-if="noPeriodsAvailable" class="state-block">
        <el-empty description="当前无可用考核周期">
          <p class="empty-hint">请联系管理员配置考核周期</p>
        </el-empty>
      </div>
      <div v-else-if="!hasValidPeriod" class="state-block">
        <el-empty description="请选择已发现的考核周期"></el-empty>
      </div>

      <!-- 模板主内容（旧 :66-281） -->
      <template-main-panel
        v-else
        :page-frozen="lifecycle.pageFrozen.value"
        :lifecycle-modal-visible="lifecycle.visible.value"
        :can-write-selected-period="canWriteSelectedPeriod"
        :can-write="canWrite"
        :list-error="listError"
        :filters="filters"
        :items="items"
        :list-loading="listLoading"
        :pagination="pagination"
        :frozen-period-new-version-hint="frozenPeriodNewVersionHint"
        :row-more-visible="rowMoreVisibleProp"
        :row-config-write-visible="rowConfigWriteVisibleProp"
        :row-new-version-enable-visible="rowNewVersionEnableVisibleProp"
        @retry-frozen="openFrozenLifecycleModal"
        @create="handleCreate"
        @refresh="loadTemplates"
        @status-change="handleFilterChange"
        @staff-search="handleStaffNameSearch"
        @staff-name-update="updateStaffNameFilter"
        @view="handleViewDetail"
        @copy="handleCopy"
        @command="handleCommand"
        @page-change="handleCurrentChange"
        @size-change="handleSizeChange"
      ></template-main-panel>
    </template>

    <!-- 标准母版区（旧 :286-397） -->
    <preset-panel
      v-else-if="pageMode === 'PRESET'"
      :items="presets.items.value"
      :loading="presets.listLoading.value"
      :error="presets.listError.value"
      :pagination="presets.pagination"
      :can-write="canWrite"
      :filters="presets.filters"
      :page-frozen="presets.pageFrozen.value"
      :preset-modal-visible="presets.modal.value.visible"
      :status-type="presets.statusType"
      :status-label="presets.statusLabel"
      @create="handlePresetCreate"
      @edit="handlePresetEdit"
      @copy="handlePresetCopy"
      @disable="handlePresetDisable"
      @retry-frozen="handleOpenFrozenPresetModal"
      @refresh="loadPresets"
      @filter-change="presets.handleFilterChange"
      @name-search="presets.handleNameSearch"
      @name-update="presets.updateNameFilter"
      @page-change="handlePresetCurrentChange"
      @size-change="handlePresetSizeChange"
    ></preset-panel>

    <!-- 模板详情抽屉、设计器、生命周期、推送、母版停用与来源面板（旧 :399-605）。
         五个 overlay 的关闭事件（旧 :visible.sync 的关闭方向，B2 返工）见下方
         @xxx-visible-change：只受理 false 载荷并落到各 composable 既有 close 面
         （lifecycle.close / push.close / presets.closeModal / sources.close），
         详情抽屉可见性由页面 detailVisible ref 持有。 -->
    <template-dialog-stack
      :detail-visible="detailVisible"
      :current-template-id="currentTemplateId"
      :selected-period="selectedPeriodRef"
      :can-write-selected-period="canWriteSelectedPeriod"
      :can-write="canWrite"
      :drawer-detail="drawerDetail"
      :designer-visible="designerVisible"
      :designer="designer"
      :designer-input="designerInput"
      :preset-editor-mode="presetEditorMode"
      :period-label="displayedPeriodLabel"
      :lifecycle="lifecycle"
      :push="push"
      :presets="presets"
      :sources="sources"
      @edit-from-detail="handleEditFromDetail"
      @copy-from-detail="handleCopyFromDetail"
      @lifecycle-from-detail="handleLifecycleFromDetail"
      @designer-visible-change="handleDesignerVisibleChange"
      @designer-name-change="(v) => (designer.name.value = v)"
      @designer-target-period-change="(v) => (designer.targetPeriodValue.value = v)"
      @designer-stale-confirmed-change="(v) => (designer.staleConfirmed.value = v)"
      @open-source="handleOpenSource"
      @push-reason-change="(v) => (push.reason.value = v)"
      @push-confirmed-change="(v) => (push.confirmed.value = v)"
      @preset-modal-reason-change="(v) => (presets.modal.value.reason = v)"
      @preset-modal-confirmed-change="(v) => (presets.modal.value.confirmed = v)"
      @sources-preset-name-change="(v) => (sources.presetName.value = v)"
      @sources-dept-name-change="(v) => (sources.deptName.value = v)"
      @sources-org-change="onSourceOrgChange"
      @sources-preset-page-change="onSourcePresetPageChange"
      @sources-dept-page-change="onSourceDeptPageChange"
      @detail-visible-change="handleDetailVisibleChange"
      @lifecycle-visible-change="handleLifecycleVisibleChange"
      @push-visible-change="handlePushVisibleChange"
      @preset-modal-visible-change="handlePresetModalVisibleChange"
      @sources-visible-change="handleSourcesVisibleChange"
    ></template-dialog-stack>
  </div>
</template>

<script setup lang="ts">
/**
 * 绩效 V2 考核表模板管理页（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue`（只读参照
 * 76d3468 基准，1924 行）等价改写：页面只保留分区与编排，全部状态/提交管道
 * 下沉 composables 与 models（逻辑与视图分离，D18 单文件 ≤400 行）。
 *
 * 行为要点见 `docs/checklists/performance-v2-settings.md` 第十四节；编排差异
 * （designer 由 vendored v-form-designer 换为自研结构化设计器、路由挂载方式、
 * 根 id 口径等）见同节「差异汇总」。
 */
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  deleteTemplate,
  disableTemplate,
  discoverPeriods,
  enableTemplate,
  getTemplate,
  previewTemplatePush,
  pushTemplate
} from '@/api/performance-v2-settings'
import type { TemplateDetail } from '@/api/performance-v2-settings'
import TemplateMainPanel from '../components/templates/TemplateMainPanel.vue'
import TemplateDialogStack from '../components/templates/TemplateDialogStack.vue'
import PresetPanel from '../components/templates/PresetPanel.vue'
import { useTemplateList } from '../composables/useTemplateList'
import { useTemplateLifecycle } from '../composables/useTemplateLifecycle'
import { useTemplatePush } from '../composables/useTemplatePush'
import { useTemplatesPage } from '../composables/useTemplatesPage'
import { createOverlayCloseHandlers } from '../composables/templateOverlayClose'
import { createRowCommandDispatcher } from '../composables/templateRowCommands'
import { formatPeriodLabel } from '../models/template-display'
import { isPeriodConfigWritable } from '@/modules/performance-shared'

const router = useRouter()

/* ============================ 列表与周期 ============================ */
const list = useTemplateList({ discoverPeriods, route: null })
const {
  canRead,
  canWrite,
  canWriteSelectedPeriod,
  items,
  listLoading,
  listError,
  filters,
  pagination,
  frozenPeriodNewVersionHint,
  period,
  loadTemplates,
  handleFilterChange,
  updateStaffNameFilter,
  handleStaffNameSearch,
  handleCurrentChange,
  handleSizeChange,
  rowMoreVisible,
  rowConfigWriteVisible,
  rowNewVersionEnableVisible
} = list

/**
 * 行谓词适配（旧页面把谓词直传表格）：主面板 prop 面为 (row: unknown)，
 * composable 谓词按列表行投影（TemplateRowView）读取且对空行有兜底；
 * 断言只发生在类型层，运行时仍是同一函数引用，零包装、零行为差异。
 */
const rowMoreVisibleProp = rowMoreVisible as (row: unknown) => boolean
const rowConfigWriteVisibleProp = rowConfigWriteVisible as (row: unknown) => boolean
const rowNewVersionEnableVisibleProp = rowNewVersionEnableVisible as (row: unknown) => boolean

const periodDiscovery = period.periodDiscovery
const selectedPeriod = period.selectedPeriod
const hasValidPeriod = period.hasValidPeriod
const noPeriodsAvailable = period.noPeriodsAvailable
const periodReady = computed(() => hasValidPeriod.value)
const selectedPeriodValue = computed(() =>
  selectedPeriod.periodType && selectedPeriod.periodKey
    ? selectedPeriod.periodType + '|' + selectedPeriod.periodKey
    : ''
)

/**
 * 弹窗组的周期定位（selectedPeriod 的对象形态）：reactive 态未选中周期时
 * 字段为 null，投影为组件面的「两字符串或整体 null」形态，语义同旧页面
 * props.period 传参。
 */
const selectedPeriodRef = computed(() => {
  const current = selectedPeriod
  if (!current || !current.periodType || !current.periodKey) return null
  return { periodType: current.periodType, periodKey: current.periodKey }
})

function retryDiscovery(): void {
  void period.loadDiscoveredPeriods()
}

function handlePeriodSelectChange(value: string): void {
  if (!value) return
  const parts = value.split('|')
  void period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
}

function routerBack(): void {
  router.go(-1)
}

/* ============================ 生命周期 ============================ */
const lifecycle = useTemplateLifecycle({
  api: {
    // getTemplate 查询参数形参带索引签名（TemplateDetailQuery），与
    // TemplatePeriodRef 结构不互通；包一层收敛为周期定位两字段，
    // 请求口径与旧 getTemplate(id, { periodType, periodKey }) 一致
    get: (templateId, params) =>
      getTemplate(templateId, { periodType: params.periodType, periodKey: params.periodKey }),
    enable: enableTemplate,
    disable: disableTemplate,
    delete: deleteTemplate
  },
  // 周期定位与弹窗绑定同源：统一读 selectedPeriodRef（旧 getPeriodParams()）
  getPeriodParams: () => selectedPeriodRef.value,
  onActionSuccess: () => loadTemplates(),
  onRefreshNeeded: () => loadTemplates(),
  onDetailReread: (detail: TemplateDetail) => {
    // 抽屉开着同根时直接投喂新鲜权威详情（旧 rereadChangedDetail :1165-1168）
    if (page.detailVisible.value && page.currentTemplateId.value === detail.templateId) {
      page.drawerDetail.value = detail
    }
  }
})

function openFrozenLifecycleModal(): void {
  lifecycle.openFrozenModal()
}

/* ============================ 推送 ============================ */
const push = useTemplatePush({
  api: {
    discover: discoverPeriods,
    preview: previewTemplatePush,
    push: pushTemplate
  },
  onPushSuccess: () => loadTemplates()
})

/* ============================ 页面编排（母版 / 设计器 / 详情 / 来源） ============================ */
const page = useTemplatesPage({
  // 周期定位与弹窗绑定同源：统一读 selectedPeriodRef（旧 getSelectedPeriod()）
  getSelectedPeriod: () => selectedPeriodRef.value,
  applyPeriodFromDiscovery: (target) =>
    period.applyPeriodFromDiscovery({ periodType: target.periodType, periodKey: target.periodKey }),
  reloadTemplates: () => loadTemplates(),
  reloadPresets: () => page.presets.loadPresets(),
  discoverablePeriods: () =>
    periodDiscovery.items.map((p) => ({
      periodType: p.periodType as string,
      periodKey: p.periodKey as string,
      configWritable: isPeriodConfigWritable(p)
    })),
  openLifecycleFromDetail: (payload) => {
    void lifecycle.open(payload.action, {
      templateId: payload.record.templateId,
      effectiveFromPeriod: payload.record.effectiveFromPeriod
    })
  }
})

const {
  presets,
  designer,
  sources,
  designerVisible,
  designerInput,
  presetEditorMode,
  detailVisible,
  currentTemplateId,
  drawerDetail
} = page

/** 母版区入口（编排在 useTemplatesPage，页面只做命名转发；筛选/搜索/回写
    由模板直接绑到 composable 的可入参处理器，载荷原样透传） */
const loadPresets = () => presets.loadPresets()
const handlePresetCurrentChange = (p: number) => presets.handleCurrentChange(p)
const handlePresetSizeChange = (size: number) => presets.handleSizeChange(size)
const handlePresetCreate = page.handlePresetCreate
const handlePresetEdit = page.handlePresetEdit
const handlePresetCopy = page.handlePresetCopy
const handlePresetDisable = page.handlePresetDisable
const handleOpenFrozenPresetModal = page.handleOpenFrozenPresetModal

/* ============================ 管理模式 ============================ */
const pageMode = ref<'TEMPLATE' | 'PRESET'>('TEMPLATE')
watch(pageMode, (value) => {
  // 母版区跨周期：进入时加载自身列表，不触碰模板态（反之亦然）
  if (value === 'PRESET') loadPresets()
})

/* ============================ 模板入口与行命令 ============================ */
const handleCreate = page.handleCreate
const handleCopy = page.handleCopy
const handleEdit = page.handleEdit
const handleViewDetail = page.handleViewDetail
const handleEditFromDetail = page.handleEditFromDetail
const handleCopyFromDetail = page.handleCopyFromDetail
const handleLifecycleFromDetail = page.handleLifecycleFromDetail
const handleDesignerVisibleChange = page.handleDesignerVisibleChange
const handleOpenSource = page.handleOpenSource
const onSourceOrgChange = page.onSourceOrgChange
const onSourcePresetPageChange = page.onSourcePresetPageChange
const onSourceDeptPageChange = page.onSourceDeptPageChange

/* ============================ 弹窗组关闭面（B2 返工，拆出） ============================ */

/** 五个 overlay 的关闭处理器（实现与两条必须遵守的写法见 templateOverlayClose.ts） */
const {
  handleDetailVisibleChange,
  handleLifecycleVisibleChange,
  handlePushVisibleChange,
  handlePresetModalVisibleChange,
  handleSourcesVisibleChange
} = createOverlayCloseHandlers({ lifecycle, push, presets, sources, detailVisible })

/** 行操作命令分发（旧 handleCommand :1053-1059，实现拆至 templateRowCommands.ts） */
const handleCommand = createRowCommandDispatcher({
  openEdit: (row) => handleEdit(row),
  openPush: (templateId, draftVersion) => push.open(templateId, draftVersion),
  openLifecycle: (action, row) =>
    void lifecycle.open(action, {
      templateId: row.templateId,
      effectiveFromPeriod: row.effectiveFromPeriod
    })
})

/**
 * 设计器弹窗的周期展示（旧 TemplateEditor.vue getDisplayedPeriod :1208-1213：
 * 恢复态取捕获所有者命令的周期，实时打开参数一律忽略直至显式放弃；copy 模式
 * 在选择器内自选；其余取页面当前周期）。文案走 formatPeriodLabel（旧
 * :1173-1178）输出「2026-08 (月度)」。
 */
const displayedPeriodLabel = computed(() => {
  if (designerInput.value.presetMode || designer.isCopy.value) return ''
  const owner = designer.staleCommand.value ?? designer.replayPending.value
  const current = owner ? owner.targetPeriod : selectedPeriod
  return current?.periodType && current.periodKey ? formatPeriodLabel(current) : ''
})
</script>

<style scoped>
.templates-page {
  padding: 16px 24px;
}
.period-select {
  width: 200px;
  max-width: 100%;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.page-header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}
.page-mode-switch {
  flex-shrink: 0;
}
.page-title {
  margin: 0;
  font-weight: 600;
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
.empty-hint {
  color: var(--el-text-color-secondary);
  margin-top: 8px;
}
.period-label {
  color: var(--el-text-color-regular);
}
</style>
