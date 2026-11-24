<template>
  <div v-show="!isHidden" class="vfj-field">
    <!-- static-text / text：无 form-item 包裹（VForm formItemFlag=false） -->
    <div v-if="isStaticTextType" class="vfj-static-text" :style="staticStyle">
      {{ staticTextContent }}
    </div>
    <div
      v-else-if="props.widget.type === 'html-text'"
      ref="htmlTextRef"
      class="vfj-html-text"
      v-html="sanitizedHtmlContent"
    ></div>
    <el-divider
      v-else-if="props.widget.type === 'divider'"
      :content-position="(widgetOptions.contentPosition as 'left' | 'center' | 'right') || 'center'"
      >{{ staticTextContent }}</el-divider
    >
    <!-- alert/info/error：POC 标 mapped 无分支的收敛实现（severity 映射） -->
    <el-alert
      v-else-if="alertSeverity"
      :title="staticTextContent"
      :type="alertSeverity"
      :closable="false"
      show-icon
    />

    <!-- 字段控件：统一 el-form-item 包裹，prop=绑定名以启用 rules -->
    <el-form-item
      v-else
      :prop="fieldName"
      :label="(widgetOptions.label as string) || ''"
      :required="isRequired"
    >
      <!-- input -->
      <el-input
        v-if="props.widget.type === 'input'"
        :ref="setCtrlRef"
        :model-value="textModel"
        :type="(widgetOptions.type as string) || 'text'"
        :placeholder="(widgetOptions.placeholder as string) || ''"
        :disabled="isDisabled"
        :readonly="widgetOptions.readonly || false"
        :title="isDisabled || widgetOptions.readonly ? textModel || undefined : undefined"
        :clearable="widgetOptions.clearable !== false"
        :show-password="Boolean(widgetOptions.showPassword)"
        :maxlength="widgetOptions.maxLength as number"
        :show-word-limit="!!widgetOptions.maxLength"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-input>

      <!-- textarea -->
      <el-input
        v-else-if="props.widget.type === 'textarea'"
        :ref="setCtrlRef"
        :model-value="textModel"
        type="textarea"
        :rows="(widgetOptions.rows as number) || 3"
        :placeholder="(widgetOptions.placeholder as string) || ''"
        :disabled="isDisabled"
        :readonly="widgetOptions.readonly || false"
        :title="isDisabled || widgetOptions.readonly ? textModel || undefined : undefined"
        :maxlength="widgetOptions.maxLength as number"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-input>

      <!-- number -->
      <el-input-number
        v-else-if="props.widget.type === 'number'"
        :ref="setCtrlRef"
        :model-value="ratingModel"
        :precision="widgetOptions.precision as number"
        :step="(widgetOptions.step as number) || 1"
        :min="(widgetOptions.min as number) ?? -Infinity"
        :max="(widgetOptions.max as number) ?? Infinity"
        :controls="widgetOptions.controls !== false"
        :disabled="isDisabled"
        :placeholder="(widgetOptions.placeholder as string) || ''"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-input-number>

      <!-- radio -->
      <el-radio-group
        v-else-if="props.widget.type === 'radio'"
        :ref="setCtrlRef"
        :model-value="radioModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      >
        <el-radio
          v-for="(opt, oi) in optionItems"
          :key="oi"
          :value="opt.value"
          :border="Boolean(widgetOptions.border)"
          >{{ opt.label }}</el-radio
        >
      </el-radio-group>

      <!-- checkbox -->
      <el-checkbox-group
        v-else-if="props.widget.type === 'checkbox'"
        :ref="setCtrlRef"
        :model-value="checkboxModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      >
        <el-checkbox
          v-for="(opt, oi) in optionItems"
          :key="oi"
          :value="opt.value"
          :border="Boolean(widgetOptions.border)"
          >{{ opt.label }}</el-checkbox
        >
      </el-checkbox-group>

      <!-- select -->
      <el-select
        v-else-if="props.widget.type === 'select'"
        :ref="setCtrlRef"
        :model-value="selectModel"
        :multiple="Boolean(widgetOptions.multiple)"
        :filterable="Boolean(widgetOptions.filterable)"
        :allow-create="Boolean(widgetOptions.allowCreate)"
        :clearable="widgetOptions.clearable !== false"
        :disabled="isDisabled"
        :placeholder="(widgetOptions.placeholder as string) || ''"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      >
        <el-option
          v-for="(opt, oi) in optionItems"
          :key="oi"
          :label="opt.label"
          :value="opt.value"
          :disabled="opt.disabled || false"
        ></el-option>
      </el-select>

      <!-- cascader -->
      <el-cascader
        v-else-if="props.widget.type === 'cascader'"
        :ref="setCtrlRef"
        :model-value="cascaderModel"
        :options="cascaderOptions"
        :disabled="isDisabled"
        :clearable="widgetOptions.clearable !== false"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-cascader>

      <!-- date / date-range（含旧别名 daterange，本卡修正 POC 漏判） -->
      <el-date-picker
        v-else-if="isDateType"
        :ref="setCtrlRef"
        :model-value="dateModel"
        :type="datePickerType"
        :format="dateFormat"
        :value-format="(widgetOptions.valueFormat as string) || dateFormat"
        :placeholder="(widgetOptions.placeholder as string) || '选择日期'"
        :disabled="isDisabled"
        :readonly="widgetOptions.readonly || false"
        :clearable="widgetOptions.clearable !== false"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-date-picker>

      <!-- switch -->
      <el-switch
        v-else-if="props.widget.type === 'switch'"
        :ref="setCtrlRef"
        :model-value="switchModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-switch>

      <!-- rate -->
      <el-rate
        v-else-if="props.widget.type === 'rate'"
        :ref="setCtrlRef"
        :model-value="ratingModel"
        :max="(widgetOptions.max as number) || 5"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-rate>

      <!-- slider -->
      <el-slider
        v-else-if="props.widget.type === 'slider'"
        :ref="setCtrlRef"
        :model-value="ratingModel"
        :min="(widgetOptions.min as number) || 0"
        :max="(widgetOptions.max as number) || 100"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-slider>

      <!-- color -->
      <el-color-picker
        v-else-if="props.widget.type === 'color'"
        :ref="setCtrlRef"
        :model-value="colorModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-color-picker>

      <!-- 富文本（D6.1 wangEditor + quill 兼容，本卡新增） -->
      <rich-editor-widget
        v-else-if="props.widget.type === 'rich-editor'"
        :ref="setCtrlRef"
        :model-value="richModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></rich-editor-widget>

      <!-- 文件/图片上传（复用既有上传链路，本卡新增） -->
      <upload-widget
        v-else-if="isUploadType"
        :ref="setCtrlRef"
        :model-value="uploadModel"
        :picture="props.widget.type === 'picture-upload'"
        :disabled="isDisabled"
        :accept="(widgetOptions.accept as string) || ''"
        :limit="(widgetOptions.limit as number) || 0"
        @update:model-value="onModelInput"
        @change="onChange"
      ></upload-widget>

      <!-- button（仅展示；旧 button 的 functions 脚本不执行） -->
      <el-button
        v-else-if="props.widget.type === 'button'"
        :ref="setCtrlRef"
        :type="(widgetOptions.type as ButtonType) || 'default'"
        :disabled="isDisabled"
      >
        {{ (widgetOptions.label as string) || '按钮' }}
      </el-button>

      <!-- 未支持类型（gap/unsupported）：明确提示而非静默失败 -->
      <el-alert
        v-else
        :title="'未支持的 widget 类型: ' + props.widget.type"
        type="warning"
        :closable="false"
        show-icon
      ></el-alert>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
/**
 * 字段控件渲染：VForm widget type → Element Plus 组件（T-0035）
 *
 * POC FieldWidget.vue 的 TS 生产化移植，兼容要点逐项对照旧 vendored bundle：
 *  - options.optionItems 为 {label,value} 数组，Element Plus 同名同构；
 *  - options.rules 为 async-validator 数组，经 convertRules 透传；
 *  - options.disabled/hidden/readonly/required 语义一致；
 *  - fieldModel 可写 computed 直读写 formDataModel 键（对齐旧 bundle
 *    字段级副本语义，旧 scoreFormValidation.js:340 直接读写 widgetRef.fieldModel）；
 *  - ref 登记经 useFieldCtrl（disableWidgets 可回写生效，核对表三）。
 * 本卡新增分支：rich-editor / file-upload / picture-upload / alert-info-error / text，
 * 并修正 POC `daterange` 别名漏判（与 date-range 同分支）。
 */
import { computed, reactive, ref } from 'vue'
import type { ButtonType, CascaderValue, DatePickerType } from 'element-plus'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import { useVFormContext } from '../context'
import { useFieldCtrl } from '../useFieldCtrl'
import {
  buildStaticTextStyle,
  convertDateFormat,
  convertOptionItems,
  parseFiniteRatingNumber
} from '../widgetRegistry'
import RichEditorWidget from './RichEditorWidget.vue'
import UploadWidget from './UploadWidget.vue'
import type { UploadWidgetItem, VFormDataModel, VFormWidget } from '../types'

const props = defineProps<{ widget: VFormWidget }>()
const context = useVFormContext()
const ctrlRef = ref<{ $el?: HTMLElement; focus?: () => void } | null>(null)
function setCtrlRef(el: unknown) {
  ctrlRef.value = (el as { $el?: HTMLElement; focus?: () => void }) || null
}

const widgetOptions = computed(() => props.widget.options || {})
const fieldName = computed(() => (widgetOptions.value.name as string | undefined) || undefined)
const fallbackModel = reactive<VFormDataModel>({})
const boundModel = computed(() => (context ? context.formDataModel : fallbackModel))

const fieldModel = computed({
  get: () => (fieldName.value ? boundModel.value[fieldName.value] : undefined),
  set: (value: unknown) => {
    if (fieldName.value) boundModel.value[fieldName.value] = value
  }
})

const optionItems = computed(
  () =>
    convertOptionItems(widgetOptions.value.optionItems) as Array<{
      label: string | number
      value: string | number | boolean
      disabled?: boolean
    }>
)
const cascaderOptions = computed(() => convertOptionItems(widgetOptions.value.options))

const { disabledState } = useFieldCtrl({
  widget: props.widget,
  fieldName,
  fieldModel,
  baseDisabled: () =>
    Boolean((context && context.globalDisabled.value) || widgetOptions.value.disabled),
  getCtrlEl: () => ctrlRef.value
})

const isDisabled = computed(() =>
  Boolean(
    (context && context.globalDisabled.value) || widgetOptions.value.disabled || disabledState.value
  )
)
const isHidden = computed(() => Boolean(widgetOptions.value.hidden))
const isRequired = computed(() => {
  const rules = widgetOptions.value.rules
  return Array.isArray(rules) && rules.some((r) => r && r.required)
})
const isStaticTextType = computed(
  () => props.widget.type === 'static-text' || props.widget.type === 'text'
)
const isDateType = computed(() => ['date', 'date-range', 'daterange'].includes(props.widget.type))
const isUploadType = computed(
  () => props.widget.type === 'file-upload' || props.widget.type === 'picture-upload'
)
const datePickerType = computed(
  () =>
    (props.widget.type === 'date-range' || props.widget.type === 'daterange'
      ? 'daterange'
      : (widgetOptions.value.type as string) || 'date') as DatePickerType
)
const dateFormat = computed(() => convertDateFormat(widgetOptions.value))
const staticTextContent = computed(() => {
  const o = widgetOptions.value
  return (o.textContent as string) || (o.title as string) || (o.label as string) || ''
})
const sanitizedHtmlContent = computed(() => sanitizeHtml(staticTextContent.value))
const htmlTextRef = ref<HTMLElement | null>(null)
useProtectedRichHtmlHydrator(htmlTextRef, sanitizedHtmlContent)
const alertSeverity = computed(() => {
  const map: Record<string, 'info' | 'warning' | 'error'> = {
    alert: 'warning',
    info: 'info',
    error: 'error'
  }
  return map[props.widget.type] || null
})
const staticStyle = computed(() => buildStaticTextStyle(widgetOptions.value))

const lastChangePrevValue = ref<unknown>(undefined)
const hasLastPrevValue = ref(false)

function onChange(value: unknown) {
  if (props.widget.type === 'input' || props.widget.type === 'textarea') {
    if (value !== fieldModel.value) {
      const prev = fieldModel.value
      fieldModel.value = value
      if (context && fieldName.value) {
        context.handleFieldChange(fieldName.value, value, prev)
      }
    }
    return
  }
  const prevValue = hasLastPrevValue.value ? lastChangePrevValue.value : fieldModel.value
  hasLastPrevValue.value = false
  if (context && fieldName.value) {
    context.handleFieldChange(fieldName.value, value, prevValue)
  }
}

const textModel = computed(() => (fieldModel.value == null ? '' : String(fieldModel.value)))
const ratingModel = computed(() => parseFiniteRatingNumber(fieldModel.value))
const radioModel = computed(() => fieldModel.value as string | number | boolean | undefined)
const checkboxModel = computed(() => fieldModel.value as Array<string | number>)
const cascaderModel = computed(() => fieldModel.value as CascaderValue | undefined)
const colorModel = computed(() => fieldModel.value as string)
type SelectFieldValue = string | number | boolean | object | null
const selectModel = computed(() => fieldModel.value as SelectFieldValue)
const switchModel = computed(() => fieldModel.value as boolean | string | number)
const dateModel = computed(() => fieldModel.value as string | number | string[] | Date | null)
const richModel = computed(() => fieldModel.value as string)
const uploadModel = computed(() => fieldModel.value as UploadWidgetItem[] | null | undefined)

function onModelInput(value: unknown) {
  const prevValue = fieldModel.value
  lastChangePrevValue.value = prevValue
  hasLastPrevValue.value = true
  fieldModel.value = value
  if (
    (props.widget.type === 'input' || props.widget.type === 'textarea') &&
    context &&
    fieldName.value &&
    value !== prevValue
  ) {
    context.handleFieldChange(fieldName.value, value, prevValue)
  }
}
</script>

<style scoped>
.vfj-field {
  margin-bottom: 4px;
}
.vfj-static-text {
  padding: 4px 0;
  line-height: 1.6;
}
</style>
