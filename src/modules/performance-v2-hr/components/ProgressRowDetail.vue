<template>
  <div>
    <el-descriptions :column="2" border size="small" class="detail-section">
      <el-descriptions-item label="员工整体考核进度">
        <el-tag
          :type="employeeProgressStatusTagType(row.progressStatus)"
          :class="[employeeProgressStatusTagClass(row.progressStatus), 'progress-status-tag']"
          :effect="employeeProgressStatusTagEffect(row.progressStatus)"
          size="small"
          >{{ employeeProgressStatusLabel(row.progressStatus) }}</el-tag
        >
      </el-descriptions-item>
      <el-descriptions-item label="自评提交情况">
        <el-tag
          :type="selfAssessmentStateTagType(row.selfAssessmentState)"
          :class="[selfAssessmentStateTagClass(row.selfAssessmentState), 'self-assessment-tag']"
          :effect="selfAssessmentStateTagEffect(row.selfAssessmentState)"
          size="small"
          >{{ selfAssessmentStateLabel(row.selfAssessmentState) }}</el-tag
        >
        <span v-if="row.selfScore" class="score-note">{{ scoreTotalText(row.selfScore) }}</span>
      </el-descriptions-item>
      <el-descriptions-item label="考核配置情况">
        <span v-if="row.configurationComplete === true">完整</span>
        <span v-else-if="row.configurationComplete === false">不完整</span>
        <span v-else>暂无法确认</span>
      </el-descriptions-item>
      <el-descriptions-item label="尚欠事项">
        {{ missingReasonsDisplay(row.pendingReasons) }}
      </el-descriptions-item>
    </el-descriptions>
    <section class="detail-section">
      <h5>考核人评分明细</h5>
      <el-table :data="row.evaluatorProgress" border size="small" empty-text="暂无考核人评分明细">
        <el-table-column label="考核人" min-width="160">
          <template #default="inner">
            <span
              :class="[
                'evaluator-name',
                { 'active-evaluator': isSelectedEvaluator(inner.row.evaluatorId) }
              ]"
              >{{ evaluatorNameDisplay(inner.row as EvaluatorProgressEntry) }}</span
            >
            <el-tag
              v-if="isSelectedEvaluator(inner.row.evaluatorId)"
              size="small"
              class="selected-tag"
              >当前筛选考核人</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="评分进度" min-width="180">
          <template #default="inner">
            <el-tag
              :type="evaluatorStateTagType(inner.row.state)"
              :class="evaluatorStateTagClass(inner.row.state)"
              :effect="evaluatorStateTagEffect(inner.row.state)"
              size="small"
              >{{ evaluatorStateLabel(inner.row.state) }}</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="KPI分" width="80">
          <template #default="inner">{{
            evaluatorScoreValueDisplay(inner.row.score, 'kpiScore')
          }}</template>
        </el-table-column>
        <el-table-column label="加分" width="70">
          <template #default="inner">{{
            evaluatorScoreValueDisplay(inner.row.score, 'bonus')
          }}</template>
        </el-table-column>
        <el-table-column label="减分" width="70">
          <template #default="inner">{{
            evaluatorScoreValueDisplay(inner.row.score, 'deduction')
          }}</template>
        </el-table-column>
        <el-table-column label="总分" width="70">
          <template #default="inner">{{
            evaluatorScoreValueDisplay(inner.row.score, 'totalScore')
          }}</template>
        </el-table-column>
        <el-table-column label="报送状态" width="90">
          <template #default="inner">
            <span v-if="inner.row.score">{{ evaluatorSubmittedLabel(inner.row.score) }}</span>
            <span v-else>—</span>
          </template>
        </el-table-column>
      </el-table>
      <p class="empty-hint">
        同一员工选择不同考核人时，员工整体考核进度与全部考核人评分明细保持不变，仅高亮当前筛选的考核人；保存草稿不等于正式提交。
      </p>
    </section>
    <section v-if="row.departmentMutual || row.finalResult" class="detail-section">
      <h5>关联部门考核结果（参考）</h5>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item v-if="row.departmentMutual" label="关联部门互评进度">
          <span v-if="mutualStage(row.departmentMutual)">
            {{ progressStageLabel(mutualStage(row.departmentMutual)) }}，已提交:
            {{ displayOrDash(row.departmentMutual.submittedCount) }}，待提交:
            {{ displayOrDash(row.departmentMutual.pendingCount) }}，应评:
            {{ displayOrDash(row.departmentMutual.expectedCount) }}
          </span>
          <span v-else>暂无</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="row.finalResult" label="关联部门考核结果（参考）">
          <span v-if="finalStatus(row.finalResult)">{{
            progressStageLabel(finalStatus(row.finalResult))
          }}</span>
          <span v-else>暂无</span>
        </el-descriptions-item>
      </el-descriptions>
      <p class="empty-hint">
        关联部门考核结果仅作参考，不是员工个人考核结果，不计入本轮员工完成判断。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工进度行展开区（T-0040，旧 Progress.vue:282-364 展开模板移植）
 *
 * 员工整体进度/自评提交情况/考核配置情况（完整|不完整|暂无法确认）/尚欠事项
 * + 考核人评分明细表 + 关联部门考核结果（departmentMutual/finalResult 仅参考）。
 */
import { displayOrDash as sharedDisplayOrDash } from '@/modules/performance-shared'
import {
  employeeProgressStatusLabel,
  employeeProgressStatusTagClass,
  employeeProgressStatusTagEffect,
  employeeProgressStatusTagType,
  evaluatorScoreValueDisplay,
  evaluatorStateLabel,
  evaluatorStateTagClass,
  evaluatorStateTagEffect,
  evaluatorStateTagType,
  evaluatorSubmittedLabel,
  formatMissingReasons,
  progressStageLabel,
  scoreTotalText,
  selfAssessmentStateLabel,
  selfAssessmentStateTagClass,
  selfAssessmentStateTagEffect,
  selfAssessmentStateTagType
} from '../composables/progressLabels'
import type {
  DepartmentMutualSection,
  EmployeeProgressRow,
  EvaluatorProgressEntry,
  FinalResultSection
} from '../composables/progressParse'

const props = defineProps<{
  row: EmployeeProgressRow
  /** 当前筛选考核人（仅高亮，不改变整体进度与明细） */
  selectedEvaluator: number | ''
}>()

/** 旧 isSelectedEvaluator :808-811 */
function isSelectedEvaluator(evaluatorId: number | null): boolean {
  return (
    props.selectedEvaluator != null &&
    props.selectedEvaluator !== '' &&
    evaluatorId != null &&
    evaluatorId === props.selectedEvaluator
  )
}

/** 尚欠事项顿号拼接（旧 missingReasonsDisplay :668-671） */
function missingReasonsDisplay(reasons: string[]): string {
  return formatMissingReasons(reasons)
}

/**
 * 考核人姓名展示（旧 :652-658）：姓名缺失/空白渲染显式「姓名未维护」占位——
 * 内部编号绝不顶替为用户姓名。
 */
function evaluatorNameDisplay(entry: { evaluatorName: string | null }): string {
  if (!entry) return '姓名未维护'
  if (entry.evaluatorName != null && entry.evaluatorName !== '') {
    return entry.evaluatorName
  }
  return '姓名未维护'
}

/** 部门互评阶段状态（空=「暂无」，旧 :353-356） */
function mutualStage(section: DepartmentMutualSection | null): unknown {
  return section ? section.stageState : null
}

/** 最终结果状态（空=「暂无」，旧 :359） */
function finalStatus(section: FinalResultSection | null): unknown {
  return section ? section.status : null
}

/** 可空计数展示（委托共享 displayOrDash） */
function displayOrDash(value: unknown): string {
  return String(sharedDisplayOrDash(value, '暂无'))
}
</script>

<style scoped lang="scss">
.detail-section {
  margin: 8px 16px 8px 48px;
}
/* 草稿令牌：同主表（旧 Progress.vue:1153-1160；紫值以新仓既有靛紫设计令牌落地） */
:deep(.el-tag.progress-tag--draft) {
  color: var(--icon-indigo-text);
  background-color: var(--icon-indigo-bg);
  border-color: var(--icon-indigo-text);
}
.detail-section h5 {
  margin: 0 0 8px;
  font-size: var(--font-size-small);
}
.evaluator-name {
  display: inline-block;
  padding: 1px 6px;
  border-radius: var(--radius-button);
  line-height: 1.4;
}
/* 选择是空间通道（白底+内嵌条），绝非颜色填充：必须与默认蓝等待标签并排可读 */
.evaluator-name.active-evaluator {
  background: var(--card);
  color: var(--text);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--blue);
}
.selected-tag {
  margin-left: 6px;
  background-color: var(--card);
  border-color: var(--blue);
  border-style: dashed;
  color: var(--blue);
}
.score-note {
  margin-left: 6px;
  color: var(--text);
  font-size: var(--font-size-mini);
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}
</style>
