/**
 * 人事考勤假勤类流程路由定义（T-0047）
 * 覆盖 6 条 /flow/* 流程表单路由，导出后由 src/app/router.ts 在 AppShell 子路由中展开注册。
 * 路由名/路径/标题严格承接旧前端 src/router/flow/index.js:333-363,705-707,752-754（基准 76d34685）；
 * 前 4 条命中旧 ignoreAuthPage 白名单（skipMenuAuth: true），后 2 条不设（D15）。
 * 对照旧前端：
 * - src/views/flow/form/human_resource/AttendanceUnusual.vue（考勤异常申述）
 * - src/views/flow/form/human_resource/WorkTravelApply.vue（出差流程申请）
 * - src/views/flow/form/human_resource/OutApply.vue（外出申请）
 * - src/views/flow/form/human_resource/WorkOvertime.vue（加班申请）
 * - src/views/flow/form/human_resource/ResumptionFromLeave.vue（销假流程）
 * - src/views/flow/form/human_resource/ReturnToWorkEarlyApply.vue（【外出/出差】提前返岗）
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowHrAttendanceRoutes: RouteRecordRaw[] = [
  {
    path: 'flow/unusual',
    name: 'unusual',
    component: () => import('./views/AttendanceUnusualView.vue'),
    meta: { title: '考勤异常申述', skipMenuAuth: true }
  },
  {
    path: 'flow/worktravel',
    name: 'worktravel',
    component: () => import('./views/WorkTravelApplyView.vue'),
    meta: { title: '出差流程申请', skipMenuAuth: true }
  },
  {
    path: 'flow/outapply',
    name: 'outapply',
    component: () => import('./views/OutApplyView.vue'),
    meta: { title: '外出申请', skipMenuAuth: true }
  },
  {
    path: 'flow/overtime',
    name: 'overtime',
    component: () => import('./views/WorkOvertimeView.vue'),
    meta: { title: '加班申请', skipMenuAuth: true }
  },
  {
    path: 'flow/ResumptionFromLeave',
    name: 'ResumptionFromLeave',
    component: () => import('./views/ResumptionFromLeaveView.vue'),
    meta: { title: '销假流程', skipMenuAuth: true }
  },
  {
    path: 'flow/ReturnToWorkEarlyApply',
    name: 'ReturnToWorkEarlyApply',
    component: () => import('./views/ReturnToWorkEarlyView.vue'),
    meta: { title: '【外出/出差】提前返岗', skipMenuAuth: true }
  }
]

export default flowHrAttendanceRoutes
