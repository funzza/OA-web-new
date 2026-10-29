import { createApp } from 'vue'
import App from './App.vue'
import { router } from './app/router'
import { registerPlugins } from './app/plugins'

// 先显式导入 Element Plus 基础样式，确保后续 index.scss 与 element-theme 具有覆盖最高优先级
import 'element-plus/theme-chalk/base.css'
import './styles/index.scss'

const app = createApp(App)

registerPlugins(app)
app.use(router)

app.mount('#app')
