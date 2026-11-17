/**
 * T-0035 单测辅助：VFormJsonRenderer expose 面类型（与组件 defineExpose 对应）
 */
export interface VFormFieldCtrlLike {
  disabled: boolean
  fieldModel: unknown
  readonly $el?: HTMLElement
  setValue(value: unknown): void
  getValue(): unknown
}

export interface VFormJsonRendererExpose {
  setFormJson(json: unknown): void
  setFormData(data: Record<string, unknown> | null | undefined): void
  getFormData(needValidation: true): Promise<Record<string, unknown>>
  getFormData(needValidation?: false): Record<string, unknown>
  setFieldValue(name: string, value: unknown): void
  getFieldValue(name: string): unknown
  getWidgetRef(name: string): VFormFieldCtrlLike | null
  getFieldWidgets(): VFormFieldCtrlLike[]
  disableWidgets(list: Array<VFormFieldCtrlLike | null | undefined>): void
  enableWidgets(list: Array<VFormFieldCtrlLike | null | undefined>): void
  setGlobalDisabled(flag: boolean): void
  resetForm(): void
  validate(cb: (valid: boolean) => void): void
  formDataModel: Record<string, unknown>
}
