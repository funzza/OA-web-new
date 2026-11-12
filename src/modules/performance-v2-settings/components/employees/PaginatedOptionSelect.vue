<template>
  <div class="paginated-option-select">
    <el-select
      v-model="selectValue"
      class="paginated-option-select__input"
      :placeholder="placeholder"
      :clearable="clearable"
      :filterable="filterable"
      :disabled="disabled"
      @change="handleSelect"
    >
      <el-option
        v-for="item in options"
        :key="item.key"
        :label="item.label"
        :value="item.value"
        :disabled="!item.selectable"
      ></el-option>
      <el-option
        v-if="state.hasNext"
        :key="loadMoreValue"
        :label="state.loading ? '加载中…' : loadMoreLabel"
        :value="loadMoreValue"
      ></el-option>
    </el-select>
    <div v-if="state.loadError" class="option-status-line">
      <span class="option-status-error">{{ loadErrorText }}</span>
      <el-button type="primary" text size="small" @click="emit('retry')">重试</el-button>
    </div>
    <div v-else-if="state.dataInvalid" class="option-status-line">
      <span class="option-status-error">{{ dataInvalidText }}</span>
      <el-button type="primary" text size="small" @click="emit('retry')">重试</el-button>
    </div>
    <div v-else-if="exhausted && selectableCount === 0" class="option-status-line">
      <span class="option-status-muted">{{ emptyHintText }}</span>
      <slot name="extra-action"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 分页选项下拉（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :156-270 的"考核表模板/个人方案"两个同构下拉（含"加载更多"伪选项与
 * 下方状态行）抽出的共享展示组件（只读参照 76d3468 基准），供编辑器与
 * 批量弹窗复用；选项状态与请求管道由 composables/useOptionList.ts 承接。
 *
 * 选择值拦截（旧 handleTemplateSelect/handleSchemeSelect :1178-1193,
 * :1231-1243）：
 * - "加载更多"伪选项绝不变为已提交选择：恢复此前真实选择并触发
 *   load-more 请求下一页；
 * - 不可用哨兵（禁用的"本期尚未启用"行）绝不变为已提交选择：恢复此前
 *   真实选择且不发起任何请求；
 * - 真实选择提交该行 enabledVersionId。
 */
import { computed, ref, watch } from 'vue'
import { isUnavailableOptionValue } from '../../models/template-scheme-options'
import { optionsExhausted, selectableOptionCount } from '../../models/template-scheme-options'
import type { MappedOption, OptionState } from '../../models/template-scheme-options'

const props = withDefaults(
  defineProps<{
    /** 选中值（v-model；真实选择值为行的 enabledVersionId） */
    modelValue: unknown
    /** 选项加载状态（useOptionList.state） */
    state: OptionState
    /** 选项列表（useOptionList.optionsView，含保留提示行） */
    options: MappedOption[]
    /** "加载更多"伪选项哨兵值（LOAD_MORE_TEMPLATES_VALUE / LOAD_MORE_SCHEMES_VALUE） */
    loadMoreValue: string
    /** "加载更多"伪选项文案（旧 '加载更多模板…' / '加载更多方案…'） */
    loadMoreLabel: string
    /** 占位文案 */
    placeholder?: string
    /** 是否禁用 */
    disabled?: boolean
    /** 是否可清空（旧 clearable） */
    clearable?: boolean
    /** 是否可搜索（旧 filterable） */
    filterable?: boolean
    /** 读取失败状态行文案（旧 '模板选项加载失败，请重试' 等） */
    loadErrorText: string
    /** 数据异常状态行文案（旧 '模板选项返回数据异常，请重试' 等） */
    dataInvalidText: string
    /** 全无可用选项的提示文案（旧 :191/:262） */
    emptyHintText: string
  }>(),
  {
    placeholder: '请选择',
    disabled: false,
    clearable: true,
    filterable: true
  }
)

const emit = defineEmits<{
  /** 真实选择提交（v-model） */
  (e: 'update:modelValue', value: unknown): void
  /** 真实选择的原始值上抛（= update:modelValue 的值，页面无需重复处理） */
  (e: 'select', value: unknown): void
  /** "加载更多"伪选项触发（页面调 useOptionList.load(false)） */
  (e: 'load-more'): void
  /** 状态行重试按钮（页面调 useOptionList.reload()） */
  (e: 'retry'): void
}>()

/** el-select model-value 的可接受形态（哨兵/启用版本 id 均落此联合） */
type SelectDisplayValue = string | number | boolean | Record<string, unknown> | null | undefined

/** 下拉当前显示值（外部真实选择经 watch 同步；哨兵值不进入此值） */
const selectValue = ref<SelectDisplayValue>(props.modelValue as SelectDisplayValue)
/** 最近一次提交的真实选择（旧 lastTemplateSelection/lastSchemeSelection 机制） */
let lastCommitted: unknown = props.modelValue

watch(
  () => props.modelValue,
  (value) => {
    selectValue.value = value as SelectDisplayValue
    lastCommitted = value
  }
)

/**
 * 选择值拦截（旧 handleTemplateSelect :1178-1193，方案侧同构）。哨兵与
 * 伪选项从不提交：恢复 lastCommitted 使 el-select 显示同步回真实选择。
 */
function handleSelect(value: unknown): void {
  if (value === props.loadMoreValue) {
    selectValue.value = lastCommitted as SelectDisplayValue
    emit('load-more')
    return
  }
  if (isUnavailableOptionValue(value)) {
    selectValue.value = lastCommitted as SelectDisplayValue
    return
  }
  selectValue.value = value as SelectDisplayValue
  lastCommitted = value
  emit('update:modelValue', value)
  emit('select', value)
}

const exhausted = computed(() => optionsExhausted(props.state))
const selectableCount = computed(() => selectableOptionCount(props.state))
</script>

<style scoped>
.paginated-option-select__input {
  width: 100%;
}

.option-status-line {
  margin-top: 4px;
  font-size: var(--font-size-mini);
}

.option-status-error {
  color: var(--red);
}

.option-status-muted {
  color: var(--muted);
}
</style>
