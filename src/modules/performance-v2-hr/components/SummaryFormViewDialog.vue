<template>
  <el-dialog
    :model-value="visible"
    title="查看考核表"
    width="880px"
    top="6vh"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', $event)"
    @close="emit('close')"
  >
    <div v-loading="loading" class="form-view-body">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
        <el-button size="small" @click="emit('retry')">重试</el-button>
      </el-alert>
      <template v-else-if="data">
        <el-alert
          v-if="!runtimeDocument"
          title="考核表模板无法显示，以下仅展示分数与备注信息。"
          type="warning"
          :closable="false"
          show-icon
          class="form-view-alert"
        />
        <el-descriptions :column="2" border size="small" class="form-view-head">
          <el-descriptions-item label="员工">{{ staffNameText }}</el-descriptions-item>
          <el-descriptions-item label="考核周期">{{ periodLabel }}</el-descriptions-item>
          <el-descriptions-item label="考核表状态">{{ stateLabelText }}</el-descriptions-item>
          <el-descriptions-item label="考核表模板">{{ templateLabelText }}</el-descriptions-item>
        </el-descriptions>

        <section class="form-view-section">
          <h5>员工自评</h5>
          <p v-if="!data.selfContent && !data.selfScore" class="empty-hint">
            该员工本期尚未提交自评，暂无自评内容。
          </p>
          <template v-else>
            <el-descriptions v-if="data.selfScore" :column="4" border size="small">
              <el-descriptions-item label="KPI分">{{
                formViewScoreText(data.selfScore.kpiScore)
              }}</el-descriptions-item>
              <el-descriptions-item label="加分">{{
                formViewScoreText(data.selfScore.bonus)
              }}</el-descriptions-item>
              <el-descriptions-item label="减分">{{
                formViewScoreText(data.selfScore.deduction)
              }}</el-descriptions-item>
              <el-descriptions-item label="总分">{{
                formViewScoreText(data.selfScore.totalScore)
              }}</el-descriptions-item>
            </el-descriptions>
            <p v-if="selfRemarkText" class="remark-line">
              <span class="remark-label">整体评分备注：</span>{{ selfRemarkText }}
            </p>
            <VFormJsonRenderer
              v-if="runtimeDocument"
              :form-json="runtimeDocument"
              :form-data="selfFormData"
            />
          </template>
        </section>

        <section
          v-for="(evaluator, index) in data.evaluators"
          :key="formViewEvaluatorKey(evaluator, index)"
          class="form-view-section"
        >
          <h5>
            考核人评分：{{ formViewEvaluatorTitle(evaluator) }}
            <el-tag v-if="!evaluator.submitted" type="warning" size="small" class="draft-tag"
              >未报送</el-tag
            >
          </h5>
          <el-descriptions v-if="evaluator.score" :column="4" border size="small">
            <el-descriptions-item label="KPI分">{{
              formViewScoreText(evaluator.score.kpiScore)
            }}</el-descriptions-item>
            <el-descriptions-item label="加分">{{
              formViewScoreText(evaluator.score.bonus)
            }}</el-descriptions-item>
            <el-descriptions-item label="减分">{{
              formViewScoreText(evaluator.score.deduction)
            }}</el-descriptions-item>
            <el-descriptions-item label="总分">{{
              formViewScoreText(evaluator.score.totalScore)
            }}</el-descriptions-item>
          </el-descriptions>
          <p v-if="evaluatorRemarkText(evaluator)" class="remark-line">
            <span class="remark-label">整体评分备注：</span>{{ evaluatorRemarkText(evaluator) }}
          </p>
          <VFormJsonRenderer
            v-if="runtimeDocument"
            :form-json="runtimeDocument"
            :form-data="formViewEvaluatorFormData(evaluator)"
          />
        </section>

        <p v-if="data.evaluators.length === 0" class="empty-hint">暂无考核人评分</p>
      </template>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 只读考核表弹窗（T-0040）
 *
 * 移植旧 `summary/Summary.vue:230-315`：GET /summaries/form-view 快照经
 * prepareRuntimeDocument（只读禁用全部输入）后交 VFormJsonRenderer 渲染
 * （承接旧 v-form-render）；自评/考核人各渲染一份文档并叠加各自评分四项与
 * 整体备注；模板无法渲染时仅警示条 + 分数备注。
 */
import { computed } from 'vue'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import {
  formViewEvaluatorFormData,
  formViewEvaluatorKey,
  formViewEvaluatorRemark,
  formViewEvaluatorTitle,
  formViewRuntimeDocument,
  formViewScoreText,
  formViewSelfFormData,
  formViewSelfRemark,
  formViewStaffName,
  formViewStateLabel,
  formViewTemplateLabel,
  type SummaryFormView
} from '../composables/summaryFormViewModel'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 加载中 */
  loading: boolean
  /** 弹窗中文错误态（null 表示无错误） */
  error: string | null
  /** 解析后的考核表数据（null 表示未加载） */
  data: SummaryFormView | null
  /** 考核周期文案（assessmentContextLabel） */
  periodLabel: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'retry'): void
  (e: 'close'): void
}>()

const runtimeDocument = computed(() => formViewRuntimeDocument(props.data))
const selfFormData = computed(() => formViewSelfFormData(props.data))
const staffNameText = computed(() => formViewStaffName(props.data))
const stateLabelText = computed(() => formViewStateLabel(props.data))
const templateLabelText = computed(() => formViewTemplateLabel(props.data))
const selfRemarkText = computed(() => formViewSelfRemark(props.data))

function evaluatorRemarkText(evaluator: Parameters<typeof formViewEvaluatorRemark>[0]): string {
  return formViewEvaluatorRemark(evaluator)
}
</script>

<style scoped lang="scss">
.form-view-body {
  min-height: 160px;
}

.form-view-head {
  margin: 0 0 12px;
}

.form-view-alert {
  margin-bottom: 12px;
}

.form-view-section {
  margin: 0 0 16px;

  h5 {
    margin: 0 0 8px;
    font-size: var(--font-size-small);
  }
}

.draft-tag {
  margin-left: 6px;
}

.remark-line {
  margin: 8px 0;
  word-break: break-all;
}

.remark-label {
  color: var(--perf-neutral-text);
}

.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
</style>
