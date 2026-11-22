/**
 * 投标管理与检测业务管理模块路由（任务卡 T-0030）
 * 本卡共 9 条路由记录（/bid 家族 6 条 + /detectionServiceManagement 家族 3 条），
 * 统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/bid/index.js:7-54（/bid 根 redirect '/bid/index' + index/manage/log/detail/edit 五条子路由）
 * - src/router/detectionServiceManagement/index.js:6-32（根仅 router-view 容器 + index/detail 两条子路由）
 *
 * LI-109①：旧 /bid 跳 18 行空占位页（src/views/bid/Index.vue），新仓将 /bid 与 /bid/index
 * 统一重定向至 /bid/manage，保留路由记录不 404。
 * 免授权白名单：/bid/detail 与 /bid/edit 命中 src/core/permission/whitelist.ts 的
 * IGNORE_AUTH_PAGES（旧 Constant.js:46 白名单原样承接），标记 skipMenuAuth: true（D15）。
 */

import type { NavigationGuardWithThis, RouteRecordRaw } from 'vue-router'
import { isRouteAuthed } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'

/**
 * 创建子路由父级菜单继承守卫（Carbon #135 安全护栏）：
 * 子详情页未单独挂在后台左侧菜单时，先通过 meta.skipMenuAuth 跳过全局精确 URL 匹配，
 * 再由路由级 beforeEnter 校验当前用户是否持有本页或对应父级列表菜单权限，
 * 避免无权普通员工手输 URL 越权访问检测业务详情与写接口（如 finishSubject）。
 */
function createParentMenuAuthGuard(
  allowedMenuPaths: readonly string[]
): NavigationGuardWithThis<undefined> {
  return () => {
    const authStore = useAuthStore()
    const menus = authStore.authMenuList
    const permitted = allowedMenuPaths.some((path) => isRouteAuthed(path, menus))
    return permitted ? true : '/auth/noauth'
  }
}

const requireDetectionDetailAuth = createParentMenuAuthGuard([
  '/detectionServiceManagement/detail',
  '/detectionServiceManagement/index'
])

export const bidDetectionRoutes: RouteRecordRaw[] = [
  {
    // /bid 父路由：重定向至投标项目管理（LI-109①）
    path: '/bid',
    name: 'BidRoot',
    redirect: '/bid/manage',
    meta: { title: '投标管理' },
    children: [
      {
        // 旧 18 行空占位页（src/views/bid/Index.vue），重定向至投标项目管理（LI-109①）
        path: 'index',
        name: 'BidIndexRedirect',
        redirect: '/bid/manage',
        meta: { title: '投标' }
      },
      {
        path: 'manage',
        name: 'BidManage',
        component: () => import('@/modules/bid-detection/views/BidManageView.vue'),
        meta: { title: '投标项目管理' }
      },
      {
        // 静态壳页（LI-109②）：保留路由与筛选/表格结构，提供前往投标项目管理快捷入口
        path: 'log',
        name: 'BidLog',
        component: () => import('@/modules/bid-detection/views/BidLogView.vue'),
        meta: { title: '投标修改日志' }
      },
      {
        // 旧 ignoreAuthPage 白名单路由（登录即可访问，不经菜单授权）
        path: 'detail',
        name: 'BidDetail',
        component: () => import('@/modules/bid-detection/views/BidDetailView.vue'),
        meta: { title: '项目详情', skipMenuAuth: true }
      },
      {
        // 旧 ignoreAuthPage 白名单路由（登录即可访问，不经菜单授权）
        path: 'edit',
        name: 'BidEdit',
        component: () => import('@/modules/bid-detection/views/BidEditView.vue'),
        meta: { title: '项目修改', skipMenuAuth: true }
      }
    ]
  },
  {
    // /detectionServiceManagement 父路由：旧根仅 router-view 容器无 redirect，
    // 访问根路径渲染空白外壳；按任务卡 §2 第 7 行补齐重定向至首页
    path: '/detectionServiceManagement',
    name: 'DetectionRoot',
    redirect: '/detectionServiceManagement/index',
    meta: { title: '检测业务管理' },
    children: [
      {
        path: 'index',
        name: 'DetectionIndex',
        component: () => import('@/modules/bid-detection/views/DetectionListView.vue'),
        meta: { title: '首页' }
      },
      {
        // 子详情页未单独挂左侧菜单时，继承父列表 /detectionServiceManagement/index 菜单权限（Carbon #135）
        path: 'detail',
        name: 'DetectionDetail',
        component: () => import('@/modules/bid-detection/views/DetectionDetailView.vue'),
        meta: { title: '详情', skipMenuAuth: true },
        beforeEnter: requireDetectionDetailAuth
      }
    ]
  }
]

export default bidDetectionRoutes
