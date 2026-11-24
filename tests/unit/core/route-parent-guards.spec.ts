/**
 * T-0083 路由白名单收紧与父菜单守卫端到端验证（SEC-022 ~ SEC-028）
 * 覆盖：/info/update、/bid/detail、/bid/edit、/project/detail、/project/detailIndex、
 * /project/detailProjectEdit、/car/carusedetail、/filedown/index、/workflow/wfshow
 * 以及 /myProfile/list 与 /myProfile/detail 门户公共入口防误伤回归。
 */

import { describe, it, expect, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import { infoRoutes } from '@/modules/info/routes'
import { bidDetectionRoutes } from '@/modules/bid-detection/routes'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import { carQualRoutes } from '@/modules/car-qual/routes'
import { profileEntrustRoutes } from '@/modules/profile-entrust/routes'
import { flowEngineManageRoutes } from '@/modules/flow/engine-manage/routes'

const DummyPage = { template: '<div class="dummy-page">ok</div>' }

function makeMenu(menuId: number, menuUrl: string, state = 1): MenuNode {
  return { menuId, menuName: menuUrl, menuUrl, state }
}

function cloneWithDummy(routes: RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.map((route) => {
    const children = route.children ? cloneWithDummy(route.children) : undefined
    if ('redirect' in route && route.redirect) {
      return {
        path: route.path,
        name: route.name,
        redirect: route.redirect,
        meta: route.meta,
        beforeEnter: route.beforeEnter,
        children
      }
    }
    return {
      path: route.path,
      name: route.name,
      component: DummyPage,
      meta: route.meta,
      beforeEnter: route.beforeEnter,
      children
    }
  })
}

function createGuardRouter(menus: MenuNode[], moduleRoutes: RouteRecordRaw[]) {
  setActivePinia(createPinia())
  const authStore = useAuthStore()
  const user: UserInfo = { userId: 1, userName: '测试用户', loginCode: 'tester' }
  authStore.token = 'mock-token'
  authStore.isLogend = true
  authStore.sessionVerified = true
  authStore.userInfo = user
  authStore.authMenus = menus
  authStore.authMenuList = menus
  vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(user)
  vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus, permissions: [] })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/auth/login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: cloneWithDummy(moduleRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

describe('SEC-023 ~ SEC-028 受控路由父菜单守卫端到端核验', () => {
  it('SEC-023：/info/update 仅持 /info/manage 或 /info/mod 放行，无权或停用菜单拦跳 /auth/noauth', async () => {
    for (const parentMenu of ['/info/manage', '/info/mod']) {
      const okRouter = createGuardRouter([makeMenu(1, parentMenu)], infoRoutes)
      await okRouter.push('/info/update?wfInstId=10')
      expect(okRouter.currentRoute.value.path).toBe('/info/update')
    }

    const deniedRouter = createGuardRouter([], infoRoutes)
    await deniedRouter.push('/info/update?wfInstId=10')
    expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')

    const disabledRouter = createGuardRouter([makeMenu(1, '/info/manage', 0)], infoRoutes)
    await disabledRouter.push('/info/update?wfInstId=10')
    expect(disabledRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('SEC-024：/bid/detail 与 /bid/edit 仅持 /bid/manage 放行，无权用户均拦跳 /auth/noauth', async () => {
    const okRouter = createGuardRouter([makeMenu(1, '/bid/manage')], bidDetectionRoutes)
    await okRouter.push('/bid/detail?bidId=100')
    expect(okRouter.currentRoute.value.path).toBe('/bid/detail')
    await okRouter.push('/bid/edit?bidId=100')
    expect(okRouter.currentRoute.value.path).toBe('/bid/edit')

    const deniedRouter = createGuardRouter([], bidDetectionRoutes)
    await deniedRouter.push('/bid/detail?bidId=100')
    expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')
    await deniedRouter.push('/bid/edit?bidId=100')
    expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('SEC-025：/project/detail 与 /project/detailIndex 覆盖项目核心 + 合同 + 六大台账父菜单下钻', async () => {
    const allowedDrillDownMenus = [
      '/project/index',
      '/project/maintain',
      '/project/contract',
      '/project/contractTest',
      '/project/contractIndex',
      '/project/contractRegister',
      '/project/ContractArchive',
      '/project/deposit',
      '/project/account',
      '/project/invoicepay',
      '/project/equipmentRental',
      '/project/materialPurchase',
      '/project/legal'
    ]

    for (const parentMenu of allowedDrillDownMenus) {
      const okRouter = createGuardRouter([makeMenu(1, parentMenu)], projectCoreRoutes)
      await okRouter.push('/project/detail?projectId=9')
      expect(okRouter.currentRoute.value.path).toBe('/project/detail')
      await okRouter.push('/project/detailIndex')
      expect(okRouter.currentRoute.value.path).toBe('/project/detailIndex')
    }

    const deniedRouter = createGuardRouter([makeMenu(2, '/car/caruse')], projectCoreRoutes)
    await deniedRouter.push('/project/detail?projectId=9')
    expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')
    await deniedRouter.push('/project/detailIndex')
    expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('SEC-025：/project/detailProjectEdit 严格锁死仅 /project/maintain 与 /project/index 放行', async () => {
    for (const parentMenu of ['/project/maintain', '/project/index']) {
      const okRouter = createGuardRouter([makeMenu(1, parentMenu)], projectCoreRoutes)
      await okRouter.push('/project/detailProjectEdit?projectId=9')
      expect(okRouter.currentRoute.value.path).toBe('/project/detailProjectEdit')
    }

    // 仅持台账菜单（如 /project/deposit）或无权账号不可直接进入子项编辑页
    for (const deniedMenus of [[], [makeMenu(2, '/project/deposit')]]) {
      const deniedRouter = createGuardRouter(deniedMenus, projectCoreRoutes)
      await deniedRouter.push('/project/detailProjectEdit?projectId=9')
      expect(deniedRouter.currentRoute.value.path).toBe('/auth/noauth')
    }
  })

  it('SEC-026 / SEC-027 / SEC-028：车辆详情、上传资料与流程模板展示守卫联动核验', async () => {
    const carDenied = createGuardRouter([], carQualRoutes)
    await carDenied.push('/car/carusedetail?wfInstId=1')
    expect(carDenied.currentRoute.value.path).toBe('/auth/noauth')

    const carOk = createGuardRouter([makeMenu(1, '/car/caruse')], carQualRoutes)
    await carOk.push('/car/carusedetail?wfInstId=1')
    expect(carOk.currentRoute.value.path).toBe('/car/carusedetail')

    // 首页共享资料入口 /myProfile/list 与 /myProfile/detail 全员已登录放行不误伤
    const profilePublic = createGuardRouter([], profileEntrustRoutes)
    await profilePublic.push('/myProfile/list')
    expect(profilePublic.currentRoute.value.path).toBe('/myProfile/list')
    await profilePublic.push('/myProfile/detail?datumId=1')
    expect(profilePublic.currentRoute.value.path).toBe('/myProfile/detail')

    // /filedown/index 受 /filedown 或 /filedown/index 父菜单约束
    await profilePublic.push('/filedown/index')
    expect(profilePublic.currentRoute.value.path).toBe('/auth/noauth')

    // /workflow/wfshow 受流程引擎父菜单约束
    const wfDenied = createGuardRouter([], flowEngineManageRoutes)
    await wfDenied.push('/workflow/wfshow?wfId=1')
    expect(wfDenied.currentRoute.value.path).toBe('/auth/noauth')
  })
})
