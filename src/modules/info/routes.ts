/**
 * 信息管理与寻呼消息中心模块路由（任务卡 T-0020）
 * 本卡 10 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/info/index.js:11-86（路径/名称/标题逐条对齐；
 * /info 重定向至 /info/index 对齐旧 :13-14）
 * 免授权白名单：/info/index、/info/detail 命中 src/core/permission/whitelist.ts；
 * SEC-023 安全加固：/info/update 已移出白名单，通过 createParentMenuAuthGuard 继承
 * /info/manage 与 /info/mod 父菜单鉴权，拦截无权普通员工越权篡改公告。
 */

import type { RouteRecordRaw } from 'vue-router'
import { createParentMenuAuthGuard } from '@/core/permission'

const requireInfoUpdateAuth = createParentMenuAuthGuard(['/info/manage', '/info/mod'])

export const infoRoutes: RouteRecordRaw[] = [
  {
    // /info 入口重定向至信息列表（旧 router/info/index.js:13-14）
    path: 'info',
    name: 'InfoRoot',
    redirect: '/info/index',
    meta: { title: '信息管理' }
  },
  {
    path: 'info/index',
    name: 'InfoIndex',
    component: () => import('@/modules/info/views/InfoListView.vue'),
    meta: { title: '信息列表', skipMenuAuth: true }
  },
  {
    path: 'info/manage',
    name: 'InfoManage',
    component: () => import('@/modules/info/views/InfoManageView.vue'),
    meta: { title: '信息管理' }
  },
  {
    path: 'info/detail',
    name: 'InfoDetail',
    component: () => import('@/modules/info/views/InfoDetailView.vue'),
    meta: { title: '信息详情', skipMenuAuth: true }
  },
  {
    path: 'info/update',
    name: 'InfoUpdate',
    component: () => import('@/modules/info/views/InfoUpdateView.vue'),
    meta: { title: '信息修改', skipMenuAuth: true },
    beforeEnter: requireInfoUpdateAuth
  },
  {
    path: 'info/mod',
    name: 'InfoMod',
    component: () => import('@/modules/info/views/InfoModView.vue'),
    meta: { title: '模板管理' }
  },
  {
    path: 'info/commmanage',
    name: 'InfoCommManage',
    component: () => import('@/modules/info/views/CommManageView.vue'),
    meta: { title: '消息管理' }
  },
  {
    path: 'info/commpublish',
    name: 'InfoCommPublish',
    component: () => import('@/modules/info/views/CommPublishView.vue'),
    meta: { title: '寻呼发布' }
  },
  {
    path: 'info/unreadmsg',
    name: 'InfoUnreadMsg',
    component: () => import('@/modules/info/views/UnreadMsgView.vue'),
    meta: { title: '未读消息' }
  },
  {
    path: 'info/officialDocument',
    name: 'InfoOfficialDocument',
    component: () => import('@/modules/info/views/OfficialDocumentView.vue'),
    meta: { title: '发文字号管理' }
  }
]

export default infoRoutes
