/**
 * Pinia 会话状态播种、当前路由快照与测试 Router spy 强类型工厂
 * 对齐契约：src/api/sys/types.ts（SmUserExtend.java / MenuNode.java）、src/stores/auth.ts
 */

import { defineComponent } from 'vue'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { vi, type MockInstance } from 'vitest'
import {
  createMemoryHistory,
  createRouter,
  START_LOCATION,
  type NavigationFailure,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw,
  type RouteRecordRaw,
  type Router
} from 'vue-router'
import type { LoginTokenData, MenuNode, NavData, UserInfo } from '@/api/sys/types'
import { flattenEnabledMenus } from '@/core/permission'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'

const DummyRouteComponent = defineComponent({
  name: 'TestDummyRouteComponent',
  render: () => null
})

/** 生成对齐后端 SmUserExtend.java 的 UserInfo 强类型夹具 */
export function createMockUserInfo(overrides?: Partial<UserInfo>): UserInfo {
  return {
    userId: 1001,
    userName: '测试员工',
    loginCode: 'test_staff',
    staffId: 2001,
    staffName: '测试员工',
    isAdmin: 0,
    userType: 0,
    entId: 1,
    entName: '宏发集团',
    orgId: 10,
    orgName: '工程管理部',
    stationName: '工程师',
    ...overrides
  }
}

/** 生成导航菜单树节点 MenuNode 强类型夹具 */
export function createMockMenuNode(overrides?: Partial<MenuNode>): MenuNode {
  return {
    menuId: 1,
    menuCode: 'home',
    menuName: '工作台',
    menuUrl: '/home',
    menuIcon: 'House',
    menuType: 1,
    upperMenuId: 0,
    sort: 1,
    state: 1,
    isLeaf: 1,
    subMenus: [],
    ...overrides
  }
}

/** 生成完整导航响应 NavData（menus + permissions）强类型夹具 */
export function createMockNavData(overrides?: Partial<NavData>): NavData {
  return {
    menus: overrides?.menus ?? [],
    permissions: overrides?.permissions ?? []
  }
}

/** 生成登录令牌响应 LoginTokenData 强类型夹具 */
export function createMockLoginTokenData(overrides?: Partial<LoginTokenData>): LoginTokenData {
  return {
    token: 'mock-session-token',
    jwtToken: 'mock-jwt-token',
    isTemporary: false,
    days: 0,
    expire: 7200,
    ...overrides
  }
}

/** 一键创建并激活测试 Pinia、预置已验证会话态、菜单与权限码 */
export function setupTestPiniaWithAuth(options?: {
  user?: Partial<UserInfo> | null
  permissions?: string[]
  menus?: MenuNode[]
  token?: string | null
  sessionVerified?: boolean
}): {
  pinia: Pinia
  authStore: ReturnType<typeof useAuthStore>
} {
  swStorage.clearOwnPrefix()
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()

  const resolvedToken = options?.token !== undefined ? options.token : 'mock-session-token'
  if (resolvedToken !== null) {
    authStore.token = resolvedToken
    authStore.jwtToken = 'mock-jwt-token'
    authStore.isLogend = true
    swStorage.set('token', resolvedToken)
    swStorage.set('jwtToken', 'mock-jwt-token')
    swStorage.set('isLogend', true)
  } else {
    authStore.token = null
    authStore.jwtToken = null
    authStore.isLogend = false
  }

  if (options?.user === null) {
    authStore.userInfo = null
  } else if (resolvedToken !== null || options?.user !== undefined) {
    const seededUser = createMockUserInfo(options?.user)
    authStore.userInfo = seededUser
    swStorage.set('userInfo', seededUser)
  }

  const menus = options?.menus ?? []
  const permissions = options?.permissions ?? []
  const flatMenus = flattenEnabledMenus(menus)
  authStore.authMenus = menus
  authStore.authMenuList = flatMenus
  authStore.permissions = permissions
  swStorage.set('authMenus', { menus, permissions })
  swStorage.set('authMenuList', flatMenus)

  authStore.sessionVerified = options?.sessionVerified ?? Boolean(resolvedToken)

  return { pinia, authStore }
}

/** 构造完整合法的只读当前路由快照 RouteLocationNormalizedLoaded */
export function createMockRouteLoaded(
  overrides?: Partial<RouteLocationNormalizedLoaded>
): RouteLocationNormalizedLoaded {
  const path = overrides?.path ?? '/mock'
  return {
    ...START_LOCATION,
    path,
    fullPath: overrides?.fullPath ?? path,
    query: {},
    params: {},
    hash: '',
    name: undefined,
    matched: [],
    meta: {},
    redirectedFrom: undefined,
    ...overrides
  }
}

/** 创建内存模式测试 Router 并自动挂载带合法返回类型的 push / replace / back spy */
export async function createTestRouterWithSpy(options?: {
  routes?: RouteRecordRaw[]
  initialPath?: string
}): Promise<{
  router: Router
  pushSpy: MockInstance<(to: RouteLocationRaw) => Promise<NavigationFailure | void | undefined>>
  replaceSpy: MockInstance<(to: RouteLocationRaw) => Promise<NavigationFailure | void | undefined>>
  backSpy: MockInstance<() => void>
}> {
  const customRoutes = options?.routes ?? []
  const hasRoot = customRoutes.some((r) => r.path === '/')
  const hasCatchAll = customRoutes.some((r) => r.path.includes(':pathMatch'))
  const routes: RouteRecordRaw[] = [
    ...customRoutes,
    ...(hasRoot ? [] : [{ path: '/', component: DummyRouteComponent }]),
    ...(hasCatchAll ? [] : [{ path: '/:pathMatch(.*)*', component: DummyRouteComponent }])
  ]

  const router = createRouter({
    history: createMemoryHistory(),
    routes
  })

  await router.push(options?.initialPath ?? '/')
  await router.isReady()

  const pushSpy: MockInstance<
    (to: RouteLocationRaw) => Promise<NavigationFailure | void | undefined>
  > = vi.spyOn(router, 'push')
  const replaceSpy: MockInstance<
    (to: RouteLocationRaw) => Promise<NavigationFailure | void | undefined>
  > = vi.spyOn(router, 'replace')
  const backSpy: MockInstance<() => void> = vi.spyOn(router, 'back')

  return {
    router,
    pushSpy,
    replaceSpy,
    backSpy
  }
}
