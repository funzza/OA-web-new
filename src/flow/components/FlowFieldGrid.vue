<script setup lang="ts" generic="T extends object">
/**
 * 流程表单字段单份定义多态渲染器（方向 ① 澄空升级）
 * 依据：T-0007 §3.3、LI-030、T-0053、opus-design-system-spec.md §5.6
 * 【契约红线】modelValue 必须单向绑定 + 事件写回，严禁无参 v-model。
 */

import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import OaSensitiveText, {
  type SensitiveFieldType
} from '@/components/sensitive/OaSensitiveText.vue'
import type { FlowFieldSchema } from '../types'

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

function readModelField(key: string): unknown {
  return Reflect.get(props.modelValue, key)
}

function isFieldEditable(field: FlowFieldSchema): boolean {
  if (field.readonly) return false
  if (field.editable !== undefined) return Boolean(field.editable)
  return Boolean(props.isFormEdit)
}

function getFieldValue(field: FlowFieldSchema): unknown {
  return readModelField(field.key)
}

function getStringValue(field: FlowFieldSchema): string {
  const val = readModelField(field.key)
  return val === undefined || val === null ? '' : String(val)
}

function getNumberOrStringValue(field: FlowFieldSchema): string | number {
  const val = readModelField(field.key)
  if (typeof val === 'number') return val
  if (typeof val === 'string') return val
  return ''
}

function getSelectValue(field: FlowFieldSchema): string | number | boolean | undefined {
  const val = readModelField(field.key)
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val
  }
  return undefined
}

function getDictValue(field: FlowFieldSchema): string | number | null {
  const val = readModelField(field.key)
  if (typeof val === 'string' || typeof val === 'number') {
    return val
  }
  return null
}

function getSensitiveType(field: FlowFieldSchema): SensitiveFieldType | null {
  const candidate = field.sensitiveType
  if (
    candidate === 'idCard' ||
    candidate === 'bankCard' ||
    candidate === 'phone' ||
    candidate === 'salary'
  ) {
    return candidate
  }
  return null
}

function getReadonlyRawValue(field: FlowFieldSchema): string | number | null {
  const displayVal = field.displayKey ? readModelField(field.displayKey) : undefined
  const source = displayVal !== undefined ? displayVal : readModelField(field.key)
  if (source === undefined || source === null || source === '') {
    return null
  }
  if (typeof source === 'number' || typeof source === 'string') {
    return source
  }
  return String(source)
}

function getReadonlyDisplayValue(field: FlowFieldSchema): string {
  if (field.displayKey) {
    const val = readModelField(field.displayKey)
    if (val !== undefined) {
      if (val === null || val === '') return '—'
      return field.unit ? `${val} ${field.unit}` : String(val)
    }
  }

  const rawVal = readModelField(field.key)
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    return '—'
  }

  // 若为 select 且配置了 options，但未配单独 displayKey，回退匹配 options 的 label
  if (field.type === 'select' && Array.isArray(field.options)) {
    const match = field.options.find((opt) => String(opt.value) === String(rawVal))
    if (match) {
      return field.unit ? `${match.label} ${field.unit}` : match.label
    }
  }

  if (field.unit) {
    return `${rawVal} ${field.unit}`
  }
  return String(rawVal)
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
            {{ getStringValue(field).length }}/{{ field.maxlength }}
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
          :model-value="getStringValue(field)"
          type="textarea"
          :rows="field.rows || 3"
          :maxlength="field.maxlength"
          :placeholder="field.placeholder || `请输入${field.label}`"
          @update:model-value="(val) => updateFieldValue(field.key, val)"
        />

        <!-- 数字输入框（带单位后缀） -->
        <el-input
          v-else-if="field.type === 'number'"
          :id="'field-' + field.key"
          :model-value="getNumberOrStringValue(field)"
          type="number"
          :placeholder="field.placeholder || `请输入${field.label}`"
          @update:model-value="(val: string | number) => updateFieldValue(field.key, val)"
        >
          <template v-if="field.unit" #append>{{ field.unit }}</template>
        </el-input>

        <!-- 普通下拉单选 -->
        <el-select
          v-else-if="field.type === 'select'"
          :id="'field-' + field.key"
          :model-value="getSelectValue(field)"
          :placeholder="field.placeholder || `请选择${field.label}`"
          clearable
          style="width: 100%"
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
          :model-value="getDictValue(field)"
          :source="field.dictSource ?? 'sm'"
          :key-code="String(field.dictType || field.keyCode || '')"
          :placeholder="field.placeholder || `请选择${field.label}`"
          style="width: 100%"
          @update:model-value="(val: unknown) => updateFieldValue(field.key, val)"
        />

        <!-- 日期选择 -->
        <el-date-picker
          v-else-if="field.type === 'date'"
          :id="'field-' + field.key"
          :model-value="getStringValue(field)"
          type="date"
          value-format="YYYY-MM-DD"
          :placeholder="field.placeholder || '选择日期'"
          style="width: 100%"
          @update:model-value="(val: unknown) => updateFieldValue(field.key, val)"
        />

        <!-- 标准文本输入框 -->
        <el-input
          v-else
          :id="'field-' + field.key"
          :model-value="getStringValue(field)"
          :maxlength="field.maxlength"
          :show-word-limit="Boolean(field.maxlength)"
          :placeholder="field.placeholder || `请输入${field.label}`"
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
          :class="{ 'is-empty': getReadonlyDisplayValue(field) === '—' }"
        >
          <slot
            v-if="$slots[(field.slotName || 'field-' + field.key) + '-readonly']"
            :name="(field.slotName || 'field-' + field.key) + '-readonly'"
            :field="field"
            :value="getFieldValue(field)"
          />
          <OaSensitiveText
            v-else-if="getSensitiveType(field)"
            :value="getReadonlyRawValue(field)"
            :type="getSensitiveType(field) ?? 'phone'"
            :unit="field.unit"
          />
          <span v-else>{{ getReadonlyDisplayValue(field) }}</span>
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
