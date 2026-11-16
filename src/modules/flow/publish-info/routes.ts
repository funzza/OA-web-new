/**
 * 信息发布类流程表单路由定义（任务卡 T-0046）
 * 覆盖 NewsContent 体系 8 条路由与红头文件流程共 9 条 /flow/* 路由，
 * 导出后由 src/app/router.ts 在 AppShell 子路由中展开注册。
 * 404 错误页路由（/404）由 src/app/router.ts 单独注册于外壳之外
 * （对应旧 src/router/error/index.js 根级挂载），不在本表内。
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/index.js:232-315（8 条通用信息发布路由）
 * - src/router/flow/index.js:300-307（redheadfile 红头文件）
 * - src/Constant.js:47-48（ignoreAuthPage 白名单；/flow/incom 不在白名单）
 */

import type { RouteRecordRaw } from 'vue-router'
import { PUBLISH_INFO_COMMON_ROUTES, RED_HEAD_FILE_ROUTE, type PublishInfoRouteMeta } from './types'

/** 路由元信息 → 视图文件映射（与各分片交付的视图文件名一一对应） */
const VIEW_FILE_MAP: Record<string, () => Promise<unknown>> = {
  NewsFlow: () => import('./views/NewsFlowView.vue'),
  IncomFlow: () => import('./views/IncomFlowView.vue'),
  AnnounceFlow: () => import('./views/AnnounceFlowView.vue'),
  CahierFlow: () => import('./views/CahierFlowView.vue'),
  CultureFlow: () => import('./views/CultureFlowView.vue'),
  NoticeFlow: () => import('./views/NoticeFlowView.vue'),
  ProcessExplainFlow: () => import('./views/ProcessExplainFlowView.vue'),
  RulesFlow: () => import('./views/RulesFlowView.vue'),
  RedHeadFileFlow: () => import('./views/RedHeadFileFlowView.vue')
}

/** 按路由元信息生成流程表单路由记录（懒加载视图，标题与白名单口径与旧系统一致） */
function buildFlowRoute(meta: PublishInfoRouteMeta): RouteRecordRaw {
  const loadView = VIEW_FILE_MAP[meta.routeName]
  if (!loadView) {
    throw new Error(`T-0046 路由 ${meta.routeName} 缺少视图文件映射`)
  }
  return {
    path: meta.path,
    name: meta.routeName,
    component: loadView,
    meta: { title: meta.title, skipMenuAuth: meta.skipMenuAuth }
  }
}

export const flowPublishInfoRoutes: RouteRecordRaw[] = [
  ...PUBLISH_INFO_COMMON_ROUTES.map(buildFlowRoute),
  buildFlowRoute(RED_HEAD_FILE_ROUTE)
]

export default flowPublishInfoRoutes
