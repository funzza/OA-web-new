/**
 * 动态表单渲染层公共类型（T-0035，D6.4/D13）
 *
 * 类型口径：真实业务 formJson 高度收敛（widget 仅 type/id/options 三键、
 * options 仅 name/textContent，见 docs/phase0-flow-and-vform.md:494-500），
 * 而经文档适配层补齐后又携带 vendored schema 元数据（category/icon/labelWidth 等），
 * 因此 widget 与 options 均保留索引签名以透传任意旧文档键，已知键显式声明。
 */
import type { Ref } from 'vue'

/** widget 支持状态（POC widgetRegistry.js:17-21 口径） */
export type WidgetSupportStatus = 'mapped' | 'gap' | 'unsupported'

/** formJson 顶层结构（v-form-render :form-json 契约） */
export interface VFormDocument {
  formConfig?: VFormFormConfig
  widgetList?: VFormWidget[]
  [key: string]: unknown
}

/** formConfig（scaffold 仅 modelName/rulesName/performanceTemplateSchema 三键） */
export interface VFormFormConfig {
  modelName?: string
  refName?: string
  rulesName?: string
  labelWidth?: number | string
  labelPosition?: 'left' | 'right' | 'top'
  size?: '' | 'default' | 'small' | 'large'
  gutter?: number
  /** 旧 bundle 播种数据（setFormJson 兜底播种来源） */
  __seedData?: Record<string, unknown>
  [key: string]: unknown
}

/** widget options 已知键（其余键经索引签名透传，严禁在此收敛旧文档结构） */
export interface VFormWidgetOptions {
  /** 业务绑定名（formData model 键）；static-text/table-cell 等可为空串 */
  name?: string
  textContent?: string
  label?: string
  hidden?: boolean
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  placeholder?: string
  defaultValue?: unknown
  optionItems?: Array<{ label: unknown; value: unknown; disabled?: boolean }>
  options?: Array<Record<string, unknown>>
  rules?: Array<Record<string, unknown>>
  requiredHint?: string
  validationHint?: string
  colspan?: number
  rowspan?: number
  cellWidth?: string
  cellHeight?: string
  wordBreak?: boolean
  customClass?: string
  [key: string]: unknown
}

/** 表格容器行结构 */
export interface VFormTableRow {
  id?: string
  merged?: boolean
  cols?: VFormWidget[]
  [key: string]: unknown
}

/**
 * widget 节点：容器类（table/grid/tab/card/sub-form 等）带 rows/cols/tabs/widgetList
 * 子键之一，字段类带 options；类型按 widget.type 收敛由渲染层分支处理
 */
export interface VFormWidget {
  id?: string
  type: string
  category?: string
  icon?: string
  formItemFlag?: boolean
  internal?: boolean
  merged?: boolean
  options?: VFormWidgetOptions
  rows?: VFormTableRow[]
  cols?: VFormWidget[]
  tabs?: VFormWidget[]
  widgetList?: VFormWidget[]
  [key: string]: unknown
}

/** 内部表单数据模型（formDataModel，键为业务绑定名） */
export type VFormDataModel = Record<string, unknown>

/** async-validator 规则（VForm 与 Element Plus 同源，原样透传） */
export type VFormRule = Record<string, unknown>

/**
 * 字段控件 ref（旧 bundle fieldMixin registerToRefList 等价物；
 * fieldModel 为可读可写属性——旧 scoreFormValidation.js:340 直接读写）
 */
export interface VFormFieldCtrl {
  widget: VFormWidget
  name: string
  fieldModel: unknown
  disabled: boolean
  readonly $el: HTMLElement | undefined
  setValue(value: unknown): void
  getValue(): unknown
  focus(): void
  support: WidgetSupportStatus
}

/** 渲染层向下注入的上下文（POC provide('vfj') 的类型化版本） */
export interface VFormContext {
  formDataModel: VFormDataModel
  formConfig: Ref<VFormFormConfig>
  globalDisabled: Ref<boolean>
  optionData: Record<string, unknown>
  registerWidgetRef(name: string, ctrl: VFormFieldCtrl | null): void
  handleFieldChange(name: string, newValue: unknown, oldValue: unknown): void
  support: Record<string, WidgetSupportStatus>
}

/** 上传 widget 项模型（file-upload/picture-upload 字段值结构，T-0035） */
export interface UploadWidgetItem {
  name: string
  fileId?: number | string
  url?: string
}

/** formChange 事件负载（emit 四参：fieldName/newValue/oldValue/formDataModel） */
export interface VFormChangePayload {
  fieldName: string
  newValue: unknown
  oldValue: unknown
  formDataModel: VFormDataModel
}
