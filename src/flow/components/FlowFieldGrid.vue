<script setup lang="ts">
/**
 * 流程表单字段单份定义多态渲染器
 * 依据：T-0007 §3.3、LI-030
 * 消除编辑/只读双模板重复，单份字段 schema 自适应切换
 *
 * 【组件契约 · T-0053 加固】modelValue 必须单向绑定 + 事件写回，严禁无参 v-model。
 * 各流程 composable 返回的 form 均为 reactive(...) 对象（非 ref），若模板误写
 * `<FlowFieldGrid v-model="form">`，Vue 3 模板编译器会生成
 * `$event => (_isRef(form) ? (form.value = $event) : null)`：
 * - `const { form } = useXxxForm()` 时该表达式恒为 null，FlowFieldGrid 全部内置控件
 *   （非自定义插槽）的用户输入被静默丢弃；
 * - `let { form } = useXxxForm()` 时仅重绑视图局部变量，与 composable 闭包内的
 *   reactive form 彻底脱节，派生计算与保存/提交载荷仍读取旧空值。
 *
 * 正确写法（二选一，均保持同一 reactive form 实例引用不变）：
 * 1. 推荐：`:model-value="form"` 配合 `@change="(key, value) => { form[key] = value }"`
 *    单键精确写回；先写回再执行联动派生，不会被整表快照反向覆盖；
 * 2. `:model-value="form"` 配合
 *    `@update:model-value="(next) => Object.assign(form, next)"` 整对象原地合并。
 *
 * 自定义插槽字段由插槽自行 `v-model="form.xxx"` 绑定，不经过本组件回写。
 * 上述约束已由 eslint.config.mjs 的 `vue/no-restricted-syntax` 规则机器封堵，
 * 正负向用例见 tests/unit/flow/flow-field-grid-gate.spec.ts。
 */

import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import type { FlowFieldSchema } from '../types'

const props = withDefaults(
  defineProps<{
    fields: FlowFieldSchema[]
    modelValue: Record<string, unknown>
    isFormEdit?: boolean
  }>(),
  {
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: Record<string, unknown>): void
  (e: 'change', key: string, value: unknown): void
}>()

function isFieldEditable(field: FlowFieldSchema): boolean {
  if (field.readonly) return false
  if (field.editable !== undefined) return Boolean(field.editable)
  return Boolean(props.isFormEdit)
}

function getFieldValue(field: FlowFieldSchema): unknown {
  return props.modelValue[field.key]
}

function getStringValue(field: FlowFieldSchema): string {
  const val = props.modelValue[field.key]
  return val === undefined || val === null ? '' : String(val)
}

function getNumberOrStringValue(field: FlowFieldSchema): string | number {
  const val = props.modelValue[field.key]
  if (typeof val === 'number') return val
  if (typeof val === 'string') return val
  return ''
}

function getSelectValue(field: FlowFieldSchema): string | number | boolean | undefined {
  const val = props.modelValue[field.key]
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val
  }
  return undefined
}

function getDictValue(field: FlowFieldSchema): string | number | null {
  const val = props.modelValue[field.key]
  if (typeof val === 'string' || typeof val === 'number') {
    return val
  }
  return null
}

function getReadonlyDisplayValue(field: FlowFieldSchema): string {
  if (field.displayKey && props.modelValue[field.displayKey] !== undefined) {
    const val = props.modelValue[field.displayKey]
    if (val === undefined || val === null || val === '') return '—'
    return field.unit ? `${val} ${field.unit}` : String(val)
  }

  const rawVal = props.modelValue[field.key]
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

/**
 * 内置控件变更：以整对象浅拷贝快照派发 update:modelValue（保持 props 不可变），
 * 随后派发 change(key, value) 单键事件。
 *
 * 注意派发顺序：先 emit 'update:modelValue'、后 emit 'change'。消费者若同时监听
 * 两者，必须保证联动派生值不被旧快照反向覆盖——优先只监听 `@change` 做单键写回
 * （先 form[key] = value，再跑联动逻辑），详见文件头组件契约说明。
 */
function updateFieldValue(key: string, value: unknown) {
  const next = { ...props.modelValue, [key]: value }
  emit('update:modelValue', next)
  emit('change', key, value)
}
</script>

<template>
  <div class="field-grid">
    <template v-for="field in props.fields" :key="field.key">
      <!-- 可编辑态渲染 -->
      <div v-if="isFieldEditable(field)" class="field" :class="{ 'field-wide': field.span === 2 }">
        <label :for="'field-' + field.key">
          {{ field.label }}
          <span v-if="field.required" class="required">*</span>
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
          :placeholder="field.placeholder || `请输入${field.label}`"
          clearable
          @update:model-value="(val: string | number) => updateFieldValue(field.key, val)"
        />

        <p v-if="field.error" class="field-error">{{ field.error }}</p>
      </div>

      <!-- 只读态展示（对齐样板 styles.css:57 .field-readonly） -->
      <div v-else class="field field-readonly" :class="{ 'field-wide': field.span === 2 }">
        <label>
          {{ field.label }}
          <span v-if="field.readonly" class="readonly-label">系统生成</span>
        </label>
        <div class="readonly-value">
          <slot
            v-if="$slots[(field.slotName || 'field-' + field.key) + '-readonly']"
            :name="(field.slotName || 'field-' + field.key) + '-readonly'"
            :field="field"
            :value="getFieldValue(field)"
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
  gap: 17px 21px;
}

.field-wide {
  grid-column: 1 / -1;
}

.field {
  min-width: 0;

  > label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: var(--font-size-small);
    color: var(--muted);
    margin-bottom: 7px;
    min-height: 18px;
  }
}

.required {
  color: var(--field-error-text);
  margin-left: 2px;
}

.readonly-label {
  font-size: var(--font-size-mini);
  color: var(--readonly-label);
  font-weight: 400;
  margin-left: 8px;
}

.character-count {
  margin-left: auto;
  font-size: var(--font-size-mini);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.field-error {
  font-size: var(--font-size-mini);
  color: var(--field-error-text);
  margin-top: 5px;
  margin-bottom: 0;
}

.field-readonly {
  > label {
    margin-bottom: 4px;
    color: var(--readonly-label);
  }

  .readonly-value {
    min-height: 29px;
    line-height: 29px;
    font-size: var(--font-size-base);
    color: var(--readonly-text);
    word-break: break-word;
    white-space: pre-wrap;
  }
}

@media (max-width: 760px) {
  .field-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}
</style>
