/**
 * @wangeditor/editor-for-vue 模块类型声明（任务卡 T-0020）
 *
 * 背景：该包 package.json 的 exports 未提供 types 条件（types 指向 dist/src/index.d.ts），
 * TypeScript 在 moduleResolution: bundler 下无法经 exports 解析到声明文件，
 * 故按包内 dist/src/components/Editor.vue.d.ts 与 Toolbar.vue.d.ts 的真实形状补齐声明，
 * 保证 vue-tsc 构建可通过（不引入 any，也不修改第三方包）。
 *
 * 注意：本文件为全局脚本文本（无顶层 import/export），
 * 顶层 import 会使 declare module 退化为模块增强而无法修复解析失败。
 */

declare module '@wangeditor/editor-for-vue' {
  import type { DefineComponent } from 'vue'
  import type { IEditorConfig, IDomEditor, IToolbarConfig } from '@wangeditor/editor'

  /** Editor 组件属性（对照包内 Editor.vue.d.ts） */
  export interface WangEditorProps {
    /** 编辑器模式（default / simple） */
    mode?: string
    /** 编辑器默认内容（slate 结构，本模块不使用） */
    defaultContent?: unknown[]
    /** 编辑器默认 HTML */
    defaultHtml?: string
    /** 编辑器默认配置 */
    defaultConfig?: Partial<IEditorConfig>
    /** 富文本内容（v-model） */
    modelValue?: string
  }

  /** Toolbar 组件属性（对照包内 Toolbar.vue.d.ts） */
  export interface WangToolbarProps {
    /** 编辑器实例（由 Editor 的 onCreated 事件提供） */
    editor?: IDomEditor | null
    /** 编辑器模式 */
    mode?: string
    /** 工具栏默认配置 */
    defaultConfig?: Partial<IToolbarConfig>
  }

  export const Editor: DefineComponent<WangEditorProps, Record<string, never>, unknown>
  export const Toolbar: DefineComponent<WangToolbarProps, Record<string, never>, unknown>
}
