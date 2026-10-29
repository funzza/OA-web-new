import type { App } from 'vue'
import { createPinia } from 'pinia'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { permissionDirective } from '@/core/permission'

export { zhCn }

/**
 * 注册全局插件（Pinia 与 v-permission 指令）
 * Element Plus 采用按需引入（unplugin-vue-components + ElementPlusResolver），严禁全量注册
 */
export function registerPlugins(app: App): void {
  const pinia = createPinia()
  app.use(pinia)
  app.directive('permission', permissionDirective)
}
