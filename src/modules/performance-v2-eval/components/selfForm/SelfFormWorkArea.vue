<script setup lang="ts">
/**
 * 员工自评表单工作区（T-0039）
 * 对照旧 `SelfForm.vue` 模板 `form && !formLoading` 块（:133-225）：状态带、
 * 总分带、渲染器面板、备注、操作栏与两条校验提示条；视图壳传入状态编排
 * 结果，本组件只做展示与事件上抛，无任何业务状态。
 */
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import type { VFormDocument, VFormDataModel } from '@/flow/dynamic-form'
import type { PerfFormValueMap, PerfV2FormRow } from '@/api/performance-v2-eval'
import { formStateLabel, formStateTagType } from '../../composables/selfFormModel'
import { formatDateTime } from '../../composables/selfFormTexts'

defineProps<{
  form: PerfV2FormRow | null
  readOnly: boolean
  readOnlyReason: string
  liveScoreDisplay: number | string
  liveScoreMessage: string | null
  scoreReconcileNote: string
  renderReady: boolean
  rendererGeneration: number
  renderFormJson: VFormDocument | null
  formData: PerfFormValueMap
  remark: string
  /** readOnly || unknownCommand || reviewRequired（旧 :173） */
  remarkDisabled: boolean
  saving: boolean
  /** 表单加载中（旧 :195 刷新按钮 disabled 门控原样承接） */
  formLoading: boolean
  canSaveNow: boolean
  canInvokeSubmit: boolean
  liveScoreIssues: Array<{ binding?: string | null; message?: string }>
  serverValidationDetails: string[]
  /** 渲染器实例收窄回调（函数 ref 透传给视图的 vFormRef） */
  bindRenderer: (el: unknown) => void
}>()

const emit = defineEmits<{
  (
    e: 'form-change',
    fieldName: string,
    newValue: unknown,
    oldValue: unknown,
    formModel: VFormDataModel
  ): void
  (e: 'update:remark', value: string): void
  (e: 'remark-dirty'): void
  (e: 'save'): void
  (e: 'submit'): void
  (e: 'refresh'): void
  (e: 'locate-issue', issue: { binding?: string | null; message?: string } | null): void
}>()
</script>

<template>
  <div>
    <div class="status-band">
      <div class="status-main">
        <el-tag :type="formStateTagType(form!.state)" size="small">{{
          formStateLabel(form!.state)
        }}</el-tag>
        <span v-if="readOnlyReason" class="status-meta">{{ readOnlyReason }}</span>
      </div>
      <div class="status-side">
        <span v-if="form!.selfReportDeadlineAt">
          填报截止：{{ formatDateTime(form!.selfReportDeadlineAt) }}
        </span>
        <span v-if="form!.submittedAt">提交时间：{{ formatDateTime(form!.submittedAt) }}</span>
      </div>
    </div>

    <div class="score-band">
      <div class="score-main">
        <span class="score-label">总分</span>
        <strong class="score-value">{{ liveScoreDisplay }}</strong>
        <span v-if="liveScoreMessage" class="score-warn">{{ liveScoreMessage }}</span>
      </div>
      <span v-if="scoreReconcileNote" class="score-warn score-reconcile">{{
        scoreReconcileNote
      }}</span>
    </div>

    <div class="document-panel">
      <VFormJsonRenderer
        v-if="renderReady"
        :key="rendererGeneration"
        :ref="bindRenderer"
        :form-json="renderFormJson"
        :form-data="formData"
        :option-data="{}"
        @form-change="
          (...args: unknown[]) =>
            emit('form-change', args[0] as string, args[1], args[2], args[3] as VFormDataModel)
        "
      />
      <el-empty v-else description="考核表无法显示"></el-empty>
    </div>

    <div class="remark-panel">
      <div class="remark-label">备注</div>
      <el-input
        :model-value="remark"
        type="textarea"
        :rows="3"
        :disabled="remarkDisabled"
        placeholder="选填"
        @update:model-value="emit('update:remark', $event as string)"
        @input="emit('remark-dirty')"
      ></el-input>
    </div>

    <div class="action-bar">
      <el-button
        v-if="!readOnly"
        type="primary"
        size="small"
        :loading="saving"
        :disabled="!canSaveNow"
        @click="emit('save')"
        >保存草稿</el-button
      >
      <el-button
        v-if="!readOnly"
        type="success"
        size="small"
        :disabled="!canInvokeSubmit"
        @click="emit('submit')"
        >提交填报</el-button
      >
      <el-button size="small" :disabled="formLoading" @click="emit('refresh')">刷新</el-button>
    </div>

    <el-alert
      v-if="liveScoreIssues.length && !readOnly"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert validation-alert"
      title="待完善事项（提交前需补齐，点击可定位到具体位置）"
    >
      <ul class="validation-list">
        <li v-for="(issue, index) in liveScoreIssues" :key="index">
          <button type="button" class="issue-link" @click="emit('locate-issue', issue)">
            {{ issue.message }}
          </button>
        </li>
      </ul>
    </el-alert>

    <el-alert
      v-if="serverValidationDetails.length"
      type="error"
      :closable="false"
      show-icon
      class="page-alert validation-alert"
      title="校验未通过"
    >
      <ul class="validation-list">
        <li v-for="(line, index) in serverValidationDetails" :key="index">{{ line }}</li>
      </ul>
    </el-alert>
  </div>
</template>

<style scoped lang="scss">
.status-band,
.score-band {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding: 10px 12px;
  background: var(--bg);
  border-radius: 4px;
}

.status-main,
.status-side {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.status-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.score-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.score-warn {
  color: var(--perf-warning-hint);
  font-size: var(--font-size-caption);
}

.score-reconcile {
  flex-basis: 100%;
}

.score-label {
  margin-right: 8px;
}

.score-value {
  font-size: 20px;
  margin-right: 12px;
}

.document-panel {
  margin: 12px 0 16px;
  background: var(--card);
}

.remark-panel {
  margin-bottom: 16px;
}

.remark-label {
  margin-bottom: 6px;
  color: var(--perf-muted-title);
}

.action-bar {
  display: flex;
  gap: 8px;
}

.issue-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--blue);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.issue-link:hover {
  text-decoration: underline;
}

.validation-alert {
  margin-top: 12px;
}

.validation-list {
  margin: 6px 0 0;
  padding-left: 18px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
  line-height: 1.8;
}
</style>
