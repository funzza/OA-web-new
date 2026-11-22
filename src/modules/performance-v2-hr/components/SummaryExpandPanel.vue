<template>
  <!-- 展开区（旧 Summary.vue:130-180）：发布行含方案/评分表，未发布行仅提示 -->
  <div class="summary-expand">
    <template v-if="row.view === SUMMARY_ROW_VIEWS.PUBLISHED">
      <el-descriptions :column="2" border size="small" class="detail-section">
        <el-descriptions-item label="个人方案">{{
          personalSchemeDisplay(row)
        }}</el-descriptions-item>
        <el-descriptions-item label="计算依据">{{
          displayOrDash(row.calculationBasis)
        }}</el-descriptions-item>
      </el-descriptions>
      <section class="detail-section">
        <h5>考核人评分（发布后）</h5>
        <el-table
          :data="Array.isArray(row.evaluators) ? row.evaluators : []"
          border
          size="small"
          empty-text="暂无考核人评分"
        >
          <el-table-column prop="displayName" label="考核人" min-width="120" />
          <el-table-column prop="weight" label="权重" width="80" />
          <el-table-column prop="totalScore" label="总分" width="80" />
        </el-table>
      </section>
    </template>
    <el-alert
      v-else
      type="info"
      :closable="false"
      show-icon
      class="detail-alert"
      :title="unpublishedHint(row)"
    />

    <section class="detail-section">
      <h5>领导评语</h5>
      <template v-if="hasEvaluatorCommentEntries(row.evaluatorComments)">
        <div
          v-for="(comment, ci) in row.evaluatorComments"
          :key="evaluatorCommentKey(comment, ci)"
          class="evaluator-comment-group"
        >
          <p class="evaluator-comment-title">
            <span class="evaluator-comment-name">{{ evaluatorCommentName(comment) }}</span>
            <el-tag v-if="!comment.submitted" type="warning" size="small" class="draft-tag"
              >未报送</el-tag
            >
          </p>
          <template v-if="comment.entries.length">
            <p v-for="(entry, ei) in comment.entries" :key="ei" class="evaluator-comment-line">
              <span class="evaluator-comment-label">{{ entry.label }}：</span>{{ entry.text }}
            </p>
          </template>
          <p v-else class="empty-hint evaluator-comment-empty">暂无评语</p>
        </div>
      </template>
      <p v-else class="empty-hint">暂无领导评语</p>
    </section>

    <section class="detail-section">
      <h5>考核表</h5>
      <!-- 按钮可见性仅镜像平台权限；服务端门禁对每次查看保持权威 -->
      <el-button size="small" :disabled="formViewLoading" @click="emit('open-form-view', row)">
        查看考核表
      </el-button>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * 汇总行展开区（T-0040）
 *
 * 移植旧 `summary/Summary.vue:130-180`：发布行展示个人方案（schemeName +
 * 配置版本 N）与考核人评分表；未发布行仅提示（评语与考核表为 Owner
 * 2026-10-27 放宽项，两类行同样展示）；评语按条目判空、未报送 tag warning。
 */
import {
  hasEvaluatorCommentEntries,
  SUMMARY_ROW_VIEWS,
  type SummaryRowDisplay
} from '../composables/summaryModel'
import {
  displayOrDash,
  evaluatorCommentKey,
  evaluatorCommentName,
  personalSchemeDisplay,
  unpublishedHint
} from '../composables/summaryDisplay'

defineProps<{
  /** 当前行展示对象 */
  row: SummaryRowDisplay
  /** 考核表弹窗加载中（防止并发打开，旧 :178 disabled） */
  formViewLoading: boolean
}>()

const emit = defineEmits<{
  (e: 'open-form-view', row: SummaryRowDisplay): void
}>()
</script>

<style scoped lang="scss">
.detail-section {
  margin: 8px 16px 8px 48px;

  h5 {
    margin: 0 0 8px;
    font-size: var(--font-size-small);
  }
}

.detail-alert {
  margin: 8px 16px 8px 48px;
}

.evaluator-comment-group {
  margin: 0 0 12px;
}

.evaluator-comment-title {
  margin: 0 0 4px;
  font-weight: 600;
}

.draft-tag {
  margin-left: 6px;
}

.evaluator-comment-line {
  margin: 0 0 4px;
  word-break: break-all;
}

.evaluator-comment-label {
  color: var(--perf-neutral-text);
}

.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
</style>
