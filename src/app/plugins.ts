import type { App } from 'vue'
import { createPinia } from 'pinia'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

export { zhCn }

/**
 * 注册全局插件（仅注册 Pinia 状态管理库）
 * Element Plus 采用按需引入（unplugin-vue-components + ElementPlusResolver），严禁全量注册
 */
export function registerPlugins(app: App): void {
  const pinia = createPinia()
  app.use(pinia)
}
