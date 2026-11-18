<template>
  <el-dialog
    :model-value="editor.visible"
    :title="editor.mode === 'update' ? '编辑发布组' : '新建发布组'"
    width="980px"
    append-to-body
    :close-on-click-modal="false"
    :before-close="onBeforeClose"
    @closed="editor.resetEditorState()"
  >
    <!-- 未知结果恢复（旧 :239-250） -->
    <el-alert
      v-if="editor.unknownResultPending"
      title="保存请求结果未知"
      type="warning"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <p>网络异常导致无法确认是否保存成功。请保持当前内容，使用相同参数重试。</p>
      <el-button size="small" type="primary" @click="editor.replayUnknownResult()"
        >使用相同参数重试</el-button
      >
    </el-alert>

    <!-- stale 版本恢复：草稿保留 + 显式重新确认（旧 :252-264） -->
    <el-alert
      v-else-if="editor.stale"
      title="数据已被他人更新"
      type="warning"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <p>您的草稿已保留。刷新权威数据后可重新确认保存。</p>
      <p v-if="editor.refreshFailed" class="refresh-failed">刷新权威数据失败，请稍后重试</p>
      <el-button
        size="small"
        type="primary"
        :loading="editor.reloading"
        @click="editor.refreshAfterStale()"
      >
        刷新权威数据
      </el-button>
    </el-alert>

    <!-- 周期冻结（旧 :266-274） -->
    <el-alert
      v-else-if="editor.frozen"
      title="该周期已冻结，无法修改"
      type="warning"
      :closable="false"
      show-icon
      class="editor-alert"
    ></el-alert>

    <!-- 已知编辑器错误（旧 :276-287） -->
    <el-alert
      v-if="editor.errors.length && !editor.stale && !editor.frozen && !editor.unknownResultPending"
      type="error"
      :closable="false"
      show-icon
      class="editor-alert"
    >
      <ul class="error-list">
        <li v-for="(error, index) in editor.errors" :key="index">{{ error }}</li>
      </ul>
    </el-alert>

    <el-form label-width="90px" size="small">
      <el-form-item label="发布组名称" :error="editor.fieldErrors.name">
        <el-input
          v-model="editor.draft.name"
          maxlength="100"
          placeholder="请输入发布组名称"
          :disabled="editor.editorLocked"
        ></el-input>
      </el-form-item>
      <el-form-item label="生效周期" :error="editor.fieldErrors.period">
        <span class="period-text">{{ periodLabel }}</span>
        <span class="period-hint">发布组按所选考核周期生效</span>
      </el-form-item>
      <el-form-item label="启用">
        <el-switch
          v-model="editor.draft.enabled"
          :disabled="editor.editorLocked"
          active-text="启用"
          inactive-text="停用"
        ></el-switch>
      </el-form-item>
    </el-form>

    <div class="editor-areas">
      <!-- 发布人区（仅发布人候选；失效授权保留并警示，旧 :312-381） -->
      <candidate-picker-panel
        title="发布人"
        :stream="editor.publisherStream"
        :display-rows="editor.displayPublisherRows"
        :selected-rows="editor.selectedPublisherRows"
        :selected-count="editor.selectedPublisherCount"
        :is-selected="editor.isPublisherSelected"
        :disabled="editor.editorLocked"
        :max-height="240"
        permission-flagged
        retryable
        @search="onPublisherSearch"
        @toggle="editor.togglePublisher($event)"
        @remove="editor.removeSelectedPublisher($event)"
        @load-more="editor.publisherStream.loadMore()"
        @retry="editor.publisherStream.retryProjection()"
      >
        <template #alerts>
          <el-alert
            v-if="editor.fieldErrors.publishers"
            :title="editor.fieldErrors.publishers"
            type="error"
            :closable="false"
            show-icon
            class="area-alert"
          ></el-alert>
          <el-alert
            v-if="editor.invalidConfiguredPublishers.length"
            title="以下已配置发布人的发布权限已失效，后端保存时仍会重新校验"
            type="warning"
            :closable="false"
            show-icon
            class="area-alert"
          >
            <p
              v-for="publisher in editor.invalidConfiguredPublishers"
              :key="'inv-' + String(publisher.staffId)"
              class="invalid-publisher"
            >
              {{ displayPersonName(publisher) }}
            </p>
          </el-alert>
        </template>
      </candidate-picker-panel>

      <!-- 员工成员区（仅该周期成员候选，旧 :383-442） -->
      <candidate-picker-panel
        title="员工成员"
        :stream="editor.memberStream"
        :display-rows="editor.displayMemberRows"
        :selected-rows="editor.selectedMemberRows"
        :selected-count="editor.selectedMemberCount"
        :is-selected="editor.isMemberSelected"
        :disabled="editor.editorLocked"
        :max-height="240"
        show-groups
        retryable
        @search="onMemberSearch"
        @toggle="editor.toggleMember($event)"
        @remove="editor.removeSelectedMember($event)"
        @load-more="editor.memberStream.loadMore()"
        @retry="editor.memberStream.retryProjection()"
      >
        <template #alerts>
          <el-alert
            v-if="editor.fieldErrors.members"
            :title="editor.fieldErrors.members"
            type="error"
            :closable="false"
            show-icon
            class="area-alert"
          ></el-alert>
        </template>
      </candidate-picker-panel>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button
          size="small"
          :disabled="editor.saving || editor.unknownResultPending"
          @click="onCancel"
        >
          取消
        </el-button>
        <el-button
          size="small"
          type="primary"
          :loading="editor.saving"
          :disabled="editor.stale || editor.frozen || editor.unknownResultPending"
          @click="editor.submitEditor()"
          >{{ editor.mode === 'update' ? '保存' : '创建' }}</el-button
        >
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 发布组编辑弹窗（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:230-455：980px 弹窗、unknown/stale/frozen/已知
 * 错误四 alert、基本表单（名称/生效周期/启用）、双候选区与 footer。关闭守卫
 * （unknown 未决/保存中拒绝关闭）与关闭后复位承接旧 :1335-1379。面板插槽
 * alerts 为编辑器特有的字段错误与失效发布人警示（旧 :325-344/:395-402）。
 */
import { computed } from 'vue'
import { displayPersonName } from '../../models/publication-group-core'
import type { GroupEditorController } from '../../composables/useGroupEditor'
import CandidatePickerPanel from './CandidatePickerPanel.vue'

const props = defineProps<{
  /** 编辑器控制器（useGroupEditor reactive 门面） */
  editor: GroupEditorController
  /** 选中周期展示文案（生效周期只读项） */
  periodLabel: string
}>()

/**
 * 经 computed 包装控制器：模板 v-model 写入直接作用于父组件持有的响应式
 * 门面（规避 vue/no-mutating-props 对 prop 直接改写的报错，同 T-0033 惯例）
 */
const editor = computed(() => props.editor)

/** 关闭请求走编辑器守卫（旧 :1335-1346）：拒绝时提示且不关闭 */
function onBeforeClose(): void {
  if (props.editor.handleEditorClose()) props.editor.closeEditor()
}

function onCancel(): void {
  if (props.editor.handleEditorClose()) props.editor.closeEditor()
}

/** 搜索输入：回写关键字后经泵守卫触发全量投影（旧 :1451-1467） */
function onPublisherSearch(text: string): void {
  props.editor.publisherStream.setKeyword(text)
  props.editor.publisherStream.onSearchInput()
}

function onMemberSearch(text: string): void {
  props.editor.memberStream.setKeyword(text)
  props.editor.memberStream.onSearchInput()
}
</script>

<style scoped>
.editor-alert {
  margin-bottom: 12px;
}

.refresh-failed {
  color: var(--red);
}

.error-list {
  margin: 0;
  padding-left: 18px;
}

.period-text {
  margin-right: 12px;
}

.period-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.editor-areas {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.editor-areas > * {
  flex: 1;
  min-width: 0;
}

.area-alert {
  margin-bottom: 8px;
}

.invalid-publisher {
  margin: 2px 0;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
