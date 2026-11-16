<script setup lang="ts">
/**
 * 工作内容及进度汇报（T-0039，/performance/my/report）
 *
 * 对照旧 `SelfForm.vue`（只读参照 76d3468 基准，1402 行）的视图壳：状态编排
 * 全部下沉 composables（selfFormModel 纯函数 + selfFormEntries 任务投影 +
 * useSelfFormComputed/Document/Entries/Commands），表单工作区与任务选择器、
 * 提交弹窗拆入 components/selfForm/ 子组件。权限门（created）：
 * canRead=perf:self:read、canReport=perf:self:report；canRead=false 整页
 * el-result 且不发任何请求。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import { formatHandlingPeriodLabel } from '@/modules/performance-shared'
import SelfFormTaskChooser from '../components/selfForm/SelfFormTaskChooser.vue'
import SelfFormSubmitDialog from '../components/selfForm/SelfFormSubmitDialog.vue'
import SelfFormWorkArea from '../components/selfForm/SelfFormWorkArea.vue'
import { createSelfFormState } from '../composables/selfFormState'
import { chooserEntriesOf, useSelfFormComputed } from '../composables/useSelfFormComputed'
import { useSelfFormDocument } from '../composables/useSelfFormDocument'
import type { SelfFormRendererApi } from '../composables/useSelfFormDocument'
import { useSelfFormEntries } from '../composables/useSelfFormEntries'
import type { SelfFormDocumentHooks } from '../composables/useSelfFormEntries'
import { useSelfFormCommands } from '../composables/useSelfFormCommands'

const router = useRouter()

// ---- 状态装配（顺序：state → computeds → document → entries → commands）----
const state = createSelfFormState()
const computeds = useSelfFormComputed(state)
const pageRootRef = ref<HTMLElement | null>(null)
// 渲染器弱契约经函数 ref 显式收窄（:key 重建时 unmount/mount 各回调一次）
const vFormRef = ref<SelfFormRendererApi | null>(null)
const doc = useSelfFormDocument(state, computeds, vFormRef)

// entries ↔ commands 经钩子对象解环：先建钩子容器，entriesApi 就绪后回填重载
const docHooks: SelfFormDocumentHooks = {
  resetFormSurface: doc.resetFormSurface,
  loadForm: doc.loadForm,
  confirmReturnedTask: doc.confirmReturnedTask,
  collectWorkingFormData: doc.collectWorkingFormData,
  lockSubmittedSurface: doc.lockSubmittedSurface,
  reloadOpenedFormEntries: () => Promise.resolve()
}
const entriesApi = useSelfFormEntries(state, docHooks)
docHooks.reloadOpenedFormEntries = () => entriesApi.loadEntries({ reloadOpenedForm: true })

const commands = useSelfFormCommands(state, computeds, {
  doc: docHooks,
  activeTaskPeriod: () => computeds.activeTaskPeriod.value,
  liveScoreIssues: () => computeds.liveScoreIssues.value,
  historyMode: () => computeds.historyMode.value
})

// ---- 权限门与首载（旧 created :524-528）----
const permission = usePermission()
state.canRead.value = permission.hasPermission('perf:self:read')
state.canReport.value = permission.hasPermission('perf:self:report')
if (state.canRead.value) void entriesApi.loadEntries()

// ---- 模板绑定（顶层解构的 ref 在模板内自动解包）----
const {
  canRead,
  formLoading,
  formError,
  formErrorCode,
  form,
  formData,
  renderReady,
  rendererGeneration,
  renderFormJson,
  serverValidationDetails,
  unknownCommand,
  saving,
  submitting,
  entries,
  activeEntry,
  dirty,
  reviewRequired
} = state
const {
  pendingCount,
  showBlockingEntriesState,
  showTaskChooser,
  showBackToTasks,
  historyMode,
  readOnly,
  readOnlyReason,
  liveScoreDisplay,
  liveScoreMessage,
  liveScoreIssues,
  scoreReconcileNote,
  submitFlowWillSaveFirst,
  canSaveNow,
  canInvokeSubmit
} = computeds
const chooserEntries = computed(() => chooserEntriesOf(state))
const submitModalVisible = computed({
  get: () => state.submitModal.visible,
  set: (value: boolean) => {
    state.submitModal.visible = value
  }
})
const submitModalConfirmed = computed({
  get: () => state.submitModal.confirmed,
  set: (value: boolean) => {
    state.submitModal.confirmed = value
  }
})
const submitRetry = computed(() =>
  Boolean(unknownCommand.value && unknownCommand.value.action === 'submit')
)

function bindRenderer(el: unknown): void {
  vFormRef.value = (el as SelfFormRendererApi | null) || null
}
function onOpenEntry(entry: Parameters<typeof entriesApi.openEntry>[0]): void {
  void entriesApi.openEntry(entry, entry.listKind)
}
function onLocateIssue(issue: { binding?: string | null; message?: string } | null): void {
  doc.openLiveIssue(issue, pageRootRef.value)
}
function goBack(): void {
  router.go(-1)
}
</script>

<template>
  <div ref="pageRootRef" class="self-form-page">
    <header class="page-header">
      <div>
        <h4 class="page-title">工作内容及进度汇报</h4>
        <span v-if="activeEntry" class="page-subtitle">{{
          formatHandlingPeriodLabel(activeEntry)
        }}</span>
      </div>
      <div v-if="canRead && entries.loaded && !showBlockingEntriesState" class="task-context">
        <el-button v-if="showBackToTasks" size="small" @click="entriesApi.backToTaskList()"
          >返回任务列表</el-button
        >
        <el-button
          v-if="historyMode && pendingCount > 0"
          size="small"
          @click="entriesApi.returnToPending()"
          >返回待办</el-button
        >
      </div>
    </header>

    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看员工自评表的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <div
      v-else-if="entries.loading && !entries.loaded"
      v-loading="true"
      class="state-block"
      element-loading-text="加载本人任务..."
    ></div>

    <el-alert
      v-else-if="showBlockingEntriesState"
      title="本人任务加载失败"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <p>{{ entries.error }}</p>
      <el-button size="small" @click="entriesApi.loadEntries()">重试</el-button>
    </el-alert>

    <template v-else>
      <el-alert
        v-if="entries.error"
        title="本人任务加载失败"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p>{{ entries.error }}</p>
        <el-button size="small" @click="entriesApi.loadEntries()">重试</el-button>
      </el-alert>

      <el-alert
        v-for="(issue, issueIndex) in entries.issues"
        :key="'issue-' + issueIndex"
        :title="entriesApi.issueTitle(issue)"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <p v-if="entriesApi.issuePeriodLabel(issue)" class="frozen-hint">
          {{ entriesApi.issuePeriodLabel(issue) }}
        </p>
      </el-alert>

      <SelfFormTaskChooser v-if="showTaskChooser" :entries="chooserEntries" @open="onOpenEntry" />

      <template v-else-if="activeEntry">
        <el-alert
          v-if="unknownCommand && !submitModalVisible"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
          title="上次保存或提交结果未知，已冻结"
        >
          <p class="frozen-hint">
            上次操作尚未确认。请重试这一次操作；修改内容不会改成另一次操作。
          </p>
          <el-button size="small" type="primary" plain @click="commands.retryUnknownCommand()">
            重试这一次操作
          </el-button>
        </el-alert>

        <el-alert
          v-if="reviewRequired"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
          title="表单已被更新，请重新核对后再操作"
        >
          <p class="frozen-hint">已重新读取表单。请确认当前内容后再保存或提交。</p>
          <el-button size="small" type="primary" plain @click="doc.acknowledgeReview()"
            >我已重新核对</el-button
          >
        </el-alert>

        <div
          v-if="formLoading"
          v-loading="true"
          class="state-block"
          element-loading-text="加载考核表..."
        ></div>

        <el-alert
          v-if="formError && !formLoading"
          :title="formError"
          type="error"
          :closable="false"
          show-icon
          class="page-alert"
        >
          <p v-if="formErrorCode === 'PERF_FORM_NOT_FOUND'">诊断码：{{ formErrorCode }}</p>
          <el-button size="small" @click="doc.loadForm({ manual: true })">重试</el-button>
        </el-alert>

        <SelfFormWorkArea
          v-if="form && !formLoading"
          v-model:remark="state.remark.value"
          :form="form"
          :read-only="readOnly"
          :read-only-reason="readOnlyReason"
          :live-score-display="liveScoreDisplay"
          :live-score-message="liveScoreMessage"
          :score-reconcile-note="scoreReconcileNote"
          :render-ready="renderReady"
          :renderer-generation="rendererGeneration"
          :render-form-json="renderFormJson"
          :form-data="formData"
          :remark-disabled="readOnly || !!unknownCommand || reviewRequired"
          :saving="saving"
          :form-loading="formLoading"
          :can-save-now="canSaveNow"
          :can-invoke-submit="canInvokeSubmit"
          :live-score-issues="liveScoreIssues"
          :server-validation-details="serverValidationDetails"
          :bind-renderer="bindRenderer"
          @form-change="doc.handleFormChange"
          @remark-dirty="doc.markDirty"
          @save="commands.handleSave()"
          @submit="commands.openSubmitModal()"
          @refresh="doc.loadForm({ manual: true })"
          @locate-issue="onLocateIssue"
        />
      </template>
    </template>

    <SelfFormSubmitDialog
      v-model:visible="submitModalVisible"
      v-model:confirmed="submitModalConfirmed"
      :will-save-first="submitFlowWillSaveFirst"
      :dirty="dirty"
      :submit-retry="submitRetry"
      :submitting="submitting"
      @confirm="commands.confirmSubmit()"
    />
  </div>
</template>

<style scoped lang="scss">
.self-form-page {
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

.task-context {
  display: flex;
  align-items: center;
  gap: 8px;
}

.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.page-alert {
  margin-bottom: 16px;
}

.frozen-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
</style>

<style lang="scss">
/* 非 scoped：持久定位环落在渲染层 widget DOM 上，无页面 scoped 属性可匹配 */
.perf-locate-highlight {
  outline: 2px solid var(--blue);
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
