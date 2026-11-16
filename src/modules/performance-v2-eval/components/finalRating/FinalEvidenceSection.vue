<template>
  <div class="section-card">
    <div class="section-card-title">
      <span>互评依据参考</span>
      <span class="text-muted sub-hint"
        >（具名互评卡片仅作为评定参考，系统不计算平均分或推荐等级）</span
      >
    </div>

    <div
      v-if="!summary || (!summary.submittedCards.length && !summary.missingSources.length)"
      class="text-muted empty-block"
    >
      暂无互评依据记录
    </div>

    <template v-else>
      <div v-if="summary.missingSources && summary.missingSources.length" class="missing-block">
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          title="存在未提交互评的部门来源（不影响最终评定）"
        >
          <div v-for="(ms, idx) in summary.missingSources" :key="idx" class="missing-source-item">
            {{ ms.evaluatingOrgName || '部门 ' + ms.evaluatingOrgId }}
            {{ ms.evaluatorName ? '(' + ms.evaluatorName + ')' : '' }} -
            {{ ms.reason || '逾期未报送' }}
          </div>
        </el-alert>
      </div>

      <div
        v-if="summary.submittedCards && summary.submittedCards.length"
        class="evidence-table-container"
      >
        <el-table :data="summary.submittedCards" size="small" border class="evidence-table">
          <el-table-column prop="evaluatingOrgName" label="评价部门" width="140">
            <template #default="scope">
              <span>{{ scope.row.evaluatingOrgName || '部门 ' + scope.row.evaluatingOrgId }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="evaluatorName" label="评价人" width="110">
            <template #default="scope">
              <span>{{ scope.row.evaluatorName || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="levelCode" label="评定等级" width="90">
            <template #default="scope">
              <strong>{{ scope.row.levelCode }}</strong>
            </template>
          </el-table-column>
          <el-table-column prop="comment" label="评价意见" min-width="160">
            <template #default="scope">
              <span>{{ scope.row.comment || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="submittedAt" label="提交时间" width="150">
            <template #default="scope">
              <span>{{ scope.row.submittedAt || '-' }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门最终评定 —— 互评依据参考区（T-0039）
 *
 * 对照旧 `FinalRating.vue:223-278` 模板块等价改写：具名互评卡片仅展示、
 * 不计算平均分或推荐等级（旧模板注释口径）；缺失来源给警示但不影响评定。
 * 适配差异：旧 Element UI size=mini → Element Plus size=small；硬编码色值
 * 改设计令牌。
 */
import type { FinalMutualEvidenceSummary } from '../../composables/finalRatingDraftModel'

defineProps<{
  /** 互评依据汇总（解析自详情 envelope；空对象/缺省渲染「暂无互评依据记录」） */
  summary: FinalMutualEvidenceSummary | null
}>()
</script>

<style scoped lang="scss">
.section-card {
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 15px;
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.sub-hint {
  font-size: var(--font-size-mini);
  font-weight: normal;
}

.text-muted {
  color: var(--perf-neutral-text);
}

.empty-block {
  padding: 10px;
}

.missing-block {
  margin-bottom: 10px;
}

.missing-source-item {
  font-size: var(--font-size-mini);
  margin-top: 3px;
}

.evidence-table-container {
  margin-top: 10px;
}

.evidence-table {
  width: 100%;
}
</style>
