/**
 * 考勤与假期管理模块路由（任务卡 T-0023）
 * 本卡 12 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/crm/index.js:79-135（/crm/* 考勤假期 6 条）
 * - src/router/vacation/index.js:6-42（/vacation 家族 4 条）
 * - src/router/attendance/index.js:3-22（/attendance 家族 2 条）
 *
 * LI-096 修复：/vacation 父路由 redirect 由旧死路径 /vacation/index 修正为 /vacation/MyVacation
 * （旧 src/router/vacation/index.js:8 指向不存在的子路由）。
 * /crm 父路由（redirect /crm/staff）归 T-0022（src/modules/crm-hr/routes.ts），本卡不注册，零冲突。
 * /crm/AttendanceMange 为大小写混写路径，依赖 router.ts 的 sensitive:false（LI-043/D15），
 * 并显式注册别名 /crm/attendanceManage（台账第 390 行要求）。
 */

import type { RouteRecordRaw } from 'vue-router'

export const crmAttendanceRoutes: RouteRecordRaw[] = [
  // ===== /crm/* 考勤假期管理端 6 条（旧 router/crm/index.js:79-135）=====
  {
    path: 'crm/vacation',
    name: 'CrmVacationQuery',
    component: () => import('@/modules/crm-attendance/views/CrmVacationQueryView.vue'),
    meta: { title: '假期查询' }
  },
  {
    path: 'crm/vacationedit',
    name: 'CrmVacationEdit',
    component: () => import('@/modules/crm-attendance/views/CrmVacationEditView.vue'),
    meta: { title: '加班评优假录入' }
  },
  {
    path: 'crm/attenRecord',
    name: 'CrmAttenRecord',
    component: () => import('@/modules/crm-attendance/views/CrmAttenRecordView.vue'),
    meta: { title: '未打卡记录' }
  },
  {
    path: 'crm/expatriateVacationEdit',
    name: 'CrmExpatriateVacationEdit',
    component: () => import('@/modules/crm-attendance/views/CrmExpatriateVacationEditView.vue'),
    meta: { title: '外派调休假录入' }
  },
  {
    path: 'crm/usedVacationEdit',
    name: 'CrmUsedVacationEdit',
    component: () => import('@/modules/crm-attendance/views/CrmUsedVacationEditView.vue'),
    meta: { title: '已休假期录入' }
  },
  {
    path: 'crm/AttendanceMange',
    name: 'CrmAttendanceManage',
    // 历史书签兼容别名（旧路由无该别名，台账第 390 行登记要求保留）
    alias: ['/crm/attendanceManage'],
    component: () => import('@/modules/crm-attendance/views/CrmAttendanceManageView.vue'),
    meta: { title: '考勤记录管理' }
  },

  // ===== /vacation 家族 4 条（旧 router/vacation/index.js:6-42；LI-096 修正根重定向）=====
  {
    path: 'vacation',
    name: 'VacationRoot',
    redirect: '/vacation/MyVacation',
    meta: { title: '考勤管理' }
  },
  {
    path: 'vacation/MyVacation',
    name: 'VacationMyVacation',
    component: () => import('@/modules/crm-attendance/views/MyVacationView.vue'),
    meta: { title: '我的假期' }
  },
  {
    path: 'vacation/LeaveRecord',
    name: 'VacationLeaveRecord',
    component: () => import('@/modules/crm-attendance/views/LeaveRecordView.vue'),
    meta: { title: '我的休假记录' }
  },
  {
    path: 'vacation/MyAttendance',
    name: 'VacationMyAttendance',
    component: () => import('@/modules/crm-attendance/views/MyAttendanceView.vue'),
    meta: { title: '我的考勤打卡记录' }
  },

  // ===== /attendance 家族 2 条（旧 router/attendance/index.js:3-22）=====
  {
    path: 'attendance',
    name: 'AttendanceRoot',
    redirect: '/attendance/index',
    meta: { title: '考勤管理' }
  },
  {
    path: 'attendance/index',
    name: 'AttendanceIndex',
    component: () => import('@/modules/crm-attendance/views/AttendanceIndexView.vue'),
    meta: { title: '考勤' }
  }
]

export default crmAttendanceRoutes
