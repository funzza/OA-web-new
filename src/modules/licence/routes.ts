/**
 * 证照办理与证照管理模块路由（任务卡 T-0028）
 * 本卡 16 条路由（/licence/* 5 条 + /licencemanage/* 11 条）统一在此导出，
 * 由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/licence/index.js:7-48（/licence 家族 5 条）
 * - src/router/licenceManage/index.js:12-94（/licencemanage 家族 11 条）
 * LI-103 落实：
 * - /licence 与 /licence/index 重定向至 /licence/search（替代旧 18 行 Index.vue 空占位组件）；
 * - /licencemanage 与 /licencemanage/index 重定向至 /licencemanage/search（同上）。
 */

import type { RouteRecordRaw } from 'vue-router'

export const licenceRoutes: RouteRecordRaw[] = [
  {
    // 证件办理：根路由重定向至证件查询（LI-103）
    path: '/licence',
    name: 'LicenceRoot',
    redirect: '/licence/search',
    meta: { title: '证件管理' }
  },
  {
    // 旧 /licence/index 为 18 行空占位组件（LI-103），重定向至证件查询
    path: '/licence/index',
    name: 'LicenceIndex',
    redirect: '/licence/search',
    meta: { title: '证件管理' }
  },
  {
    path: '/licence/edit',
    name: 'LicenceEdit',
    component: () => import('@/modules/licence/views/LicenceStaticEditView.vue'),
    meta: { title: '证件信息录入' }
  },
  {
    path: '/licence/maintain',
    name: 'LicenceMaintain',
    component: () => import('@/modules/licence/views/LicenceStaticMaintainView.vue'),
    meta: { title: '证件信息维护' }
  },
  {
    path: '/licence/search',
    name: 'LicenceSearch',
    component: () => import('@/modules/licence/views/LicenceStaticSearchView.vue'),
    meta: { title: '证件查询' }
  },
  {
    // 证照管理：根路由重定向至证照查询（LI-103）
    path: '/licencemanage',
    name: 'LicenceManageRoot',
    redirect: '/licencemanage/search',
    meta: { title: '证件管理' }
  },
  {
    // 旧 /licencemanage/index 为 18 行空占位组件（LI-103），重定向至证照查询
    path: '/licencemanage/index',
    name: 'LicenceManageIndex',
    redirect: '/licencemanage/search',
    meta: { title: '证件管理' }
  },
  {
    path: '/licencemanage/edit',
    name: 'LicenceManageEdit',
    component: () => import('@/modules/licence/views/LicenceManageEditView.vue'),
    meta: { title: '证照信息录入' }
  },
  {
    path: '/licencemanage/maintain',
    name: 'LicenceManageMaintain',
    component: () => import('@/modules/licence/views/LicenceManageMaintainView.vue'),
    meta: { title: '证件信息维护' }
  },
  {
    path: '/licencemanage/search',
    name: 'LicenceManageSearch',
    component: () => import('@/modules/licence/views/LicenceManageSearchView.vue'),
    meta: { title: '证照查询' }
  },
  {
    path: '/licencemanage/typesetting',
    name: 'LicenceTypeSetting',
    component: () => import('@/modules/licence/views/LicenceTypeSettingView.vue'),
    meta: { title: '类别设置' }
  },
  {
    path: '/licencemanage/expiresearch',
    name: 'LicenceExpireSearch',
    component: () => import('@/modules/licence/views/LicenceExpireSearchView.vue'),
    meta: { title: '到期查询' }
  },
  {
    path: '/licencemanage/backwarnset',
    name: 'LicenceBackWarnSet',
    component: () => import('@/modules/licence/views/LicenceBackWarnSetView.vue'),
    meta: { title: '归还提醒设置' }
  },
  {
    path: '/licencemanage/expense',
    name: 'LicenceExpense',
    component: () => import('@/modules/licence/views/LicenceExpenseView.vue'),
    meta: { title: '证件费用登记' }
  },
  {
    path: '/licencemanage/account',
    name: 'LicenceAccount',
    component: () => import('@/modules/licence/views/LicenceAccountView.vue'),
    meta: { title: '证件费用台账' }
  },
  {
    path: '/licencemanage/bill',
    name: 'LicenceBill',
    component: () => import('@/modules/licence/views/LicenceBillView.vue'),
    meta: { title: '证件费用账单' }
  }
]

export default licenceRoutes
