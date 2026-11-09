/**
 * 电子签章管理模块路由（任务卡 T-0029）
 * 本卡 6 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/signatureManagement/index.js:7-56（路径/名称/标题逐条对齐）
 * LI-104-①：旧根路由 /signatureManagement 重定向至不存在的 /signatureManagement/index（旧 index.js:10），
 * 新实现修正重定向至 /signatureManagement/SignRecord
 */

import type { RouteRecordRaw } from 'vue-router'

export const signatureRoutes: RouteRecordRaw[] = [
  {
    // LI-104-①：电子签章根路由重定向至签章记录页（旧 index.js:10 误跳 /signatureManagement/index）
    path: 'signatureManagement',
    name: 'SignatureManagementRoot',
    redirect: '/signatureManagement/SignRecord',
    meta: { title: '电子签章管理' }
  },
  {
    path: 'signatureManagement/SignRecord',
    name: 'SignRecord',
    component: () => import('@/modules/signature/views/SignRecordView.vue'),
    meta: { title: '签章记录' }
  },
  {
    path: 'signatureManagement/SignSetting',
    name: 'SignSetting',
    component: () => import('@/modules/signature/views/SignSettingView.vue'),
    meta: { title: '签章设置' }
  },
  {
    path: 'signatureManagement/SealSetting',
    name: 'SealSetting',
    component: () => import('@/modules/signature/views/SealSettingView.vue'),
    meta: { title: '印章设置' }
  },
  {
    path: 'signatureManagement/EntitySetting',
    name: 'EntitySetting',
    component: () => import('@/modules/signature/views/EntitySettingView.vue'),
    meta: { title: '签章主体设置' }
  },
  {
    path: 'signatureManagement/SignFlowManage',
    name: 'SignFlowManage',
    component: () => import('@/modules/signature/views/SignFlowManageView.vue'),
    meta: { title: '签章流程管理' }
  }
]

export default signatureRoutes
