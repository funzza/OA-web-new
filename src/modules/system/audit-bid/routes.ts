/**
 * 系统日志、文件审计记录与开标人员管理模块路由（任务卡 T-0017）
 * 本卡 4 条路由统一在此导出，由 src/app/router.ts 展开挂载至 AppShell 子路由下
 * 对照旧前端：src/router/system/index.js:156-190（路径/名称/标题逐条对齐）
 */

import type { RouteRecordRaw } from 'vue-router'

export const systemAuditBidRoutes: RouteRecordRaw[] = [
  {
    path: 'system/log',
    name: 'SystemLog',
    component: () => import('@/modules/system/audit-bid/views/SystemLogView.vue'),
    meta: { title: '系统日志' }
  },
  {
    path: 'system/FileOperationRecord',
    name: 'SystemFileOperationRecord',
    component: () => import('@/modules/system/audit-bid/views/FileOperationRecordView.vue'),
    meta: { title: '文件操作记录' },
    alias: ['/system/fileOperationRecord']
  },
  {
    path: 'system/FileAccessReqRecord',
    name: 'SystemFileAccessReqRecord',
    component: () => import('@/modules/system/audit-bid/views/FileAccessReqRecordView.vue'),
    meta: { title: '文件权限申请记录' },
    alias: ['/system/fileAccessReqRecord']
  },
  {
    path: 'system/bidopen',
    name: 'SystemBidOpen',
    component: () => import('@/modules/system/audit-bid/views/BidOpenUserView.vue'),
    meta: { title: '开标人员管理' }
  }
]

export default systemAuditBidRoutes
