/**
 * Wave 3 W3-08 分片 A（租客信息 management）Carbon #207 安全护栏与 P1-4 按钮回归单测：
 * 1. Carbon #207 P0：
 *    - /managementinfo/index 移除 skipMenuAuth，恢复默认顶级菜单守卫；
 *    - /management/index 配置 skipMenuAuth + beforeEnter 父菜单继承鉴权
 *      （持父菜单 /managementinfo/index 或本页菜单 /management/index 均放行且保留 query，
 *       无菜单/无关菜单/停用菜单统一拦截跳 /auth/noauth）。
 * 2. P1-4：9 处新增/保存/批量导入按钮澄空统一（主操作 primary、批量导入 plain，零实心绿/橙）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { setupGuards } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'
import type { MenuNode, UserInfo } from '@/api/sys/types'
import { managementRoutes } from '@/modules/management/routes'
import {
  clearTeleportNodes,
  findButton,
  flushPromises,
  installManagementApiMocks,
  installSilentMessages,
  mountListPage,
  mountSection,
  SECTION_COMPONENTS,
  tenantRow
} from './managementSpecUtils'

const DummyPage = { template: '<div class="dummy-page">ok</div>' }

/** 克隆模块路由：将懒加载视图替换为轻量占位组件，保留 meta / redirect / beforeEnter */
function cloneRoutesWithDummy(routes: RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.map((route) => {
    const children = route.children ? cloneRoutesWithDummy(route.children) : undefined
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

/** 构造接入全局守卫 setupGuards 与 managementRoutes（含 beforeEnter）的内存路由器 */
function createAuthTestRouter(menus: MenuNode[]) {
  const pinia = createPinia()
  setActivePinia(pinia)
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
      { path: '/auth/login', name: 'Login', component: DummyPage, meta: { requiresAuth: false } },
      { path: '/auth/noauth', name: 'NoAuth', component: DummyPage, meta: { requiresAuth: false } },
      {
        path: '/',
        component: { template: '<router-view />' },
        children: cloneRoutesWithDummy(managementRoutes)
      }
    ]
  })
  setupGuards(router)
  return router
}

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  installManagementApiMocks()
})

afterEach(() => {
  clearTeleportNodes()
  vi.restoreAllMocks()
})

describe('W3-08 Carbon #207：management 路由双向鉴权守卫', () => {
  it('/managementinfo/index 恢复默认顶级菜单守卫：有菜单放行，无权/无关/停用菜单拦 /auth/noauth', async () => {
    const authedRouter = createAuthTestRouter([
      { menuId: 10, menuName: '租客信息管理', menuUrl: '/managementinfo/index', state: 1 }
    ])
    await authedRouter.push('/managementinfo/index')
    expect(authedRouter.currentRoute.value.path).toBe('/managementinfo/index')

    const noMenuRouter = createAuthTestRouter([])
    await noMenuRouter.push('/managementinfo/index')
    expect(noMenuRouter.currentRoute.value.path).toBe('/auth/noauth')

    const wrongMenuRouter = createAuthTestRouter([
      { menuId: 11, menuName: '车辆档案', menuUrl: '/car/index', state: 1 }
    ])
    await wrongMenuRouter.push('/managementinfo/index')
    expect(wrongMenuRouter.currentRoute.value.path).toBe('/auth/noauth')

    const disabledRouter = createAuthTestRouter([
      { menuId: 10, menuName: '租客信息管理', menuUrl: '/managementinfo/index', state: 0 }
    ])
    await disabledRouter.push('/managementinfo/index')
    expect(disabledRouter.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('/management/index 双向放行：持父菜单 /managementinfo/index 或本页菜单均放行并保留 query', async () => {
    const parentRouter = createAuthTestRouter([
      { menuId: 10, menuName: '租客信息管理', menuUrl: '/managementinfo/index', state: 1 }
    ])
    await parentRouter.push('/management/index?projectId=P-1001&isScan=true')
    expect(parentRouter.currentRoute.value.path).toBe('/management/index')
    expect(parentRouter.currentRoute.value.query).toEqual({ projectId: 'P-1001', isScan: 'true' })

    const selfRouter = createAuthTestRouter([
      { menuId: 12, menuName: '租客台账详情', menuUrl: '/management/index', state: 1 }
    ])
    await selfRouter.push('/management/index?projectId=P-2002&isScan=false')
    expect(selfRouter.currentRoute.value.path).toBe('/management/index')
    expect(selfRouter.currentRoute.value.query).toEqual({ projectId: 'P-2002', isScan: 'false' })
  })

  it('/management/index 双向拦截：无菜单、无关菜单或停用父菜单均拦回 /auth/noauth', async () => {
    const emptyRouter = createAuthTestRouter([])
    await emptyRouter.push('/management/index?projectId=P-1001')
    expect(emptyRouter.currentRoute.value.path).toBe('/auth/noauth')

    const otherRouter = createAuthTestRouter([
      {
        menuId: 13,
        menuName: '发票查验',
        menuUrl: '/financialManagement/InvoiceVerification',
        state: 1
      }
    ])
    await otherRouter.push('/management/index?projectId=P-1001')
    expect(otherRouter.currentRoute.value.path).toBe('/auth/noauth')

    const disabledParentRouter = createAuthTestRouter([
      { menuId: 10, menuName: '租客信息管理', menuUrl: '/managementinfo/index', state: 0 }
    ])
    await disabledParentRouter.push('/management/index?projectId=P-1001')
    expect(disabledParentRouter.currentRoute.value.path).toBe('/auth/noauth')
  })
})

describe('W3-08 P1-4：management 按钮澄空化统一', () => {
  it('列表新增、租户保存与批量导入及各台账新增按钮符合澄空规范', async () => {
    const listPage = await mountListPage()
    expect(findButton(listPage.wrapper, '新增')?.classes()).toContain('el-button--primary')
    listPage.wrapper.unmount()

    const tenant = mountSection(SECTION_COMPONENTS.tenant, {
      tenantRows: [tenantRow()],
      loading: false
    })
    await flushPromises()
    expect(findButton(tenant, '保存')?.classes()).toContain('el-button--primary')
    const importBtn = findButton(tenant, '批量导入')
    expect(importBtn?.classes()).toContain('is-plain')
    expect(importBtn?.classes()).not.toContain('el-button--warning')
    tenant.unmount()

    const surrender = mountSection(SECTION_COMPONENTS.surrender, {
      tenantRows: [tenantRow()],
      loading: false,
      editMode: true
    })
    await flushPromises()
    expect(findButton(surrender, '保存')?.classes()).toContain('el-button--primary')
    surrender.unmount()

    for (const key of ['carport', 'rent', 'parkingFeeStat', 'parkingCard', 'utility'] as const) {
      const extra = key === 'utility' ? { feeKind: 'power' as const } : {}
      const section = mountSection(SECTION_COMPONENTS[key], extra)
      await flushPromises()
      const addBtn = findButton(section, '新增')
      expect(addBtn?.classes(), `${key} 新增应为 primary`).toContain('el-button--primary')
      expect(addBtn?.classes(), `${key} 新增不应为 success`).not.toContain('el-button--success')
      section.unmount()
    }
  })
})
