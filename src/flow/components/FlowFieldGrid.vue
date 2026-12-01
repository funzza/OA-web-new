<script setup lang="ts" generic="T extends object">
/**
 * 流程表单字段单份定义多态渲染器（T-0104 展示净化升级）
 * 依据：T-0007 §3.3、LI-030、T-0053、D28
 * 【契约红线】modelValue 必须单向绑定 + 事件写回，严禁无参 v-model；
 * 【展示净化】对 wfTitle 只读展示态与 placeholder 自动清理尾随 `_` / `__`，绝不改动提交载荷；
 *             默认 placeholder 自动剥离 label 尾部括号单位，根治单位三连重复。
 */

import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { FlowFieldSchema } from '../types'
import {
  buildFieldPlaceholder,
  getFieldDictValue,
  getFieldNumberOrStringValue,
  getFieldReadonlyDisplayValue,
  getFieldReadonlyRawValue,
  getFieldSelectValue,
  getFieldSensitiveType,
  getFieldStringValue,
  readModelField
} from '../utils/fieldDisplayPure'

const props = withDefaults(
  defineProps<{
    fields: FlowFieldSchema[]
    modelValue: T
    isFormEdit?: boolean
  }>(),
  {
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: T): void
  (e: 'change', key: string, value: unknown): void
}>()

function isFieldEditable(field: FlowFieldSchema): boolean {
  if (field.readonly) return false
  if (field.editable !== undefined) return Boolean(field.editable)
  return Boolean(props.isFormEdit)
}

function getFieldValue(field: FlowFieldSchema): unknown {
  return readModelField(props.modelValue, field.key)
}

function getPlaceholder(field: FlowFieldSchema): string {
  return buildFieldPlaceholder({
    key: field.key,
    label: field.label,
    placeholder: field.placeholder,
    type: field.type,
    stripUnit: Boolean(field.unit)
  })
}

function getReadonlyDisplay(field: FlowFieldSchema): string {
  return getFieldReadonlyDisplayValue(props.modelValue, field)
}

function updateFieldValue(key: string, value: unknown): void {
  const next: T = Object.assign({}, props.modelValue, { [key]: value })
  emit('update:modelValue', next)
  emit('change', key, value)
}
</script>

<template>
  <div class="field-grid">
    <template v-for="field in props.fields" :key="field.key">
      <!-- 可编辑态渲染 -->
      <div
        v-if="isFieldEditable(field)"
        class="field"
        :class="{ 'field-wide': field.span === 2, 'is-invalid': Boolean(field.error) }"
      >
        <label :for="'field-' + field.key">
          <span>{{ field.label }}</span>
          <span v-if="field.required" class="required">*</span>
          <span v-if="field.hint" class="field-hint">{{ field.hint }}</span>
          <span v-if="field.type === 'textarea' && field.maxlength" class="character-count">
            {{ getFieldStringValue(props.modelValue, field).length }}/{{ field.maxlength }}
          </span>
        </label>

        <!-- 自定义插槽优先 -->
        <slot
          v-if="$slots[field.slotName || 'field-' + field.key]"
          :name="field.slotName || 'field-' + field.key"
          :field="field"
          :value="getFieldValue(field)"
          :update="(val: unknown) => updateFieldValue(field.key, val)"
        />

        <!-- 文本域 -->
        <el-input
          v-else-if="field.type === 'textarea'"
          :id="'field-' + field.key"
          :model-value="getFieldStringValue(props.modelValue, field)"
          type="textarea"
          :rows="field.rows || 3"
          :maxlength="field.maxlength"
          :placeholder="getPlaceholder(field)"
          @update:model-value="(val) => updateFieldValue(field.key, val)"
        />

        <!-- 数字输入框（带单位后缀） -->
        <el-input
          v-else-if="field.type === 'number'"
          :id="'field-' + field.key"
          :model-value="getFieldNumberOrStringValue(props.modelValue, field)"
          type="number"
          :placeholder="getPlaceholder(field)"
          @update:model-value="(val: string | number) => updateFieldValue(field.key, val)"
        >
          <template v-if="field.unit" #append>{{ field.unit }}</template>
        </el-input>

        <!-- 普通下拉单选 -->
        <el-select
          v-else-if="field.type === 'select'"
          :id="'field-' + field.key"
          :model-value="getFieldSelectValue(props.modelValue, field)"
          :placeholder="getPlaceholder(field)"
          clearable
          class="oa-w-full"
          @update:model-value="(val: unknown) => updateFieldValue(field.key, val)"
        >
          <el-option
            v-for="opt in field.options || []"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>

        <!-- 字典下拉 -->
        <OaDictSelect
          v-else-if="field.type === 'dict-select'"
          :id="'field-' + field.key"
          :model-value="getFieldDictValue(props.modelValue, field)"
          :source="field.dictSource ?? 'sm'"
          :key-code="String(field.dictType || field.keyCode || '')"
          :placeholder="getPlaceholder(field)"
          class="oa-w-full"
          @update:model-value="(val: unknown) => updateFieldValue(field.key, val)"
        />

        <!-- 日期选择 -->
        <el-date-picker
          v-else-if="field.type === 'date'"
          :id="'field-' + field.key"
          :model-value="getFieldStringValue(props.modelValue, field)"
          type="date"
          value-format="YYYY-MM-DD"
          :placeholder="getPlaceholder(field)"
          class="oa-w-full"
          @update:model-value="(val: unknown) => updateFieldValue(field.key, val)"
        />

        <!-- 标准文本输入框 -->
        <el-input
          v-else
          :id="'field-' + field.key"
          :model-value="getFieldStringValue(props.modelValue, field)"
          :maxlength="field.maxlength"
          :show-word-limit="Boolean(field.maxlength)"
          :placeholder="getPlaceholder(field)"
          clearable
          @update:model-value="(val: string | number) => updateFieldValue(field.key, val)"
        />

        <p v-if="field.error" class="field-error">
          <svg
            class="error-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="12" stroke-linecap="round" />
            <line x1="12" y1="16" x2="12.01" y2="16" stroke-linecap="round" />
          </svg>
          <span>{{ field.error }}</span>
        </p>
      </div>

      <!-- 只读态展示（§5.6 统一 .ro-val 表面层次） -->
      <div v-else class="field field-readonly" :class="{ 'field-wide': field.span === 2 }">
        <label>
          <span>{{ field.label }}</span>
          <span v-if="field.readonly" class="readonly-label">系统生成</span>
        </label>
        <div
          class="readonly-value ro-val"
          :class="{ 'is-empty': getReadonlyDisplay(field) === '—' }"
        >
          <slot
            v-if="$slots[(field.slotName || 'field-' + field.key) + '-readonly']"
            :name="(field.slotName || 'field-' + field.key) + '-readonly'"
            :field="field"
            :value="getFieldValue(field)"
          />
          <OaSensitiveText
            v-else-if="getFieldSensitiveType(field)"
            :value="getFieldReadonlyRawValue(props.modelValue, field)"
            :type="getFieldSensitiveType(field) ?? 'phone'"
            :unit="field.unit"
          />
          <span v-else>{{ getReadonlyDisplay(field) }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 24px;
}

.field-wide {
  grid-column: 1 / -1;
}

.field {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;

  > label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: var(--font-size-caption);
    font-weight: 500;
    color: var(--text-2);
    min-height: 18px;
  }

  &.is-invalid {
    :deep(.el-input__wrapper),
    :deep(.el-textarea__inner),
    :deep(.el-select__wrapper) {
      box-shadow: 0 0 0 1px var(--field-error-border) inset;
      background-color: var(--field-error-bg);
    }

    .field-error {
      animation: oa-shake 460ms var(--ease-standard);
    }
  }
}

.required {
  color: var(--red);
  font-weight: 700;
  margin-left: 1px;
}

.field-hint {
  margin-left: auto;
  font-size: var(--font-size-mini);
  color: var(--muted);
  font-weight: 400;
}

.readonly-label {
  font-size: var(--font-size-mini);
  color: var(--readonly-label);
  font-weight: 400;
  margin-left: 6px;
}

.character-count {
  margin-left: auto;
  font-family: var(--font-family-num);
  font-size: var(--font-size-mini);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.field-error {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--font-size-mini);
  color: var(--field-error-text);
  margin: 0;

  .error-svg {
    width: 13px;
    height: 13px;
    flex-shrink: 0;
  }
}

.field-readonly {
  > label {
    color: var(--readonly-label);
  }

  .readonly-value {
    min-height: 38px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 7px 12px;
    border-radius: var(--radius-input);
    background: var(--surface-2);
    font-size: var(--font-size-small);
    line-height: 1.6;
    color: var(--readonly-text);
    word-break: break-word;
    white-space: pre-wrap;

    &.is-empty {
      color: var(--muted);
    }
  }
}

@media (max-width: 760px) {
  .field-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}
</style>
