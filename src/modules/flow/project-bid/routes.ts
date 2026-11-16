/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单模块路由（任务卡 T-0051）
 * 本卡 14 条路由统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/index.js:317-323（bidproject）、:325-331（result）、:565-572（detectionPurchase）、
 *   :373-380（bailpayapply）、:381-388（bailbackapply）、:397-404（projectpayapply）、
 *   :405-412（projectFundsApply）、:413-421（foreignBusiCert）、:422-430（foreignbusicancel）、
 *   :457-464（ProjectContractApply）、:465-472（finMonthPlan）、:557-564（accountbusi）、
 *   :616-623（ProjectProgressRegistration）、:765-772（LetterOfGuaranteeApply）
 * 白名单（旧 Constant.js:44-51 ignoreAuthPage 子串包含匹配 + 旧拦截器大小写不敏感 includes，
 * 新仓按 D15 以 meta.skipMenuAuth 落地）：
 * - 命中：bidproject、result、bailpayapply、bailbackapply、projectpayapply、
 *   projectFundsApply、finMonthPlan、ProjectContractApply、foreignBusiCert、
 *   foreignbusicancel、accountbusi
 * - 未命中（不标 skipMenuAuth）：detectionPurchase、LetterOfGuaranteeApply、
 *   ProjectProgressRegistration
 * 路由重名修复（审查退回项 + 主控 D17.1 返工裁定）：旧 :405-412 与 :413-421 两条路由
 * 同名 flowProjectFundsApply（projectFundsApply 与 foreignBusiCert），vue-router@4 实测
 * 同名后者 removeRoute 覆盖前者，导致 /flow/projectFundsApply 落入 NotFoundFallback；
 * 本表将 /flow/foreignBusiCert 路名改为 ForeignBusiCert（/flow/projectFundsApply 保留
 * 原名），由 tests/unit/modules/flow/project-bid/routes.spec.ts 双路径 resolve 回归锁定。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowProjectBidRoutes: RouteRecordRaw[] = [
  {
    // 1. 公司投标项目立项（旧 flow/index.js:317-323；命中旧白名单 /flow/bidproject）
    path: '/flow/bidproject',
    name: 'bidproject',
    component: () => import('@/modules/flow/project-bid/views/BidProjectFlowView.vue'),
    meta: { title: '公司投标项目立项', skipMenuAuth: true }
  },
  {
    // 2. 公司中标结果反馈（旧 flow/index.js:325-331；命中旧白名单 /flow/result）
    path: '/flow/result',
    name: 'result',
    component: () => import('@/modules/flow/project-bid/views/BidResultFlowView.vue'),
    meta: { title: '公司中标结果反馈', skipMenuAuth: true }
  },
  {
    // 3. 检测采购申请（旧 flow/index.js:565-572；未命中白名单）
    path: '/flow/detectionPurchase',
    name: 'detectionPurchase',
    component: () => import('@/modules/flow/project-bid/views/DetectionPurchaseView.vue'),
    meta: { title: '检测采购申请' }
  },
  {
    // 4. 保证金支付申请（旧 flow/index.js:373-380；命中旧白名单 /flow/bailPayApply）
    path: '/flow/bailpayapply',
    name: 'flowBailPayApply',
    component: () => import('@/modules/flow/project-bid/views/BailPayApplyView.vue'),
    meta: { title: '保证金支付申请', skipMenuAuth: true }
  },
  {
    // 5. 保证金返还申请（旧 flow/index.js:381-388；命中旧白名单 /flow/bailBackApply）
    path: '/flow/bailbackapply',
    name: 'flowBailBackApply',
    component: () => import('@/modules/flow/project-bid/views/BailBackApplyView.vue'),
    meta: { title: '保证金返还申请', skipMenuAuth: true }
  },
  {
    // 6. 项目保函开具申请（旧 flow/index.js:765-772；未命中白名单）
    path: '/flow/LetterOfGuaranteeApply',
    name: 'LetterOfGuaranteeApply',
    component: () => import('@/modules/flow/project-bid/views/LetterOfGuaranteeApplyView.vue'),
    meta: { title: '项目保函开具申请' }
  },
  {
    // 7. 工程款支付申请（旧 flow/index.js:397-404；命中旧白名单 /flow/projectPayApply）
    path: '/flow/projectpayapply',
    name: 'flowProjectPayApply',
    component: () => import('@/modules/flow/project-bid/views/ProjectPayApplyView.vue'),
    meta: { title: '工程款支付申请', skipMenuAuth: true }
  },
  {
    // 8. 工程项目请款申请（旧 flow/index.js:405-412；命中旧白名单 /flow/projectFundsApply）
    path: '/flow/projectFundsApply',
    name: 'flowProjectFundsApply',
    component: () => import('@/modules/flow/project-bid/views/ProjectFundsApplyView.vue'),
    meta: { title: '工程项目请款申请', skipMenuAuth: true }
  },
  {
    // 9. 自营项目月底资金使用计划申请表（旧 flow/index.js:465-472；命中旧白名单 /flow/finMonthPlan）
    path: '/flow/finMonthPlan',
    name: 'finMonthPlan',
    component: () => import('@/modules/flow/project-bid/views/FinMonthPlanView.vue'),
    meta: { title: '自营项目月底资金使用计划申请表', skipMenuAuth: true }
  },
  {
    // 10. 项目合同担保申请（旧 flow/index.js:457-464；命中旧白名单 /flow/ProjectContractApply）
    path: '/flow/ProjectContractApply',
    name: 'ProjectContractApply',
    component: () => import('@/modules/flow/project-bid/views/ProjectContractApplyView.vue'),
    meta: { title: '项目合同担保申请', skipMenuAuth: true }
  },
  {
    // 11. 外地经营证明审批申请（旧 flow/index.js:413-421；命中旧白名单 /flow/foreignBusiCert；
    // 旧 :415 路由名与 projectFundsApply 重复，实测同名覆盖致后者落入兜底，按主控 D17.1
    // 返工裁定改为唯一路名 ForeignBusiCert；菜单与流程跳转均走 path，不受影响）
    path: '/flow/foreignBusiCert',
    name: 'ForeignBusiCert',
    component: () => import('@/modules/flow/project-bid/views/ForeignBusiCertView.vue'),
    meta: { title: '外地经营证明审批申请', skipMenuAuth: true }
  },
  {
    // 12. 外地经营证明注销审批申请（旧 flow/index.js:422-430；命中旧白名单 /flow/foreignbusicancel）
    path: '/flow/foreignbusicancel',
    name: 'ForeignBusiCancel',
    component: () => import('@/modules/flow/project-bid/views/ForeignBusiCancelView.vue'),
    meta: { title: '外地经营证明注销审批申请', skipMenuAuth: true }
  },
  {
    // 13. 项目开销续户申请（旧 flow/index.js:557-564；命中旧白名单 /flow/accountbusi）
    path: '/flow/accountbusi',
    name: 'AccountBusi',
    component: () => import('@/modules/flow/project-bid/views/AccountBusiView.vue'),
    meta: { title: '项目开销续户申请', skipMenuAuth: true }
  },
  {
    // 14. 项目进度登记（旧 flow/index.js:616-623；未命中白名单）
    path: '/flow/ProjectProgressRegistration',
    name: 'ProjectProgressRegistration',
    component: () => import('@/modules/flow/project-bid/views/ProjectProgressRegistrationView.vue'),
    meta: { title: '项目进度登记' }
  }
]

export default flowProjectBidRoutes
