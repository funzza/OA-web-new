/**
 * 人事招聘、入转离与合同社保类流程表单模块路由（任务卡 T-0048）
 * 本卡 7 条流程表单路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下。
 *
 * 说明：
 * 1. 路由 path 与 name 原样承接旧前端（含 jobapply 全小写、SocialSecurityTransfer 大小写混写），
 *    依赖 router.ts 的 sensitive:false / strict:false 保持大小写兼容（LI-043 / D15）。
 * 2. meta.title 取旧 meta.label；全部流程表单路由统一配置 skipMenuAuth: true，
 *    支持从待办/已办/发起工作台直接跳转打开表单详情与发起页。
 * 3. 组件一律懒加载，与旧前端生产环境 `() => import(...)` 口径一致。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowHrStaffRoutes: RouteRecordRaw[] = [
  // ===== 人事招聘、入转离与合同社保 7 条流程表单（旧 src/router/flow/index.js）=====
  {
    path: 'flow/jobapply',
    name: 'jobapply',
    component: () => import('@/modules/flow/hr-staff/views/JobApplyView.vue'),
    meta: { title: '求职申请', skipMenuAuth: true }
  },
  {
    path: 'flow/RecruitApply',
    name: 'RecruitApply',
    component: () => import('@/modules/flow/hr-staff/views/RecruitApplyView.vue'),
    meta: { title: '招聘申请', skipMenuAuth: true }
  },
  {
    path: 'flow/StaffEntryApply',
    name: 'StaffEntryApply',
    component: () => import('@/modules/flow/hr-staff/views/StaffEntryApplyView.vue'),
    meta: { title: '员工入职流程', skipMenuAuth: true }
  },
  {
    path: 'flow/StaffContractSignApply',
    name: 'StaffContractSignApply',
    component: () => import('@/modules/flow/hr-staff/views/StaffContractSignApplyView.vue'),
    meta: { title: '员工合同签署', skipMenuAuth: true }
  },
  {
    path: 'flow/RegularWorkerApply',
    name: 'RegularWorkerApply',
    component: () => import('@/modules/flow/hr-staff/views/RegularWorkerApplyView.vue'),
    meta: { title: '员工转正申请', skipMenuAuth: true }
  },
  {
    path: 'flow/resignApply',
    name: 'resignApply',
    component: () => import('@/modules/flow/hr-staff/views/ResignApplyView.vue'),
    meta: { title: '离职申请', skipMenuAuth: true }
  },
  {
    path: 'flow/SocialSecurityTransfer',
    name: 'SocialSecurityTransfer',
    component: () => import('@/modules/flow/hr-staff/views/SocialSecurityTransferView.vue'),
    meta: { title: '社保增、减员申请', skipMenuAuth: true }
  }
]

export default flowHrStaffRoutes
