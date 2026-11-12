/**
 * 绩效 V2 考评链路模块路由（任务卡 T-0039）
 * 本卡共 9 条路由记录，统一在此导出，由 src/app/router.ts 在 AppShell 子路由
 * 下展开注册；视图组件由各页实现者随后创建（component 一律懒加载，路由匹配
 * 时才解析）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/performance/index.js:86（/performance 父路由）及 :326-408
 *   （9 条子路由，name 与 meta.label 逐字承接；meta.title 取旧 meta.label）
 * - subPath 与 src/modules/performance-shared/periodDiscoveryEntryClass.ts
 *   冻结表逐字一致——HANDLING：my/report、evaluator/score、department/mutual、
 *   department/final、department/mutual-withdraw；HISTORY：my/result、
 *   employee/objections、department/official、department/history
 */

import type { RouteRecordRaw } from 'vue-router'

export const performanceV2EvalRoutes: RouteRecordRaw[] = [
  {
    // 员工自助工作内容及进度汇报（旧 PerfV2SelfForm，src/router/performance/index.js:326-332）
    path: '/performance/my/report',
    name: 'PerfV2SelfForm',
    component: () => import('@/modules/performance-v2-eval/views/SelfFormView.vue'),
    meta: { title: '工作内容及进度汇报' }
  },
  {
    // 员工绩效评分（旧 PerfV2EvaluatorScore，src/router/performance/index.js:335-341）
    path: '/performance/evaluator/score',
    name: 'PerfV2EvaluatorScore',
    component: () => import('@/modules/performance-v2-eval/views/EvaluatorScoreView.vue'),
    meta: { title: '员工绩效评分' }
  },
  {
    // 我的异议处理（旧 PerfV2ObjectionHandle，src/router/performance/index.js:348-354）
    path: '/performance/employee/objections',
    name: 'PerfV2ObjectionHandle',
    component: () => import('@/modules/performance-v2-eval/views/ObjectionHandleView.vue'),
    meta: { title: '我的异议处理' }
  },
  {
    // 考核结果（员工自助个人结果，旧 PerfV2PersonalResult，src/router/performance/index.js:357-363）
    path: '/performance/my/result',
    name: 'PerfV2PersonalResult',
    component: () => import('@/modules/performance-v2-eval/views/PersonalResultView.vue'),
    meta: { title: '考核结果' }
  },
  {
    // 部门互评（旧 PerfV2Mutual，src/router/performance/index.js:366-372）
    path: '/performance/department/mutual',
    name: 'PerfV2Mutual',
    component: () => import('@/modules/performance-v2-eval/views/DeptV2MutualView.vue'),
    meta: { title: '部门互评' }
  },
  {
    // 部门最终评定（旧 PerfV2FinalRating，src/router/performance/index.js:375-381）
    path: '/performance/department/final',
    name: 'PerfV2FinalRating',
    component: () => import('@/modules/performance-v2-eval/views/FinalRatingView.vue'),
    meta: { title: '部门最终评定' }
  },
  {
    // 部门正式结果（旧 PerfV2OfficialResult，src/router/performance/index.js:384-390）
    path: '/performance/department/official',
    name: 'PerfV2OfficialResult',
    component: () => import('@/modules/performance-v2-eval/views/OfficialResultView.vue'),
    meta: { title: '部门正式结果' }
  },
  {
    // 部门正式结果历史（旧 PerfV2DepartmentHistory，src/router/performance/index.js:393-399）
    path: '/performance/department/history',
    name: 'PerfV2DepartmentHistory',
    component: () => import('@/modules/performance-v2-eval/views/DepartmentHistoryView.vue'),
    meta: { title: '部门正式结果历史' }
  },
  {
    // ===== Performance v2 HR mutual withdraw (perfV2Mutual menu capability)
    // 部门互评撤回（旧 PerfV2MutualWithdraw，src/router/performance/index.js:402-408）
    path: '/performance/department/mutual-withdraw',
    name: 'PerfV2MutualWithdraw',
    component: () => import('@/modules/performance-v2-eval/views/MutualWithdrawView.vue'),
    meta: { title: '部门互评撤回' }
  }
]

export default performanceV2EvalRoutes
