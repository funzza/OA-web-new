import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setupGuards } from '@/app/guards'
import { swStorage } from '@/core/storage'
import { profileEntrustRoutes } from '@/modules/profile-entrust/routes'
import { useAuthStore } from '@/stores/auth'

describe('我的资料路由与鉴权守卫回归（F-003）', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
    setActivePinia(createPinia())
  })

  function createTestRouter() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/auth/login', name: 'Login', component: { template: '<div>login</div>' } },
        { path: '/auth/noauth', name: 'NoAuth', component: { template: '<div>noauth</div>' } },
        {
          path: '/',
          component: { template: '<router-view />' },
          children: [
            {
              path: 'index/mfindex',
              name: 'WorkBenchMfIndex',
              component: { template: '<div>home</div>' },
              meta: { title: '首页', skipMenuAuth: true }
            },
            ...profileEntrustRoutes
          ]
        }
      ]
    })
    setupGuards(router)
    return router
  }

  function setupLoggedInUser(menuUrls: string[]) {
    const authStore = useAuthStore()
    authStore.token = 'mock-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = { userId: 100, userName: '测试用户', loginCode: 'tester' }
    const menus = menuUrls.map((menuUrl, idx) => ({
      menuId: idx + 1,
      menuName: `菜单${idx + 1}`,
      menuUrl,
      state: 1
    }))
    authStore.authMenus = menus
    authStore.authMenuList = menus
    return authStore
  }

  it('拥有 /myProfile 菜单权限的已登录用户访问 /myProfile 放行直达列表，不再重定向到未授权子路径', async () => {
    setupLoggedInUser(['/index/mfindex', '/myProfile'])

    const rootRoute = profileEntrustRoutes.find((r) => r.path === 'myProfile')
    expect(rootRoute).toBeDefined()
    expect(rootRoute?.redirect).toBeUndefined()
    expect(rootRoute?.component).toBeTypeOf('function')
    expect(rootRoute?.meta?.skipMenuAuth).toBeUndefined()

    const router = createTestRouter()
    await router.push('/myProfile')

    expect(router.currentRoute.value.path).toBe('/myProfile')
    expect(router.currentRoute.value.name).toBe('MyProfileRoot')
  })

  it('已登录用户从首页文件卡片访问 /myProfile/detail?datumId=1 放行不跳 /auth/noauth', async () => {
    // 模拟仅拥有首页菜单、未配置 /myProfile 菜单的普通已登录用户点击首页文件卡片
    setupLoggedInUser(['/index/mfindex'])

    const router = createTestRouter()
    await router.push('/myProfile/detail?datumId=1')

    expect(router.currentRoute.value.path).toBe('/myProfile/detail')
    expect(router.currentRoute.value.name).toBe('MyProfileDetail')
    expect(router.currentRoute.value.query.datumId).toBe('1')
  })

  it('未拥有 /myProfile 菜单权限的已登录用户访问 /myProfile 仍被守卫正确拦截跳转 /auth/noauth', async () => {
    setupLoggedInUser(['/index/mfindex', '/flow/index'])

    const router = createTestRouter()
    await router.push('/myProfile')

    expect(router.currentRoute.value.path).toBe('/auth/noauth')
  })

  it('已登录用户通过兼容路径 /myProfile/list（如首页更多或返回兜底）可正常放行进入列表', async () => {
    setupLoggedInUser(['/index/mfindex'])

    const router = createTestRouter()
    await router.push('/myProfile/list')

    expect(router.currentRoute.value.path).toBe('/myProfile/list')
    expect(router.currentRoute.value.name).toBe('MyProfileList')
  })

  it('未登录用户访问 /myProfile 与 /myProfile/detail?datumId=1 仍被登录守卫拦截至 /auth/login', async () => {
    const router = createTestRouter()

    await router.push('/myProfile')
    expect(router.currentRoute.value.path).toBe('/auth/login')
    expect(router.currentRoute.value.query.redirect).toBe('/myProfile')

    await router.push('/myProfile/detail?datumId=1')
    expect(router.currentRoute.value.path).toBe('/auth/login')
    expect(router.currentRoute.value.query.redirect).toBe('/myProfile/detail?datumId=1')
  })

  it('SEC-027：/filedown/index 移出白名单后需持 /filedown 或 /filedown/index 菜单放行，无权拦跳 /auth/noauth', async () => {
    setupLoggedInUser(['/index/mfindex'])
    const unauthedRouter = createTestRouter()
    await unauthedRouter.push('/filedown/index')
    expect(unauthedRouter.currentRoute.value.path).toBe('/auth/noauth')

    setupLoggedInUser(['/filedown'])
    const parentRouter = createTestRouter()
    await parentRouter.push('/filedown/index')
    expect(parentRouter.currentRoute.value.path).toBe('/filedown/index')

    setupLoggedInUser(['/filedown/index'])
    const selfRouter = createTestRouter()
    await selfRouter.push('/filedown/index')
    expect(selfRouter.currentRoute.value.path).toBe('/filedown/index')
  })
})
