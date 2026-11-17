/**
 * 财务费用与专项审批流程表单路由（任务卡 T-0052）
 * 本卡 8 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/index.js:474-479（InterTransferApply，name fInterTransferApplyName）
 * - src/router/flow/index.js:481-488（finexpense，name finexpenseName）
 * - src/router/flow/index.js:640-647（PrivateCarUse）
 * - src/router/flow/index.js:648-655（HotelExpense）
 * - src/router/flow/index.js:656-663（BoardExpense）
 * - src/router/flow/index.js:664-671（ConstructorExpense）
 * - src/router/flow/index.js:672-679（ConstructorLicenceExpense）
 * - src/router/flow/index.js:712-719（PerformanceOfContract）
 *
 * 白名单（skipMenuAuth）依据旧 src/interceptor/index.js:106-143（checkCurrPageAuthed 已全局停用）
 * 与流程引擎动态跳转规则：流程表单作为待办/已办/发起动态打开页，未必在 sm_menu 叶子菜单逐条配置，
 * 故 8 条流程表单路由统一配置 skipMenuAuth: true。
 *
 * 路由名沿用新仓 flow 模块既有命名风格（FlowXxx），与旧路由名不同但路径严格一致；
 * hash 模式 + sensitive:false / strict:false（LI-043 / D15）保证大小写兼容。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowFinExpenseRoutes: RouteRecordRaw[] = [
  // 1. 内转资金申请（旧 router/flow/index.js:474-479，meta.label 内转资金申请）
  {
    path: 'flow/InterTransferApply',
    name: 'FlowInterTransferApply',
    component: () => import('@/modules/flow/fin-expense/views/InterTransferApplyView.vue'),
    meta: { title: '内转资金申请', skipMenuAuth: true }
  },
  // 2. 费用审批单（不用于费用报销）（旧 :481-488）
  {
    path: 'flow/finexpense',
    name: 'FlowFinexpense',
    component: () => import('@/modules/flow/fin-expense/views/ExpenseApprovalView.vue'),
    meta: { title: '费用审批单（不用于费用报销）', skipMenuAuth: true }
  },
  // 3. 私车公用费用审批（旧 :640-647）
  {
    path: 'flow/PrivateCarUse',
    name: 'FlowPrivateCarUse',
    component: () => import('@/modules/flow/fin-expense/views/PrivateCarUseView.vue'),
    meta: { title: '私车公用费用审批', skipMenuAuth: true }
  },
  // 4. 招待费-住宿费月结审批（旧 :648-655）
  {
    path: 'flow/HotelExpense',
    name: 'FlowHotelExpense',
    component: () => import('@/modules/flow/fin-expense/views/HotelExpenseView.vue'),
    meta: { title: '招待费-住宿费月结审批', skipMenuAuth: true }
  },
  // 5. 招待费-酒店签单审批（旧 :656-663）
  {
    path: 'flow/BoardExpense',
    name: 'FlowBoardExpense',
    component: () => import('@/modules/flow/fin-expense/views/BoardExpenseView.vue'),
    meta: { title: '招待费-酒店签单审批', skipMenuAuth: true }
  },
  // 6. 建造师费用审批（旧 :664-671）
  {
    path: 'flow/ConstructorExpense',
    name: 'FlowConstructorExpense',
    component: () => import('@/modules/flow/fin-expense/views/ConstructorExpenseView.vue'),
    meta: { title: '建造师费用审批', skipMenuAuth: true }
  },
  // 7. 建造师证照费用审批（旧 :672-679）
  {
    path: 'flow/ConstructorLicenceExpense',
    name: 'FlowConstructorLicenceExpense',
    component: () => import('@/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue'),
    meta: { title: '建造师证照费用审批', skipMenuAuth: true }
  },
  // 8. 履约出场审批（旧 :712-719）
  {
    path: 'flow/PerformanceOfContract',
    name: 'FlowPerformanceOfContract',
    component: () => import('@/modules/flow/fin-expense/views/PerformanceOfContractView.vue'),
    meta: { title: '履约出场审批', skipMenuAuth: true }
  }
]

export default flowFinExpenseRoutes
