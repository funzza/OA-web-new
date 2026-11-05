/**
 * 系统角色与权限矩阵管理模块路由（任务卡 T-0015）
 * 本卡 8 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/system/index.js:64-197（路径/名称/标题逐条对齐）
 * LI-074：/system/RoleAuthOrg 旧版为 16 行测试桩（AuthOrg.vue），本卡注册为重定向
 */

import type { RouteRecordRaw } from 'vue-router'

export const systemRoleAuthRoutes: RouteRecordRaw[] = [
  {
    path: 'system/role',
    name: 'SystemRole',
    component: () => import('@/modules/system/role-auth/views/SystemRoleView.vue'),
    meta: { title: '系统角色' }
  },
  {
    path: 'system/rolemenu',
    name: 'SystemRoleMenu',
    component: () => import('@/modules/system/role-auth/views/RoleMenuAuthView.vue'),
    meta: { title: '角色菜单' }
  },
  {
    path: 'system/roleuser',
    name: 'SystemRoleUser',
    component: () => import('@/modules/system/role-auth/views/RoleUserConfigView.vue'),
    meta: { title: '角色用户' }
  },
  {
    path: 'system/authmanage',
    name: 'SystemAuthManage',
    component: () => import('@/modules/system/role-auth/views/UserMenuAuthView.vue'),
    meta: { title: '权限管理' }
  },
  {
    path: 'system/roleauth',
    name: 'SystemRoleAuth',
    component: () => import('@/modules/system/role-auth/views/RoleFlowAuthView.vue'),
    meta: { title: '角色流程权限' }
  },
  {
    // LI-074：旧 /system/RoleAuthOrg 对应 AuthOrg.vue 为 16 行测试桩，
    // 实际机构范围配置内嵌于 /system/roleauth 弹窗，此处重定向保持路由可达
    path: 'system/RoleAuthOrg',
    name: 'SystemRoleAuthOrg',
    redirect: '/system/roleauth',
    meta: { title: '角色流程权限范围划分' }
  },
  {
    path: 'system/userauth',
    name: 'SystemUserAuth',
    component: () => import('@/modules/system/role-auth/views/UserFlowAuthView.vue'),
    meta: { title: '用户流程发起权限' }
  },
  {
    path: 'system/usersearchauth',
    name: 'SystemUserSearchAuth',
    component: () => import('@/modules/system/role-auth/views/UserSearchAuthView.vue'),
    meta: { title: '用户流程查询权限' }
  }
]

export default systemRoleAuthRoutes
