<template>
  <div class="widget-property-panel">
    <div class="panel-title">属性</div>

    <template v-if="selection && selection.kind === 'field' && draft">
      <el-form label-position="left" label-width="84px" size="small" @submit.prevent>
        <template v-if="isStaticText">
          <el-form-item label="文本内容">
            <el-input
              v-model="draft.textContent"
              type="textarea"
              :rows="2"
              @change="commit('textContent')"
            />
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item label="标签">
            <el-input v-model="draft.label" @change="commit('label')" />
          </el-form-item>
          <el-form-item label="绑定名">
            <el-input v-model="draft.name" @change="commit('name')" />
          </el-form-item>
          <el-form-item v-if="withPlaceholder" label="占位提示">
            <el-input v-model="draft.placeholder" @change="commit('placeholder')" />
          </el-form-item>
          <el-form-item label="必填">
            <el-switch v-model="draft.required" @change="commit('required')" />
          </el-form-item>
          <el-form-item v-if="!isCheckbox" label="默认值">
            <el-input-number
              v-if="isNumber"
              :model-value="asNumber(draft.defaultValue)"
              :controls="false"
              @update:model-value="commitKey('defaultValue', $event)"
            />
            <el-input v-else v-model="draft.defaultValue" @change="commit('defaultValue')" />
          </el-form-item>

          <template v-if="isNumber">
            <el-form-item label="最小值">
              <el-input-number
                :model-value="draft.min"
                :controls="false"
                @update:model-value="commitKey('min', $event)"
              />
            </el-form-item>
            <el-form-item label="最大值">
              <el-input-number
                :model-value="draft.max"
                :controls="false"
                @update:model-value="commitKey('max', $event)"
              />
            </el-form-item>
            <el-form-item label="小数位">
              <el-input-number
                :model-value="draft.precision"
                :min="0"
                :max="6"
                @update:model-value="commitKey('precision', $event)"
              />
            </el-form-item>
          </template>

          <template v-if="withOptions">
            <el-form-item label="选项">
              <div class="option-items">
                <div v-for="(opt, idx) in optionItems" :key="idx" class="option-row">
                  <el-input
                    v-model="opt.label"
                    placeholder="标签"
                    size="small"
                    @change="commitOptionItems"
                  />
                  <el-input
                    v-model="opt.value"
                    placeholder="值"
                    size="small"
                    @change="commitOptionItems"
                  />
                  <el-button link type="danger" size="small" @click="removeOptionItem(idx)"
                    >删</el-button
                  >
                </div>
                <el-button link type="primary" size="small" @click="addOptionItem"
                  >+ 添加选项</el-button
                >
              </div>
            </el-form-item>
          </template>
        </template>
      </el-form>
      <div class="panel-note">其余属性原样保留，仅暴露考核表常用收敛属性。</div>
    </template>

    <template v-else-if="selection">
      <div class="panel-note">
        选中{{
          KIND_LABELS[selection.kind]
        }}。选中单元格内字段后可编辑其属性；新增字段将落入选中单元格。
      </div>
    </template>

    <div v-else class="panel-note">从左侧结构树选中节点后编辑属性。</div>
  </div>
</template>

<script setup lang="ts">
/**
 * 设计器右侧属性面板（收敛属性集）
 *
 * 仅暴露考核表常用属性：static-text→textContent；input/textarea→label/name/
 * placeholder/required/defaultValue；number→另加 min/max/precision；
 * radio/checkbox/select→另加 optionItems（label/value 行编辑）；date→基础集；
 * checkbox 默认值为数组模型，收敛面板不提供编辑。其余 options 键原样保留不丢
 * （patch 走 Object.assign，见 updateWidgetOptions）。
 */
import { computed, reactive, ref, watch } from 'vue'
import type { VFormWidget } from '@/flow/dynamic-form'
import type { WidgetOptionsPatch } from '@/modules/performance-v1/composables/form-editor/designerDocument'

interface SelectionLike {
  key: string
  kind: 'table' | 'row' | 'cell' | 'field'
  widget: VFormWidget | null
}

interface OptionItemDraft {
  label: string
  value: string | number
}

/** 收敛属性草稿（模板 v-model 类型明确） */
interface PropertyDraft {
  label: string
  name: string
  placeholder: string
  textContent: string
  required: boolean
  defaultValue?: string | number
  min?: number
  max?: number
  precision?: number
}

const props = defineProps<{
  selection: SelectionLike | null
}>()

const emit = defineEmits<{
  (e: 'change', patch: WidgetOptionsPatch): void
}>()

const KIND_LABELS: Record<SelectionLike['kind'], string> = {
  table: '考核表表格',
  row: '行（删除选中可整行删除）',
  cell: '单元格',
  field: '字段'
}

/** 收敛属性草稿（选中节点切换时重建） */
const draft = ref<PropertyDraft | null>(null)
const optionItems = ref<OptionItemDraft[]>([])

const isStaticText = computed(() => props.selection?.widget?.type === 'static-text')
const isNumber = computed(() => props.selection?.widget?.type === 'number')
const isCheckbox = computed(() => props.selection?.widget?.type === 'checkbox')
const withPlaceholder = computed(() =>
  ['input', 'textarea', 'number', 'select', 'date'].includes(props.selection?.widget?.type ?? '')
)
const withOptions = computed(() =>
  ['radio', 'checkbox', 'select'].includes(props.selection?.widget?.type ?? '')
)

watch(
  () => props.selection?.key,
  () => {
    const widget = props.selection?.widget
    if (!widget) {
      draft.value = null
      optionItems.value = []
      return
    }
    const options = (widget.options ?? {}) as WidgetOptionsPatch
    draft.value = reactive({
      label: String(options.label ?? ''),
      name: String(options.name ?? ''),
      placeholder: String(options.placeholder ?? ''),
      textContent: String(options.textContent ?? ''),
      required: options.required === true,
      defaultValue:
        typeof options.defaultValue === 'number' || typeof options.defaultValue === 'string'
          ? options.defaultValue
          : undefined,
      min: toNumberOrUndefined(options.min),
      max: toNumberOrUndefined(options.max),
      precision: toNumberOrUndefined(options.precision)
    })
    optionItems.value = Array.isArray(options.optionItems)
      ? (options.optionItems as Array<{ label: unknown; value: unknown }>).map((item) => ({
          label: String(item.label ?? ''),
          value: typeof item.value === 'number' ? item.value : String(item.value ?? '')
        }))
      : []
  },
  { immediate: true }
)

function toNumberOrUndefined(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** 模板用：草稿值转数字模型（避免模板表达式内使用竖线被解析为旧 filter 语法） */
function asNumber(value: unknown): number | undefined {
  return toNumberOrUndefined(value)
}

/** 单键提交（el-input @change 失焦触发，避免每击键整文档重归一） */
function commit(key: keyof PropertyDraft): void {
  if (!draft.value) return
  emit('change', { [key]: draft.value[key] })
}

/** el-input-number 数值键提交（@update:model-value 直通） */
function commitKey(
  key: 'defaultValue' | 'min' | 'max' | 'precision',
  value: number | undefined
): void {
  if (!draft.value) return
  draft.value[key] = value
  emit('change', { [key]: value })
}

function addOptionItem(): void {
  optionItems.value.push({ label: '', value: '' })
  commitOptionItems()
}

function removeOptionItem(idx: number): void {
  optionItems.value.splice(idx, 1)
  commitOptionItems()
}

/** 选项列表整体提交（label/value 行编辑） */
function commitOptionItems(): void {
  emit('change', { optionItems: optionItems.value.map((item) => ({ ...item })) })
}
</script>

<style scoped lang="scss">
.widget-property-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-title {
  font-weight: bold;
  color: var(--text);
}

.panel-note {
  color: var(--muted);
  font-size: var(--font-size-small);
}

.option-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.option-row {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
