/**
 * 模板管理页弹窗组关闭面（T-0041 B2 返工拆出）
 *
 * 自 `views/TemplatesView.vue` 拆出：五个 overlay 的关闭转发。拆出原因有两条：
 * 1. D18 单文件 ≤400 有效行（视图追加关闭面后已 411 行，需先拆分再增长）；
 * 2. 两个**必须遵守的写法**值得单独成文件并在 JSDoc 钉住，二者都已被
 *    `templates-view.spec.ts` 的 B2 用例实测发现过：
 *    - 处理器必须在 setup 期创建后以**字符串字面量**绑定。Vue 编译器会把
 *      `@x="closeIfHidden(f)"` 这类表达式编译成 `$event => closeIfHidden(f)`：
 *      只求值并返回内层闭包、**从不调用它**，关闭因此完全失效。
 *    - 判定方向不能写成 `!v || close()`：v 为 false 时 `!v` 为真会短路，
 *      close 永不执行。
 *
 * 关闭语义对齐旧 `:visible.sync` 的关闭方向：只在传回 false 时需要页面动作
 * （旧 `Templates.vue:402,440,479,571`），打开由页面自身入口驱动。
 */
import type { Ref } from 'vue'
import type { UseTemplateLifecycleReturn } from './useTemplateLifecycle'
import type { UseTemplatePresetsReturn } from './useTemplatePresets'
import type { UseTemplatePushReturn } from './useTemplatePush'
import type { UseTemplateSourcesReturn } from './useTemplateSources'

/** 关闭面依赖：四个 composable 的 close 入口 + 页面持有的抽屉可见性 */
export interface TemplateOverlayCloseDeps {
  lifecycle: Pick<UseTemplateLifecycleReturn, 'close'>
  push: Pick<UseTemplatePushReturn, 'close'>
  presets: Pick<UseTemplatePresetsReturn, 'closeModal'>
  sources: Pick<UseTemplateSourcesReturn, 'close'>
  /** 详情抽屉可见性（页面 ref；模板中会被自动解包，故必须经函数赋值） */
  detailVisible: Ref<boolean>
}

/** 五个 overlay 的关闭处理器（供模板以字符串字面量绑定） */
export interface TemplateOverlayCloseHandlers {
  handleDetailVisibleChange(visible: boolean): void
  handleLifecycleVisibleChange(visible: boolean): void
  handlePushVisibleChange(visible: boolean): void
  handlePresetModalVisibleChange(visible: boolean): void
  handleSourcesVisibleChange(visible: boolean): void
}

/** 仅受理关闭方向的转发工厂 */
function closeIfHidden(close: () => void): (visible: boolean) => void {
  return (visible: boolean) => {
    if (!visible) close()
  }
}

export function createOverlayCloseHandlers(
  deps: TemplateOverlayCloseDeps
): TemplateOverlayCloseHandlers {
  return {
    /**
     * 详情抽屉：`detailVisible` 是 `<script setup>` 顶层 ref，模板表达式中会被
     * 自动解包为布尔值，直接写 `detailVisible.value = v` 运行期抛
     * "Cannot create property 'value' on boolean"，故必须经本函数赋值。
     */
    handleDetailVisibleChange(visible: boolean): void {
      deps.detailVisible.value = visible
    },
    handleLifecycleVisibleChange: closeIfHidden(deps.lifecycle.close),
    handlePushVisibleChange: closeIfHidden(deps.push.close),
    handlePresetModalVisibleChange: closeIfHidden(deps.presets.closeModal),
    handleSourcesVisibleChange: closeIfHidden(deps.sources.close)
  }
}
