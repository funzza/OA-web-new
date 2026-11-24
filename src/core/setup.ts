/**
 * 核心基础设施与全局应用接线初始化
 * 依据 D18 机器门禁：HTTP 拦截器与钩子配置收口于 src/core/ 内部完成
 */

import type { App } from 'vue'
import { ElMessage } from 'element-plus'
import type { Router } from 'vue-router'
import { configureRemoteLogoutHandler, useAuthStore } from '@/stores/auth'
import { installGlobalErrorCapture } from './feedback'
import { configureHttpHooks } from './http'
import { isPathSegmentMatched } from './permission'
import { sanitizeRedirect } from './utils/safeRedirect'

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
  // SEC-033：跨标签被动登出时撤离当前受保护页面回跳登录页（已在 /auth/* 分段内不重复跳转）
  configureRemoteLogoutHandler(() => {
    const currentPath = router.currentRoute.value.path
    if (!isPathSegmentMatched(currentPath, '/auth')) {
      void router.replace('/auth/login')
    }
  })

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
        // SEC-021：大小写无关分段判断 /auth 并净化 redirect，杜绝 /AUTH/login 叠套与非法重定向
        const safeCurrent = sanitizeRedirect(current, '')
        const redirectQuery =
          safeCurrent && safeCurrent !== '/' && !isPathSegmentMatched(safeCurrent, '/auth')
            ? `?redirect=${encodeURIComponent(safeCurrent)}`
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
