<template>
  <div class="recovery-preview-section">
    <div class="recovery-preview-actions">
      <el-button
        size="small"
        type="primary"
        plain
        :loading="previewing"
        :disabled="!canPreview"
        @click="emit('generate')"
        >生成恢复预览</el-button
      >
      <span class="period-hint">草案有变更时需要重新预览，通过后才能执行。</span>
    </div>

    <template v-if="preview">
      <div class="recovery-preview-facts">
        <span
          >目标期：<strong>{{ formatTargetCycle(preview.targetCycle) }}</strong></span
        >
        <span
          >影响员工 <strong>{{ preview.affectedEmployeeCount }}</strong> 人</span
        >
        <span
          >配置 <strong>{{ preview.affectedConfigCount }}</strong> 条</span
        >
        <span
          >待发布结果 <strong>{{ preview.affectedResultCount }}</strong> 条</span
        >
        <span
          >成员 <strong>{{ preview.affectedMemberCount }}</strong> 人</span
        >
        <span v-if="preview.previewAuthority">
          授权有效期至 <strong>{{ preview.previewAuthority.expiresAt || '-' }}</strong>
        </span>
      </div>

      <div class="recovery-preview-tables">
        <div class="editor-area">
          <h5 class="area-title">当前分组</h5>
          <el-table
            :data="preview.currentGroups as Array<Record<string, unknown>>"
            size="small"
            border
            max-height="200"
          >
            <el-table-column
              prop="groupName"
              label="组名"
              min-width="110"
              show-overflow-tooltip
            ></el-table-column>
            <el-table-column prop="status" label="状态" width="80"></el-table-column>
            <el-table-column label="生效周期" width="110">
              <template #default="scope">{{ scope.row.effectivePeriodKey || '-' }}</template>
            </el-table-column>
            <el-table-column label="引用来源" width="80">
              <template #default="scope">{{
                formatRecoveryReference(scope.row.referencedAs)
              }}</template>
            </el-table-column>
          </el-table>
        </div>
        <div class="editor-area">
          <h5 class="area-title">拟恢复分组</h5>
          <el-table
            :data="preview.proposedGroups as Array<Record<string, unknown>>"
            size="small"
            border
            max-height="200"
          >
            <el-table-column
              prop="groupName"
              label="组名"
              min-width="110"
              show-overflow-tooltip
            ></el-table-column>
            <el-table-column label="发布人" width="75" align="center">
              <template #default="scope">{{
                ((scope.row.publisherIds as unknown[]) || []).length
              }}</template>
            </el-table-column>
            <el-table-column label="成员" width="75" align="center">
              <template #default="scope">{{
                ((scope.row.staffIds as unknown[]) || []).length
              }}</template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <el-alert
        v-if="preview.blockers.length"
        title="当前草案不能执行恢复"
        type="error"
        :closable="false"
        show-icon
        class="editor-alert"
      >
        <p
          v-for="(blocker, index) in preview.blockers"
          :key="'rb-' + index"
          class="recovery-blocker"
        >
          {{ blocker }}
        </p>
      </el-alert>
      <el-alert
        v-else-if="preview.executable && preview.previewAuthority"
        title="预览可执行：确认执行前请勿修改草案"
        type="success"
        :closable="false"
        show-icon
        class="editor-alert"
      ></el-alert>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * 恢复第三步：服务端预览与确认执行区（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:721-792：生成预览按钮 + 影响事实行 + 当前/拟恢复
 * 双表 + blockers / 可执行 alert。blockers 是服务端 preview 门禁结论，客户端
 * 绝不预判（旧 :773-790）。
 */
import { formatPeriodLabel, type PeriodRef } from '../../models/publication-group-core'
import type { RecoveryPreviewModel } from '../../models/publication-group-recovery'
import { formatRecoveryReference } from '../../composables/useRecoveryFlow'

defineProps<{
  /** 已解析的预览展示模型（null=尚未生成） */
  preview: RecoveryPreviewModel | null
  /** 预览请求在途 */
  previewing: boolean
  /** recoveryCanPreview（按钮可用性） */
  canPreview: boolean
}>()

const emit = defineEmits<{
  /** 生成恢复预览 */
  (e: 'generate'): void
}>()

/**
 * targetCycle 展示文案：模型字段为宽松 unknown 口径（服务端透传），经此
 * 归一化喂 formatPeriodLabel（泛型断言放 script，模板内联会卡 prettier 解析）
 */
function formatTargetCycle(cycle: unknown): string {
  return formatPeriodLabel(cycle as Partial<PeriodRef> | null)
}
</script>

<style scoped>
.recovery-preview-section {
  margin-top: 16px;
  border-top: 1px solid var(--divider-color);
  padding-top: 12px;
}

.recovery-preview-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.period-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}

.recovery-preview-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-bottom: 12px;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}

.recovery-preview-tables {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.recovery-preview-tables > * {
  flex: 1;
  min-width: 0;
}

.area-title {
  margin: 0 0 8px 0;
  font-size: var(--font-size-small);
  color: var(--perf-muted-title);
}

.editor-alert {
  margin-top: 12px;
}

.recovery-blocker {
  margin: 2px 0;
}
</style>
