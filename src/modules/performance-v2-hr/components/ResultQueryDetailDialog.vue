<template>
  <el-dialog
    title="员工考核结果详情"
    :model-value="visible"
    width="720px"
    append-to-body
    :close-on-click-modal="false"
    class="result-query-detail-dialog"
    @update:model-value="emit('update:visible', $event)"
  >
    <div
      v-if="loading"
      v-loading="true"
      element-loading-text="加载结果详情..."
      class="state-block"
    ></div>

    <div v-else-if="denied" class="state-block">
      <el-result
        icon="warning"
        title="无访问权限"
        sub-title="您没有查看该员工考核结果的权限"
      ></el-result>
    </div>

    <el-alert
      v-else-if="error"
      :title="error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button v-if="retryId" size="small" @click="emit('retry', retryId)">重试</el-button>
    </el-alert>

    <template v-else-if="detail">
      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="员工">{{ staffNameDisplay(detail) }}</el-descriptions-item>
        <el-descriptions-item label="部门">{{
          displayOrDash(detail.orgName)
        }}</el-descriptions-item>
        <el-descriptions-item label="考核周期">{{ detailPeriodLabel }}</el-descriptions-item>
        <el-descriptions-item label="结果状态">
          <el-tag :type="resultQueryStatusTagType(detail.status)" size="small">
            {{ resultQueryStatusLabel(detail.status) }}
          </el-tag>
        </el-descriptions-item>
        <!-- resultVersion 是不可变内容版本，仅展示、从不提交（旧 :291） -->
        <el-descriptions-item label="结果版本">{{
          displayOrDash(detail.resultVersion)
        }}</el-descriptions-item>
      </el-descriptions>

      <template v-if="detail.view === ROW_VIEWS.UNPUBLISHED">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="page-alert detail-hint"
          :title="unpublishedHint"
        ></el-alert>
        <el-descriptions :column="2" border size="small" class="detail-section">
          <el-descriptions-item label="总分">{{
            displayOrDash(detail.weightedRawScore)
          }}</el-descriptions-item>
          <el-descriptions-item label="个人等级">{{
            displayOrDash(detail.personalGrade)
          }}</el-descriptions-item>
          <el-descriptions-item label="个人系数">{{
            absentDisplay(detail.personalCoefficient)
          }}</el-descriptions-item>
        </el-descriptions>
      </template>

      <template v-else>
        <el-descriptions :column="2" border size="small" class="detail-section">
          <el-descriptions-item label="总分">{{
            displayOrDash(detail.weightedRawScore)
          }}</el-descriptions-item>
          <el-descriptions-item label="个人等级">{{
            displayOrDash(detail.personalGrade)
          }}</el-descriptions-item>
          <el-descriptions-item label="个人系数">{{
            absentDisplay(detail.personalCoefficient)
          }}</el-descriptions-item>
          <el-descriptions-item label="发布时间">{{
            publishedAtDisplay(detail.publishedAt)
          }}</el-descriptions-item>
        </el-descriptions>

        <section class="detail-section">
          <h5>考核人评分（发布后）</h5>
          <el-table :data="detail.evaluators" border size="small" empty-text="暂无考核人评分">
            <el-table-column prop="displayName" label="考核人" min-width="120"></el-table-column>
            <el-table-column prop="weight" label="权重" width="80"></el-table-column>
            <el-table-column prop="totalScore" label="总分" width="80"></el-table-column>
          </el-table>
        </section>

        <section class="detail-section">
          <h5>部门联动</h5>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="是否关联">{{
              departmentLinkedLabel
            }}</el-descriptions-item>
            <el-descriptions-item label="部门">{{
              departmentField('orgName')
            }}</el-descriptions-item>
            <el-descriptions-item label="部门最终等级">{{
              departmentFinalGradeDisplay
            }}</el-descriptions-item>
            <el-descriptions-item label="适用系数">{{
              departmentCoefficientDisplay
            }}</el-descriptions-item>
          </el-descriptions>
        </section>

        <section class="detail-section">
          <h5>综合参考</h5>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="参考值">{{
              referenceField('value')
            }}</el-descriptions-item>
            <el-descriptions-item label="显示值">{{
              referenceField('displayValue')
            }}</el-descriptions-item>
            <el-descriptions-item label="计算依据">{{
              referenceField('formula')
            }}</el-descriptions-item>
          </el-descriptions>
        </section>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 员工考核结果详情弹窗（T-0040 移植）
 *
 * 移植自旧 ResultQuery.vue 详情 el-dialog（旧 :257-346 模板、:451-478 与
 * :504-514 computed/methods）。双形态：UNPUBLISHED 提示文案三档 + 总分/
 * 等级/系数；PUBLISHED 另含发布时间、考核人评分表（displayName/weight/
 * totalScore，旧 :317-324）、部门联动（linked/orgName/finalGrade/
 * coefficient，旧 :326-334）与综合参考（value/displayValue/formula，
 * 旧 :336-343）。resultVersion 只读展示，绝不提交。
 */
import { computed } from 'vue'
import {
  ROW_VIEWS,
  absentDisplay,
  displayOrDash,
  formatPeriodLabel,
  publishedAtDisplay,
  resultQueryStatusLabel,
  resultQueryStatusTagType,
  staffNameDisplay
} from '../composables/resultQueryModel'
import type { ResultRowDisplay } from '../composables/resultQueryModel'

const props = defineProps<{
  /** 弹窗可见性（v-model） */
  visible: boolean
  /** 详情加载中 */
  loading: boolean
  /** 详情无权限 */
  denied: boolean
  /** 详情错误文案 */
  error: string | null
  /** 可重试的 resultId（旧 detailRetryId） */
  retryId: number | null
  /** 详情行展示对象 */
  detail: ResultRowDisplay | null
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  retry: [resultId: number]
}>()

/** 未发布提示三档（旧 unpublishedHint :451-459） */
const unpublishedHint = computed(() => {
  if (props.detail && props.detail.status === 'PENDING_DEPARTMENT_RESULT') {
    return '部门评定尚未完成，本期结果还未形成。结果发布后，这里会显示分数、等级、系数和考核人明细。'
  }
  if (props.detail && props.detail.status === 'CALCULATED_PENDING_PUBLICATION') {
    return '本期考核结果已计算完成，尚未发布；如因部门联动或结果更正生成新版本，会重新回到待发布并等待重新发布，重新发布后状态才更新为已发布。当前显示员工、部门、周期、状态和已计算分数，考核人明细与发布情况将在发布后显示。'
  }
  return '本期考核结果尚未发布。当前显示员工、部门、周期、状态和已计算分数；考核人明细与发布情况将在发布后显示。'
})

/** 详情周期标签（旧 detailPeriodLabel :460-463） */
const detailPeriodLabel = computed(() => {
  if (!props.detail || !props.detail.period) return '暂无'
  return formatPeriodLabel(props.detail)
})

/** 部门联动是否关联（旧 :464-468） */
const departmentLinkedLabel = computed(() => {
  const department = props.detail && props.detail.department
  if (!department) return '暂无'
  return department.linked === true ? '已关联' : '未关联'
})

/** 适用系数走 absentDisplay（旧 :469-472） */
const departmentCoefficientDisplay = computed(() => {
  const department = props.detail && props.detail.department
  return absentDisplay(department && department.coefficient)
})

/** 部门最终等级：未关联 '/'、已关联无值 暂无（旧 :473-478） */
const departmentFinalGradeDisplay = computed(() => {
  const department = props.detail && props.detail.department
  if (!department || department.linked !== true) return '/'
  if (department.finalGrade == null || department.finalGrade === '') return '暂无'
  return department.finalGrade
})

/** 部门字段缺省暂无（旧 departmentField :504-508） */
function departmentField(name: 'orgName' | 'finalGrade'): unknown {
  const department = props.detail && props.detail.department
  if (!department || department[name] == null || department[name] === '') return '暂无'
  return department[name]
}

/** 综合参考字段：displayValue 走 absentDisplay，其余缺省暂无（旧 referenceField :509-514） */
function referenceField(name: 'displayValue' | 'formula' | 'value'): unknown {
  const reference = props.detail && props.detail.comprehensiveReference
  if (name === 'displayValue') return absentDisplay(reference)
  if (!reference || reference[name] == null || reference[name] === '') return '暂无'
  return reference[name]
}
</script>

<style scoped lang="scss">
.state-block {
  min-height: 240px;
  padding: 40px 0;
}

.page-alert {
  margin-bottom: 16px;
}

.detail-hint {
  margin-top: 16px;
}

.detail-section {
  margin-top: 16px;
}

.detail-section h5 {
  margin: 0 0 8px;
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
