/**
 * 租客信息管理与园区经营台账模块路由（任务卡 T-0031）
 * 本卡共 4 条路由（/management 根重定向 + /management/index + /managementinfo 根重定向 +
 * /managementinfo/index），统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/management/index.js:3-22（/management redirect '/management/index'，子路由 index）
 * - src/router/managementinfo/index.js:3-22（/managementinfo redirect '/managementinfo/index'，子路由 index）
 * 菜单鉴权与父级继承护栏（Carbon #207 安全纠偏）：
 * - 顶级列表页 /managementinfo/index 移除了历史沿用的 skipMenuAuth（旧 Constant.js:44-51 从未授权，
 *   仅因 'info/index' 漏写前导斜杠被旧 includes 子串匹配误放过；D15 已废止子串误命中漏洞），
 *   恢复默认顶级菜单守卫；
 * - 子详情页 /management/index 通过 skipMenuAuth + 路由级 beforeEnter 校验用户是否持有
 *   本页或父列表菜单权限（['/management/index', '/managementinfo/index']），无权拦截跳 /auth/noauth。
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 创建子路由父级菜单继承守卫（Carbon #207 安全护栏）：
 * 子详情页未单独挂在后台左侧菜单时，先通过 meta.skipMenuAuth 跳过全局精确 URL 匹配，
 * 再由路由级 beforeEnter 校验当前用户是否持有本页或对应父级列表菜单权限，
 * 防止无权普通员工手输 URL 越权访问租客台账详情与写接口。
 */
function createParentMenuAuthGuard(
  allowedMenuPaths: readonly string[]
): NavigationGuardWithThis<undefined> {
  return () => {
    const authStore = useAuthStore()
    const menus = authStore.authMenuList
    const permitted = allowedMenuPaths.some((path) => isRouteAuthed(path, menus))
    return permitted ? true : '/auth/noauth'
  }
}

const requireManagementDetailAuth = createParentMenuAuthGuard([
  '/management/index',
  '/managementinfo/index'
])

export const managementRoutes: RouteRecordRaw[] = [
  {
    // 租客信息管理根路由：重定向至租客信息管理详情页（旧 router/management/index.js:6）
    path: '/management',
    name: 'ManagementRoot',
    redirect: '/management/index',
    meta: { title: '租客信息管理' }
  },
  {
    // 租客信息与 8 类经营台账详情页（未单独挂左侧菜单时继承父列表 /managementinfo/index 菜单权限）
    path: '/management/index',
    name: 'ManagementIndex',
    component: () => import('@/modules/management/views/ManagementDetailView.vue'),
    meta: { title: '租客信息管理', skipMenuAuth: true },
    beforeEnter: requireManagementDetailAuth
  },
  {
    // 租客项目管理根路由：重定向至租客项目列表页（旧 router/managementinfo/index.js:6）
    path: '/managementinfo',
    name: 'ManagementinfoRoot',
    redirect: '/managementinfo/index',
    meta: { title: '租客信息管理' }
  },
  {
    // 租客项目列表页：恢复默认顶级菜单守卫（严禁免鉴权放行）
    path: '/managementinfo/index',
    name: 'Managementinfos',
    component: () => import('@/modules/management/views/ManagementInfoListView.vue'),
    meta: { title: '租客信息管理' }
  }
]

export default managementRoutes
