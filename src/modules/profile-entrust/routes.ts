/**
 * 我的资料 / 上传资料 / 流程委托模块路由（任务卡 T-0021）
 * 本卡 7 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/profile/index.js:5-31、src/router/filedown/index.js:5-24、
 *            src/router/processEntrust/index.js:5-24（路径/名称/标题逐条对齐）
 * F-003 / SEC-027 设计依据固化：
 * 1. /myProfile 直接挂载 MyProfileListView.vue 并维持默认顶级菜单守卫控制；
 * 2. /myProfile/list 与 /myProfile/detail 为全员门户首页 HomeFileCard.vue:52,60 直跳公共共享资料入口，
 *    严禁对其挂载纯 /myProfile 菜单拦截（否则普通员工点首页文件卡将误入 /auth/noauth），
 *    仅要求登录后访问，且写操作按钮维持 v-permission 权限码显隐与后端 @RequiresPermissions 拦截；
 * 3. /filedown/index（上传资料/资料详细）含批量复制/移动/删除与项目关联写入口且首页文件卡不直跳该路由，
 *    已移出 whitelist.ts 白名单，经 createParentMenuAuthGuard(['/filedown', '/filedown/index']) 继承父菜单鉴权。
 */

import type { RouteRecordRaw } from 'vue-router'
import { createParentMenuAuthGuard } from '@/core/permission'

const requireFiledownAuth = createParentMenuAuthGuard(['/filedown', '/filedown/index'])

export const profileEntrustRoutes: RouteRecordRaw[] = [
  {
    path: 'myProfile',
    name: 'MyProfileRoot',
    component: () => import('@/modules/profile-entrust/views/MyProfileListView.vue'),
    meta: { title: '我的资料' }
  },
  {
    path: 'myProfile/list',
    name: 'MyProfileList',
    component: () => import('@/modules/profile-entrust/views/MyProfileListView.vue'),
    meta: { title: '我的资料', skipMenuAuth: true }
  },
  {
    path: 'myProfile/detail',
    name: 'MyProfileDetail',
    component: () => import('@/modules/profile-entrust/views/MyProfileDetailView.vue'),
    meta: { title: '详情列表', skipMenuAuth: true }
  },
  {
    path: 'filedown',
    name: 'FiledownRoot',
    redirect: '/filedown/index',
    meta: { title: '上传资料' }
  },
  {
    // SEC-027：移出白名单，继承 /filedown 或 /filedown/index 菜单鉴权
    path: 'filedown/index',
    name: 'FiledownIndex',
    component: () => import('@/modules/profile-entrust/views/FiledownListView.vue'),
    meta: { title: '资料详细', skipMenuAuth: true },
    beforeEnter: requireFiledownAuth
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
