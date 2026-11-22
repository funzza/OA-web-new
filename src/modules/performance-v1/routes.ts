/**
 * 绩效管理 V1 模块路由（任务卡 T-0037「地基」分组）
 * 本卡共 21 条路由记录（1 根容器 + 20 子记录：18 条挂组件 + 2 条旧页签重定向），
 * 统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/performance/index.js:85-254（/performance 根 + 20 条子路由，
 *   name 与旧逐一一致；V2 路由 index.js:255-474 归 T-0041 等后续任务，不在本卡）
 *
 * 旧根容器为 render router-view 函数组件（index.js:89-91）；vue-router 4 下
 * 仅 redirect + children 的透传记录等价，children 直接渲染于上级 router-view
 * （与 src/modules/bid-detection/routes.ts 根容器同款写法）。
 *
 * 视图说明：当前全部为占位 stub（页面标题 + 占位说明），meta.title 用旧
 * meta.label；页面实现由 T-0037 后续分组按 docs/checklists/performance-v1.md
 * 分节替换。ResultManagement 与 EmployeeAssessmentResult 在旧路由中复用同一
 * 组件 EmployeeAssessmentResult（index.js:176-181 / 247-254），stub 阶段各挂
 * 各的占位视图，替换时两记录应指向同一实现视图。
 */

import type { NavigationGuardWithThis, RouteLocationNormalized, RouteRecordRaw } from 'vue-router'
import { isMenuRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 绩效 V1 子钻取页父级菜单继承守卫（Carbon #234 P1-0）：
 * 5 条子钻取路由（EmployeeConfigDetail / FormDesigner / FormRender / progressDetail /
 * 领导打分态 MyPerformanceReport）在生产菜单中不挂独立左侧菜单，需允许持有自身或
 * 对应父级菜单的账号进入，无权账号 100% 拦至 /auth/noauth；同时在无 Pinia 或未置
 * 登录态的孤立路由单测下放行，避免劫持本地单测路由。
 */
function createParentMenuAuthGuard(
  resolveAllowedPaths: (to: RouteLocationNormalized) => readonly string[]
): NavigationGuardWithThis<undefined> {
  return (to) => {
    let authStore: ReturnType<typeof useAuthStore> | null = null
    try {
      authStore = useAuthStore()
    } catch {
      return true
    }
    if (!authStore.token && !authStore.isLogend) {
      return true
    }
    const permitted = resolveAllowedPaths(to).some((p) =>
      isMenuRouteAuthed(p, authStore.authMenuList)
    )
    return permitted ? true : '/auth/noauth'
  }
}

const requireEmployeeConfigDetailAuth = createParentMenuAuthGuard(() => [
  '/performance/EmployeeConfigDetail',
  '/performance/EmployeeSetting'
])

const requireFormDesignerAuth = createParentMenuAuthGuard(() => [
  '/performance/FormDesigner',
  '/performance/EmployeeConfigDetail',
  '/performance/EmployeeSetting'
])

const requireFormRenderAuth = createParentMenuAuthGuard(() => [
  '/performance/FormRender',
  '/performance/EmployeeConfigDetail',
  '/performance/EmployeeSetting'
])

const requireProgressDetailAuth = createParentMenuAuthGuard(() => [
  '/performance/progressDetail',
  '/performance/progressManagement'
])

const requireMyPerformanceReportAuth = createParentMenuAuthGuard((to) => {
  const rawStaffId = Array.isArray(to.query.staffId) ? to.query.staffId[0] : to.query.staffId
  return rawStaffId
    ? ['/performance/MyPerformanceReport', '/performance/SubordinatePerformanceScore']
    : ['/performance/MyPerformanceReport']
})

export const performanceV1Routes: RouteRecordRaw[] = [
  {
    // 旧 index.js:85-95：/performance 根 redirect 至绩效考核表填报
    path: '/performance',
    name: 'performance',
    redirect: '/performance/MyPerformanceReport',
    meta: { title: '绩效管理' },
    children: [
      {
        // 旧 index.js:97-103
        path: 'MyPerformanceResult',
        name: 'MyPerformanceResult',
        component: () => import('@/modules/performance-v1/views/MyPerformanceResultView.vue'),
        meta: { title: '我的考核成绩' }
      },
      {
        // 旧 index.js:104-110
        path: 'MyPerformanceReport',
        name: 'MyPerformanceReport',
        component: () => import('@/modules/performance-v1/views/MyPerformanceReportView.vue'),
        meta: { title: '绩效考核表填报', skipMenuAuth: true },
        beforeEnter: requireMyPerformanceReportAuth
      },
      {
        // 旧 index.js:111-117
        path: 'SubordinatePerformanceScore',
        name: 'SubordinatePerformanceScore',
        component: () =>
          import('@/modules/performance-v1/views/SubordinatePerformanceScoreView.vue'),
        meta: { title: '绩效考核打分' }
      },
      {
        // 旧 index.js:118-125
        path: 'SubordinatePerformanceResult',
        name: 'SubordinatePerformanceResult',
        component: () =>
          import('@/modules/performance-v1/views/SubordinatePerformanceResultView.vue'),
        meta: { title: '下属绩效管理' }
      },
      {
        // 旧 index.js:126-133
        path: 'EmployeeSetting',
        name: 'EmployeeSetting',
        component: () => import('@/modules/performance-v1/views/EmployeeSettingView.vue'),
        meta: { title: '员工考核设置' }
      },
      {
        // 旧 index.js:134-141
        path: 'DepartmentSetting',
        name: 'DepartmentSetting',
        component: () => import('@/modules/performance-v1/views/DepartmentSettingView.vue'),
        meta: { title: '部门考核设置' }
      },
      {
        // 旧 index.js:142-150：相对别名 'GeneralSettings' 在 vue-router 4 下
        // 解析为 /performance/GeneralSettings，旧 URL 保持可达
        path: 'settings/general',
        name: 'GeneralSettings',
        alias: 'GeneralSettings',
        component: () => import('@/modules/performance-v1/views/GeneralSettingsView.vue'),
        meta: { title: '考核总体设置' }
      },
      {
        // 旧 index.js:151-158
        path: 'FormDesigner',
        name: 'FormDesigner',
        component: () => import('@/modules/performance-v1/views/FormDesignerView.vue'),
        meta: { title: '考核表设计', skipMenuAuth: true },
        beforeEnter: requireFormDesignerAuth
      },
      {
        // 旧 index.js:159-166
        path: 'FormRender',
        name: 'FormRender',
        component: () => import('@/modules/performance-v1/views/FormRenderView.vue'),
        meta: { title: '考核表查看', skipMenuAuth: true },
        beforeEnter: requireFormRenderAuth
      },
      {
        // 旧 index.js:167-174
        path: 'EmployeeConfigDetail',
        name: 'EmployeeConfigDetail',
        component: () => import('@/modules/performance-v1/views/EmployeeConfigDetailView.vue'),
        meta: { title: '员工考核配置', skipMenuAuth: true },
        beforeEnter: requireEmployeeConfigDetailAuth
      },
      {
        // 旧 index.js:175-182：ResultManagement 复用 EmployeeAssessmentResult 组件
        path: 'ResultManagement',
        name: 'ResultManagement',
        component: () => import('@/modules/performance-v1/views/ResultManagementView.vue'),
        meta: { title: '员工考核结果' }
      },
      {
        // 旧 index.js:183-190
        path: 'progressManagement',
        name: 'progressManagement',
        component: () => import('@/modules/performance-v1/views/ProgressManagementView.vue'),
        meta: { title: '报送进度管理' }
      },
      {
        // 旧 index.js:191-198
        path: 'progressDetail',
        name: 'progressDetail',
        component: () => import('@/modules/performance-v1/views/ProgressDetailView.vue'),
        meta: { title: '进度详情', skipMenuAuth: true },
        beforeEnter: requireProgressDetailAuth
      },
      {
        // 旧 index.js:199-206：旧月度页签仅剩重定向（组件已不在路由挂载）
        path: 'MonthlyEvaluation',
        name: 'MonthlyEvaluation',
        redirect: '/performance/EmployeeAssessmentResult',
        meta: { title: '员工考核结果' }
      },
      {
        // 旧 index.js:207-214：旧季度页签仅剩重定向（组件已不在路由挂载）
        path: 'QuarterlyEvaluation',
        name: 'QuarterlyEvaluation',
        redirect: '/performance/EmployeeAssessmentResult',
        meta: { title: '员工考核结果' }
      },
      {
        // 旧 index.js:215-222
        path: 'resultSummary',
        name: 'resultSummary',
        component: () => import('@/modules/performance-v1/views/ResultSummaryView.vue'),
        meta: { title: '绩效考核成绩汇总' }
      },
      {
        // 旧 index.js:223-230
        path: 'MutualEvaluation',
        name: 'MutualEvaluation',
        component: () => import('@/modules/performance-v1/views/MutualEvaluationView.vue'),
        meta: { title: '部门互评' }
      },
      {
        // 旧 index.js:231-238
        path: 'SelfEvaluation',
        name: 'SelfEvaluation',
        component: () => import('@/modules/performance-v1/views/SelfEvaluationView.vue'),
        meta: { title: '部门自评' }
      },
      {
        // 旧 index.js:239-246
        path: 'DepartmentScoring',
        name: 'DepartmentScoring',
        component: () => import('@/modules/performance-v1/views/DepartmentScoringView.vue'),
        meta: { title: '部门考核打分' }
      },
      {
        // 旧 index.js:247-254
        path: 'EmployeeAssessmentResult',
        name: 'EmployeeAssessmentResult',
        component: () => import('@/modules/performance-v1/views/EmployeeAssessmentResultView.vue'),
        meta: { title: '员工考核结果' }
      }
    ]
  }
]

export default performanceV1Routes
