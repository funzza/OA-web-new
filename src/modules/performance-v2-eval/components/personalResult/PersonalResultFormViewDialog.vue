<template>
  <el-dialog
    :model-value="visible"
    title="评分详情"
    width="880px"
    top="6vh"
    :close-on-click-modal="false"
    class="form-view-dialog"
    @update:model-value="onVisibleChange"
  >
    <div v-loading="loading" class="form-view-body">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
        <el-button size="small" @click="emit('retry')">重试</el-button>
      </el-alert>
      <template v-else-if="data">
        <el-alert
          v-if="!data.published"
          title="结果待发布，这里只显示本人自评"
          type="info"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>
        <el-alert
          v-if="!document"
          title="考核表暂时无法按模板显示，以下仅展示已有的分数和备注。"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>
        <p v-if="!data.selfContent && !data.selfScore && !document" class="empty-hint">
          本期暂无考核表内容
        </p>
        <section v-else class="form-view-section">
          <h5>本人自评</h5>
          <p v-if="!data.selfContent && !data.selfScore" class="empty-hint">本期尚未提交自评</p>
          <template v-else>
            <el-descriptions v-if="data.selfScore" :column="4" border size="small">
              <el-descriptions-item label="KPI分">
                {{ personalResultFormViewScoreText(data.selfScore.kpiScore) }}
              </el-descriptions-item>
              <el-descriptions-item label="加分">
                {{ personalResultFormViewScoreText(data.selfScore.bonus) }}
              </el-descriptions-item>
              <el-descriptions-item label="减分">
                {{ personalResultFormViewScoreText(data.selfScore.deduction) }}
              </el-descriptions-item>
              <el-descriptions-item label="总分">
                {{ personalResultFormViewScoreText(data.selfScore.totalScore) }}
              </el-descriptions-item>
            </el-descriptions>
            <p v-if="data.selfContent && data.selfContent.remark" class="form-view-remark-line">
              整体评语：{{ data.selfContent.remark }}
            </p>
            <VFormJsonRenderer
              v-if="selfDetail.document"
              :ref="(el) => bindDetailRenderer(el, selfDetail.formData)"
              :form-json="selfDetail.document"
              :form-data="selfDetail.formData"
            ></VFormJsonRenderer>
          </template>
        </section>
        <!-- 旧页对每考核人区块调用 3 次 evaluatorScoreDetail（每次深克隆）；
             迁移改为一次计算每区 detail/标题/评语，渲染期间不重算 -->
        <section v-for="section in evaluatorSections" :key="section.key" class="form-view-section">
          <h5>考核人评分：{{ section.title }}</h5>
          <el-descriptions v-if="section.score" :column="4" border size="small">
            <el-descriptions-item label="KPI分">
              {{ personalResultFormViewScoreText(section.score.kpiScore) }}
            </el-descriptions-item>
            <el-descriptions-item label="加分">
              {{ personalResultFormViewScoreText(section.score.bonus) }}
            </el-descriptions-item>
            <el-descriptions-item label="减分">
              {{ personalResultFormViewScoreText(section.score.deduction) }}
            </el-descriptions-item>
            <el-descriptions-item label="总分">
              {{ personalResultFormViewScoreText(section.score.totalScore) }}
            </el-descriptions-item>
          </el-descriptions>
          <p v-if="section.remark" class="form-view-remark-line">整体评语：{{ section.remark }}</p>
          <VFormJsonRenderer
            v-if="section.detail.document"
            :ref="(el) => bindDetailRenderer(el, section.detail.formData)"
            :form-json="section.detail.document"
            :form-data="section.detail.formData"
          ></VFormJsonRenderer>
        </section>
      </template>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 评分详情只读弹窗（T-0039）
 *
 * 移植自旧 PersonalResult.vue 模板 :245-320。只读渲染管线：
 * parseSnapshotDocument → prepareRuntimeDocument(readOnly=true) → number 控件
 * 强制两位小数 → 缺失分数降级为禁用 text 显示 '—'（见
 * composables/personalResultFormView.ts）。formJson 已是归一化后的运行时
 * 文档，VFormJsonRenderer 直接收用。
 */
import { computed } from 'vue'
import { VFormJsonRenderer } from '@/flow/dynamic-form'
import type { PerfFormValueMap } from '@/api/performance-v2-eval'
import {
  personalResultEvaluatorScoreDetail,
  personalResultFormViewDocument,
  personalResultFormViewScoreText,
  personalResultSelfScoreDetail,
  type FormViewEvaluator,
  type MyResultFormView
} from '../../composables/personalResultFormView'
import { formViewEvaluatorTitle } from '../../composables/personalResultFormViewRuntime'

interface FormViewRendererInstance {
  setFormData?: (data: PerfFormValueMap | null | undefined) => void
}

/** 主动挂载回填：确保 VFormJsonRenderer 首次挂载后立即写入 formData（防御 P0-1） */
function bindDetailRenderer(el: unknown, formData: PerfFormValueMap): void {
  const renderer = el as FormViewRendererInstance | null
  if (renderer && typeof renderer.setFormData === 'function') {
    renderer.setFormData(formData)
  }
}

const props = defineProps<{
  /** 弹窗可见性（旧 :visible.sync） */
  visible: boolean
  loading: boolean
  error: string | null
  /** 已解析的 form-view 载荷（parseMyResultFormViewData 产物） */
  data: MyResultFormView | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'retry'): void
}>()

function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/** 只读运行时文档（含两位小数强制），不可渲染时 null 显示提示 */
const document = computed(() => personalResultFormViewDocument(props.data))

/** 自评区块：文档与 form data 一次计算 */
const selfDetail = computed(() => {
  if (!props.data) return { document: null, formData: {} }
  return personalResultSelfScoreDetail(props.data)
})

/**
 * 考核人区块（旧 formViewEvaluators + 每区 detail 一次计算）：仅
 * published===true 才解析 evaluators（未发布时即使载荷带了也丢弃）；
 * v-for key 优先 evaluatorId，缺失退化 index。
 */
const evaluatorSections = computed(() => {
  const data = props.data
  if (!data || data.published !== true || !Array.isArray(data.evaluators)) return []
  return data.evaluators.map((evaluator: FormViewEvaluator, index: number) => ({
    key:
      evaluator && evaluator.evaluatorId != null
        ? 'evaluator-' + evaluator.evaluatorId
        : 'evaluator-' + index,
    title: formViewEvaluatorTitle(evaluator),
    score: evaluator ? evaluator.score : null,
    remark:
      evaluator && evaluator.content && evaluator.content.remark ? evaluator.content.remark : null,
    detail: personalResultEvaluatorScoreDetail(data, evaluator)
  }))
})
</script>

<style scoped lang="scss">
.form-view-body {
  min-height: 120px;
}
.page-alert {
  margin-bottom: 16px;
}
.form-view-section {
  margin-top: 16px;

  h5 {
    margin: 0 0 8px;
    font-size: var(--font-size-small);
  }
}
.empty-hint {
  margin: 8px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}
.form-view-remark-line {
  margin: 8px 0;
  color: var(--perf-muted-title);
  font-size: var(--font-size-caption);
}
</style>
