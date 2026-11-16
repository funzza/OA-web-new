<template>
  <div class="preview-card">
    <div class="section-card-title">预览结果</div>
    <el-tag :type="preview.executable ? 'success' : 'danger'" size="small">
      {{ preview.executable ? '可以撤回' : '暂时不能撤回' }}
    </el-tag>
    <div v-if="preview.safePostStateSummary" class="summary-row mt-15">
      <span class="label">撤回后状态：</span>
      <span class="val">{{ formatSafePostState(preview.safePostStateSummary) }}</span>
    </div>
    <div v-if="preview.items && preview.items.length" class="mt-15">
      <h6 class="items-title">将撤回的评分记录</h6>
      <ScoreWithdrawItemsTable :items="preview.items" />
    </div>
    <div v-else-if="preview.items" class="mt-15">
      <h6 class="items-title">将撤回的评分记录</h6>
      <p class="empty-hint">本次撤回没有受影响的评分记录。</p>
    </div>
    <div class="preview-hint">
      撤回后受影响的评分将退回重评，相关考核人需重新评分并再次报送；请确认影响范围后执行。
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 评分撤回预览结果卡片（T-0040）
 * 移植旧 ScoreWithdraw.vue:184-211：executable 标签、撤回后状态摘要、
 * 将撤回记录表与影响提示。
 */
import { formatSafePostState } from '../composables/scoreWithdrawModel'
import type { ParsedScoreWithdrawPreview } from '../composables/scoreWithdrawModel'
import ScoreWithdrawItemsTable from './ScoreWithdrawItemsTable.vue'

defineProps<{ preview: ParsedScoreWithdrawPreview }>()
</script>

<style scoped lang="scss">
.preview-card {
  padding: 15px;
  border-radius: 4px;
  background: var(--bg);
}

.section-card-title {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  display: inline-block;
  width: 150px;
  color: var(--perf-muted-title);
}

.summary-row .val {
  color: var(--text);
}

.mt-15 {
  margin-top: 15px;
}

.empty-hint {
  margin-top: 5px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.preview-hint {
  margin-top: 10px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.items-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
}
</style>
