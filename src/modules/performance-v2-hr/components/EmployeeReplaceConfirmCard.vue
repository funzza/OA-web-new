<template>
  <div class="section-card mt-15">
    <div class="section-card-title">替换确认</div>
    <el-form label-position="top" size="small">
      <el-row :gutter="12">
        <el-col :span="8">
          <el-form-item label="被替换考评人" required>
            <el-select
              :model-value="fromEvaluatorId"
              style="width: 100%"
              :disabled="disabled"
              @change="onFromChange"
            >
              <el-option
                v-for="row in snapshot.evaluators"
                :key="row.evaluatorId"
                :label="
                  row.evaluatorName
                    ? row.evaluatorName + '（' + row.evaluatorId + '）'
                    : String(row.evaluatorId)
                "
                :value="row.evaluatorId"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="新考评人（toEvaluatorId，人员搜索）" required>
            <el-autocomplete
              :model-value="toQuery"
              style="width: 100%"
              :fetch-suggestions="fetchSuggestions"
              placeholder="输入姓名搜索新考评人"
              :disabled="disabled"
              value-key="staffName"
              @update:model-value="onToQueryInput"
              @select="onToSelect"
            >
              <template #default="{ item }">
                <span>{{ item.staffName }}</span>
                <span class="cell-sub">（{{ item.staffId }}）</span>
              </template>
            </el-autocomplete>
            <span v-if="toEvaluatorId" class="cell-sub">
              已选 toEvaluatorId: {{ toEvaluatorId
              }}{{ toEvaluatorName ? ' / ' + toEvaluatorName : '' }}
            </span>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="替换原因" required>
            <el-input
              :model-value="formReason"
              type="textarea"
              :rows="2"
              placeholder="请填写替换原因（必填）"
              :disabled="disabled"
              @update:model-value="onReasonInput"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div v-if="preview" class="preview-card mt-15">
      <div class="section-card-title">预览结果</div>
      <el-tag :type="preview.executable ? 'success' : 'danger'" size="small">
        {{ preview.executable ? '可执行' : '不可执行' }}
      </el-tag>
      <span v-if="preview.reasonCode" class="ml-5">{{ preview.reasonCode }}</span>
      <div class="summary-row mt-15">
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
      <div v-if="previewView.affectedLabels.length" class="preview-items mt-15">
        <h6 class="items-title">受影响员工</h6>
        <ul class="affected-label-list">
          <li v-for="(label, index) in previewView.affectedLabels" :key="'affected-' + index">
            {{ label }}
          </li>
        </ul>
      </div>
      <div class="preview-hint">预览仅为安全校验投影，不展示分数或评语；执行前请确认影响范围。</div>
    </div>

    <div class="drawer-footer mt-15">
      <el-button size="small" :disabled="previewing || executing" @click="emit('reset-context')">
        重置替换上下文
      </el-button>
      <el-button
        size="small"
        type="primary"
        plain
        :loading="previewing"
        :disabled="executing || unknownFrozen || reviewRequired || !canPreviewButton"
        @click="emit('preview')"
      >
        预览替换
      </el-button>
      <el-button
        size="small"
        type="success"
        :loading="executing"
        :disabled="previewing || unknownFrozen || reviewRequired || !canExecuteButton"
        @click="emit('execute')"
      >
        确认执行
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考评人替换-替换确认卡（T-0040）
 * 对照旧 EmployeeReplace.vue:177-283：被替换考评人下拉来自快照、新考评人联想、
 * 替换原因必填；预览视图只用服务端口径（影响摘要缺失走诚实提示文案）；
 * 按钮矩阵禁用口径逐条对齐旧 :266-281。
 */
import type { EmployeeEvaluatorSnapshot, ReplacePreview } from '../composables/employeeReplaceModel'
import type { EmployeeReplacePreviewView } from '../composables/employeeReplacePreviewView'
import type { StaffSuggestItem } from '../composables/useEmployeeReplace'

defineProps<{
  snapshot: EmployeeEvaluatorSnapshot
  fromEvaluatorId: number | null
  toQuery: string
  toEvaluatorId: number | null
  toEvaluatorName: string
  formReason: string
  /** unknownCommand || reviewRequired（表单禁用，旧 :183,201,220） */
  disabled: boolean
  /** Boolean(unknownCommand)（预览/执行按钮禁用口径不含 reviewRequired，由下方独立传递） */
  unknownFrozen: boolean
  reviewRequired: boolean
  preview: ReplacePreview | null
  previewView: EmployeeReplacePreviewView
  missingImpactSummary: string
  previewing: boolean
  executing: boolean
  canPreviewButton: boolean
  canExecuteButton: boolean
  fetchSuggestions: (queryString: string, cb: (list: StaffSuggestItem[]) => void) => void
}>()

const emit = defineEmits<{
  (e: 'update:fromEvaluatorId', value: number | null): void
  (e: 'update:toQuery', value: string): void
  (e: 'update:formReason', value: string): void
  (e: 'from-change', value: number | null): void
  (e: 'to-select', item: StaffSuggestItem): void
  (e: 'reason-input'): void
  (e: 'reset-context'): void
  (e: 'preview'): void
  (e: 'execute'): void
}>()

function onFromChange(value: number | null): void {
  emit('update:fromEvaluatorId', value)
  emit('from-change', value)
}

function onToQueryInput(value: string | number): void {
  emit('update:toQuery', value as string)
}

function onToSelect(item: unknown): void {
  emit('to-select', item as StaffSuggestItem)
}

function onReasonInput(value: string): void {
  emit('update:formReason', value)
  emit('reason-input')
}
</script>

<style scoped lang="scss">
.section-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 15px;
  margin-bottom: 15px;
  background: var(--card);
}

.section-card-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}

.preview-card {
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

.affected-label-list {
  margin: 0;
  padding-left: 20px;
  font-size: var(--font-size-caption);
  color: var(--text);
}

.items-title {
  margin: 0 0 8px;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
}

.preview-hint {
  margin-top: 10px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.ml-5 {
  margin-left: 5px;
}

.mt-15 {
  margin-top: 15px;
}
</style>
