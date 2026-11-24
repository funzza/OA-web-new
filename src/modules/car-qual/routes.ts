/**
 * 车辆管理域与企业资质管理域模块路由（任务卡 T-0025）
 * 本卡 10 条路由（/car 根路由 redirect /car/caruse + /car 家族 7 条 +
 * /qualInfo 根路由 redirect /qualInfo/index + /qualInfo/index）统一在此导出，
 * 由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端：src/router/car/index.js:9-70、src/router/qualInfo/index.js:3-22（路径/名称/标题逐条对齐）
 * LI-100①：/car 根路由重定向自旧 '/car/CarUseCondtion'（不存在且拼写错误）修正为 '/car/caruse'
 * SEC-026 安全加固：/car/carusedetail 已移出 whitelist.ts 白名单，改为通过
 * createParentMenuAuthGuard(['/car/caruse']) 继承车辆使用情况汇总父菜单鉴权；
 * /qualInfo/index 未在旧 Constant.js 白名单且对应菜单库 /qualinfo/index，走默认顶级菜单守卫
 */

import type { RouteRecordRaw } from 'vue-router'
import { createParentMenuAuthGuard } from '@/core/permission'

const requireCarUseDetailAuth = createParentMenuAuthGuard(['/car/caruse'])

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
        // SEC-026：移出白名单，继承父列表 /car/caruse 菜单鉴权
        path: 'carusedetail',
        name: 'CarUseDetail',
        component: () => import('@/modules/car-qual/views/CarUseDetailView.vue'),
        meta: { title: '使用情况详情', skipMenuAuth: true },
        beforeEnter: requireCarUseDetailAuth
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
        // 非白名单顶级菜单路由（对应菜单库 /qualinfo/index，走全局默认菜单鉴权守卫）
        path: 'index',
        name: 'QualInfoIndex',
        component: () => import('@/modules/car-qual/views/QualInfoView.vue'),
        meta: { title: '资质信息管理' }
      }
    ]
  }
]

export default carQualRoutes
