/**
 * 我的资料 / 上传资料 / 流程委托模块路由（任务卡 T-0021）
 * 本卡 7 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/profile/index.js:5-31、src/router/filedown/index.js:5-24、
 *            src/router/processEntrust/index.js:5-24（路径/名称/标题逐条对齐）
 */

import type { RouteRecordRaw } from 'vue-router'

export const profileEntrustRoutes: RouteRecordRaw[] = [
  {
    path: 'myProfile',
    name: 'MyProfileRoot',
    redirect: '/myProfile/list',
    meta: { title: '我的资料' }
  },
  {
    path: 'myProfile/list',
    name: 'MyProfileList',
    component: () => import('@/modules/profile-entrust/views/MyProfileListView.vue'),
    meta: { title: '我的资料' }
  },
  {
    path: 'myProfile/detail',
    name: 'MyProfileDetail',
    component: () => import('@/modules/profile-entrust/views/MyProfileDetailView.vue'),
    meta: { title: '详情列表' }
  },
  {
    path: 'filedown',
    name: 'FiledownRoot',
    redirect: '/filedown/index',
    meta: { title: '上传资料' }
  },
  {
    path: 'filedown/index',
    name: 'FiledownIndex',
    component: () => import('@/modules/profile-entrust/views/FiledownListView.vue'),
    meta: { title: '资料详细' }
  },
  {
    path: 'processEntrust',
    name: 'ProcessEntrustRoot',
    redirect: '/processEntrust/index',
    meta: { title: '流程委托' }
  },
  {
    path: 'processEntrust/index',
    name: 'ProcessEntrustIndex',
    component: () => import('@/modules/profile-entrust/views/ProcessEntrustView.vue'),
    meta: { title: '流程委托' }
  }
]

export default profileEntrustRoutes
