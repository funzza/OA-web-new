import type { ComputedRef, InjectionKey } from 'vue'

/**
 * FlowShell 只读态上下文注入键：
 * 当 FlowShell 处于非编辑态（state.isFormEdit === false）时向子级 FlowSection 广播，
 * 统一抑制只读/归档页上的「待填写 / 待填 N 项」状态胶囊。
 */
export const FLOW_READONLY_KEY: InjectionKey<ComputedRef<boolean>> = Symbol('oa-flow-readonly')
