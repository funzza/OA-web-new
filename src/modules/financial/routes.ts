/**
 * 财务管理模块路由（任务卡 T-0024）
 * 本卡 6 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/financialManagement/index.js:7-56（路径/名称/标题逐条对齐）
 * LI-091：旧根路由 /financialManagement 误重定向至 /filedown/index（旧 index.js:10），
 * 新实现修正重定向至 /financialManagement/InvoiceVerification
 */

import type { RouteRecordRaw } from 'vue-router'

export const financialManagementRoutes: RouteRecordRaw[] = [
  {
    // LI-091：财务管理根路由重定向至发票查验页（旧 router/financialManagement/index.js:10 误跳 /filedown/index）
    path: 'financialManagement',
    name: 'FinancialManagementRoot',
    redirect: '/financialManagement/InvoiceVerification',
    meta: { title: '财务管理' }
  },
  {
    path: 'financialManagement/InvoiceVerification',
    name: 'FinancialInvoiceVerification',
    component: () => import('@/modules/financial/views/InvoiceVerificationView.vue'),
    meta: { title: '发票查验' }
  },
  {
    path: 'financialManagement/EnterpriseTaxNumber',
    name: 'FinancialEnterpriseTaxNumber',
    component: () => import('@/modules/financial/views/EnterpriseTaxNumberView.vue'),
    meta: { title: '公司税号管理' }
  },
  {
    path: 'financialManagement/ExpenseCategories',
    name: 'FinancialExpenseCategories',
    component: () => import('@/modules/financial/views/ExpenseCategoriesView.vue'),
    meta: { title: '费用类别管理' }
  },
  {
    path: 'financialManagement/ReimbursementPayment',
    name: 'FinancialReimbursementPayment',
    component: () => import('@/modules/financial/views/ReimbursementPaymentView.vue'),
    meta: { title: '报销费用付款' }
  },
  {
    path: 'financialManagement/BankAccounts',
    name: 'FinancialBankAccounts',
    component: () => import('@/modules/financial/views/BankAccountsView.vue'),
    meta: { title: '银行账户信息管理' }
  }
]

export default financialManagementRoutes
