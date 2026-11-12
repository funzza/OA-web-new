<template>
  <div class="employee-config-editor">
    <!-- 页头（旧 :3-16） -->
    <header class="page-header">
      <div class="header-left">
        <el-button size="small" @click="goBack">返回列表</el-button>
        <h4 class="page-title">{{ staffName }} - 员工考核配置</h4>
        <span v-if="configServiceHint" class="page-subtitle">{{ configServiceHint }}</span>
        <span v-else-if="routePeriod.periodType" class="page-subtitle"
          >配置期：{{ periodLabel }}</span
        >
      </div>
      <div v-if="config" class="header-right">
        <el-tag :type="readinessView.type" size="small">{{ readinessView.label }}</el-tag>
        <span class="version-label">版本: {{ config.version }}</span>
      </div>
    </header>

    <!-- 加载态（旧 :19） -->
    <div
      v-if="detailLoading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载配置详情..."
    ></div>

    <!-- 加载失败（旧 :22-31） -->
    <el-alert
      v-else-if="loadError"
      :title="loadError"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="loadDetail">重试</el-button>
    </el-alert>

    <!-- 无权限（旧 :34-38） -->
    <div v-else-if="permissionDenied" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看该员工配置的权限">
        <template #extra><el-button type="primary" @click="goBack">返回</el-button></template>
      </el-result>
    </div>

    <!-- 编辑主体（旧 :41-466；T-0041 边界：内嵌 TemplateEditor 不迁） -->
    <template v-else-if="config">
      <EditorAlertStack
        :mismatch="periodTypeMismatch"
        :config="config"
        :period="routePeriod"
        :read-only="isReadOnly"
        :read-only-reason="readOnlyReason"
        :stale="staleVersion"
        :unknown="unknownResult"
        :save-error="saveError"
        @reload="reloadDetail"
        @back="goBack"
        @close-save-error="saveError = null"
      />

      <el-form :model="form" :disabled="isReadOnly" label-width="120px" class="config-form">
        <BasicConfigSection
          v-model:enabled="form.enabled"
          v-model:template-id="form.templateId"
          v-model:personal-scheme-id="form.personalSchemeId"
          v-model:publisher-group-id="form.publisherGroupId"
          :period-type-label="periodTypeLabel"
          :period-key="routePeriod.periodKey || ''"
          :template-state="templateOptionState"
          :template-options="templateOptionView"
          :scheme-state="schemeOptionState"
          :scheme-options="schemeOptionView"
          :can-manage-templates="canManageTemplates"
          :can-manage-schemes="canManageSchemes"
          :bound-entry="boundTemplateEntry"
          :publisher-group-options="publisherGroupOptions"
          @template-load-more="templateOptionList.load(false)"
          @template-retry="templateOptionList.reload()"
          @scheme-load-more="schemeOptionList.load(false)"
          @scheme-retry="schemeOptionList.reload()"
          @template-manage="confirmLeaveThen('/performance/settings/templates', '模板管理')"
          @scheme-manage="confirmLeaveThen('/performance/settings/personal-schemes', '方案管理')"
          @open-bound-template="openBoundTemplate"
        />

        <EvaluatorTableSection
          :evaluators="form.evaluators"
          :weight-sum="weightSum"
          :staff-options-view="staffOptionsView"
          :staff-search-loading="staffSearchLoading"
          :read-only="isReadOnly"
          :errors="evaluatorErrors"
          @search="staffSearch.search"
          @evaluator-change="handleEvaluatorChange"
          @add="addEvaluator"
          @remove="removeEvaluator"
        />

        <DepartmentImpactSection
          v-model:enabled="form.departmentImpact.enabled"
          v-model:org-id="form.departmentImpact.orgId"
          v-model:mode="form.departmentImpact.mode"
          :org-tree-options="orgTreeOptions"
          :org-tree-error="orgTreeError"
          :org-tree-loaded="orgTreeLoaded"
          @org-retry="loadOrgTree"
        />

        <VersionInfoCard :config="config" />

        <!-- 操作栏（旧 :431-452） -->
        <EditorActionBar
          :read-only="isReadOnly"
          :blockers="evaluatorErrors"
          :saving="saving"
          :can-save="canSave"
          @cancel="goBack"
          @save="handleSave"
        />
      </el-form>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器（T-0038 G5；旧 EmployeeConfigEditor.vue 1635 行拆分的
 * 状态机 + 编排层，只读参照 76d3468 基准）。
 *
 * 职责拆分：详情/只读闸门/周期核验 → useEmployeeConfigDetail；保存链路与
 * 幂等键 → useEmployeeConfigSave；考核人远程搜索 → useStaffRemoteSearch；
 * 模板/方案选项 → useOptionList + PaginatedOptionSelect（复用前置分组交付）；
 * 展示区块 → components/employees/editor/*。本文件只做路由接线、守卫、
 * 确认弹窗与各区块编排。
 *
 * 动态路由（D17 修复，核对表 §3.1）：旧 created（:860-890）在 :staffId 变化
 * 时不会重跑——新版 watch staffId+周期 query 组合键整体重初始化。
 * T-0041 边界（Owner 拍板，核对表 §3.2）：绑定模板入口/前往模板管理按旧
 * 闸门显示，点击改跳 /performance/settings/templates 占位路由。
 */
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePermission } from '@/core/permission'
import { formatConfigServiceHint } from '@/modules/performance-shared'
import {
  discoverPeriods,
  getEmployeeConfig,
  listStaffCandidates,
  saveEmployeeConfig
} from '@/api/performance-v2-settings'
import { buildConfigPayload, validateEvaluators } from '../models/employee-config-validation'
import type {
  ConfigError,
  EmployeeConfigDraft,
  EvaluatorInput
} from '../models/employee-config-validation'
import type { EmployeeConfigSaveBody } from '@/api/performance-v2-settings'
import { cycleTypeLabel, parseReadiness } from '../models/employee-config-display'
import { useEmployeeConfigDetail } from '../composables/useEmployeeConfigDetail'
import { useStaffRemoteSearch } from '../composables/useStaffRemoteSearch'
import { useEmployeeConfigSave } from '../composables/useEmployeeConfigSave'
import { useEmployeeEditorOptions } from '../composables/useEmployeeEditorOptions'
import EditorAlertStack from '../components/employees/editor/EditorAlertStack.vue'
import BasicConfigSection from '../components/employees/editor/BasicConfigSection.vue'
import EvaluatorTableSection from '../components/employees/editor/EvaluatorTableSection.vue'
import DepartmentImpactSection from '../components/employees/editor/DepartmentImpactSection.vue'
import VersionInfoCard from '../components/employees/editor/VersionInfoCard.vue'
import EditorActionBar from '../components/employees/editor/EditorActionBar.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()

// ===== 权限（旧 :861-866，权限码完全一致） =====
const canRead = hasPermission('perf:empcfg:read')
const canWrite = hasPermission('perf:empcfg:save')
const canManageTemplates =
  hasPermission('perf:template:read') && hasPermission('perf:template:save')
const canManageSchemes = hasPermission('perf:scheme:read') && hasPermission('perf:scheme:save')

// ===== 路由目标（旧 :868-875：params.staffId + query.periodType/periodKey） =====
const staffId = computed(() => (route.params.staffId ? String(route.params.staffId) : ''))
const routePeriod = computed(() => ({
  periodType: route.query.periodType ? String(route.query.periodType) : null,
  periodKey: route.query.periodKey ? String(route.query.periodKey) : null
}))

// ===== 保存链路（幂等键语义在 composable 内承接） =====
const save = useEmployeeConfigSave({
  saveApi: saveEmployeeConfig,
  staffId: () => staffId.value,
  onSuccess: (data) => {
    config.value = data
  }
})

// ===== 详情加载与只读闸门 =====
const staffSearch = useStaffRemoteSearch({ fetchCandidates: listStaffCandidates })
const detail = useEmployeeConfigDetail({
  fetchDetail: getEmployeeConfig,
  discover: discoverPeriods,
  staffId: () => staffId.value,
  period: () => routePeriod.value,
  canWrite: () => canWrite,
  canManageTemplates: () => canManageTemplates,
  // 旧 loadDetail 起始（:939-940）复位版本过期/结果未知
  beforeLoad: () => save.clearRecoveryFlags(),
  // 旧 reloadDetail（:1029-1032）清保存错误与幂等键
  beforeReload: () => save.resetTransient(),
  // 已保存考核人行回灌已选缓存（旧 :1007-1009），搜索替换候选后仍可见
  onEvaluatorsLoaded: (rows) => {
    rows.forEach((row) => staffSearch.rememberSelectedStaff(row.staffId, row.staffName))
  }
})
const {
  loading: detailLoading,
  loadError,
  permissionDenied,
  config,
  staffName,
  periodTypeMismatch,
  isReadOnly,
  readOnlyReason,
  boundTemplateEntry,
  loadDetail,
  reloadDetail
} = detail
// 表单以 let 绑定承接：模板中的 v-model 需对非 const 绑定赋值（编译器
// 约束，@vue/compiler-sfc 否则告警并自行转为 let）；运行时仍为同一 Ref，
// 模板读写经 proxyRefs 自动解包，全程无重新赋值。
let form = detail.form
const { staffOptionsView, staffSearchLoading } = staffSearch
const { saving, saveError, staleVersion, unknownResult } = save

// ===== 模板/方案/发布组/组织树选项编排（旧 loadOptions :1078-1101，含 useOptionList 管道） =====
function periodParams(): { periodType: string; periodKey: string } {
  const period = routePeriod.value
  return { periodType: String(period.periodType || ''), periodKey: String(period.periodKey || '') }
}
const editorOptions = useEmployeeEditorOptions({
  period: periodParams,
  savedTemplateId: () => form.value.templateId,
  savedSchemeId: () => form.value.personalSchemeId
})
const {
  templateOptionList,
  templateOptionState,
  templateOptionView,
  schemeOptionList,
  schemeOptionState,
  schemeOptionView,
  publisherGroupOptions,
  orgTreeOptions,
  orgTreeError,
  orgTreeLoaded,
  loadOrgTree,
  loadAll: loadEditorOptions,
  reset: resetEditorOptions
} = editorOptions

// ===== 展示 computed =====
const configServiceHint = computed(() => formatConfigServiceHint(routePeriod.value))
const periodTypeLabel = computed(
  () => cycleTypeLabel({ cycleType: routePeriod.value.periodType }) || '-'
)
const periodLabel = computed(() => {
  const period = routePeriod.value
  return (cycleTypeLabel({ cycleType: period.periodType }) || '-') + ' ' + (period.periodKey || '')
})
const readinessView = computed(() =>
  parseReadiness(config.value ? (config.value.readiness as string | null | undefined) : null)
)

// ===== 考核人校验与保存闸门（旧 :690-694/:720-725/:755-766） =====
const weightSum = computed(() =>
  form.value.evaluators.reduce((sum, e) => sum + (typeof e.weight === 'number' ? e.weight : 0), 0)
)
const evaluatorErrors = computed<ConfigError[]>(() => {
  if (form.value.enabled !== true) return []
  return validateEvaluators(form.value.evaluators as EvaluatorInput[], staffId.value).errors
})
const canSave = computed(
  () =>
    canWrite &&
    detail.periodWritable.value &&
    !periodTypeMismatch.value &&
    !saving.value &&
    !staleVersion.value &&
    !unknownResult.value &&
    evaluatorErrors.value.length === 0
)

// ===== 动作（旧 :919-932/:1251-1275/:1338-1349/:1351-1359） =====
function goBack(): void {
  // 结果未知未决时阻断返回（旧 :921-924）
  if (unknownResult.value) {
    ElMessage.warning('上次保存结果未知，请先刷新数据确认状态后再离开')
    return
  }
  const period = routePeriod.value
  router.push({
    path: '/performance/settings/employees',
    query: { periodType: period.periodType ?? undefined, periodKey: period.periodKey ?? undefined }
  })
}

function addEvaluator(): void {
  const rows = form.value.evaluators
  // 默认权重：单考核人 100，否则留 0 强制输入（旧 :1351-1355）
  const defaultWeight = rows.length === 0 ? 100 : 0
  rows.push({ staffId: null, staffName: '', weight: defaultWeight })
}

function removeEvaluator(index: number): void {
  form.value.evaluators.splice(index, 1)
}

function handleEvaluatorChange(value: unknown): void {
  // 提交行身份立即入缓存（旧 :1318-1325）；旧 $forceUpdate hack 不迁（核对表 §3.5）
  staffSearch.rememberSelectedStaff(value, staffSearch.candidateNameOf(value))
}

/**
 * 前往管理页前的离开确认（旧 :1251-1275 两处同构确认弹窗收敛）。
 * @param path 目标路由（模板管理为 T-0041 占位路由，方案管理为真实路由）
 * @param label 业务名（模板管理/方案管理）
 */
function confirmLeaveThen(path: string, label: string): void {
  ElMessageBox.confirm(
    '前往' + label + '将离开当前页面，未保存的修改将丢失。是否继续？',
    '前往' + label,
    {
      type: 'warning'
    }
  )
    .then(() => {
      router.push({ path })
    })
    .catch(() => {
      // 用户取消
    })
}

/** 打开绑定模板（旧 :1338-1345 闸门保留；T-0041 边界：改跳占位路由） */
function openBoundTemplate(): void {
  if (!boundTemplateEntry.value || !boundTemplateEntry.value.canNavigate) return
  router.push({ path: '/performance/settings/templates' })
}

// ===== 保存（旧 :1361-1400 handleSave；doSave 在 useEmployeeConfigSave） =====
function handleSave(): void {
  if (periodTypeMismatch.value) {
    saveError.value = '读到的配置周期与当前所选周期不符，已阻止保存；请重新读取或返回选期'
    return
  }
  if (form.value.enabled === true) {
    const validation = validateEvaluators(form.value.evaluators as EvaluatorInput[], staffId.value)
    if (!validation.valid) {
      saveError.value = validation.errors.map((e) => e.message).join('；')
      return
    }
  }
  let confirmMessage =
    form.value.enabled === true
      ? '确认保存员工"' + staffName.value + '"的考核配置？'
      : '确认停用员工"' +
        staffName.value +
        '"的考核配置？停用仅保存停用状态，不删除已开始考核责任或撤销历史评分。'
  if (form.value.enabled === true && detail.departmentImpactChanged.value) {
    confirmMessage +=
      '保存并开启或改变部门影响后，系统将按同周期联动规则自动重新判断本周期员工结果（含已算完、已发布、已确认）；已发布结果如有变化会形成新结果版本并进入待重新发布，重新发布后需重新确认。保存即全部业务操作，没有第二个“应用联动”步骤。'
  }
  ElMessageBox.confirm(confirmMessage, '保存确认', { type: 'warning' })
    .then(() => {
      doSave()
    })
    .catch(() => {
      // 用户取消
    })
}

/** 组装完整载荷并提交（expectedVersion 原样取自 GET 聚合；首建无版本时不伪造，undefined 不进线） */
function doSave(): void {
  const data = config.value
  // buildConfigPayload 返回视图层的宽类型（templateId: unknown），载荷边界
  // 断言为 api 保存体；断言合法性：SaveBody 反向可赋值给 Payload。
  save.doSave(
    buildConfigPayload(
      form.value as unknown as EmployeeConfigDraft,
      periodParams(),
      (data ? data.version : undefined) as number
    ) as EmployeeConfigSaveBody
  )
}

// ===== 初始化与动态路由重初始化（守卫顺序同旧 :877-889） =====
function startEditor(): void {
  // D17 修复（核对表 §3.1）：先整体复位再守卫，杜绝上一目标的残留状态
  detail.reset()
  save.reset()
  staffSearch.reset()
  resetEditorOptions()

  if (!canRead) {
    permissionDenied.value = true
    return
  }
  const period = routePeriod.value
  if (!staffId.value || !period.periodType || !period.periodKey) {
    loadError.value = '缺少必要的员工或周期参数'
    return
  }
  loadDetail()
  loadEditorOptions()
  detail.verifyPeriodWritable()
}

startEditor()

// 同一动态路由记录参数变化时组件复用，watch 组合键整体重初始化
watch(
  () => [staffId.value, routePeriod.value.periodType, routePeriod.value.periodKey].join('\u0000'),
  () => {
    startEditor()
  }
)
</script>

<style scoped>
.employee-config-editor {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  margin: 0;
}

.page-subtitle,
.version-label {
  color: var(--perf-neutral-text);
}

.page-subtitle {
  font-size: var(--font-size-small);
}

.version-label {
  font-size: var(--font-size-mini);
}

.state-block {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.page-alert {
  margin-bottom: 16px;
}

.config-form {
  max-width: 900px;
}
</style>
