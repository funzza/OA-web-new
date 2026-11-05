/**
 * 流程引擎配置（一）路由定义
 * 覆盖流程类型、流程类型模板、流程信息、流程信息模板 4 条路由，
 * 导出后由 src/app/router.ts 在 AppShell 子路由中展开注册（任务卡 T-0018 §3.1/§3.2）。
 * 对照旧前端：
 * - src/views/flow/form/fm_config/fm_cate/Index.vue
 * - src/views/flow/form/fm_config/fm_cate_mod/Index.vue
 * - src/views/flow/form/fm_config/fm_info/Index.vue
 * - src/views/flow/form/fm_config/fm_info_mod/Index.vue
 */

import type { RouteRecordRaw } from 'vue-router'

export const flowFmConfigRoutes: RouteRecordRaw[] = [
  {
    path: 'flow/flowCate',
    name: 'FlowCateConfig',
    component: () => import('./views/FlowCateView.vue'),
    meta: { title: '流程类型' }
  },
  {
    path: 'flow/flowCateMod',
    name: 'FlowCateModConfig',
    component: () => import('./views/FlowCateModView.vue'),
    meta: { title: '流程类型模板' }
  },
  {
    path: 'flow/flowInfo',
    name: 'FlowInfoConfig',
    component: () => import('./views/FlowInfoView.vue'),
    meta: { title: '流程信息' }
  },
  {
    path: 'flow/flowInfoMod',
    name: 'FlowInfoModConfig',
    component: () => import('./views/FlowInfoModView.vue'),
    meta: { title: '流程信息模板' }
  }
]

export default flowFmConfigRoutes
