<template>
  <el-dialog
    title="确认执行部门考评人替换"
    :model-value="visible"
    width="560px"
    :close-on-click-modal="false"
    append-to-body
    @update:model-value="emitVisible"
  >
    <div v-if="ready" class="submit-dialog-content">
      <!-- 整批失效警示（旧 :305-311） -->
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="替换将使旧分配与当前互评批次失效并创建新考评人的空批次，请仔细核对"
        class="dialog-alert"
      />
      <div class="submit-summary-box">
        <div class="summary-row">
          <span class="label">考核周期：</span>
          <span class="val">{{ periodLabel }}</span>
        </div>
        <div class="summary-row">
          <span class="label">评价部门：</span>
          <span class="val strong">{{ previewView.sourceName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">被替换考评人：</span>
          <span class="val">{{ previewView.fromName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">新考评人：</span>
          <span class="val">{{ previewView.toName }}</span>
        </div>
        <div class="summary-row">
          <span class="label">影响范围：</span>
          <span class="val impact-summary">{{
            previewView.impactSummary || missingImpactSummary
          }}</span>
        </div>
        <div class="summary-row">
          <span class="label">替换原因：</span>
          <span class="val">{{ reason }}</span>
        </div>
      </div>
      <div class="confirm-checkbox-container">
        <el-checkbox
          :model-value="confirmed"
          :disabled="frozen"
          @update:model-value="emitConfirmed"
        >
          我已核对预览影响范围，确认执行本次替换
        </el-checkbox>
      </div>
    </div>
    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="executing" @click="emitVisible(false)">取消</el-button>
        <el-button
          type="success"
          :loading="executing"
          :disabled="executeDisabled"
          @click="emit('execute')"
        >
          {{ retrying ? '重试执行' : '确认执行' }}
        </el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门考评人替换执行确认弹窗（T-0040 移植）
 *
 * 迁移自旧 DepartmentReplace.vue 的 el-dialog 段（只读参照 :297-338）：
 * 整批失效警示 + 执行摘要（周期/评价部门/被替换考评人/新考评人/影响范围/
 * 替换原因）+ 勾选确认；未知结果冻结重试时按钮文案切「重试执行」且
 * 勾选态不再强制（旧 :332 disabled 口径）。
 */
import { computed } from 'vue'
import type { DepartmentReplacePreviewView } from '../composables/departmentReplacePreview'

const props = defineProps<{
  visible: boolean
  /** 候选与预览齐备才渲染内容（旧 v-if openCandidateItem && preview） */
  ready: boolean
  confirmed: boolean
  executing: boolean
  /** unknownCommand 冻结（勾选禁用口径，旧 :323） */
  frozen: boolean
  /** 结果未知重试中（按钮文案与禁用口径，旧 :332,335） */
  retrying: boolean
  periodLabel: string
  reason: string
  previewView: DepartmentReplacePreviewView
  missingImpactSummary: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'execute'): void
}>()

/** 旧 :332：未勾选时禁用，除非处于 execute 冻结重试 */
const executeDisabled = computed(() => !props.confirmed && (!props.frozen || !props.retrying))

function emitVisible(value: boolean): void {
  emit('update:visible', value)
}

function emitConfirmed(value: boolean | string | number | undefined): void {
  emit('update:confirmed', Boolean(value))
}
</script>

<style scoped lang="scss">
.dialog-alert {
  margin-bottom: 15px;
}

.submit-summary-box {
  background: var(--bg);
  padding: 15px;
  border-radius: 4px;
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

.summary-row .val.strong {
  font-weight: 600;
}

.impact-summary {
  font-weight: 600;
}

.confirm-checkbox-container {
  margin-top: 15px;
}
</style>
