/**
 * 全局路由鉴权守卫
 * 依据：docs/tasks/T-0003.md §3.6 与 docs/decisions.md (D15)
 */

import type { Router } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  isIgnoreLoginRoute,
  isPathSegmentMatched,
  isRouteAuthed,
  isSessionInvalidError,
  normalizeRoutePath
} from '@/core/permission'
import { resetLoading } from '@/core/loading'
import { useAuthStore } from '@/stores/auth'

let isRecoveringSession = false
let sessionRecoveryPromise: Promise<void> | null = null

export function setupGuards(router: Router): void {
  router.beforeEach(async (to, _from, next) => {
    const authStore = useAuthStore()
    const normPath = normalizeRoutePath(to.path)

    // 1. 免登白名单优先判定（严格分段边界匹配 /auth、/notLoginOnlineFilePreview，大小写不敏感，SEC-022）
    const isPublic =
      isIgnoreLoginRoute(to.path) ||
      to.meta?.requiresAuth === false ||
      isPathSegmentMatched(normPath, '/auth') ||
      isPathSegmentMatched(normPath, '/notloginonlinefilepreview')

    if (isPublic) {
      // 若已登录用户访问 /auth/login，冷启动时先静默验活再决定是否回跳首页（LI-088）
      if (
        (normPath === '/auth/login' || normPath === '/auth') &&
        authStore.token &&
        authStore.isLogend
      ) {
        if (!authStore.sessionVerified) {
          const verifyResult = await authStore.verifyColdStartSession()
          if (verifyResult === 'valid') {
            return next('/index/mfindex')
          }
          // 'invalid' 已静默清理缓存；'network-error' 留在登录页避免往返死循环
          return next()
        }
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

    // 2.5 冷启动静默验活（LI-088）：防同域旧版过期 _SW_PRODUCTION_ 缓存闪进业务壳层并冲毁业务深链
    let coldStartNetworkError = false
    if (!authStore.sessionVerified) {
      const verifyResult = await authStore.verifyColdStartSession()
      if (verifyResult === 'invalid') {
        const redirect = to.fullPath
        return next({
          path: '/auth/login',
          query: redirect && redirect !== '/' ? { redirect } : undefined
        })
      }
      if (verifyResult === 'network-error') {
        coldStartNetworkError = true
      }
    }

    // 3. 刷新恢复：本地有 token 但内存中用户信息或菜单树缺失（冷启动已遇网络异常时不重复发起补拉）
    if (
      !coldStartNetworkError &&
      (!authStore.userInfo || !authStore.authMenus || authStore.authMenus.length === 0)
    ) {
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
        const redirect = to.fullPath
        return next({
          path: '/auth/login',
          query: redirect && redirect !== '/' ? { redirect } : undefined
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

  // F-006 / W3-01 P0-3：跨路径切换时清理上一页残留的 error Toast 与全局 Loading 遮罩，
  // 避免慢接口遮罩锁死后续页面交互，同时保留跨页 success/warning/info 提示
  router.afterEach((to, from) => {
    if (to.path !== from.path && from.matched.length > 0) {
      ElMessage.closeAll('error')
      resetLoading()
    }
  })
}
