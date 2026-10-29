import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import UnderConstructionView from './views/UnderConstructionView.vue'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/under-construction'
  },
  {
    path: '/under-construction',
    name: 'UnderConstruction',
    component: UnderConstructionView,
    meta: { title: '模块建设中' }
  },
  {
    path: '/notLoginOnlineFilePreview/Index',
    name: 'NotLoginOnlineFilePreview',
    component: UnderConstructionView,
    meta: { title: '免登录文件预览' }
  },
  {
    path: '/index/mfindex',
    name: 'WorkBenchMfIndex',
    component: UnderConstructionView,
    meta: { title: '协同办公工作台' }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFoundFallback',
    component: UnderConstructionView,
    meta: { title: '模块建设中' }
  }
]

export const router = createRouter({
  // 使用 hash 模式，确保同域部署与旧前端路由机制平滑承接
  history: createWebHashHistory(import.meta.env.BASE_URL),
  // 严禁开启 sensitive 与 strict，确保大小写兼容（LI-043 / D15）
  sensitive: false,
  strict: false,
  routes
})

router.afterEach((to) => {
  const baseTitle = '宏发路桥 · 协同办公平台'
  const pageTitle = to.meta.title as string | undefined
  document.title = pageTitle ? `${pageTitle} | ${baseTitle}` : baseTitle
})

export default router
