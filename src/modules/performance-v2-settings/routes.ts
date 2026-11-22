/**
 * 绩效 V2 考核设置模块路由（任务卡 T-0038；templates 路由由 T-0041 追加）
 * 本卡共 8 条路由记录，统一在此导出，由 src/app/router.ts 在 AppShell
 * 子路由下展开注册（置于 bid-detection 之后、:pathMatch 兜底之前）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/router/performance/index.js:255-323`：父路径 `/performance`（该文件
 * :85-96）+ `settings/*` 子路径；本模块将设置域收口为 `/performance/settings`
 * 父路由（redirect 至个人考核系数设置）+ 8 条子路由，name/path/meta.title
 * 与旧路由逐条一致（旧 meta.label 文案原样承接为新 meta.title）。
 *
 * T-0041 追加说明：`/performance/settings/templates`（PerfV2Templates，旧
 * index.js:316-323，label「考核表模板管理」）原由 Owner 2026-11-11 拍板自
 * T-0038 拆出（T-0038 交付时此处为「严禁新增」注释），本卡按 D13 路线 A 落地
 * 自研轻量结构化模板设计器后正式挂载；子路由置于 publication-groups 之后，
 * 与旧路由表顺序一致。挂载方式：路由记录写在本文件内经 router.ts:241 既有
 * `...performanceV2SettingsRoutes` spread 展开，router.ts 零改动（避免重复路由）。
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isMenuRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 动态子路由父菜单权限继承守卫（W3-10B P0-1 / Carbon #241 安全护栏）：
 * /performance/settings/employees/:staffId 未单独挂在后台 sm_menu 左侧菜单，
 * 先经 meta.skipMenuAuth 跳过全局精确 URL 匹配，再由本路由级 beforeEnter 通过
 * isMenuRouteAuthed 严格校验已登录用户是否持有父列表菜单 /performance/settings/employees
 * （或本页菜单且 state === 1），无权一律拦截至 /auth/noauth；
 * 兼容无 Pinia 或未置登录态的孤立路由单测（线上未登录场景已先由全局守卫拦截跳登录页）。
 */
function createParentMenuAuthGuard(
  allowedMenuPaths: readonly string[]
): NavigationGuardWithThis<undefined> {
  return () => {
    let authStore: ReturnType<typeof useAuthStore>
    try {
      authStore = useAuthStore()
    } catch {
      return true
    }
    if (!authStore.token && !authStore.isLogend) {
      return true
    }
    const menus = authStore.authMenuList
    const permitted = allowedMenuPaths.some((path) => isMenuRouteAuthed(path, menus))
    return permitted ? true : '/auth/noauth'
  }
}

const requireEmployeeEditorAuth = createParentMenuAuthGuard([
  '/performance/settings/employees',
  '/performance/settings/employees/:staffId'
])

export const performanceV2SettingsRoutes: RouteRecordRaw[] = [
  {
    // /performance/settings 父路由：设置域入口重定向至个人考核系数设置
    path: '/performance/settings',
    name: 'PerformanceV2SettingsRoot',
    redirect: '/performance/settings/personal-schemes',
    meta: { title: '考核设置' },
    children: [
      {
        // 旧 index.js:256-263（PersonalSchemes / 个人考核系数设置）
        path: 'personal-schemes',
        name: 'PersonalSchemes',
        component: () => import('@/modules/performance-v2-settings/views/PersonalSchemesView.vue'),
        meta: { title: '个人考核系数设置' }
      },
      {
        // 旧 index.js:264-271（DepartmentSchemes / 部门考核系数设置）
        path: 'department-schemes',
        name: 'DepartmentSchemes',
        component: () =>
          import('@/modules/performance-v2-settings/views/DepartmentSchemesView.vue'),
        meta: { title: '部门考核系数设置' }
      },
      {
        // 旧 index.js:272-279（PerformanceV2Departments / 部门考核设置）
        path: 'departments',
        name: 'PerformanceV2Departments',
        component: () => import('@/modules/performance-v2-settings/views/DepartmentsView.vue'),
        meta: { title: '部门考核设置' }
      },
      {
        // 旧 index.js:280-288（EmployeeConfigsV2 / 员工考核设置）
        path: 'employees',
        name: 'EmployeeConfigsV2',
        component: () => import('@/modules/performance-v2-settings/views/EmployeeConfigsView.vue'),
        meta: { title: '员工考核设置' }
      },
      {
        // 旧 index.js:289-296（EmployeeConfigEditorV2 / 员工考核配置；:staffId 参数契约保持）
        // 动态详情子路由未单独挂 sm_menu，经 skipMenuAuth + beforeEnter 继承父列表菜单鉴权
        path: 'employees/:staffId',
        name: 'EmployeeConfigEditorV2',
        component: () =>
          import('@/modules/performance-v2-settings/views/EmployeeConfigEditorView.vue'),
        meta: { title: '员工考核配置', skipMenuAuth: true },
        beforeEnter: requireEmployeeEditorAuth
      },
      {
        // 旧 index.js:297-305（PerfV2Preflight / 配置完整性检查）
        path: 'preflight',
        name: 'PerfV2Preflight',
        component: () => import('@/modules/performance-v2-settings/views/PreflightView.vue'),
        meta: { title: '配置完整性检查' }
      },
      {
        // 旧 index.js:306-314（PublicationGroupsV2 / 发布组设置）
        path: 'publication-groups',
        name: 'PublicationGroupsV2',
        component: () =>
          import('@/modules/performance-v2-settings/views/PublicationGroupsView.vue'),
        meta: { title: '发布组设置' }
      },
      {
        // 旧 index.js:316-323（PerfV2Templates / 考核表模板管理；T-0041 追加）
        path: 'templates',
        name: 'PerfV2Templates',
        component: () => import('@/modules/performance-v2-settings/views/TemplatesView.vue'),
        meta: { title: '考核表模板管理' }
      }
    ]
  }
]

export default performanceV2SettingsRoutes
