<template>
  <el-dialog
    :model-value="visible"
    title="配置已被更新"
    width="520px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="(value) => emit('update:visible', value)"
  >
    <el-alert
      title="已加载服务器最新配置；原请求没有被自动重发"
      type="warning"
      :closable="false"
      show-icon
    ></el-alert>
    <dl class="stale-details">
      <dt>组织</dt>
      <dd>{{ review.orgName }}</dd>
      <dt>提交时版本</dt>
      <dd>{{ review.previousVersion }}</dd>
      <dt>当前版本</dt>
      <dd>{{ review.currentVersion }}</dd>
      <dt>原修改</dt>
      <dd>{{ draftSummary }}</dd>
    </dl>
    <template #footer>
      <el-button @click="emit('update:visible', false)">关闭</el-button>
      <el-button type="primary" @click="emit('review-latest')">基于最新版本重新编辑</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门配置陈旧版本复核弹窗（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue` :314-336 的
 * 页面级 stale 弹窗拆出（只读参照 76d3468 基准，文案零改动）：提示"已加载
 * 服务器最新配置；原请求没有被自动重发"，展示组织/提交时版本/当前版本/
 * 原修改摘要；"基于最新版本重新编辑"emit review-latest，由页面
 * reviewLatestAfterStale（旧 :986-993）以 latestRow + 原草稿重新打开编辑器。
 */
import type { DepartmentStaleReviewState } from '../../composables/useDepartmentEditor'

defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 复核状态（orgName/previousVersion/currentVersion/draft 摘要来源） */
  review: DepartmentStaleReviewState
  /** "原修改"摘要（页面 staleDraftSummary 计算结果） */
  draftSummary: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'review-latest'): void
}>()
</script>

<style scoped>
.stale-details {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  row-gap: 10px;
  margin: 18px 0 0;
}
.stale-details dt {
  color: var(--perf-neutral-text);
  font-weight: 400;
}
.stale-details dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
