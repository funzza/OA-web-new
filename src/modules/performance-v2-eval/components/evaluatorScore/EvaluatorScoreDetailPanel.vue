<template>
  <div class="score-view">
    <div class="score-view-head">
      <el-button size="small" :disabled="page.scoreViewLocked" @click="page.backToList()"
        >返回列表</el-button
      >
      <span class="staff-name">{{ page.scoreViewStaffName }}</span>
      <el-tag v-if="page.scoreViewStatusView" :type="page.scoreViewStatusView.tagType" size="small">
        {{ page.scoreViewStatusView.label }}
      </el-tag>
      <span v-if="page.scoreViewDeadline" class="status-meta"
        >评分截止：{{ page.scoreViewDeadline }}</span
      >
    </div>

    <div
      v-if="page.detailLoading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载评分详情..."
    ></div>

    <el-alert
      v-else-if="page.detailError"
      :title="page.detailError"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button
        v-if="page.detailErrorCode !== 'PERF_NOT_ASSIGNED_EVALUATOR'"
        size="small"
        @click="page.loadTarget()"
        >重试</el-button
      >
      <el-button v-else size="small" @click="page.loadAssignments()">刷新任务</el-button>
    </el-alert>

    <el-alert
      v-else-if="page.scoreUnavailable && page.evaluatorForm"
      type="info"
      :closable="false"
      show-icon
      class="page-alert"
      title="该员工尚未提交自评，暂不能评分"
    >
      <p class="frozen-hint">员工提交自评后，这里会显示评分表和自评参考。您可以先处理其他员工。</p>
      <el-button size="small" :disabled="page.detailLoading" @click="page.loadTarget()"
        >重新检查</el-button
      >
    </el-alert>

    <template v-else-if="page.score && page.evaluatorForm">
      <div v-if="page.selfRemarkText" class="self-remark-panel">
        <div class="remark-label">员工自评备注</div>
        <p class="self-remark-text">{{ page.selfRemarkText }}</p>
      </div>

      <div class="score-band">
        <div class="score-main">
          <span class="score-label">总分</span>
          <strong class="score-value">{{ page.liveScoreDisplay }}</strong>
          <span v-if="page.liveScoreMessage" class="score-warn">{{ page.liveScoreMessage }}</span>
        </div>
        <span v-if="page.scoreReconcileNote" class="score-warn score-reconcile">{{
          page.scoreReconcileNote
        }}</span>
      </div>

      <div class="document-panel">
        <v-form-json-renderer
          v-if="page.renderReady"
          :key="page.rendererGeneration"
          :ref="setRendererRef"
          :form-json="page.renderFormJson"
          :form-data="page.formData"
          :option-data="page.optionData"
          @form-change="page.handleFormChange"
        ></v-form-json-renderer>
        <el-empty v-else description="考核表无法显示"></el-empty>
      </div>

      <div class="remark-panel">
        <div class="remark-label">整体评分备注（系数不等于1时可在此填写说明）</div>
        <el-input
          :ref="setRemarkInputRef"
          v-model="page.remark"
          type="textarea"
          :rows="3"
          :disabled="page.readOnly || !!page.unknownCommand || page.reviewRequired"
          placeholder="选填；个人系数不等于1时需至少填写一条评分说明"
          @input="page.markDirty()"
        ></el-input>
      </div>

      <el-alert
        v-if="page.liveScoreIssues.length && !page.readOnly"
        type="warning"
        :closable="false"
        show-icon
        class="page-alert validation-alert"
        title="待完善事项（点击可定位到具体位置）"
      >
        <ul class="validation-list">
          <li v-for="(issue, index) in page.liveScoreIssues" :key="index">
            <button type="button" class="issue-link" @click="page.openLiveIssue(issue)">
              {{ issue.message }}
            </button>
          </li>
        </ul>
      </el-alert>

      <div :ref="setActionSpacerRef" class="score-action-spacer" aria-hidden="true"></div>
      <div :ref="setActionBarRef" class="score-action-bar">
        <el-button
          type="primary"
          size="small"
          :loading="page.saving"
          :disabled="!page.canInvokeSave"
          @click="page.handleSave()"
          >保存草稿</el-button
        >
        <el-button
          type="success"
          size="small"
          :loading="page.submitting"
          :disabled="!page.canInvokeSingleSubmit"
          @click="page.openSingleSubmit()"
          >报送</el-button
        >
        <el-button
          type="warning"
          size="small"
          :disabled="!page.canRejectNowVisible"
          @click="page.openRejectModal()"
          >驳回</el-button
        >
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 考核人评分详情面板（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` 模板 score-view 段（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :221-337）。渲染层以
 * rendererGeneration 强制重建，setFormJson/setFormData 由装配层手动灌入；
 * 总分行投影仅 display-only，绝不进保存/提交体。
 */
import { type ComponentPublicInstance } from 'vue'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import { injectEvaluatorScorePage } from '../../composables/useEvaluatorScore'
import type { RendererLike } from '../../composables/useEvaluatorScoreData'

const page = injectEvaluatorScorePage()

/** 渲染器实例回填页面 API（装配层经 getRenderer 消费） */
function setRendererRef(el: Element | ComponentPublicInstance | null): void {
  page.rendererRef = el as ComponentPublicInstance | null as RendererLike | null
}

/** 页面备注输入实例回填（定位回退焦点） */
function setRemarkInputRef(el: Element | ComponentPublicInstance | null): void {
  const focusable = el as { focus?: () => void } | null
  page.pageRemarkInput =
    focusable && typeof focusable.focus === 'function' ? { focus: () => focusable.focus!() } : null
}

/** 底部操作栏与占位元素回填（fixed 定位由装配层计算） */
function setActionBarRef(el: Element | ComponentPublicInstance | null): void {
  page.actionBarEl = (el as HTMLElement | null) || null
}
function setActionSpacerRef(el: Element | ComponentPublicInstance | null): void {
  page.actionSpacerEl = (el as HTMLElement | null) || null
}
</script>

<style scoped lang="scss">
.score-view-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.staff-name {
  font-weight: 600;
}
.status-meta {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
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
.self-remark-panel {
  margin-bottom: 12px;
  padding: 10px 12px;
  background: var(--bg);
  border-radius: 4px;
}
.self-remark-text {
  margin: 0;
  white-space: pre-wrap;
  color: var(--text);
}
.remark-label {
  color: var(--perf-muted-title);
}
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
.score-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.score-label {
  margin-right: 8px;
}
.score-value {
  font-size: 20px;
  margin-right: 12px;
}
.score-warn {
  color: var(--perf-warning-hint);
  font-size: var(--font-size-caption);
}
.score-reconcile {
  flex-basis: 100%;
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
/* .app-body { overflow-x: hidden } 是页面滚动容器，sticky 在长表单尾部失效，
   fixed 随视口；left/width 由装配层按页面列 rect 计算，使操作栏避开侧栏。
   z-index 低于固定侧栏与头部层级（旧 :2396-2414 注释口径）。 */
.score-action-spacer {
  height: 80px;
}
.score-action-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1010;
  box-sizing: border-box;
  display: flex;
  gap: 8px;
  margin-top: 0;
  padding: 12px 15px;
  background: var(--card);
  border-top: 1px solid var(--line);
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
