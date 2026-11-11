/**
 * 租客信息管理与园区经营台账模块路由（任务卡 T-0031）
 * 本卡共 4 条路由（/management 根重定向 + /management/index + /managementinfo 根重定向 +
 * /managementinfo/index），统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/management/index.js:3-22（/management redirect '/management/index'，子路由 index）
 * - src/router/managementinfo/index.js:3-22（/managementinfo redirect '/managementinfo/index'，子路由 index）
 * 白名单：/managementinfo/index 命中旧 ignoreAuthPage 白名单（旧 Constant.js:44-51 经
 * interceptor/index.js:40-42 的 includes 子串匹配误命中），新仓以 meta.skipMenuAuth 落地
 * （src/core/permission/whitelist.ts 为公共层不可修改，采用 T-0025 /qualInfo/index 同构先例）。
 */

import type { RouteRecordRaw } from 'vue-router'

export const managementRoutes: RouteRecordRaw[] = [
  {
    // 租客信息管理根路由：重定向至租客信息管理详情页（旧 router/management/index.js:6）
    path: '/management',
    name: 'ManagementRoot',
    redirect: '/management/index',
    meta: { title: '租客信息管理' }
  },
  {
    // 租客信息与 8 类经营台账详情页（旧 managementindex，Index.vue 2268 行拆分落地）
    path: '/management/index',
    name: 'ManagementIndex',
    component: () => import('@/modules/management/views/ManagementDetailView.vue'),
    meta: { title: '租客信息管理' }
  },
  {
    // 租客项目管理根路由：重定向至租客项目列表页（旧 router/managementinfo/index.js:6）
    path: '/managementinfo',
    name: 'ManagementinfoRoot',
    redirect: '/managementinfo/index',
    meta: { title: '租客信息管理' }
  },
  {
    // 租客项目列表页：旧 ignoreAuthPage 白名单路由（登录即可访问，不经菜单授权）
    path: '/managementinfo/index',
    name: 'Managementinfos',
    component: () => import('@/modules/management/views/ManagementInfoListView.vue'),
    meta: { title: '租客信息管理', skipMenuAuth: true }
  }
]

export default managementRoutes
