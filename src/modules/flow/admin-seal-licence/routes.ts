/**
 * 行政印章与证照类流程表单模块路由（任务卡 T-0049）
 * 本卡 9 条路由统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/index.js:490-496,389-396,720-727,497-504,549-556,505-512,
 *   541-548,696-703,581-589（9 条路由的 path/name/meta.label）
 * 白名单（旧 Constant.js:44-51 + interceptor/index.js:40-42 大小写不敏感 includes 匹配，
 * 新仓按 D15 以 meta.skipMenuAuth 落地）：
 * - 命中：/flow/uselicenceapply、/flow/licencebackapply、/flow/usecachetapply、
 *   /flow/projectsealuse、/flow/contractcachetapply、/flow/projectCachetApply
 * - 未命中（不标 skipMenuAuth）：/flow/LicenceTransferApply、
 *   /flow/ProjectCachetSubjectReport、/flow/projectCachet
 * 注意：/flow/contractcachetapplynew（合同管理子系统暂缓范围，D9）不在本卡，严禁触碰。
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowAdminSealLicenceRoutes: RouteRecordRaw[] = [
  {
    // 1. 使用证照申请（旧 flow/index.js:490-496；命中旧白名单 /flow/useLicenceApply）
    path: '/flow/uselicenceapply',
    name: 'flowUseLicenceApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/UseLicenceApplyView.vue'),
    meta: { title: '使用证照申请', skipMenuAuth: true }
  },
  {
    // 2. 证照归还申请（旧 flow/index.js:389-396；命中旧白名单 /flow/licencebackapply）
    path: '/flow/licencebackapply',
    name: 'flowLicenceBackApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/LicenceBackApplyView.vue'),
    meta: { title: '证照归还申请', skipMenuAuth: true }
  },
  {
    // 3. 证照转出、借调、注销申请（旧 flow/index.js:720-727）
    path: '/flow/LicenceTransferApply',
    name: 'LicenceTransferApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/LicenceTransferApplyView.vue'),
    meta: { title: '证照转出、借调、注销申请', skipMenuAuth: true }
  },
  {
    // 4. 公章使用申请（旧 flow/index.js:497-504；命中旧白名单 /flow/useCachetApply）
    path: '/flow/usecachetapply',
    name: 'flowUseCachetApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/UseCachetApplyView.vue'),
    meta: { title: '公章使用申请', skipMenuAuth: true }
  },
  {
    // 5. 项目章使用申请（旧 flow/index.js:549-556；命中旧白名单 /flow/projectsealuse）
    path: '/flow/projectsealuse',
    name: 'ProjectSealUse',
    component: () => import('@/modules/flow/admin-seal-licence/views/ProjectSealUseView.vue'),
    meta: { title: '项目章使用申请', skipMenuAuth: true }
  },
  {
    // 6. 合同用章申报审批备案（旧 flow/index.js:505-512；命中旧白名单 /flow/contractCachetApply）
    path: '/flow/contractcachetapply',
    name: 'flowContractCachetApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/ContractCachetApplyView.vue'),
    meta: { title: '合同用章申报审批备案', skipMenuAuth: true }
  },
  {
    // 7. 实验室项目合同用章申报审批备案（旧 flow/index.js:541-548；命中旧白名单 /flow/projectCachetApply）
    path: '/flow/projectCachetApply',
    name: 'flowProjectCachetApply',
    component: () => import('@/modules/flow/admin-seal-licence/views/ProjectCachetApplyView.vue'),
    meta: { title: '实验室项目合同用章申报审批备案', skipMenuAuth: true }
  },
  {
    // 8. 检测业务报告出具审批（旧 flow/index.js:696-703）
    path: '/flow/ProjectCachetSubjectReport',
    name: 'ProjectCachetSubjectReport',
    component: () =>
      import('@/modules/flow/admin-seal-licence/views/ProjectCachetSubjectReportView.vue'),
    meta: { title: '检测业务报告出具审批', skipMenuAuth: true }
  },
  {
    // 9. 南昌县分公司合同用章申报审批备案（旧 flow/index.js:581-589，组件指向 sell_manage/ProjectContractCachetApply）
    path: '/flow/projectCachet',
    name: 'projectCachet',
    component: () => import('@/modules/flow/admin-seal-licence/views/SellProjectCachetView.vue'),
    meta: { title: '南昌县分公司合同用章申报审批备案', skipMenuAuth: true }
  }
]

export default flowAdminSealLicenceRoutes
