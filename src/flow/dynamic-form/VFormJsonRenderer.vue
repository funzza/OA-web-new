<template>
  <div class="vfj-renderer" :class="'vfj-size-' + (model.formConfig.value.size || 'default')">
    <el-form
      ref="formRef"
      :model="model.formDataModel"
      :rules="model.compiledRules.value"
      :label-width="model.labelWidthPx.value"
      :label-position="(model.formConfig.value.labelPosition as ElFormLabelPosition) || 'left'"
      :size="(model.formConfig.value.size as ElFormSize) || 'default'"
      :disabled="model.globalDisabled.value"
      @submit.prevent
    >
      <widget-node
        v-for="(widget, idx) in model.visibleWidgets()"
        :key="widget.id || idx"
        :widget="widget"
      />
    </el-form>
  </div>
</template>

<script setup lang="ts">
/**
 * 自研轻量渲染层入口：VFormJsonRenderer（T-0035，D6.4/D13）
 *
 * 渲染旧 VForm 设计器保存的 formJson（widgetList + formConfig），提供与旧
 * v-form-render 同构的核心 API，供绩效 V1/V2 页面迁移复用（T-0037~T-0041）。
 *
 * 与旧 vendored bundle 行为同构（均只读核对过）：
 *  - formDataModel 由 :form-data 合并而来，父组件数据不被污染
 *    （VFormDesigner.common.js:72625-72630）；
 *  - formChange 以内部 model 作为第 4 参触发（:72636-72639）；
 *  - getFormData(false) 同步返回内部 model 活引用，getFormData(true/无参)
 *    返回 Promise 且 validate 通过才 resolve（:72797-72799）；
 *  - setFormData 只覆盖 model 已存在键（见 useFormDataModel.ts，单测锁定）。
 *
 * 文档适配层（normalizeVFormDocument）由业务层在传入前调用，本组件不内嵌
 * 适配与任何 HTTP 调用（模板加载/保存由业务卡经各自 src/api/ 完成）。
 */
import { ref, watch } from 'vue'
import WidgetNode from './widgets/WidgetNode.vue'
import { createFormDataModel } from './useFormDataModel'
import { createWidgetRefs } from './widgetRefs'
import { provideVFormContext } from './context'
import { WIDGET_SUPPORT } from './widgetRegistry'
import type { VFormDocument, VFormFieldCtrl, VFormDataModel } from './types'

type ElFormLabelPosition = 'left' | 'right' | 'top'
type ElFormSize = '' | 'default' | 'small' | 'large'

const props = withDefaults(
  defineProps<{
    /** formJson 文档（建议先经 normalizeVFormDocument 补齐缺失 schema） */
    formJson?: VFormDocument | null
    /** 外部数据（按绑定名合并进内部 model，只覆盖已存在键） */
    formData?: Record<string, unknown> | null
    /** 联动选项数据源（旧 :option-data） */
    optionData?: Record<string, unknown>
  }>(),
  {
    formJson: null,
    formData: () => ({}),
    optionData: () => ({})
  }
)

const emit = defineEmits<{
  (
    e: 'formChange',
    fieldName: string,
    newValue: unknown,
    oldValue: unknown,
    formDataModel: VFormDataModel
  ): void
}>()

const formRef = ref<{ validate(cb: (valid: boolean) => void): void; resetFields(): void } | null>(
  null
)

const model = createFormDataModel()
const widgetRefs = createWidgetRefs()

// formChange(fieldName, newValue, oldValue, formModel)：与旧 bundle 广播一致
function handleFieldChange(fieldName: string, newValue: unknown, oldValue: unknown): void {
  emit('formChange', fieldName, newValue, oldValue, model.formDataModel)
}

provideVFormContext({
  formDataModel: model.formDataModel,
  formConfig: model.formConfig,
  globalDisabled: model.globalDisabled,
  optionData: props.optionData,
  registerWidgetRef: widgetRefs.register,
  handleFieldChange,
  support: WIDGET_SUPPORT
})

// ---- 与旧 v-form-render 同构的 API ----

function setFormJson(json: unknown): void {
  model.setFormJson(json as Parameters<typeof model.setFormJson>[0])
}

/** 只覆盖内部 model 已存在键（语义见 useFormDataModel.ts，单测锁定） */
function setFormData(data: Record<string, unknown> | null | undefined): void {
  model.setFormData(data)
}

/** getFormData(false) 同步返回内部 model 活引用；getFormData()/getFormData(true) 走校验 */
const getFormData = ((needValidation = true) => {
  if (!needValidation) return model.formDataModel
  return new Promise<VFormDataModel>((resolve, reject) => {
    formRef.value?.validate((valid: boolean) => {
      if (valid) resolve(model.formDataModel)
      else reject(new Error('表单校验未通过'))
    })
  })
}) as {
  (needValidation: true): Promise<VFormDataModel>
  (needValidation?: false): VFormDataModel
}

/** setFieldValue：单字段写入（hasOwnProperty 守卫，同 setFormData 语义） */
function setFieldValue(name: string, value: unknown): void {
  model.setFieldValue(name, value)
}

function getFieldValue(name: string): unknown {
  return model.getFieldValue(name)
}

function getWidgetRef(name: string): VFormFieldCtrl | null {
  return widgetRefs.get(name)
}

function getFieldWidgets(): VFormFieldCtrl[] {
  return widgetRefs.getAll()
}

/** 批量禁用/启用（旧 Report.vue:541-542 调用形态：widgetRef.disabled = bool） */
function disableWidgets(list: Array<VFormFieldCtrl | null | undefined>): void {
  widgetRefs.disable(list)
}

function enableWidgets(list: Array<VFormFieldCtrl | null | undefined>): void {
  widgetRefs.enable(list)
}

/** 全局只读：等价旧 prepareRuntimeDocument 逐 widget options.disabled=true */
function setGlobalDisabled(flag: boolean): void {
  model.globalDisabled.value = !!flag
}

function resetForm(): void {
  formRef.value?.resetFields()
}

function validate(cb: (valid: boolean) => void): void {
  formRef.value?.validate(cb)
}

watch(
  () => props.formJson,
  (json) => {
    if (json) {
      setFormJson(json)
      if (props.formData && Object.keys(props.formData).length > 0) {
        setFormData(props.formData)
      }
    }
  },
  { immediate: true }
)

watch(
  () => props.formData,
  (data) => {
    if (data) setFormData(data)
  },
  { deep: true, immediate: true }
)

defineExpose({
  setFormJson,
  setFormData,
  getFormData,
  setFieldValue,
  getFieldValue,
  getWidgetRef,
  getFieldWidgets,
  disableWidgets,
  enableWidgets,
  setGlobalDisabled,
  resetForm,
  validate,
  formDataModel: model.formDataModel
})
</script>

<style scoped lang="scss">
.vfj-renderer {
  border: 1px solid var(--form-table-border);
  border-radius: 4px;
  padding: 16px;
  background: var(--card);
  overflow-x: auto;
}

:deep(.vform-static-table) {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
</style>
