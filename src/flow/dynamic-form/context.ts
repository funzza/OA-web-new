/**
 * 渲染层上下文注入（T-0035）
 *
 * POC provide('vfj')（VFormJsonRenderer.vue:292-300）的类型化版本：
 * Symbol 键保证跨实例隔离与类型推导；FieldWidget 经 useVFormContext
 * 读取 model/config 并回写控件登记与 formChange。
 */
import { inject, provide } from 'vue'
import type { InjectionKey } from 'vue'
import type { VFormContext } from './types'

export const VFJ_CONTEXT_KEY: InjectionKey<VFormContext> = Symbol('vfj')

/** 渲染器入口调用：注入上下文 */
export function provideVFormContext(context: VFormContext): void {
  provide(VFJ_CONTEXT_KEY, context)
}

/** 字段控件调用：读取上下文；脱离渲染器独立挂载时返回 null（容忍单测环境） */
export function useVFormContext(): VFormContext | null {
  return inject(VFJ_CONTEXT_KEY, null)
}
