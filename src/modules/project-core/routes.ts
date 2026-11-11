/**
 * 在建项目核心管理模块路由（任务卡 T-0032）
 * 覆盖 7 条路由：/project、/project/index、/project/maintain、/project/edit、
 * /project/detail、/project/detailIndex、/project/detailProjectEdit。
 *
 * 对照旧前端 src/router/project/index.js:22-179（路径/名称/标题逐条对齐）；
 * /project/detail、/project/detailIndex、/project/detailProjectEdit 旧版均命中
 * Constant.js:50 的 'project/detail' includes 子串免授权白名单，新仓统一 skipMenuAuth: true。
 */

import type { RouteRecordRaw } from 'vue-router'

export const projectCoreRoutes: RouteRecordRaw[] = [
  { path: '/project', name: 'project', redirect: '/project/index', meta: { title: '项目管理' } },
  {
    path: '/project/index',
    name: 'projectindex',
    component: () => import('@/modules/project-core/views/ProjectListView.vue'),
    meta: { title: '项目查询' }
  },
  {
    path: '/project/maintain',
    name: 'projectMaintain',
    component: () => import('@/modules/project-core/views/ProjectListView.vue'),
    meta: { title: '项目维护' }
  },
  {
    path: '/project/edit',
    name: 'projectEdit',
    component: () => import('@/modules/project-core/views/ProjectEditView.vue'),
    meta: { title: '项目登记' }
  },
  {
    path: '/project/detail',
    name: 'projectDetail',
    component: () => import('@/modules/project-core/views/ProjectDetailView.vue'),
    meta: { title: '项目详情', skipMenuAuth: true }
  },
  {
    path: '/project/detailIndex',
    name: 'detailIndex',
    component: () => import('@/modules/project-core/views/ProjectDetailIndexView.vue'),
    meta: { title: '项目详情首页', skipMenuAuth: true }
  },
  {
    path: '/project/detailProjectEdit',
    name: 'detailProjectEdit',
    component: () => import('@/modules/project-core/views/ProjectSubItemManageView.vue'),
    meta: { title: '项目详情', skipMenuAuth: true }
  }
]

export default projectCoreRoutes
