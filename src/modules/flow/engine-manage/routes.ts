/**
 * 流程引擎配置管理模块路由表
 * 任务卡 T-0019 §3.1：7 条路由，导出后由 src/app/router.ts 展开注册至 AppShell 子路由。
 * 对照旧前端 src/router/workflow/index.js（/workflow 重定向至 /workflow/wfdraw）
 * 与旧左侧菜单「流程引擎配置」各配置页路径。
 */

import type { RouteRecordRaw } from 'vue-router'
import { createParentMenuAuthGuard } from '@/core/permission'

const requireRuleGroupAuth = createParentMenuAuthGuard(['/flow/manage/ruleGroup', '/flow/apply'])
const requireWorkflowRootAuth = createParentMenuAuthGuard([
  '/workflow',
  '/workflow/wfdraw',
  '/flow/procmod'
])
const requireWorkflowDrawAuth = createParentMenuAuthGuard(['/workflow/wfdraw', '/flow/procmod'])
// SEC-028：经全仓核查，流程发起/审批页均经内嵌 FlowDiagramCanvas/WfDiagramPreview 展示流程图，
// 零业务点跳 /workflow/wfshow 独立路由；补齐引擎管理父菜单守卫杜绝普通用户按 wfId/modId 枚举后台模板拓扑
const requireWorkflowShowAuth = createParentMenuAuthGuard([
  '/workflow/wfshow',
  '/flow/procmod',
  '/flow/apply'
])

export const flowEngineManageRoutes: RouteRecordRaw[] = [
  {
    path: 'flow/tache',
    name: 'FlowTacheManage',
    component: () => import('./views/FlowTacheView.vue'),
    meta: { title: '环节配置' }
  },
  {
    path: 'flow/procmod',
    name: 'FlowProcModManage',
    component: () => import('./views/FlowProcModView.vue'),
    meta: { title: '流程模板' }
  },
  {
    path: 'flow/apply',
    name: 'FlowApplyManage',
    component: () => import('./views/FlowApplyView.vue'),
    meta: { title: '流程应用' }
  },
  {
    path: 'flow/manage/ruleGroup',
    name: 'FlowRuleGroupManage',
    component: () => import('./views/FlowRuleGroupView.vue'),
    meta: { title: '流程规则组', skipMenuAuth: true },
    beforeEnter: requireRuleGroupAuth
  },
  {
    // 旧 router/workflow/index.js:5-14：/workflow 重定向至 /workflow/wfdraw
    path: 'workflow',
    name: 'WorkflowRoot',
    redirect: '/workflow/wfdraw',
    meta: { title: '流程模板', skipMenuAuth: true },
    beforeEnter: requireWorkflowRootAuth
  },
  {
    path: 'workflow/wfdraw',
    name: 'WorkflowDraw',
    component: () => import('./views/WfDrawView.vue'),
    meta: { title: '绘制模板', skipMenuAuth: true },
    beforeEnter: requireWorkflowDrawAuth
  },
  {
    // SEC-028：全仓流程查看均走内嵌组件，独立模板展示页仅向流程引擎管理父菜单授权开放
    path: 'workflow/wfshow',
    name: 'WorkflowShow',
    component: () => import('./views/WfShowView.vue'),
    meta: { title: '模板展示', skipMenuAuth: true },
    beforeEnter: requireWorkflowShowAuth
  }
]

export default flowEngineManageRoutes
