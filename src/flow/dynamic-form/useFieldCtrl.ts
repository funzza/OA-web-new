/**
 * 字段控件 ref 构造与登记（T-0035）
 *
 * 等价 POC FieldWidget.vue:284-314 的 onMounted 注册逻辑，抽取为 composable：
 * - 登记对象整体 reactive 化，`disabled` 可被 disableWidgets/enableWidgets
 *   回写并驱动 FieldWidget 禁用态（本卡修正 POC 静态快照缺陷）；
 * - fieldModel 经 getter/setter 桥接 FieldWidget 的可写 computed（对齐旧
 *   bundle 字段级 fieldModel 副本语义，旧 scoreFormValidation.js:340 直接读写）；
 * - onMounted 登记 / onBeforeUnmount 注销（旧 bundle registerToRefList 语义）。
 */
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { Ref } from 'vue'
import { WIDGET_SUPPORT } from './widgetRegistry'
import { useVFormContext } from './context'
import type { VFormFieldCtrl, VFormWidget } from './types'

export interface VFieldCtrlOptions {
  widget: VFormWidget
  /** 绑定名（options.name，可为空） */
  fieldName: Ref<string | undefined>
  /** 与父 model 双向绑定的可写 computed */
  fieldModel: Ref<unknown>
  /** 基础禁用态取值（globalDisabled || options.disabled；不含 ctrl 自身通道，避免初始化环） */
  baseDisabled: () => boolean
  /** 当前控件组件实例（el-input 等），取 $el 与 focus 用 */
  getCtrlEl: () => { $el?: HTMLElement; focus?: () => void } | null
}

export function useFieldCtrl(options: VFieldCtrlOptions): {
  ctrl: VFormFieldCtrl
  /** API 禁用回写通道：disableWidgets/enableWidgets 经 ctrl.disabled 驱动 */
  disabledState: Ref<boolean>
} {
  const context = useVFormContext()
  const support = WIDGET_SUPPORT[options.widget.type] || 'unsupported'
  // 初始值对齐旧 bundle 注册快照语义（旧 FieldWidget 注册 disabled: isDisabled.value）
  const disabledState = ref(options.baseDisabled())

  // reactive 对象上的 getter/setter 与读取时求值：fieldModel/$el/disabled
  // 桥接外部可写源；类型按 VFormFieldCtrl 口径收口
  const ctrl: VFormFieldCtrl = reactive<VFormFieldCtrl>({
    widget: options.widget,
    name: options.fieldName.value || '',
    get fieldModel() {
      return options.fieldModel.value
    },
    set fieldModel(value: unknown) {
      options.fieldModel.value = value
    },
    get disabled() {
      return disabledState.value
    },
    set disabled(value: boolean) {
      disabledState.value = value
    },
    get $el() {
      const instance = options.getCtrlEl()
      return instance ? instance.$el : undefined
    },
    setValue(value: unknown) {
      options.fieldModel.value = value
    },
    getValue() {
      return options.fieldModel.value
    },
    focus() {
      const instance = options.getCtrlEl()
      if (instance && typeof instance.focus === 'function') instance.focus()
    },
    support
  })

  onMounted(() => {
    const name = options.fieldName.value
    if (context && name) context.registerWidgetRef(name, ctrl)
  })

  onBeforeUnmount(() => {
    const name = options.fieldName.value
    if (context && name) context.registerWidgetRef(name, null)
  })

  return { ctrl, disabledState }
}
