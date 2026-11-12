/**
 * 绩效管理 v2 HR 域模块路由（任务卡 T-0040）
 * 本卡 7 条 /performance/* HR 页面路由统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端：src/router/performance/index.js:409-474（路径/名称/标题逐条对齐）。
 *
 * 说明：
 * 1. 旧父路由 /performance（index.js:85-95，name 'performance'）的 redirect 指向 v1 页面
 *    "绩效考核表填报"（/performance/MyPerformanceReport），该页面不在本卡 7 条范围内，由后续
 *    任务卡迁移；此处原样保留旧 redirect 目标，迁移前命中外壳内"模块建设中"兜底页。
 *    父路由 name 按新仓惯例改用 PerformanceRoot（同 crm-hr 的 CrmRoot 先例；旧前端无
 *    name: 'performance' 的命名跳转引用，重命名无破坏）。
 * 2. 旧路由 meta 仅有 label、无权限码字段，新仓守卫按菜单 path 鉴权
 *    （src/app/guards.ts:106），故 meta 仅承载中文 title，不发明权限字段。
 *    按钮级权限码由各页面按旧源码 checkCurrActionAuthed 用法以 usePermission()/v-permission 实现：
 *    - ResultQuery / Summary：perf:result:read（ResultQuery.vue:481、Summary.vue:462）
 *    - Progress：perf:progress:read（Progress.vue:588）
 *    - ScoreWithdraw：perf:score:withdraw（ScoreWithdraw.vue:417）
 *    - EmployeeReplace / DepartmentReplace：perf:assignment:replace（EmployeeReplace.vue:499、DepartmentReplace.vue:476）
 *    - Publication：门禁 perf:publication:read，预览/执行另需 perf:publication:publish（Publication.vue:608-609）
 */

import type { RouteRecordRaw } from 'vue-router'

export const performanceV2HrRoutes: RouteRecordRaw[] = [
  {
    // /performance 父路由：仅承载子路由并保留旧重定向（旧 index.js:85-95）
    path: '/performance',
    name: 'PerformanceRoot',
    redirect: '/performance/MyPerformanceReport',
    meta: { title: '绩效管理' },
    children: [
      {
        // 员工考核结果查询（旧 index.js:409-417，perfV2ResultQuery 菜单能力）
        path: 'results',
        name: 'PerfV2ResultQuery',
        component: () => import('@/modules/performance-v2-hr/views/ResultQueryView.vue'),
        meta: { title: '员工考核结果查询' }
      },
      {
        // 当期考核结果汇总（旧 index.js:418-426，perfV2ResultQuery 菜单能力）
        path: 'summaries',
        name: 'PerfV2Summary',
        component: () => import('@/modules/performance-v2-hr/views/SummaryView.vue'),
        meta: { title: '当期考核结果汇总' }
      },
      {
        // 考核进度（旧 index.js:427-435，perfV2Preflight 菜单能力）
        path: 'progress',
        name: 'PerfV2Progress',
        component: () => import('@/modules/performance-v2-hr/views/ProgressView.vue'),
        meta: { title: '考核进度' }
      },
      {
        // 评分撤回（旧 index.js:436-444，perfV2ResultQuery 菜单能力，权限码 perf:score:withdraw）
        path: 'scores/withdraw',
        name: 'PerfV2ScoreWithdraw',
        component: () => import('@/modules/performance-v2-hr/views/ScoreWithdrawView.vue'),
        meta: { title: '评分撤回' }
      },
      {
        // 员工考评人替换（旧 index.js:445-453，perfV2Assignment 菜单能力）
        path: 'assignment/employee-replace',
        name: 'PerfV2EmployeeReplace',
        component: () => import('@/modules/performance-v2-hr/views/EmployeeReplaceView.vue'),
        meta: { title: '员工考评人替换' }
      },
      {
        // 部门考评人替换（旧 index.js:454-462，perfV2Assignment 菜单能力）
        path: 'assignment/department-replace',
        name: 'PerfV2DepartmentReplace',
        component: () => import('@/modules/performance-v2-hr/views/DepartmentReplaceView.vue'),
        meta: { title: '部门考评人替换' }
      },
      {
        // 结果待发布（旧 index.js:463-474，perfV2Publication 隐藏载体，门禁 perf:publication:read，
        // 预览/执行另需 perf:publication:publish；不得借用 perf:progress:read / perf:result:read）
        path: 'results/publication',
        name: 'PerfV2Publication',
        component: () => import('@/modules/performance-v2-hr/views/PublicationView.vue'),
        meta: { title: '结果待发布' }
      }
    ]
  }
]

export default performanceV2HrRoutes
