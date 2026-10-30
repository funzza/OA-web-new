/**
 * 全局路由鉴权守卫
 * 依据：docs/tasks/T-0003.md §3.6 与 docs/decisions.md (D15)
 */

import type { Router } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  isIgnoreLoginRoute,
  isRouteAuthed,
  isSessionInvalidError,
  normalizeRoutePath
} from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

let isRecoveringSession = false
let sessionRecoveryPromise: Promise<void> | null = null

export function setupGuards(router: Router): void {
  router.beforeEach(async (to, _from, next) => {
    const authStore = useAuthStore()
    const normPath = normalizeRoutePath(to.path)

    // 1. 免登白名单优先判定（大小写不敏感匹配 /auth/*、/notLoginOnlineFilePreview/*）
    const isPublic =
      isIgnoreLoginRoute(to.path) ||
      to.meta?.requiresAuth === false ||
      normPath.startsWith('/auth') ||
      normPath.startsWith('/notloginonlinefilepreview')

    if (isPublic) {
      // 若已登录用户主动访问 /auth/login，自动回跳工作台首页
      if (
        (normPath === '/auth/login' || normPath === '/auth') &&
        authStore.token &&
        authStore.isLogend
      ) {
        return next('/index/mfindex')
      }
      return next()
    }

    // 2. 检查本地会话凭据
    const isLogined = Boolean(authStore.token && authStore.isLogend)
    if (!isLogined) {
      const redirect = to.fullPath
      return next({
        path: '/auth/login',
        query: redirect && redirect !== '/' ? { redirect } : undefined
      })
    }

    // 3. 刷新恢复：本地有 token 但内存中用户信息或菜单树缺失
    if (!authStore.userInfo || !authStore.authMenus || authStore.authMenus.length === 0) {
      if (!isRecoveringSession) {
        isRecoveringSession = true
        sessionRecoveryPromise = Promise.all([
          authStore.fetchCurrentUser(),
          authStore.fetchNavMenus()
        ])
          .then(() => {})
          .catch(async (err: unknown) => {
            // 仅后端明确判定未登录时清理会话；网络超时、5xx 等保留会话，由拦截器提示
            if (isSessionInvalidError(err)) {
              await authStore.logout(false)
            }
          })
          .finally(() => {
            isRecoveringSession = false
            sessionRecoveryPromise = null
          })
      }

      if (sessionRecoveryPromise) {
        await sessionRecoveryPromise
      }

      // 若补拉后仍未恢复登录态，跳登录页
      if (!authStore.token || !authStore.isLogend) {
        return next({
          path: '/auth/login',
          query: { redirect: to.fullPath }
        })
      }
    }

    // 4. 初始临时密码强改判断 (Login.vue:305-322 与 interceptor/index.js:94-104)
    if (authStore.isTemporary === true && normPath !== '/system/change') {
      const days = authStore.lastChgPwdTime
      const tip =
        days !== null && days !== undefined && Number(days) > 0
          ? `自您上次更改密码时间已过去${days}天，为保障系统数据安全，请您更改密码后再使用本系统。`
          : '您的密码为初始密码，为保障系统数据安全，请您更改密码后再使用本系统。'
      ElMessage.warning(tip)
      return next('/system/change')
    }

    // 5. 页面级权限软拦截判定 (D15)
    // 允许通过的情况：
    // a. 路由标记了 skipMenuAuth (如 /index/mfindex, /dashboard, /under-construction)
    // b. 命中菜单树 menuUrl 或命中 46 条 IGNORE_AUTH_PAGES 白名单
    if (to.meta?.skipMenuAuth === true) {
      return next()
    }

    const hasAuth = isRouteAuthed(to.path, authStore.authMenuList)
    if (hasAuth) {
      return next()
    }

    // 未授权路径跳转无权限页面
    return next('/auth/noauth')
  })
}
