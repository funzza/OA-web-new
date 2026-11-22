import { createApp } from 'vue'
import App from './App.vue'
import { registerPlugins } from './app/plugins'
import { router } from './app/router'
import { setupGuards } from './app/guards'
import { setupAppHttpHooks, setupGlobalErrorCapture } from './core/setup'

// 先显式导入 Element Plus 基础样式，确保后续 index.scss 与 element-theme 具有覆盖最高优先级
import 'element-plus/theme-chalk/base.css'
import './styles/index.scss'

const app = createApp(App)

registerPlugins(app)
setupGuards(router)
setupAppHttpHooks(router)
setupGlobalErrorCapture(app)
app.use(router)

app.mount('#app')
