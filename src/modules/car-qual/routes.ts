/**
 * 车辆管理域与企业资质管理域模块路由（任务卡 T-0025）
 * 本卡 10 条路由（/car 根路由 redirect /car/caruse + /car 家族 7 条 +
 * /qualInfo 根路由 redirect /qualInfo/index + /qualInfo/index）统一在此导出，
 * 由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端：src/router/car/index.js:9-70、src/router/qualInfo/index.js:3-22（路径/名称/标题逐条对齐）
 * LI-100①：/car 根路由重定向自旧 '/car/CarUseCondtion'（不存在且拼写错误）修正为 '/car/caruse'
 * 免授权白名单：/car/carusedetail 命中 src/core/permission/whitelist.ts 的 IGNORE_AUTH_PAGES
 * （旧 Constant.js:45）；/qualInfo/index 按任务卡 §3.1 要求标记 skipMenuAuth
 */

import type { RouteRecordRaw } from 'vue-router'

export const carQualRoutes: RouteRecordRaw[] = [
  {
    // /car 父路由：仅承载子路由并重定向至车辆使用情况汇总（LI-100①）
    path: '/car',
    name: 'CarRoot',
    redirect: '/car/caruse',
    meta: { title: '车辆管理' },
    children: [
      {
        path: 'caruse',
        name: 'CarUseCondition',
        component: () => import('@/modules/car-qual/views/CarUseConditionView.vue'),
        meta: { title: '车辆使用情况汇总' }
      },
      {
        // 旧 ignoreAuthPage 白名单路由（登录即可访问，不经菜单授权）
        path: 'carusedetail',
        name: 'CarUseDetail',
        component: () => import('@/modules/car-qual/views/CarUseDetailView.vue'),
        meta: { title: '使用情况详情', skipMenuAuth: true }
      },
      {
        path: 'cartype',
        name: 'CarTypeConfig',
        component: () => import('@/modules/car-qual/views/CarTypeView.vue'),
        meta: { title: '车辆类型配置' }
      },
      {
        path: 'bmenter',
        name: 'CarBasicEnter',
        component: () => import('@/modules/car-qual/views/CarBasicEnterView.vue'),
        meta: { title: '车辆基础信息录入' }
      },
      {
        path: 'bmdefend',
        name: 'CarBasicMaintain',
        component: () => import('@/modules/car-qual/views/CarBasicMaintainView.vue'),
        meta: { title: '车辆基础信息维护' }
      },
      {
        path: 'fbregist',
        name: 'CarFuelRegist',
        component: () => import('@/modules/car-qual/views/CarFuelRegistView.vue'),
        meta: { title: '车辆油费报销登记' }
      },
      {
        path: 'fbsearch',
        name: 'CarFuelSearch',
        component: () => import('@/modules/car-qual/views/CarFuelSearchView.vue'),
        meta: { title: '车辆油费报销查询' }
      }
    ]
  },
  {
    // /qualInfo 父路由：仅承载子路由并重定向至资质信息管理（旧 router/qualInfo/index.js:6-7）
    path: '/qualInfo',
    name: 'QualInfoRoot',
    redirect: '/qualInfo/index',
    meta: { title: '资质信息管理' },
    children: [
      {
        // 旧 ignoreAuthPage 白名单路由（任务卡 §3.1 标记 skipMenuAuth: true）
        path: 'index',
        name: 'QualInfoIndex',
        component: () => import('@/modules/car-qual/views/QualInfoView.vue'),
        meta: { title: '资质信息管理', skipMenuAuth: true }
      }
    ]
  }
]

export default carQualRoutes
