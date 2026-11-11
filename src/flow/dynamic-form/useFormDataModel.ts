/**
 * 表单数据模型 composable（T-0035）
 *
 * 承载渲染层内部状态与数据装配 API（POC VFormJsonRenderer.vue:92-230 的
 * 生产化拆分）：formDataModel 播种/合并、compiledRules 编译、labelWidth 归一。
 *
 * 关键语义（与旧 vendored bundle 同构，必须单测锁定）：
 *  - setFormJson：清空 model 后按 options.defaultValue 深拷贝播种，
 *    再以 formConfig.__seedData 兜底播种缺失键（旧 common.js:72625-72630）
 *  - setFormData：只覆盖 model 中已存在的键，不新增键
 *    （旧 selfFormPage.spec.js:116-123 stand-in 语义；改语义会破坏
 *    绩效页面数据装配，任务卡 §3.2 明确要求单测锁定）
 *  - setFieldValue：同 setFormData 的 hasOwnProperty 守卫
 */
import { computed, reactive, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { convertRules } from './widgetRegistry'
import type { VFormDataModel, VFormFormConfig, VFormRule, VFormWidget } from './types'

export interface VFormFormDataModelApi {
  formConfig: Ref<VFormFormConfig>
  widgetList: Ref<VFormWidget[]>
  formDataModel: VFormDataModel
  globalDisabled: Ref<boolean>
  labelWidthPx: ComputedRef<string>
  compiledRules: ComputedRef<Record<string, VFormRule[]>>
  visibleWidgets(): VFormWidget[]
  setFormJson(json: VFormDocumentLike | null): void
  setFormData(data: Record<string, unknown> | null | undefined): void
  setFieldValue(name: string, value: unknown): void
  getFieldValue(name: string): unknown
}

interface VFormDocumentLike {
  formConfig?: VFormFormConfig
  widgetList?: VFormWidget[]
}

/** 创建渲染器实例专属的表单数据模型 */
export function createFormDataModel(): VFormFormDataModelApi {
  const formConfig = ref<VFormFormConfig>({})
  const widgetList = ref<VFormWidget[]>([])
  const formDataModel = reactive<VFormDataModel>({})
  const globalDisabled = ref(false)

  const labelWidthPx = computed(() => {
    const width = formConfig.value.labelWidth
    if (width == null || width === '') return 'auto'
    return typeof width === 'number' ? width + 'px' : width
  })

  const visibleWidgets = () =>
    (widgetList.value || []).filter((w) => !(w.options && w.options.hidden))

  // 收集所有字段 widget 的 async-validator 规则（el-form rules 扁平结构，POC :110-145）
  const compiledRules = computed(() => {
    const rules: Record<string, VFormRule[]> = {}
    const walk = (list: VFormWidget[] | undefined) => {
      ;(list || []).forEach((widget) => {
        if (!widget || !widget.type) return
        if (widget.type === 'table') {
          ;(widget.rows || []).forEach((row) =>
            (row.cols || []).forEach((col) => walk(col && col.widgetList))
          )
          return
        }
        if (widget.type === 'grid') {
          ;(widget.cols || []).forEach((col) => walk(col && col.widgetList))
          return
        }
        if (widget.type === 'tab') {
          ;(widget.tabs || []).forEach((pane) => walk(pane && pane.widgetList))
          return
        }
        if (widget.type === 'card' || widget.type === 'sub-form') {
          walk(widget.widgetList)
          return
        }
        const options = widget.options
        const name = options && options.name
        if (name && options && Array.isArray(options.rules) && options.rules.length > 0) {
          rules[name] = convertRules(options.rules)
        }
      })
    }
    walk(widgetList.value)
    return rules
  })

  /** setFormJson：重建表单结构并按 defaultValue/__seedData 播种（POC :150-190） */
  function setFormJson(json: VFormDocumentLike | null): void {
    formConfig.value = (json && json.formConfig) || {}
    widgetList.value = (json && json.widgetList) || []
    // 依据 VFormDesigner.common.js:72625-72630：未设置的字段以 defaultValue 初始化
    Object.keys(formDataModel).forEach((key) => delete formDataModel[key])
    const seed = (json && json.formConfig && json.formConfig.__seedData) || {}
    const walk = (list: VFormWidget[] | undefined) => {
      ;(list || []).forEach((widget) => {
        if (!widget || !widget.type) return
        if (widget.type === 'table') {
          ;(widget.rows || []).forEach((row) =>
            (row.cols || []).forEach((col) => walk(col && col.widgetList))
          )
          return
        }
        if (widget.type === 'grid') {
          ;(widget.cols || []).forEach((col) => walk(col && col.widgetList))
          return
        }
        if (widget.type === 'tab') {
          ;(widget.tabs || []).forEach((pane) => walk(pane && pane.widgetList))
          return
        }
        if (widget.type === 'card' || widget.type === 'sub-form') {
          walk(widget.widgetList)
          return
        }
        const options = widget.options
        const name = options && options.name
        if (name && options && !Object.prototype.hasOwnProperty.call(formDataModel, name)) {
          const defaultValue = options.defaultValue
          formDataModel[name] =
            defaultValue === undefined ? null : JSON.parse(JSON.stringify(defaultValue))
        }
      })
    }
    walk(widgetList.value)
    Object.keys(seed).forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(formDataModel, key)) {
        formDataModel[key] = JSON.parse(JSON.stringify(seed[key]))
      }
    })
  }

  /**
   * setFormData：按 key 合并进内部 model（POC :197-204）。
   * 旧 bundle 语义：仅覆盖 model 中已存在的键——不新增键。
   */
  function setFormData(data: Record<string, unknown> | null | undefined): void {
    if (!data) return
    Object.keys(formDataModel).forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        formDataModel[key] = JSON.parse(JSON.stringify(data[key]))
      }
    })
  }

  /** setFieldValue：单字段写入（hasOwnProperty 守卫，POC :222-226） */
  function setFieldValue(name: string, value: unknown): void {
    if (Object.prototype.hasOwnProperty.call(formDataModel, name)) {
      formDataModel[name] = value
    }
  }

  function getFieldValue(name: string): unknown {
    return formDataModel[name]
  }

  return {
    formConfig,
    widgetList,
    formDataModel,
    globalDisabled,
    labelWidthPx,
    compiledRules,
    visibleWidgets,
    setFormJson,
    setFormData,
    setFieldValue,
    getFieldValue
  }
}
