/**
 * 人事档案域模块路由（任务卡 T-0022）
 * 本卡 9 条路由（/crm 根路由 redirect /crm/staff + 8 个业务页面）统一在此导出，
 * 由 src/app/router.ts 在 AppShell 子路由下展开注册。
 * 对照旧前端：src/router/crm/index.js:16-111（路径/名称/标题逐条对齐）
 */

import type { RouteRecordRaw } from 'vue-router'

export const crmHrRoutes: RouteRecordRaw[] = [
  {
    // /crm 父路由：仅承载子路由并重定向至员工管理（旧 index.js:16-26）
    path: '/crm',
    name: 'CrmRoot',
    redirect: '/crm/staff',
    meta: { title: '人事管理' },
    children: [
      {
        path: 'staff',
        name: 'CrmStaff',
        component: () => import('@/modules/crm-hr/views/CrmStaffView.vue'),
        meta: { title: '员工管理' }
      },
      {
        path: 'staffstate',
        name: 'CrmStaffState',
        component: () => import('@/modules/crm-hr/views/CrmStaffStateView.vue'),
        meta: { title: '员工状态管理' }
      },
      {
        path: 'duty',
        name: 'CrmDuty',
        component: () => import('@/modules/crm-hr/views/CrmDutyView.vue'),
        meta: { title: '职务管理' }
      },
      {
        path: 'post',
        name: 'CrmPost',
        component: () => import('@/modules/crm-hr/views/CrmPostView.vue'),
        meta: { title: '岗位管理' }
      },
      {
        path: 'training',
        name: 'CrmTraining',
        component: () => import('@/modules/crm-hr/views/CrmTrainingView.vue'),
        meta: { title: '培训管理' }
      },
      {
        path: 'contract',
        name: 'CrmContractTemplate',
        component: () => import('@/modules/crm-hr/views/CrmContractTemplateView.vue'),
        meta: { title: '合同管理' }
      },
      {
        path: 'staffContract',
        name: 'CrmStaffContract',
        component: () => import('@/modules/crm-hr/views/CrmStaffContractView.vue'),
        meta: { title: '员工合同' }
      },
      {
        path: 'rosterManage',
        name: 'CrmRosterManage',
        component: () => import('@/modules/crm-hr/views/CrmRosterManageView.vue'),
        meta: { title: '花名册管理' }
      }
    ]
  }
]

export default crmHrRoutes
