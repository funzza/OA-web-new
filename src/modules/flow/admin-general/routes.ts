/**
 * 行政后勤流程表单模块路由（任务卡 T-0050）
 * 共 6 条流程表单路由（用车申请、车辆调配申请、办公用品领取、采购申请、
 * 请款单申请、入退宿申请），统一在此导出，由 src/app/router.ts 在 AppShell
 * 子路由下展开注册。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/form/admin_office 相关路由文件（路径/名称/标题逐条对齐任务卡 §3 表）
 * 免授权白名单：/flow/usecarapply、/flow/officetoolapply 命中旧 Constant.js ignoreAuthPage
 * （新仓 src/core/permission/whitelist.ts 的 /flow/useCarApply、/flow/officeToolApply，
 * 大小写不敏感分段前缀匹配，D15），故两条路由标记 skipMenuAuth。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowAdminGeneralRoutes: RouteRecordRaw[] = [
  {
    // 用车申请（旧 /flow/usecarapply，白名单路由）
    path: 'flow/usecarapply',
    name: 'flowUseCarApply',
    component: () => import('@/modules/flow/admin-general/views/UseCarApplyView.vue'),
    meta: { title: '用车申请', skipMenuAuth: true }
  },
  {
    // 车辆调配申请（旧 /flow/CarSpotting）
    path: 'flow/CarSpotting',
    name: 'CarSpotting',
    component: () => import('@/modules/flow/admin-general/views/CarSpottingView.vue'),
    meta: { title: '车辆调配申请', skipMenuAuth: true }
  },
  {
    // 办公用品领取（旧 /flow/officetoolapply，白名单路由）
    path: 'flow/officetoolapply',
    name: 'flowOfficeToolApply',
    component: () => import('@/modules/flow/admin-general/views/OfficeToolApplyView.vue'),
    meta: { title: '办公用品领取', skipMenuAuth: true }
  },
  {
    // 采购申请（旧 /flow/purchaseApply）
    path: 'flow/purchaseApply',
    name: 'purchaseApply',
    component: () => import('@/modules/flow/admin-general/views/PurchaseApplyView.vue'),
    meta: { title: '采购申请', skipMenuAuth: true }
  },
  {
    // 请款单申请（旧 /flow/financialInvitationApply）
    path: 'flow/financialInvitationApply',
    name: 'flowfinancialInvitationApply',
    component: () => import('@/modules/flow/admin-general/views/FinancialInvitationApplyView.vue'),
    meta: { title: '请款单申请', skipMenuAuth: true }
  },
  {
    // 入退宿申请（旧 /flow/stateOutApply）
    path: 'flow/stateOutApply',
    name: 'stateOutApply',
    component: () => import('@/modules/flow/admin-general/views/StateOutApplyView.vue'),
    meta: { title: '入退宿申请', skipMenuAuth: true }
  }
]

export default flowAdminGeneralRoutes
