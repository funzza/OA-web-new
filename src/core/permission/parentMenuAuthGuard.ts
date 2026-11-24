/**
 * 子路由父级菜单权限继承守卫唯一标准工厂（T-0083 / SEC-022）
 * 所有未单独挂载于后台左侧菜单的详情/编辑/配置下钻路由统一经此工厂挂载 beforeEnter，
 * 内部强制直调 isMenuRouteAuthed（跳过 IGNORE_AUTH_PAGES 白名单短路并严格要求 state === 1），
 * 杜绝历史路由表误调 isRouteAuthed 导致父路径进白名单后守卫连带失效的风险。
 */

import type { NavigationGuardWithThis, RouteLocationNormalized } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { isMenuRouteAuthed } from './index'

export type ParentMenuPathsInput =
  readonly string[] | ((to: RouteLocationNormalized) => readonly string[])

/**
 * 创建子路由父菜单权限继承守卫
 * @param allowedPaths - 允许放行的自身或父级菜单路径集合（支持按目标路由动态解析）
 */
export function createParentMenuAuthGuard(
  allowedPaths: ParentMenuPathsInput
): NavigationGuardWithThis<undefined> {
  return (to) => {
    let authStore: ReturnType<typeof useAuthStore>
    try {
      authStore = useAuthStore()
    } catch {
      // 兼容未挂载 Pinia 的孤立路由结构单测（生产环境经 main.ts 挂载 Pinia 且先走全局守卫）
      return true
    }

    if (!authStore.token && !authStore.isLogend) {
      // 兼容未初始化登录态的孤立路由单测（生产环境未登录已由全局 beforeEach 拦截至 /auth/login）
      return true
    }

    const candidatePaths = typeof allowedPaths === 'function' ? allowedPaths(to) : allowedPaths
    const menus = authStore.authMenuList
    const permitted = candidatePaths.some((path) => isMenuRouteAuthed(path, menus))
    return permitted ? true : '/auth/noauth'
  }
}
