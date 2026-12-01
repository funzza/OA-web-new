<template>
  <div v-show="!isHidden" class="vfj-field">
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
    <el-alert
      v-else-if="alertSeverity"
      :title="staticTextContent"
      :type="alertSeverity"
      :closable="false"
      show-icon
    />

    <el-form-item
      v-else
      :prop="fieldName"
      :label="(widgetOptions.label as string) || ''"
      :required="isRequired"
    >
      <el-input
        v-if="props.widget.type === 'input'"
        :ref="setCtrlRef"
        :model-value="textModel"
        :type="(widgetOptions.type as string) || 'text'"
        :placeholder="resolvedPlaceholder"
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

      <el-input
        v-else-if="props.widget.type === 'textarea'"
        :ref="setCtrlRef"
        :model-value="textModel"
        type="textarea"
        :rows="(widgetOptions.rows as number) || 3"
        :placeholder="resolvedPlaceholder"
        :disabled="isDisabled"
        :readonly="widgetOptions.readonly || false"
        :title="isDisabled || widgetOptions.readonly ? textModel || undefined : undefined"
        :maxlength="widgetOptions.maxLength as number"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-input>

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
        :placeholder="resolvedPlaceholder"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-input-number>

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

      <el-select
        v-else-if="props.widget.type === 'select'"
        :ref="setCtrlRef"
        :model-value="selectModel"
        :multiple="Boolean(widgetOptions.multiple)"
        :filterable="Boolean(widgetOptions.filterable)"
        :allow-create="Boolean(widgetOptions.allowCreate)"
        :clearable="widgetOptions.clearable !== false"
        :disabled="isDisabled"
        :placeholder="resolvedPlaceholder"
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

      <el-date-picker
        v-else-if="isDateType"
        :ref="setCtrlRef"
        :model-value="dateModel"
        :type="datePickerType"
        :format="dateFormat"
        :value-format="(widgetOptions.valueFormat as string) || dateFormat"
        :placeholder="resolvedPlaceholder"
        :disabled="isDisabled"
        :readonly="widgetOptions.readonly || false"
        :clearable="widgetOptions.clearable !== false"
        class="vfj-full-width"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-date-picker>

      <el-switch
        v-else-if="props.widget.type === 'switch'"
        :ref="setCtrlRef"
        :model-value="switchModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-switch>

      <el-rate
        v-else-if="props.widget.type === 'rate'"
        :ref="setCtrlRef"
        :model-value="ratingModel"
        :max="(widgetOptions.max as number) || 5"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-rate>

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

      <el-color-picker
        v-else-if="props.widget.type === 'color'"
        :ref="setCtrlRef"
        :model-value="colorModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></el-color-picker>

      <rich-editor-widget
        v-else-if="props.widget.type === 'rich-editor'"
        :ref="setCtrlRef"
        :model-value="richModel"
        :disabled="isDisabled"
        @update:model-value="onModelInput"
        @change="onChange"
      ></rich-editor-widget>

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

      <el-button
        v-else-if="props.widget.type === 'button'"
        :ref="setCtrlRef"
        :type="(widgetOptions.type as ButtonType) || 'default'"
        :disabled="isDisabled"
      >
        {{ (widgetOptions.label as string) || '按钮' }}
      </el-button>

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
 * VForm 字段控件渲染（T-0035 / T-0104 展示净化减负）
 * 默认 placeholder 经 buildFieldPlaceholder 剥离 label 尾部括号单位；状态绑定收口至 useFieldWidgetState。
 */
import { computed, ref } from 'vue'
import type { ButtonType } from 'element-plus'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import RichEditorWidget from './RichEditorWidget.vue'
import UploadWidget from './UploadWidget.vue'
import { useFieldWidgetState } from './useFieldWidgetState'
import type { VFormWidget } from '../types'

const props = defineProps<{ widget: VFormWidget }>()
const htmlTextRef = ref<HTMLElement | null>(null)

const {
  setCtrlRef,
  widgetOptions,
  fieldName,
  optionItems,
  cascaderOptions,
  isDisabled,
  isHidden,
  isRequired,
  isStaticTextType,
  isDateType,
  isUploadType,
  datePickerType,
  dateFormat,
  staticTextContent,
  alertSeverity,
  staticStyle,
  resolvedPlaceholder,
  onChange,
  onModelInput,
  textModel,
  ratingModel,
  radioModel,
  checkboxModel,
  cascaderModel,
  colorModel,
  selectModel,
  switchModel,
  dateModel,
  richModel,
  uploadModel
} = useFieldWidgetState(() => props.widget)

const sanitizedHtmlContent = computed(() => sanitizeHtml(staticTextContent.value))
useProtectedRichHtmlHydrator(htmlTextRef, sanitizedHtmlContent)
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
