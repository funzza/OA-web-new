/**
 * 项目合同台账、开票收款与归档管理模块路由（任务卡 T-0034）
 * 本卡 7 条路由统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/project/index.js:108-176
 *   （contractIndex 109-114 / contract 115-122 / contractTest 123-130 / ticket 131-137 /
 *    invoice 138-145 / contractRegister 146-153 / ContractArchive 169-176）
 * LI-113：/project/ContractArchive 兼容旧书签大小写别名 /project/contractArchive。
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 子详情路由父菜单继承守卫（W3-06 P0-2 / Carbon #135 最小权限安全护栏）：
 * /project/ticket 与 /project/invoice 未单独挂入左侧菜单时，先经 meta.skipMenuAuth 跳过全局精确 URL 匹配，
 * 再由路由级 beforeEnter 校验用户是否持有自身或合法穿透父菜单（仅 /project/contract 与 /project/contractTest，
 * 不放行无关的 /project/contractRegister），无权一律拦截重定向 /auth/noauth。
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

const requireTicketAuth = createParentMenuAuthGuard([
  '/project/ticket',
  '/project/contract',
  '/project/contractTest'
])

const requireInvoiceAuth = createParentMenuAuthGuard([
  '/project/invoice',
  '/project/contract',
  '/project/contractTest'
])

export const projectContractRoutes: RouteRecordRaw[] = [
  {
    path: '/project/contractIndex',
    name: 'ProjectContractIndex',
    component: () => import('@/modules/project-contract/views/ProjectContractIndexView.vue'),
    meta: { title: '合同台账' }
  },
  {
    path: '/project/contract',
    name: 'ProjectContract',
    component: () => import('@/modules/project-contract/views/ProjectConbookView.vue'),
    meta: { title: '合同项目台账' }
  },
  {
    path: '/project/contractTest',
    name: 'ProjectContractStanding',
    component: () => import('@/modules/project-contract/views/ProjectContractStandingView.vue'),
    meta: { title: '合同项目台账' }
  },
  {
    path: '/project/ticket',
    name: 'ProjectTicketDetail',
    component: () => import('@/modules/project-contract/views/ProjectTicketDetailView.vue'),
    meta: { title: '付款信息', skipMenuAuth: true },
    beforeEnter: requireTicketAuth
  },
  {
    path: '/project/invoice',
    name: 'ProjectInvoiceDetail',
    component: () => import('@/modules/project-contract/views/ProjectInvoiceDetailView.vue'),
    meta: { title: '开票信息', skipMenuAuth: true },
    beforeEnter: requireInvoiceAuth
  },
  {
    path: '/project/contractRegister',
    name: 'ProjectContractRegister',
    component: () => import('@/modules/project-contract/views/ProjectContractRegisterView.vue'),
    meta: { title: '合同登记' }
  },
  {
    path: '/project/ContractArchive',
    name: 'ProjectContractArchive',
    alias: ['/project/contractArchive'],
    component: () => import('@/modules/project-contract/views/ProjectContractArchiveView.vue'),
    meta: { title: '合同归档' }
  }
]

export default projectContractRoutes
