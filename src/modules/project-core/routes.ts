/**
 * 在建项目核心管理模块路由（任务卡 T-0032）
 * 覆盖 7 条路由：/project、/project/index、/project/maintain、/project/edit、
 * /project/detail、/project/detailIndex、/project/detailProjectEdit。
 *
 * 对照旧前端 src/router/project/index.js:22-179（路径/名称/标题逐条对齐）；
 * SEC-025 安全加固：
 * - /project/detail 已移出白名单，/project/detail 与 /project/detailIndex 通过
 *   createParentMenuAuthGuard 继承项目核心 + 项目合同 + 六大台账合法父菜单权限，防跨模块下钻回归；
 * - 纯编辑子项页 /project/detailProjectEdit 严格锁定仅允许 /project/maintain 与 /project/index 进入。
 */

import type { RouteRecordRaw } from 'vue-router'
import { createParentMenuAuthGuard } from '@/core/permission'

const PROJECT_DETAIL_PARENT_MENUS: readonly string[] = [
  // 项目核心
  '/project/index',
  '/project/maintain',
  '/project/edit',
  '/project/detail',
  '/project/detailIndex',
  // 项目合同（含合同台账、合同项目台账、付款/开票下钻、合同登记与归档）
  '/project/contractIndex',
  '/project/contract',
  '/project/contractTest',
  '/project/ticket',
  '/project/invoice',
  '/project/contractRegister',
  '/project/ContractArchive',
  // 项目财务、结算与法务六大台账（全部点击项目名下钻 /project/detail）
  '/project/deposit',
  '/project/account',
  '/project/invoicepay',
  '/project/equipmentRental',
  '/project/materialPurchase',
  '/project/legal'
]

const requireProjectDetailAuth = createParentMenuAuthGuard(PROJECT_DETAIL_PARENT_MENUS)

const requireProjectSubItemEditAuth = createParentMenuAuthGuard([
  '/project/maintain',
  '/project/index'
])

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
    meta: { title: '项目详情', skipMenuAuth: true },
    beforeEnter: requireProjectDetailAuth
  },
  {
    path: '/project/detailIndex',
    name: 'detailIndex',
    component: () => import('@/modules/project-core/views/ProjectDetailIndexView.vue'),
    meta: { title: '项目详情首页', skipMenuAuth: true },
    beforeEnter: requireProjectDetailAuth
  },
  {
    path: '/project/detailProjectEdit',
    name: 'detailProjectEdit',
    component: () => import('@/modules/project-core/views/ProjectSubItemManageView.vue'),
    meta: { title: '项目详情', skipMenuAuth: true },
    beforeEnter: requireProjectSubItemEditAuth
  }
]

export default projectCoreRoutes
