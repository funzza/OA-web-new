import type { RouteRecordRaw } from 'vue-router'

/**
 * 工程与投标审批模块路由配置（14 张流程表单，任务卡 T-0051）
 * 严格对齐旧前端 src/router/flow/index.js 路径与路名：
 * - 全部 14 张流程表单统一配置 meta.skipMenuAuth = true，确保待办/已办/新建跳入不触发 403
 * - D17.1 返工修复：旧 router/flow/index.js:406 与 :414 将 projectFundsApply 与 foreignBusiCert
 *   均声明为 name: 'flowProjectFundsApply'，vue-router@4 同名路由后者会覆盖前者导致
 *   /flow/projectFundsApply 404；经主控裁定将 /flow/foreignBusiCert 的 name 修正为 'ForeignBusiCert'
 */
export const flowProjectBidRoutes: RouteRecordRaw[] = [
  /* ------------------------ 分片 A：投标与检测采购 3 表 ------------------------ */
  {
    path: '/flow/bidproject',
    name: 'BidProjectFlow',
    component: () => import('./views/BidProjectFlowView.vue'),
    meta: {
      title: '公司投标项目立项',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/result',
    name: 'BidResultFlow',
    component: () => import('./views/BidResultFlowView.vue'),
    meta: {
      title: '公司中标结果反馈',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/detectionPurchase',
    name: 'DetectionPurchaseFlow',
    component: () => import('./views/DetectionPurchaseView.vue'),
    meta: {
      title: '检测采购申请',
      skipMenuAuth: true
    }
  },

  /* ------------------------ 分片 B：保证金与保函 3 表 ------------------------ */
  {
    path: '/flow/bailpayapply',
    name: 'BailPayApply',
    component: () => import('./views/BailPayApplyView.vue'),
    meta: {
      title: '保证金支付申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/bailbackapply',
    name: 'BailBackApply',
    component: () => import('./views/BailBackApplyView.vue'),
    meta: {
      title: '保证金返还申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/LetterOfGuaranteeApply',
    name: 'LetterOfGuaranteeApply',
    component: () => import('./views/LetterOfGuaranteeApplyView.vue'),
    meta: {
      title: '项目保函开具申请',
      skipMenuAuth: true
    }
  },

  /* ------------------------ 分片 C：工程款与资金计划 4 表 ------------------------ */
  {
    path: '/flow/projectpayapply',
    name: 'flowProjectPayApply',
    component: () => import('./views/ProjectPayApplyView.vue'),
    meta: {
      title: '工程款支付申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/projectFundsApply',
    name: 'flowProjectFundsApply',
    component: () => import('./views/ProjectFundsApplyView.vue'),
    meta: {
      title: '工程项目请款申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/finMonthPlan',
    name: 'FinMonthPlan',
    component: () => import('./views/FinMonthPlanView.vue'),
    meta: {
      title: '自营项目月底资金使用计划申请表',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/ProjectContractApply',
    name: 'ProjectContractApply',
    component: () => import('./views/ProjectContractApplyView.vue'),
    meta: {
      title: '项目合同担保申请',
      skipMenuAuth: true
    }
  },

  /* ------------------------ 分片 D：外经证、开销户与进度登记 4 表 ------------------------ */
  {
    path: '/flow/foreignBusiCert',
    name: 'ForeignBusiCert',
    component: () => import('./views/ForeignBusiCertView.vue'),
    meta: {
      title: '外地经营证明审批申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/foreignbusicancel',
    name: 'ForeignBusiCancel',
    component: () => import('./views/ForeignBusiCancelView.vue'),
    meta: {
      title: '外地经营证明注销审批申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/accountbusi',
    name: 'AccountBusi',
    component: () => import('./views/AccountBusiView.vue'),
    meta: {
      title: '项目开销续户申请',
      skipMenuAuth: true
    }
  },
  {
    path: '/flow/ProjectProgressRegistration',
    name: 'ProjectProgressRegistration',
    component: () => import('./views/ProjectProgressRegistrationView.vue'),
    meta: {
      title: '项目进度登记',
      skipMenuAuth: true
    }
  }
]
