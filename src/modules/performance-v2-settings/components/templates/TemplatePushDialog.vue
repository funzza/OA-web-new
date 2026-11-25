<template>
  <!-- 推送到本期考核弹窗（旧 Templates.vue:477-564） -->
  <el-dialog
    :model-value="visible"
    title="推送到本期考核"
    width="560px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="onVisibleChange"
  >
    <div v-loading="loading">
      <p v-if="targetVersion" class="push-target-line">
        目标周期:{{ periodLabel }} · 目标版本:v{{ targetVersion }}
      </p>
      <!-- 当前草稿与预览目标版本不同：推送应用的不是该草稿，须先启用（旧 :488-497） -->
      <el-alert
        v-if="draftNotTarget"
        type="warning"
        :closable="false"
        show-icon
        class="push-loss-warning"
        title="当前草稿不是推送目标"
        :description="draftWarningText"
      ></el-alert>
      <el-alert v-if="previewError" type="error" :closable="false" show-icon :title="previewError">
        <el-button size="small" @click="$emit('retry')">重试</el-button>
      </el-alert>
      <template v-if="!previewError && hasCounts">
        <div class="push-counts">
          <div class="push-count-row">
            <span>尚未生成考核表(将直接使用新模板)</span><b>{{ counts.noForm || 0 }}</b>
          </div>
          <div class="push-count-row">
            <span>未开始填写的考核表</span><b>{{ counts.notStarted || 0 }}</b>
          </div>
          <div class="push-count-row is-warning">
            <span>草稿考核表(草稿将丢失)</span><b>{{ counts.draft || 0 }}</b>
          </div>
          <div class="push-count-row is-warning">
            <span>已拒绝待重填(重填草稿将丢失)</span><b>{{ counts.rejected || 0 }}</b>
          </div>
          <div class="push-count-row">
            <span>受保护考核表(已提交及之后,不会改动)</span><b>{{ counts.protectedForms || 0 }}</b>
          </div>
        </div>
        <el-alert
          v-if="(counts.draftsLost || 0) > 0"
          type="warning"
          :closable="false"
          show-icon
          class="push-loss-warning"
          :title="
            '将有 ' + counts.draftsLost + ' 份未提交草稿被清空，清空后员工需按新模板重新填写。'
          "
        ></el-alert>
        <el-alert
          v-if="zeroImpactNotice"
          :type="zeroImpactNotice.type"
          :closable="false"
          show-icon
          :title="zeroImpactNotice.title"
        ></el-alert>
        <p v-if="itemsTruncated" class="push-truncated">影响明细较多，仅展示部分人员。</p>
        <div v-if="itemLines.length" class="push-items">
          <p v-for="line in itemLines" :key="line.label" class="push-item-line">
            <span class="push-item-label">{{ line.label }}：</span>{{ line.names }}
          </p>
        </div>
      </template>
    </div>
    <div class="dialog-section-md">
      <el-input
        :model-value="reason"
        type="textarea"
        placeholder="请输入推送原因（必填）"
        :rows="3"
        :disabled="loading || !!previewError"
        @update:model-value="onReasonInput"
      ></el-input>
    </div>
    <div class="dialog-section-md">
      <el-checkbox
        :model-value="confirmed"
        :disabled="loading || !!previewError"
        @update:model-value="onConfirmedChange"
      >
        我确认推送到本期考核，并接受未提交草稿被清空
      </el-checkbox>
    </div>
    <template #footer>
      <el-button @click="onVisibleChange(false)">取消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="loading || !!previewError || zeroImpact"
        @click="$emit('confirm')"
      >
        确定推送
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 推送到本期考核弹窗（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:477-564` 等价改写
 * （只读参照 76d3468 基准）。五行计数、草稿丢失警告、零影响提示、人名行与
 * 截断提示逐字对齐；确认三道守卫与成功/失败文案在 useTemplatePush。
 */
import { computed } from 'vue'
import type { PropType } from 'vue'
import type { PushItemLine, PushZeroImpactNotice } from '../../composables/useTemplatePush'
import type { TemplatePushCounts } from '@/api/performance-v2-settings'

const props = defineProps({
  visible: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  submitting: { type: Boolean, default: false },
  previewError: { type: String, default: null },
  counts: { type: Object as PropType<TemplatePushCounts>, default: () => ({}) },
  itemsTruncated: { type: Boolean, default: false },
  targetVersion: { type: Number, default: null },
  periodLabel: { type: String, default: '' },
  itemLines: { type: Array as PropType<PushItemLine[]>, default: () => [] },
  zeroImpactNotice: { type: Object as PropType<PushZeroImpactNotice | null>, default: null },
  draftNotTarget: { type: Boolean, default: false },
  draftWarningText: { type: String, default: '' },
  reason: { type: String, default: '' },
  confirmed: { type: Boolean, default: false },
  zeroImpact: { type: Boolean, default: false }
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:reason', value: string): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'confirm'): void
  (e: 'retry'): void
}>()

/** 计数区只在预览成功且有计数时展示（旧 :507） */
const hasCounts = computed(() => Boolean(props.counts && Object.keys(props.counts).length))

function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

function onReasonInput(value: string): void {
  emit('update:reason', value)
}

/**
 * 确认勾选：el-checkbox 的 update:model-value 载荷为 CheckboxValueType
 * （string | number | boolean）。本弹窗未设置 label/true-value/false-value，
 * 运行时事件仅产生布尔值；此处按旧语义归一化为布尔——true 与 'true' 视为
 * 勾选，其余（false/数字/空串）一律视为未勾选，行为与旧实现一致。
 */
function onConfirmedChange(value: boolean | string | number): void {
  emit('update:confirmed', value === true || value === 'true')
}
</script>

<style scoped>
.dialog-section-md {
  margin-top: 12px;
}
.push-target-line {
  margin: 0 0 10px;
  color: var(--el-text-color-regular);
  font-size: var(--font-size-caption);
}
.push-counts {
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
  padding: 4px 12px;
  margin-bottom: 10px;
}
.push-count-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 0;
  font-size: var(--font-size-caption);
  color: var(--el-text-color-regular);
  border-bottom: 1px dashed var(--el-border-color-light);
}
.push-count-row:last-child {
  border-bottom: none;
}
.push-count-row b {
  color: var(--el-text-color-primary);
}
.push-count-row.is-warning span {
  color: var(--el-color-warning);
}
.push-items {
  margin: 0 0 10px;
}
.push-item-line {
  margin: 4px 0;
  font-size: var(--font-size-mini);
  color: var(--el-text-color-placeholder);
  line-height: 1.6;
  word-break: break-all;
}
.push-item-label {
  color: var(--el-text-color-regular);
}
.push-loss-warning {
  margin-bottom: 8px;
}
.push-truncated {
  margin: 6px 0 0;
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
</style>
