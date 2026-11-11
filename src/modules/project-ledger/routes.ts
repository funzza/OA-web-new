/**
 * 项目财务、结算与法务台账模块路由（任务卡 T-0033）
 * 本卡 6 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/project/index.js:63-107（6 条路由，路径/名称/标题逐条对齐）
 * 命名说明：新仓路由名按仓库惯例采用 PascalCase；旧路由名 projectEuipmentRental
 * 为拼写错误（Euipment），新名 ProjectEquipmentRental 已登记于核对表第九节 A10。
 */

import type { RouteRecordRaw } from 'vue-router'

export const projectLedgerRoutes: RouteRecordRaw[] = [
  {
    path: 'project/deposit',
    name: 'ProjectDeposit',
    component: () => import('@/modules/project-ledger/views/ProjectDepositView.vue'),
    meta: { title: '项目保证金' }
  },
  {
    path: 'project/account',
    name: 'ProjectAccount',
    component: () => import('@/modules/project-ledger/views/ProjectAccountView.vue'),
    meta: { title: '项目资金台账' }
  },
  {
    path: 'project/invoicepay',
    name: 'ProjectInvoicePay',
    component: () => import('@/modules/project-ledger/views/ProjectInvoicePayView.vue'),
    meta: { title: '发票付款台账' }
  },
  {
    path: 'project/equipmentRental',
    name: 'ProjectEquipmentRental',
    component: () => import('@/modules/project-ledger/views/EquipmentRentalView.vue'),
    meta: { title: '设备租赁费结算单' }
  },
  {
    path: 'project/materialPurchase',
    name: 'ProjectMaterialPurchase',
    component: () => import('@/modules/project-ledger/views/MaterialPurchaseView.vue'),
    meta: { title: '物资采购结算单' }
  },
  {
    path: 'project/legal',
    name: 'ProjectLegal',
    component: () => import('@/modules/project-ledger/views/LegalStandingView.vue'),
    meta: { title: '法务台账' }
  }
]

export default projectLedgerRoutes
