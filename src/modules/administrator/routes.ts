/**
 * 行政后勤与快递收发管理模块路由（任务卡 T-0026）
 * 本卡 7 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/administrator/index.js:10-73（路径/名称/标题逐条对齐）
 *
 * LI-101 修复：
 * - ① 旧 index.js:13 将 /administrator 重定向至不存在的 /administrator/index（死重定向），
 *   新实现重定向至 /administrator/myParcel；
 * - ① /administrator/MYExpress 配置 alias ['/administrator/MyExpress'] 兼容菜单大小写写法
 *   （router.ts 已全局 sensitive:false，别名显式声明以满足大小写兼容要求）。
 */

import type { RouteRecordRaw } from 'vue-router'

export const administratorRoutes: RouteRecordRaw[] = [
  {
    // LI-101-①：根路由重定向至我的快递（旧 router/administrator/index.js:13 误跳 /administrator/index）
    path: 'administrator',
    name: 'AdministratorRoot',
    redirect: '/administrator/myParcel',
    meta: { title: '行政管理' }
  },
  {
    path: 'administrator/vegeTables',
    name: 'AdminVegeTables',
    component: () => import('@/modules/administrator/views/VegetableEditView.vue'),
    meta: { title: '菜系添加' }
  },
  {
    path: 'administrator/myParcel',
    name: 'AdminMyParcel',
    component: () => import('@/modules/administrator/views/MyParcelView.vue'),
    meta: { title: '我的快递' }
  },
  {
    path: 'administrator/Receive',
    name: 'AdminReceive',
    component: () => import('@/modules/administrator/views/AdminReceiveView.vue'),
    meta: { title: '收件' }
  },
  {
    path: 'administrator/Express',
    name: 'AdminExpress',
    component: () => import('@/modules/administrator/views/AdminExpressView.vue'),
    meta: { title: '寄件' }
  },
  {
    path: 'administrator/MyReceive',
    name: 'AdminMyReceive',
    component: () => import('@/modules/administrator/views/MyReceiveView.vue'),
    meta: { title: '收件' }
  },
  {
    path: 'administrator/MYExpress',
    name: 'AdminMyExpress',
    // LI-101-①：历史书签与菜单大小写兼容别名（旧路由无该别名）
    alias: ['/administrator/MyExpress'],
    component: () => import('@/modules/administrator/views/MyExpressView.vue'),
    meta: { title: '寄件' }
  }
]

export default administratorRoutes
