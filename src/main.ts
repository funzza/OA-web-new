import { createApp } from 'vue'
import App from './App.vue'
import { registerPlugins } from './app/plugins'
import { router } from './app/router'
import { setupGuards } from './app/guards'
import { setupAppHttpHooks, setupGlobalErrorCapture } from './core/setup'
import { hydrateFromNativeSecureStorage, registerFileNameResolver } from '@/core/platform'
import { getFileNameApi } from '@/api/file'

// 先显式导入 Element Plus 基础样式，确保后续 index.scss 与 element-theme 具有覆盖最高优先级
import 'element-plus/theme-chalk/base.css'
import './styles/index.scss'

/**
 * 异步启动引导（T-0082 平台薄适配层接线）：
 * 1. 挂载前一次性预热原生安全存储（Web 环境零延迟微任务直通，原生壳下批量载入同步内存镜像），
 *    确保冷启动深链直入时路由守卫读取到的会话状态完整（SB-02）；
 * 2. 注册平台层文件名解析器：免登下载通道缺省文件名时按 fileId 回源查询真实名称；
 * 3. 保持原有 createApp / 插件 / 守卫 / 挂载顺序完全不变。
 */
async function bootstrap(): Promise<void> {
  try {
    await hydrateFromNativeSecureStorage()
  } catch (err: unknown) {
    // 原生安全存储预热失败时容错降级，确保绝不阻断应用挂载导致白屏
    console.error('[oa-web] 原生安全存储预热失败，已降级启动：', err)
  }
  registerFileNameResolver(getFileNameApi)

  const app = createApp(App)

  registerPlugins(app)
  setupGuards(router)
  setupAppHttpHooks(router)
  setupGlobalErrorCapture(app)
  app.use(router)

  app.mount('#app')
}

void bootstrap()
