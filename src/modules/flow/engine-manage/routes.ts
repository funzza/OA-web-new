/**
 * 流程引擎配置管理模块路由表
 * 任务卡 T-0019 §3.1：7 条路由，导出后由 src/app/router.ts 展开注册至 AppShell 子路由。
 * 对照旧前端 src/router/workflow/index.js（/workflow 重定向至 /workflow/wfdraw）
 * 与旧左侧菜单「流程引擎配置」各配置页路径。
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 创建子路由父级菜单继承守卫（Carbon 安全护栏）：
 * 子路由未单独配置在后台左侧菜单时，先通过 meta.skipMenuAuth 跳过全局精确 URL 匹配，
 * 再由路由级 beforeEnter 校验当前用户是否持有本页或对应父级引擎管理菜单权限，
 * 避免无权普通员工手输 URL 越权访问规则组或流程图设计器。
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

const requireRuleGroupAuth = createParentMenuAuthGuard(['/flow/manage/ruleGroup', '/flow/apply'])
const requireWorkflowRootAuth = createParentMenuAuthGuard([
  '/workflow',
  '/workflow/wfdraw',
  '/flow/procmod'
])
const requireWorkflowDrawAuth = createParentMenuAuthGuard(['/workflow/wfdraw', '/flow/procmod'])

export const flowEngineManageRoutes: RouteRecordRaw[] = [
  {
    path: 'flow/tache',
    name: 'FlowTacheManage',
    component: () => import('./views/FlowTacheView.vue'),
    meta: { title: '环节配置' }
  },
  {
    path: 'flow/procmod',
    name: 'FlowProcModManage',
    component: () => import('./views/FlowProcModView.vue'),
    meta: { title: '流程模板' }
  },
  {
    path: 'flow/apply',
    name: 'FlowApplyManage',
    component: () => import('./views/FlowApplyView.vue'),
    meta: { title: '流程应用' }
  },
  {
    path: 'flow/manage/ruleGroup',
    name: 'FlowRuleGroupManage',
    component: () => import('./views/FlowRuleGroupView.vue'),
    meta: { title: '流程规则组', skipMenuAuth: true },
    beforeEnter: requireRuleGroupAuth
  },
  {
    // 旧 router/workflow/index.js:5-14：/workflow 重定向至 /workflow/wfdraw
    path: 'workflow',
    name: 'WorkflowRoot',
    redirect: '/workflow/wfdraw',
    meta: { title: '流程模板', skipMenuAuth: true },
    beforeEnter: requireWorkflowRootAuth
  },
  {
    path: 'workflow/wfdraw',
    name: 'WorkflowDraw',
    component: () => import('./views/WfDrawView.vue'),
    meta: { title: '绘制模板', skipMenuAuth: true },
    beforeEnter: requireWorkflowDrawAuth
  },
  {
    // 纯只读流程图展示，登录后可直接放行（零写操作）
    path: 'workflow/wfshow',
    name: 'WorkflowShow',
    component: () => import('./views/WfShowView.vue'),
    meta: { title: '模板展示', skipMenuAuth: true }
  }
]

export default flowEngineManageRoutes
