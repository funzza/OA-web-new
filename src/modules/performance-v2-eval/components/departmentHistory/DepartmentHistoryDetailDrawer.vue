<script setup lang="ts">
/**
 * 部门正式结果历史详情抽屉（T-0039 子组件）
 * 对照旧 DepartmentHistory.vue :187-261 逐字承接：头部卡（orgName + 状态 tag
 * + orgId/deptResultVersion/versionNo）、历史版本内容六行、互评依据
 * （missingSources 告警 + submittedCards 四列子表）、更正来源六字段。
 * 互评依据提示「只显示与您有关的具名互评」——具名卡片/缺失来源均由服务端
 * 按当前用户过滤（旧 :218-221）。纯展示组件。
 */
import { computed } from 'vue'
import {
  formatItemPeriod,
  formatMissingSourceLabel,
  statusLabel,
  statusTagType
} from '../../composables/departmentHistoryModel'
import type { DepartmentHistoryItem } from '../../composables/departmentHistoryModel'

const props = defineProps<{
  visible: boolean
  item: DepartmentHistoryItem | null
  title: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
}>()

/** 等级：levelName 优先回退 levelCode，再 '-'（旧 :210） */
function levelText(item: DepartmentHistoryItem): string {
  return item.levelName || item.levelCode || '-'
}

/** null 值显示 '-'（旧 :253,255,256 判空口径） */
function dashWhenNull(value: number | null): string | number {
  return value != null ? value : '-'
}

/** 互评依据整体为空：无对象或两数组皆空（旧 :222 判定） */
function isMutualEvidenceEmpty(item: DepartmentHistoryItem): boolean {
  return (
    !item.mutualEvidence ||
    (!item.mutualEvidence.submittedCards.length && !item.mutualEvidence.missingSources.length)
  )
}

/** 暴露给模板的 props 别名（保持响应性，避免模板内 props. 前缀） */
const item = computed(() => props.item)
</script>

<template>
  <el-drawer
    :title="title"
    :model-value="visible"
    size="640px"
    direction="rtl"
    custom-class="department-history-drawer"
    @update:model-value="emit('update:visible', $event)"
  >
    <div v-if="item" class="drawer-content">
      <div class="detail-header-card">
        <div class="header-main-row">
          <h5 class="target-name">{{ item.orgName }}</h5>
          <el-tag size="small" :type="statusTagType(item.status)">{{
            statusLabel(item.status)
          }}</el-tag>
        </div>
        <div class="header-meta-row">
          <span class="meta-item">orgId: {{ item.orgId }}</span>
          <span class="meta-item meta-spaced">deptResultVersion: {{ item.deptResultVersion }}</span>
          <span v-if="item.versionNo != null" class="meta-item meta-spaced">
            versionNo: {{ item.versionNo }}
          </span>
        </div>
      </div>

      <div class="section-card">
        <div class="section-card-title">历史版本内容</div>
        <div class="summary-row">
          <span class="label">周期：</span
          ><span class="val">{{ formatItemPeriod(item.period) }}</span>
        </div>
        <div class="summary-row">
          <span class="label">等级：</span><span class="val">{{ levelText(item) }}</span>
        </div>
        <div class="summary-row">
          <span class="label">系数：</span><span class="val">{{ item.rawCoefficient || '-' }}</span>
        </div>
        <div class="summary-row">
          <span class="label">类别：</span><span class="val">{{ item.category || '-' }}</span>
        </div>
        <div class="summary-row">
          <span class="label">连续月：</span
          ><span class="val">{{ dashWhenNull(item.streakCount) }}</span>
        </div>
        <div class="summary-row">
          <span class="label">评语：</span><span class="val">{{ item.comment || '-' }}</span>
        </div>
      </div>

      <div class="section-card section-spaced">
        <div class="section-card-title">
          <span>互评依据</span>
          <span class="text-muted sub-hint">（只显示与您有关的具名互评。）</span>
        </div>
        <div v-if="isMutualEvidenceEmpty(item)" class="text-muted section-pad">
          暂无互评依据记录
        </div>
        <template v-else>
          <div v-if="item.mutualEvidence.missingSources.length" class="missing-block">
            <el-alert type="warning" :closable="false" show-icon title="存在未提交互评的部门来源">
              <div
                v-for="(missing, index) in item.mutualEvidence.missingSources"
                :key="index"
                class="missing-source-item"
              >
                {{ formatMissingSourceLabel(missing) }}
              </div>
            </el-alert>
          </div>
          <el-table
            v-if="item.mutualEvidence.submittedCards.length"
            :data="item.mutualEvidence.submittedCards"
            size="small"
            border
            style="width: 100%"
          >
            <el-table-column prop="evaluatingOrgName" label="评价部门" width="140" />
            <el-table-column prop="evaluatorName" label="评价人" width="110" />
            <el-table-column prop="levelCode" label="等级" width="90" />
            <el-table-column prop="comment" label="意见" min-width="160" />
          </el-table>
        </template>
      </div>

      <div class="section-card section-spaced">
        <div class="section-card-title">更正来源</div>
        <div v-if="!item.correction" class="text-muted section-pad">
          该版本不是更正产生的正式结果
        </div>
        <template v-else>
          <div class="summary-row">
            <span class="label">更正原因：</span
            ><span class="val">{{ item.correction.reason || '-' }}</span>
          </div>
          <div class="summary-row">
            <span class="label">correctionId：</span
            ><span class="val">{{ dashWhenNull(item.correction.correctionId) }}</span>
          </div>
          <div class="summary-row">
            <span class="label">correctionType：</span
            ><span class="val">{{ item.correction.correctionType || '-' }}</span>
          </div>
          <div class="summary-row">
            <span class="label">processedBy：</span
            ><span class="val">{{ dashWhenNull(item.correction.processedBy) }}</span>
          </div>
          <div class="summary-row">
            <span class="label">previousVersionId：</span
            ><span class="val">{{ dashWhenNull(item.correction.previousVersionId) }}</span>
          </div>
          <div class="summary-row">
            <span class="label">createdAt：</span
            ><span class="val">{{ item.correction.createdAt || '-' }}</span>
          </div>
        </template>
      </div>
    </div>
  </el-drawer>
</template>

<style scoped lang="scss">
.drawer-content {
  padding: 20px;
}

.detail-header-card {
  background: var(--bg);
  padding: 15px;
  border-radius: var(--radius-button);
  margin-bottom: 15px;
}

.header-main-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.target-name {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}

.header-meta-row {
  margin-top: 8px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.meta-spaced {
  margin-left: 15px;
}

.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  padding: 15px;
}

.section-spaced {
  margin-top: 15px;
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
  color: var(--muted);
}

.section-pad {
  padding: 10px;
}

.missing-block {
  margin-bottom: 10px;
}

.missing-source-item {
  font-size: var(--font-size-mini);
  margin-top: 3px;
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);

  .label {
    color: var(--muted);
  }

  .val {
    color: var(--text);
  }
}
</style>
