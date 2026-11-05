/**
 * 流程引擎配置管理模块路由表
 * 任务卡 T-0019 §3.1：7 条路由，导出后由 src/app/router.ts 展开注册至 AppShell 子路由。
 * 对照旧前端 src/router/workflow/index.js（/workflow 重定向至 /workflow/wfdraw）
 * 与旧左侧菜单「流程引擎配置」各配置页路径。
 */

import type { RouteRecordRaw } from 'vue-router'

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
    meta: { title: '流程规则组' }
  },
  {
    // 旧 router/workflow/index.js:5-14：/workflow 重定向至 /workflow/wfdraw
    path: 'workflow',
    name: 'WorkflowRoot',
    redirect: '/workflow/wfdraw',
    meta: { title: '流程模板' }
  },
  {
    path: 'workflow/wfdraw',
    name: 'WorkflowDraw',
    component: () => import('./views/WfDrawView.vue'),
    meta: { title: '绘制模板' }
  },
  {
    path: 'workflow/wfshow',
    name: 'WorkflowShow',
    component: () => import('./views/WfShowView.vue'),
    meta: { title: '模板展示' }
  }
]

export default flowEngineManageRoutes
