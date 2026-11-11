/**
 * 字段控件 ref 登记表（T-0035）
 *
 * 等价旧 bundle fieldMixin registerToRefList（POC VFormJsonRenderer.vue:237-254）：
 * FieldWidget 挂载时按绑定名登记控件引用，卸载时注销；渲染层 API
 * （getWidgetRef/getFieldWidgets/disableWidgets/enableWidgets）经本表读写。
 *
 * 工厂函数按渲染器实例隔离（旧 Report.vue:44-45 同页 vFormRef/vFormRef2
 * 双实例各自独立登记，模块级单例会串引用）。
 *
 * 本卡修正 POC 缺陷（核对表六-11）：POC 登记的 disabled 为静态快照且无回写
 * 通道，disableWidgets 疑似无 DOM 生效；生产化将登记对象整体 reactive 化，
 * FieldWidget 的禁用态 computed 读取 ctrl.disabled，使旧调用形态
 * `widgetRef.disabled = true`（旧 Report.vue:541-542）真实生效。
 */
import { reactive } from 'vue'
import type { VFormFieldCtrl } from './types'

export interface VFormWidgetRefs {
  register(name: string, ctrl: VFormFieldCtrl | null): void
  get(name: string): VFormFieldCtrl | null
  getAll(): VFormFieldCtrl[]
  disable(list: Array<VFormFieldCtrl | null | undefined>): void
  enable(list: Array<VFormFieldCtrl | null | undefined>): void
}

/** 创建一个渲染器实例专属的控件登记表 */
export function createWidgetRefs(): VFormWidgetRefs {
  const widgetRefs = reactive<Record<string, VFormFieldCtrl>>({})

  /** 按绑定名登记控件引用；ctrl 传 null 注销（POC :237-241 行为） */
  function register(name: string, ctrl: VFormFieldCtrl | null): void {
    if (!name) return
    if (ctrl) {
      widgetRefs[name] = ctrl
    } else {
      delete widgetRefs[name]
    }
  }

  /** 按绑定名取字段控件 ref，缺省返回 null（POC :233-235） */
  function get(name: string): VFormFieldCtrl | null {
    return widgetRefs[name] || null
  }

  /** 全部已登记字段控件（POC :244-246） */
  function getAll(): VFormFieldCtrl[] {
    return Object.keys(widgetRefs).map((key) => widgetRefs[key])
  }

  /** 批量禁用：接受控件 ref 列表（旧 Report.vue:541-542 调用形态：ref.disabled = true） */
  function disable(list: Array<VFormFieldCtrl | null | undefined>): void {
    list.forEach((item) => {
      if (item) item.disabled = true
    })
  }

  /** 批量启用（同上形态） */
  function enable(list: Array<VFormFieldCtrl | null | undefined>): void {
    list.forEach((item) => {
      if (item) item.disabled = false
    })
  }

  return { register, get, getAll, disable, enable }
}
