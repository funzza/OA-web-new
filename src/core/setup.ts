/**
 * 核心基础设施与全局应用接线初始化
 * 依据 D18 机器门禁：HTTP 拦截器与钩子配置收口于 src/core/ 内部完成
 */

import type { App } from 'vue'
import { ElMessage } from 'element-plus'
import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { installGlobalErrorCapture } from './feedback'
import { configureHttpHooks } from './http'

/**
 * 初始化全局运行时异常捕获（Vue errorHandler + window error / unhandledrejection）
 * 仅写入纯内存脱敏环形缓存，供问题报错弹窗一键附带诊断上下文
 */
export function setupGlobalErrorCapture(app?: App): () => void {
  return installGlobalErrorCapture(app)
}

/**
 * 初始化全局 HTTP 外部钩子（Token 注入、未登录登出、无权限跳转与错误提示）
 */
export function setupAppHttpHooks(router: Router): void {
  configureHttpHooks({
    getToken: () => {
      try {
        const auth = useAuthStore()
        return auth.token
      } catch {
        return null
      }
    },
    onUnauthorized: () => {
      try {
        const auth = useAuthStore()
        void auth.logout(false)
        const current = router.currentRoute.value.fullPath
        const redirectQuery =
          current && current !== '/' && !current.startsWith('/auth')
            ? `?redirect=${encodeURIComponent(current)}`
            : ''
        void router.push(`/auth/login${redirectQuery}`)
      } catch {
        // 容错兜底
      }
    },
    onForbidden: () => {
      void router.push('/auth/noauth')
    },
    notifyError: (msg: string) => {
      ElMessage.error(msg)
    }
  })
}
