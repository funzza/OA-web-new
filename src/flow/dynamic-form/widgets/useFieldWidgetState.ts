/**
 * VForm FieldWidget 状态与模型绑定抽离（T-0104 减负）
 * 保持 100% 兼容旧 vendored bundle 行为，同时将 FieldWidget.vue 压至 < 280 有效行。
 */

import { computed, reactive, ref } from 'vue'
import type { CascaderValue } from 'element-plus'
import {
  buildFieldPlaceholder,
  resolveVFormAlertSeverity,
  resolveVFormDatePickerType,
  resolveVFormStaticText
} from '../../utils/fieldDisplayPure'
import { useVFormContext } from '../context'
import { useFieldCtrl } from '../useFieldCtrl'
import {
  buildStaticTextStyle,
  convertDateFormat,
  convertOptionItems,
  parseFiniteRatingNumber
} from '../widgetRegistry'
import type { UploadWidgetItem, VFormDataModel, VFormWidget } from '../types'

export function useFieldWidgetState(getWidget: () => VFormWidget) {
  const context = useVFormContext()
  const ctrlRef = ref<{ $el?: HTMLElement; focus?: () => void } | null>(null)
  const fallbackModel = reactive<VFormDataModel>({})
  const lastChangePrevValue = ref<unknown>(undefined)
  const hasLastPrevValue = ref(false)

  function setCtrlRef(el: unknown): void {
    ctrlRef.value = (el as { $el?: HTMLElement; focus?: () => void }) || null
  }

  const widgetOptions = computed(() => getWidget().options || {})
  const fieldName = computed(() => (widgetOptions.value.name as string | undefined) || undefined)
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
    widget: getWidget(),
    fieldName,
    fieldModel,
    baseDisabled: () =>
      Boolean((context && context.globalDisabled.value) || widgetOptions.value.disabled),
    getCtrlEl: () => ctrlRef.value
  })

  const isDisabled = computed(() =>
    Boolean(
      (context && context.globalDisabled.value) ||
      widgetOptions.value.disabled ||
      disabledState.value
    )
  )
  const isHidden = computed(() => Boolean(widgetOptions.value.hidden))
  const isRequired = computed(() => {
    const rules = widgetOptions.value.rules
    return Array.isArray(rules) && rules.some((r) => r && r.required)
  })
  const isStaticTextType = computed(() => {
    const type = getWidget().type
    return type === 'static-text' || type === 'text'
  })
  const isDateType = computed(() => ['date', 'date-range', 'daterange'].includes(getWidget().type))
  const isUploadType = computed(() => {
    const type = getWidget().type
    return type === 'file-upload' || type === 'picture-upload'
  })
  const datePickerType = computed(() =>
    resolveVFormDatePickerType(getWidget().type, widgetOptions.value)
  )
  const dateFormat = computed(() => convertDateFormat(widgetOptions.value))
  const staticTextContent = computed(() => resolveVFormStaticText(widgetOptions.value))
  const alertSeverity = computed(() => resolveVFormAlertSeverity(getWidget().type))
  const staticStyle = computed(() => buildStaticTextStyle(widgetOptions.value))

  const resolvedPlaceholder = computed(() =>
    buildFieldPlaceholder({
      key: fieldName.value,
      label: widgetOptions.value.label as string | undefined,
      placeholder: widgetOptions.value.placeholder as string | undefined,
      type: getWidget().type
    })
  )

  function onChange(value: unknown): void {
    const type = getWidget().type
    if (type === 'input' || type === 'textarea') {
      if (value !== fieldModel.value) {
        const prev = fieldModel.value
        fieldModel.value = value
        if (context && fieldName.value) context.handleFieldChange(fieldName.value, value, prev)
      }
      return
    }
    const prevValue = hasLastPrevValue.value ? lastChangePrevValue.value : fieldModel.value
    hasLastPrevValue.value = false
    if (context && fieldName.value) context.handleFieldChange(fieldName.value, value, prevValue)
  }

  function onModelInput(value: unknown): void {
    const prevValue = fieldModel.value
    lastChangePrevValue.value = prevValue
    hasLastPrevValue.value = true
    fieldModel.value = value
    const type = getWidget().type
    if (
      (type === 'input' || type === 'textarea') &&
      context &&
      fieldName.value &&
      value !== prevValue
    ) {
      context.handleFieldChange(fieldName.value, value, prevValue)
    }
  }

  const textModel = computed(() => (fieldModel.value == null ? '' : String(fieldModel.value)))
  const ratingModel = computed(() => parseFiniteRatingNumber(fieldModel.value))
  const radioModel = computed(() => fieldModel.value as string | number | boolean | undefined)
  const checkboxModel = computed(() => fieldModel.value as Array<string | number>)
  const cascaderModel = computed(() => fieldModel.value as CascaderValue | undefined)
  const colorModel = computed(() => fieldModel.value as string)
  const selectModel = computed(() => fieldModel.value as string | number | boolean | object | null)
  const switchModel = computed(() => fieldModel.value as boolean | string | number)
  const dateModel = computed(() => fieldModel.value as string | number | string[] | Date | null)
  const richModel = computed(() => fieldModel.value as string)
  const uploadModel = computed(() => fieldModel.value as UploadWidgetItem[] | null | undefined)

  return {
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
  }
}
