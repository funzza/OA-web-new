/**
 * 系统字典、菜单与机构部门管理模块路由（任务卡 T-0014）
 * 本卡 5 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/system/index.js:26-58,127-134（路径/标题逐条对齐；
 * /system 重定向至 /system/smdict 对齐旧 :26-28）
 */

import type { RouteRecordRaw } from 'vue-router'

export const systemDictMenuOrgRoutes: RouteRecordRaw[] = [
  {
    // /system 入口重定向至系统字典页（旧 router/system/index.js:26-28）
    path: 'system',
    name: 'SystemRoot',
    redirect: '/system/smdict',
    meta: { title: '系统管理' }
  },
  {
    path: 'system/smdict',
    name: 'SystemSmDict',
    component: () => import('@/modules/system/dict/views/SystemDictView.vue'),
    meta: { title: '系统字典' }
  },
  {
    path: 'system/userdict',
    name: 'SystemUserDict',
    component: () => import('@/modules/system/dict/views/CustomDictView.vue'),
    meta: { title: '自定义字典' }
  },
  {
    path: 'system/menu',
    name: 'SystemMenu',
    component: () => import('@/modules/system/menu/views/SystemMenuView.vue'),
    meta: { title: '系统菜单' }
  },
  {
    path: 'system/org',
    name: 'SystemOrg',
    component: () => import('@/modules/system/org/views/SystemOrgView.vue'),
    meta: { title: '机构部门' }
  }
]

export default systemDictMenuOrgRoutes
