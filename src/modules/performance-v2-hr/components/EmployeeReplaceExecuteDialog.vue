<template>
  <el-dialog
    v-model="dialogVisible"
    title="确认执行考评人替换"
    width="560px"
    :close-on-click-modal="false"
    append-to-body
  >
    <div v-if="hasContent" class="submit-dialog-content">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="替换将使旧分配与当前评分副本失效并创建新考评人的空副本，请仔细核对"
        class="mb-15"
      />
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">考核周期：</span>
          <span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">员工：</span>
          <span class="val">{{ previewView.sourceName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">被替换考评人：</span>
          <span class="val">{{ previewView.fromName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">新考评人：</span>
          <span class="val">{{ previewView.toName }}</span>
        </div>
        <div class="summary-row impact-summary-row">
          <span class="label">影响范围：</span>
          <span class="val impact-summary">{{
            previewView.impactSummary || missingImpactSummary
          }}</span>
        </div>
        <div class="summary-row">
          <span class="label">继承权重：</span>
          <span class="val">{{
            previewView.inheritWeight != null ? previewView.inheritWeight : '-'
          }}</span>
        </div>
        <div class="summary-row">
          <span class="label">替换原因：</span>
          <span class="val">{{ formReason }}</span>
        </div>
      </div>
      <div class="confirm-checkbox-container mt-15">
        <el-checkbox
          :model-value="confirmed"
          :disabled="Boolean(unknownCommand)"
          @update:model-value="onConfirmChange"
        >
          我已核对预览影响范围，确认执行本次替换
        </el-checkbox>
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="executing" @click="close">取消</el-button>
        <el-button
          type="success"
          :loading="executing"
          :disabled="!confirmed && (!unknownCommand || unknownCommand.action !== 'execute')"
          @click="emit('confirm')"
        >
          {{ isRetry ? '重试执行' : '确认执行' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 员工考评人替换-执行确认弹窗（T-0040）
 * 对照旧 EmployeeReplace.vue:291-333（:visible.sync→v-model、slot footer→
 * #footer）。结果未知重试时按钮文案为「重试执行」且不受勾选禁用
 * （旧 :327-331 原样承接）。
 */
import { computed } from 'vue'
import type { ReplacePreview } from '../composables/employeeReplaceModel'
import type { EmployeeReplacePreviewView } from '../composables/employeeReplacePreviewView'
import type { UnknownReplaceCommand } from '../composables/useEmployeeReplaceCommand'

const props = defineProps<{
  visible: boolean
  confirmed: boolean
  hasSnapshot: boolean
  preview: ReplacePreview | null
  previewView: EmployeeReplacePreviewView
  missingImpactSummary: string
  formReason: string
  periodLabel: string
  executing: boolean
  unknownCommand: UnknownReplaceCommand | null
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'confirm'): void
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value: boolean) => emit('update:visible', value)
})

const isRetry = computed(() => props.unknownCommand?.action === 'execute')

const hasContent = computed(() => props.hasSnapshot && Boolean(props.preview))

function onConfirmChange(value: boolean | string | number): void {
  emit('update:confirmed', Boolean(value))
}

function close(): void {
  emit('update:visible', false)
}
</script>

<style scoped lang="scss">
.submit-summary-box {
  background: var(--bg);
  padding: 15px;
  border-radius: var(--radius-card);
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  color: var(--perf-muted-title);
  width: 150px;
  display: inline-block;
}

.summary-row .val {
  color: var(--text);
}

.impact-summary {
  font-weight: 600;
}

.mb-15 {
  margin-bottom: 15px;
}

.mt-15 {
  margin-top: 15px;
}
</style>
