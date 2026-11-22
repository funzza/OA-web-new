/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置模块路由（任务卡 T-0016）
 * 本卡 5 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/system/index.js:134-176（路径/名称/标题逐条对齐）
 * /system/entmenu 命中旧 Constant.js:46 的 ignoreAuthPage 白名单（新仓 src/core/permission/whitelist.ts:28 已含），
 * 但后端 GET /sm/ent/info 与 GET /sm/ent/listUserMenu 均无 @RequiresPermissions 注解（Carbon #207 P0），
 * 故补充路由级 beforeEnter 严格校验用户 authMenuList 显式持有 /system/entmenu 或父级 /system/open，
 * 拦截无权普通员工手输 URL 跨企业读取管理员菜单树。
 * /system/sysCalendar 兼容历史别名 /system/calendar（任务卡 §3.1）
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isMenuRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 子页菜单权限继承守卫（Carbon #207 P0 安全护栏）：
 * 因 /system/entmenu 位于历史免授权白名单 IGNORE_AUTH_PAGES，必须调用 isMenuRouteAuthed
 * （跳过白名单直查 authStore.authMenuList 且要求 state === 1），避免白名单放行普通员工越权访问。
 */
function createParentMenuAuthGuard(
  allowedMenuPaths: readonly string[]
): NavigationGuardWithThis<undefined> {
  return () => {
    const authStore = useAuthStore()
    const menus = authStore.authMenuList
    const permitted = allowedMenuPaths.some((path) => isMenuRouteAuthed(path, menus))
    return permitted ? true : '/auth/noauth'
  }
}

const requireEntMenuAuth = createParentMenuAuthGuard(['/system/entmenu', '/system/open'])

export const systemEntConfigRoutes: RouteRecordRaw[] = [
  {
    path: 'system/open',
    name: 'SystemOpenEnt',
    component: () => import('@/modules/system/ent-config/views/EntOpenView.vue'),
    meta: { title: '企业开通' }
  },
  {
    path: 'system/entmenu',
    name: 'SystemEntMenu',
    component: () => import('@/modules/system/ent-config/views/EntMenuConfigView.vue'),
    meta: { title: '企业菜单分配', skipMenuAuth: true },
    beforeEnter: requireEntMenuAuth
  },
  {
    path: 'system/area',
    name: 'SystemArea',
    component: () => import('@/modules/system/ent-config/views/SystemAreaView.vue'),
    meta: { title: '地域管理' }
  },
  {
    path: 'system/sysCalendar',
    name: 'SystemCalendar',
    // 历史书签兼容别名（绝对别名仍挂 AppShell 父级，vue-router addRoute 语义）
    alias: ['/system/calendar'],
    component: () => import('@/modules/system/ent-config/views/SystemCalendarView.vue'),
    meta: { title: '系统日历' }
  },
  {
    path: 'system/sms',
    name: 'SystemSms',
    component: () => import('@/modules/system/ent-config/views/SystemSmsView.vue'),
    meta: { title: '短信配置' }
  }
]

export default systemEntConfigRoutes
