/**
 * 合同管理类流程表单模块路由（任务卡 T-0099）
 * 本批 2 条路由统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端 src/router/flow/index.js:515-539：
 * - /flow/contractcachetapplynew（name: flowContractCachetApplynew，兼容驼峰 /flow/contractCachetApplyNew）
 * - /flow/AlterationOfContract（name: AlterationOfContract，合同变更）
 * 均设置 meta.skipMenuAuth: true（与全站流程表单一致），并依赖全局 router sensitive: false 实现大小写不敏感匹配。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowContractManageRoutes: RouteRecordRaw[] = [
  {
    // 1. 合同用章申报审批备案新版（旧 flow/index.js:515-521）
    path: '/flow/contractcachetapplynew',
    name: 'flowContractCachetApplynew',
    component: () => import('@/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue'),
    meta: { title: '合同用章申报审批备案', skipMenuAuth: true }
  },
  {
    // 2. 合同变更（旧 flow/index.js:533-539）
    path: '/flow/AlterationOfContract',
    name: 'AlterationOfContract',
    component: () => import('@/modules/flow/contract-manage/views/AlterationOfContractView.vue'),
    meta: { title: '合同变更', skipMenuAuth: true }
  },
  {
    // 3. 合同编辑-劳务分包合同（旧 flow/index.js:688-695，任务卡 T-0100）
    path: '/flow/LaborSubcontract',
    name: 'LaborSubcontract',
    component: () => import('@/modules/flow/contract-manage/views/LaborSubcontractView.vue'),
    meta: { title: '合同编辑-劳务分包合同', skipMenuAuth: true }
  }
]

export default flowContractManageRoutes
