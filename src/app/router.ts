/**
 * 路由总表与实例定义
 * 依据：docs/tasks/T-0003.md §3.6 及 docs/decisions.md (D15)
 */

import { nextTick } from 'vue'
import {
  createRouter,
  createWebHashHistory,
  createWebHistory,
  type NavigationFailure,
  type RouteLocationNormalized,
  type RouteRecordRaw,
  type RouterHistory,
  type RouterScrollBehavior
} from 'vue-router'
import { isNativeShellRuntime } from '@/core/platform/runtime'
import { setPageTitle } from '@/core/platform/navigation'
import { useAuthStore } from '@/stores/auth'
import AppShell from '@/layouts/AppShell.vue'
import { attachRouterProgressHooks } from '@/layouts/composables/useRouteProgress'
import LoginView from '@/modules/auth/views/LoginView.vue'
import NoAuthView from '@/modules/auth/views/NoAuthView.vue'
import Page404View from '@/modules/auth/views/Page404View.vue'
import PortalHomeView from '@/modules/home/views/PortalHomeView.vue'
import UnderConstructionView from './views/UnderConstructionView.vue'
import NotLoginPreviewView from './views/NotLoginPreviewView.vue'
import { flowFmConfigRoutes } from '@/modules/flow/fm-config/routes'
import { flowEngineManageRoutes } from '@/modules/flow/engine-manage/routes'
import { flowAdminGeneralRoutes } from '@/modules/flow/admin-general/routes'
import { infoRoutes } from '@/modules/info/routes'
import { systemRoleAuthRoutes } from '@/modules/system/role-auth/routes'
import { systemEntConfigRoutes } from '@/modules/system/ent-config/routes'
import { systemDictMenuOrgRoutes } from '@/modules/system/dict/routes'
import { systemAuditBidRoutes } from '@/modules/system/audit-bid/routes'
import { profileEntrustRoutes } from '@/modules/profile-entrust/routes'
import { crmAttendanceRoutes } from '@/modules/crm-attendance/routes'
import { financialManagementRoutes } from '@/modules/financial/routes'
import { crmHrRoutes } from '@/modules/crm-hr/routes'
import { signatureRoutes } from '@/modules/signature/routes'
import { carQualRoutes } from '@/modules/car-qual/routes'
import { administratorRoutes } from '@/modules/administrator/routes'
import { licenceRoutes } from '@/modules/licence/routes'
import { drpMaterialRoutes } from '@/modules/drp-material/routes'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import { projectLedgerRoutes } from '@/modules/project-ledger/routes'
import { projectContractRoutes } from '@/modules/project-contract/routes'
import { managementRoutes } from '@/modules/management/routes'
import { bidDetectionRoutes } from '@/modules/bid-detection/routes'
import { statRoutes } from '@/modules/stat/routes'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import { performanceV2SettingsRoutes } from '@/modules/performance-v2-settings/routes'
import { performanceV2EvalRoutes } from '@/modules/performance-v2-eval/routes'
import { performanceV2HrRoutes } from '@/modules/performance-v2-hr/routes'
import { flowHrAttendanceRoutes } from '@/modules/flow/hr-attendance/routes'
import { flowPublishInfoRoutes } from '@/modules/flow/publish-info/routes'
import { flowHrStaffRoutes } from '@/modules/flow/hr-staff/routes'
import { flowAdminSealLicenceRoutes } from '@/modules/flow/admin-seal-licence/routes'
import { flowProjectBidRoutes } from '@/modules/flow/project-bid/routes'
import { flowFinExpenseRoutes } from '@/modules/flow/fin-expense/routes'
import { flowContractManageRoutes } from '@/modules/flow/contract-manage/routes'

export const routes: RouteRecordRaw[] = [
  // 1. 独立免登路由（不嵌套 AppShell 外壳、不挂载水印）
  {
    path: '/auth',
    redirect: '/auth/login'
  },
  {
    path: '/auth/login',
    name: 'Login',
    component: LoginView,
    meta: { title: '登录', requiresAuth: false }
  },
  {
    path: '/auth/noauth',
    name: 'NoAuth',
    component: NoAuthView,
    meta: { title: '暂无权限', requiresAuth: false }
  },
  {
    path: '/auth/register',
    redirect: '/auth/login' // LI-050: 废弃英文假注册，重定向至登录页
  },
  {
    path: '/auth/forget',
    redirect: '/auth/login' // LI-050: 废弃英文假找回，重定向至登录页
  },
  {
    path: '/notLoginOnlineFilePreview',
    redirect: '/notLoginOnlineFilePreview/Index'
  },
  {
    path: '/notLoginOnlineFilePreview/Index',
    name: 'NotLoginOnlineFilePreview',
    component: NotLoginPreviewView,
    meta: { title: '免登录文件预览', requiresAuth: false }
  },
  // 404 错误页（T-0046；对应旧 src/router/error/index.js:4-7 根级 path:'*' 挂载，
  // 位于外壳容器之外；未匹配路径仍由外壳内 NotFoundFallback 承接"模块建设中"，
  // 保持 tests/unit/scaffold.spec.ts 对 NotFoundFallback 的既有断言）
  {
    path: '/404',
    name: 'Page404',
    component: Page404View,
    meta: { title: '404', requiresAuth: false, skipMenuAuth: true }
  },

  // 2. 嵌套在 AppShell 响应式外壳内的已鉴权路由
  {
    path: '/',
    component: AppShell,
    children: [
      {
        path: '',
        redirect: '/index/mfindex'
      },
      {
        path: 'index',
        redirect: '/index/mfindex'
      },
      {
        path: 'index/mfindex',
        name: 'WorkBenchMfIndex',
        component: PortalHomeView,
        meta: { title: '首页', skipMenuAuth: true }
      },
      {
        path: 'dashboard',
        name: 'DashboardAlias',
        component: PortalHomeView,
        meta: { title: '首页', skipMenuAuth: true } // LI-021: 兼容旧白名单与历史书签
      },
      {
        path: 'under-construction',
        name: 'UnderConstruction',
        component: UnderConstructionView,
        meta: { title: '模块建设中', skipMenuAuth: true }
      },
      {
        path: 'system/user',
        name: 'SystemUser',
        component: () => import('@/modules/system/user/views/SystemUserView.vue'),
        meta: { title: '系统用户' }
      },
      {
        path: 'flow/holiday',
        name: 'FlowHolidayApply',
        component: () => import('@/modules/flow/holiday/views/HolidayApplyView.vue'),
        meta: { title: '休假流程申请', skipMenuAuth: true }
      },
      {
        path: 'flow/ReimburseApply',
        name: 'FlowReimburseApply',
        component: () => import('@/modules/flow/reimburse/views/ReimburseApplyView.vue'),
        meta: { title: '报销流程', skipMenuAuth: true }
      },
      {
        path: 'flow',
        redirect: '/flow/index'
      },
      {
        path: 'flow/new',
        name: 'FlowNew',
        component: () => import('@/modules/flow/center/views/FlowNewView.vue'),
        meta: { title: '新建流程' }
      },
      {
        path: 'flow/newmod',
        name: 'FlowNewMod',
        component: () => import('@/modules/flow/center/views/FlowNewModView.vue'),
        meta: { title: '新建流程' }
      },
      {
        path: 'flow/index',
        name: 'FlowIndex',
        component: () => import('@/modules/flow/center/views/FlowCenterListView.vue'),
        meta: { title: '我的请求' }
      },
      {
        path: 'flow/waitdeal',
        name: 'FlowWaitDeal',
        component: () => import('@/modules/flow/center/views/FlowCenterListView.vue'),
        meta: { title: '待办事项' }
      },
      {
        path: 'flow/dealed',
        name: 'FlowDealed',
        component: () => import('@/modules/flow/center/views/FlowCenterListView.vue'),
        meta: { title: '已办事项' }
      },
      {
        path: 'flow/search',
        name: 'FlowSearch',
        component: () => import('@/modules/flow/center/views/FlowCenterListView.vue'),
        meta: { title: '流程查询' }
      },
      {
        path: 'flow/control',
        name: 'FlowControl',
        component: () => import('@/modules/flow/center/views/FlowCenterListView.vue'),
        meta: { title: '流程监控' }
      },
      {
        path: 'system/change',
        name: 'SystemChangePwd',
        component: () => import('@/modules/personal/views/ChangePwdView.vue'),
        meta: { title: '修改密码' }
      },
      {
        path: 'personal',
        redirect: '/personal/index'
      },
      {
        path: 'personal/index',
        name: 'PersonalSchedule',
        component: () => import('@/modules/personal/views/PersonalScheduleView.vue'),
        meta: { title: '个人日程' }
      },
      {
        path: 'personal/curruser',
        name: 'PersonalCurrUser',
        component: () => import('@/modules/personal/views/CurrUserView.vue'),
        meta: { title: '用户信息' }
      },
      // 流程引擎配置（一）：流程类型 / 流程类型模板 / 流程信息 / 流程信息模板（T-0018）
      ...flowFmConfigRoutes,
      // 系统角色与权限矩阵管理（T-0015，8 条路由经模块 routes.ts 导出后在此展开）
      ...systemRoleAuthRoutes,
      // 企业开通/企业菜单分配/地域管理/系统日历/短信配置（T-0016，5 条路由经模块 routes.ts 导出后在此展开）
      ...systemEntConfigRoutes,
      // 系统日志、文件审计记录与开标人员管理（T-0017，4 条路由经模块 routes.ts 导出后在此展开）
      ...systemAuditBidRoutes,
      // 流程引擎配置管理（T-0019：环节/流程模板/流程应用/规则组/流程图绘制与展示）
      ...flowEngineManageRoutes,
      // 行政后勤流程表单（T-0050：用车申请/车辆调配申请/办公用品领取/采购申请/请款单申请/入退宿申请，共 6 条路由）
      ...flowAdminGeneralRoutes,
      // 信息管理与寻呼消息中心（T-0020：信息列表/管理/详情/修改/模板/消息/寻呼发布/未读消息/发文字号，共 10 条路由）
      ...infoRoutes,
      // 系统字典、菜单与机构部门管理（T-0014，5 条路由经模块 routes.ts 导出后在此展开）
      ...systemDictMenuOrgRoutes,
      // 我的资料 / 上传资料 / 流程委托（T-0021，7 条路由经模块 routes.ts 导出后在此展开）
      ...profileEntrustRoutes,
      // 考勤与假期管理（T-0023：/crm/* 考勤假期 6 条 + /vacation 家族 4 条 + /attendance 家族 2 条，共 12 条路由；/vacation 重定向修正落实 LI-096）
      ...crmAttendanceRoutes,
      // 财务管理台账（T-0024：发票查验/公司税号/费用类别/报销付款/银行账户 + 根重定向，共 6 条路由）
      ...financialManagementRoutes,
      // 人事档案、组织职务与员工合同管理（T-0022，/crm 根路由 redirect /crm/staff + 8 条子路由）
      ...crmHrRoutes,
      // 电子签章管理（T-0029：签章记录/签章设置/印章设置/签章主体设置/签章流程管理 + 根重定向，共 6 条路由；根重定向修正落实 LI-104）
      ...signatureRoutes,
      // 车辆管理与企业资质管理（T-0025：/car 家族 8 条 + /qualInfo 家族 2 条，共 10 条路由；/car 重定向修正落实 LI-100）
      ...carQualRoutes,
      // 行政后勤与快递收发管理（T-0026：菜系添加/我的快递/行政收件/行政寄件/个人收件/个人寄件，共 7 条路由；根重定向修正落实 LI-101）
      ...administratorRoutes,
      // 证件办理与证照管理（T-0028：/licence/* 5 条 + /licencemanage/* 11 条，共 16 条路由；根路由重定向落实 LI-103）
      ...licenceRoutes,
      // 进销存物资与材料库管理（T-0027：/drp/* 8 条 + /material/* 5 条，共 13 条路由；根重定向落实 LI-102）
      ...drpMaterialRoutes,
      // 在建项目核心管理与详情成本库（T-0032：/project 核心 7 条路由）
      ...projectCoreRoutes,
      // 项目财务、结算与法务台账（T-0033：/project/* 6 条台账路由，落实 LI-112）
      ...projectLedgerRoutes,
      // 项目合同台账、开票收款与归档管理（T-0034：/project/* 7 条路由，落实 LI-113）
      ...projectContractRoutes,
      // 租客信息管理与园区经营台账（T-0031：/management/* 2 条 + /managementinfo/* 2 条，共 4 条路由；落实 LI-024 与 LI-110）
      ...managementRoutes,
      // 投标管理与检测业务管理（T-0030：/bid/* 6 条 + /detectionServiceManagement/* 3 条，共 9 条路由；根重定向落实 LI-109）
      ...bidDetectionRoutes,
      // 统计报表与绩效入口（T-0036：/stat/* 19 条子路由（2 条含小写 alias）+ /achieve/* 1 条，共 22 条路由记录）
      ...statRoutes,
      // 绩效管理 V1（T-0037：/performance 根 + 20 条子记录，共 21 条路由）
      ...performanceV1Routes,
      // 绩效 V2 考核设置（T-0038 7 条 + T-0041 templates 1 条，共 8 条路由）
      ...performanceV2SettingsRoutes,
      // 绩效 V2 考评链路（T-0039：/performance/* V2 考评 9 条路由，路由名与标题承接旧 src/router/performance/index.js:326-408）
      ...performanceV2EvalRoutes,
      // 绩效管理 v2 HR 页面（T-0040：/performance 父路由 + results/summaries/progress/scores/withdraw/assignment/publication 7 条子路由）
      ...performanceV2HrRoutes,
      // 人事考勤假勤类流程表单（T-0047：考勤异常申诉/出差/外出/加班/销假/提前返岗 6 条 /flow/* 路由，卡内 3 Subagent 分片并行）
      ...flowHrAttendanceRoutes,
      // 信息发布类流程表单（T-0046：NewsContent 体系 8 路由 + 红头文件，共 9 条 /flow/* 路由）
      ...flowPublishInfoRoutes,
      // 人事招聘、入转离与合同社保类流程表单（T-0048：/flow/* 7 条人事流程表单，卡内 4 个分片 Subagent 并行开发后由主 Agent 汇总挂载）
      ...flowHrStaffRoutes,
      // 行政印章与证照类流程表单（T-0049：证照三流程 + 公章/项目章/合同用章备案 + 实验室/检测报告/南昌县合同用章，共 9 条路由；白名单对齐旧 Constant.js:44-51）
      ...flowAdminSealLicenceRoutes,
      // 投标、检测与工程项目资金/保函/外经证类流程表单（T-0051：投标立项/中标反馈/检测采购/保证金支返/项目保函/工程款/项目请款/月底资金计划/合同担保/外经证开销/开销续户/项目进度，共 14 条路由）
      ...flowProjectBidRoutes,
      // 财务费用与专项审批流程表单（T-0052：内转资金申请/费用审批单/私车公用/住宿费月结/酒店签单/建造师费用/建造师证照费用/履约出场，共 8 条 /flow/* 路由）
      ...flowFinExpenseRoutes,
      // 合同管理类流程表单（T-0099：合同用章申报审批备案新版/合同变更，共 2 条 /flow/* 路由）
      ...flowContractManageRoutes,
      // 外壳内兜底：已授权但尚未迁移的业务路由在外壳内展示"模块建设中"
      {
        path: ':pathMatch(.*)*',
        name: 'NotFoundFallback',
        component: UnderConstructionView,
        meta: { title: '模块建设中' }
      }
    ]
  }
]

/** 可能承担垂直滚动的内层内容容器选择器 */
export const SCROLL_CONTAINER_SELECTORS = ['.content-area', '.app-main'] as const

export interface RouterScrollHandlers {
  scrollBehavior: RouterScrollBehavior
  onAfterEach: (
    to: RouteLocationNormalized,
    from: RouteLocationNormalized,
    failure?: NavigationFailure | void
  ) => void
}

/** 复位外壳内层可能存在滚动偏移的容器（`.content-area` / `.app-main`） */
export function resetScrollContainers(root: ParentNode = document): void {
  for (const selector of SCROLL_CONTAINER_SELECTORS) {
    const containers = root.querySelectorAll<HTMLElement>(selector)
    for (const container of containers) {
      container.scrollTop = 0
      container.scrollLeft = 0
    }
  }
}

/** 将文档视口与内层滚动容器同步复位至顶部（兼容 window / documentElement / body / 内层容器） */
export function resetViewportScroll(root?: ParentNode): void {
  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.scrollTop = 0
      document.documentElement.scrollLeft = 0
    }
    if (document.body) {
      document.body.scrollTop = 0
      document.body.scrollLeft = 0
    }
    resetScrollContainers(root ?? document)
  }

  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, left: 0 })
    } catch {
      try {
        window.scrollTo(0, 0)
      } catch {
        // 忽略受限运行环境不支持 window.scrollTo 的情况
      }
    }
  }
}

/**
 * 创建路由滚动管理处理器（W3-02 P1-1）：
 * 1. 浏览器前进/后退存在 savedPosition 时优先保留原滚动位置，且 afterEach 兜底不覆盖；
 * 2. 同路径仅 hash 变化时按 hash 锚点定位，同路径仅 query 变化保持当前位置；
 * 3. 跨路径切换返回 { top: 0, left: 0 }，并在 afterEach nextTick 兜底复位视口与内层滚动容器。
 */
export function createRouterScrollHandlers(): RouterScrollHandlers {
  let preservedFullPath: string | null = null

  const scrollBehavior: RouterScrollBehavior = (to, from, savedPosition) => {
    if (savedPosition) {
      preservedFullPath = to.path !== from.path ? to.fullPath : null
      return savedPosition
    }
    preservedFullPath = null

    if (to.path === from.path) {
      return to.hash ? { el: to.hash } : undefined
    }

    return { top: 0, left: 0 }
  }

  const onAfterEach = (
    to: RouteLocationNormalized,
    from: RouteLocationNormalized,
    failure?: NavigationFailure | void
  ): void => {
    if (failure || to.path === from.path) {
      return
    }

    void nextTick(() => {
      if (preservedFullPath === to.fullPath) {
        preservedFullPath = null
        return
      }
      resetViewportScroll()
    })
  }

  return { scrollBehavior, onAfterEach }
}

const routerScrollHandlers = createRouterScrollHandlers()

/**
 * 解析路由历史模式（T-0082 平台薄适配层接线）：
 * 默认 'hash'——无缝兼容同域 '/next/' 灰度子路径、旧书签 '#/...' 及原生壳受限协议运行环境；
 * 仅当显式配置 VITE_ROUTER_MODE='history' 且非原生壳运行时（isNativeShellRuntime 内部已含
 * file: 等受限协议判断，严禁在此直读浏览器协议属性）才启用 HTML5 History。
 */
export function resolveRouterHistory(rawMode?: string, baseUrl?: string): RouterHistory {
  const rawEnvMode: unknown = import.meta.env.VITE_ROUTER_MODE
  const envMode = typeof rawEnvMode === 'string' ? rawEnvMode : ''
  const normalized = (rawMode ?? envMode).trim().toLowerCase()
  const base = baseUrl ?? import.meta.env.BASE_URL
  if (normalized === 'history' && !isNativeShellRuntime()) {
    return createWebHistory(base)
  }
  return createWebHashHistory(base)
}

export const router = createRouter({
  // 经 resolveRouterHistory 动态解析历史模式（默认 hash），确保同域部署与旧前端路由机制平滑承接
  history: resolveRouterHistory(),
  // 严禁开启 sensitive 与 strict，确保大小写兼容（LI-043 / D15）
  sensitive: false,
  strict: false,
  scrollBehavior: routerScrollHandlers.scrollBehavior,
  routes
})

attachRouterProgressHooks(router)
router.afterEach(routerScrollHandlers.onAfterEach)

router.afterEach((to) => {
  let entName = '宏发路桥'
  try {
    const authStore = useAuthStore()
    if (authStore.userInfo?.entShortName) {
      entName = authStore.userInfo.entShortName
    }
  } catch {
    // 忽略未初始化状态
  }

  const baseTitle = `${entName} · 协同办公平台`
  const pageTitle = to.meta.title as string | undefined

  if (to.path === '/index/mfindex' || to.path === '/dashboard') {
    setPageTitle(`${entName}OA协同平台`)
  } else {
    setPageTitle(pageTitle ? `${pageTitle} | ${baseTitle}` : baseTitle)
  }
})

export default router
