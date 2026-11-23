import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { UserInfo } from '@/api'
import { setupGuards } from '@/app/guards'
import {
  getActiveLoadingCount,
  isMaskVisible,
  resetLoading,
  setLoadingService,
  startLoading
} from '@/core/loading'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import { createMockNavData } from '../../helpers'

describe('路由鉴权守卫单元测试 (guards.spec.ts)', () => {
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
          path: '/notLoginOnlineFilePreview/Index',
          name: 'Preview',
          component: { template: '<div>preview</div>' }
        },
        { path: '/index/mfindex', name: 'Home', component: { template: '<div>home</div>' } },
        { path: '/system/change', name: 'ChangePwd', component: { template: '<div>change</div>' } },
        { path: '/flow/holiday', name: 'Holiday', component: { template: '<div>holiday</div>' } },
        { path: '/secret/finance', name: 'Secret', component: { template: '<div>secret</div>' } }
      ]
    })
    setupGuards(router)
    return router
  }

  it('1. 未登录访问受限页面，自动重定向至 /auth/login 并携带 redirect 参数', async () => {
    const router = createTestRouter()
    await router.push('/flow/holiday')
    expect(router.currentRoute.value.path).toBe('/auth/login')
    expect(router.currentRoute.value.query.redirect).toBe('/flow/holiday')
  })

  it('2. 已登录用户访问 /auth/login，自动回跳工作台首页 /index/mfindex', async () => {
    const authStore = useAuthStore()
    authStore.token = 'mock-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    authStore.authMenus = [{ menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    const router = createTestRouter()
    await router.push('/auth/login')
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
  })

  it('3. 免登路由直接放行，大小写不敏感', async () => {
    const router = createTestRouter()
    await router.push('/notLoginOnlineFilePreview/Index')
    expect(router.currentRoute.value.path).toBe('/notLoginOnlineFilePreview/Index')
  })

  it('4. 临时密码账号强跳 /system/change 且访问 /system/change 时不产生死循环', async () => {
    const authStore = useAuthStore()
    authStore.token = 'mock-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.isTemporary = true
    authStore.userInfo = { userId: 2, userName: '李四', loginCode: 'lisi' }
    authStore.authMenus = [{ menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    const router = createTestRouter()
    await router.push('/flow/holiday')
    expect(router.currentRoute.value.path).toBe('/system/change')

    // 目标本身即为 /system/change 时放行
    await router.push('/system/change')
    expect(router.currentRoute.value.path).toBe('/system/change')
  })

  it('5. 刷新恢复：本地有 token 但内存用户信息缺失，守卫触发补拉', async () => {
    const authStore = useAuthStore()
    authStore.token = 'valid-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = null
    authStore.authMenus = []

    const mockUser: UserInfo = { userId: 10, userName: '王五', loginCode: 'wangwu' }
    const fetchUserSpy = vi.spyOn(authStore, 'fetchCurrentUser').mockImplementation(async () => {
      authStore.userInfo = mockUser
      return mockUser
    })

    const fetchNavSpy = vi.spyOn(authStore, 'fetchNavMenus').mockImplementation(async () => {
      const mockNav = {
        menus: [{ menuId: 88, menuName: '请假流程', menuUrl: '#/flow/holiday', state: 1 }],
        permissions: []
      }
      authStore.authMenus = mockNav.menus
      authStore.authMenuList = mockNav.menus
      return mockNav
    })

    const router = createTestRouter()
    await router.push('/flow/holiday')

    expect(fetchUserSpy).toHaveBeenCalled()
    expect(fetchNavSpy).toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/flow/holiday')
  })

  it('6. 访问未授权路由软拦截跳转 /auth/noauth', async () => {
    const authStore = useAuthStore()
    authStore.token = 'mock-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    // 菜单只授权了请假
    authStore.authMenus = [{ menuId: 1, menuName: '请假', menuUrl: '#/flow/holiday', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    const router = createTestRouter()
    await router.push('/secret/finance')
    expect(router.currentRoute.value.path).toBe('/auth/noauth')
  })
})

describe('会话补拉失败的处理 (guards.spec.ts 补充)', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
    setActivePinia(createPinia())
  })

  it('7. 补拉返回未授权（code=1）时清理会话并跳转登录页', async () => {
    const authStore = useAuthStore()
    authStore.token = 'expired-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = null
    authStore.authMenus = []

    const { BusinessError, CODE_UNAUTHORIZED } = await import('@/core/http/types')
    vi.spyOn(authStore, 'fetchCurrentUser').mockRejectedValue(
      new BusinessError(CODE_UNAUTHORIZED, '未登录', null)
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())
    const logoutSpy = vi.spyOn(authStore, 'logout').mockImplementation(async () => {
      authStore.token = ''
      authStore.isLogend = false
    })

    const router = createTestRouter()
    await router.push('/flow/holiday')

    expect(logoutSpy).toHaveBeenCalledWith(false)
    expect(router.currentRoute.value.path).toBe('/auth/login')
  })

  it('8. 补拉因网络错误失败时保留会话，不静默登出', async () => {
    const authStore = useAuthStore()
    authStore.token = 'valid-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = null
    authStore.authMenus = []

    vi.spyOn(authStore, 'fetchCurrentUser').mockRejectedValue(new Error('timeout of 10000ms'))
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())
    const logoutSpy = vi.spyOn(authStore, 'logout').mockResolvedValue(undefined)

    const router = createTestRouter()
    await router.push('/flow/holiday').catch(() => undefined)

    expect(logoutSpy).not.toHaveBeenCalled()
    expect(authStore.token).toBe('valid-token')
  })
})

describe('LI-088 冷启动过期旧缓存静默验活 (guards.spec.ts)', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  it('9. 冷启动携带过期旧缓存访问业务深链：先静默验活并清缓存，精准带 redirect 跳登录页', async () => {
    const authStore = useAuthStore()
    authStore.token = 'stale-token'
    authStore.isLogend = true
    authStore.sessionVerified = false
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    authStore.authMenus = [{ menuId: 1, menuName: '请假', menuUrl: '#/flow/holiday', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    const verifySpy = vi.spyOn(authStore, 'verifyColdStartSession').mockImplementation(async () => {
      authStore.token = null
      authStore.isLogend = false
      authStore.sessionVerified = false
      return 'invalid'
    })

    const router = createTestRouter()
    await router.push('/flow/holiday?wfInstId=123')

    expect(verifySpy).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe('/auth/login')
    expect(router.currentRoute.value.query.redirect).toBe('/flow/holiday?wfInstId=123')
  })

  it('10. 冷启动携带过期旧缓存直接打开 /auth/login：验活失效后原地停留登录页，杜绝往返死循环', async () => {
    const authStore = useAuthStore()
    authStore.token = 'stale-token'
    authStore.isLogend = true
    authStore.sessionVerified = false

    const verifySpy = vi.spyOn(authStore, 'verifyColdStartSession').mockImplementation(async () => {
      authStore.token = null
      authStore.isLogend = false
      authStore.sessionVerified = false
      return 'invalid'
    })

    const router = createTestRouter()
    await router.push('/auth/login')

    expect(verifySpy).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe('/auth/login')
  })

  it('11. 冷启动携带有效缓存访问 /auth/login：验活通过后自动回跳工作台首页', async () => {
    const authStore = useAuthStore()
    authStore.token = 'live-token'
    authStore.isLogend = true
    authStore.sessionVerified = false
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    authStore.authMenus = [{ menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    vi.spyOn(authStore, 'verifyColdStartSession').mockImplementation(async () => {
      authStore.sessionVerified = true
      return 'valid'
    })

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/auth/login', name: 'Login', component: { template: '<div>login</div>' } },
        { path: '/index/mfindex', name: 'Home', component: { template: '<div>home</div>' } }
      ]
    })
    setupGuards(router)

    await router.push('/auth/login')
    expect(router.currentRoute.value.path).toBe('/index/mfindex')
  })

  it('12. 冷启动遇网络 5xx 异常时保留本地缓存不误清，也不重复发起补拉', async () => {
    const authStore = useAuthStore()
    authStore.token = 'valid-token'
    authStore.isLogend = true
    authStore.sessionVerified = false
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    authStore.authMenus = [{ menuId: 1, menuName: '请假', menuUrl: '#/flow/holiday', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    vi.spyOn(authStore, 'verifyColdStartSession').mockResolvedValue('network-error')
    const fetchUserSpy = vi.spyOn(authStore, 'fetchCurrentUser')

    const router = createTestRouter()
    await router.push('/flow/holiday')

    expect(authStore.token).toBe('valid-token')
    expect(fetchUserSpy).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/flow/holiday')
  })

  it('13. 跨路径切换时仅调用 ElMessage.closeAll("error") 清理前页残留错误 Toast，同路径仅改 query 不清理（F-006）', async () => {
    const closeAllSpy = vi.spyOn(ElMessage, 'closeAll').mockImplementation(() => {})
    const authStore = useAuthStore()
    authStore.token = 'valid-token'
    authStore.isLogend = true
    authStore.sessionVerified = true
    authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
    authStore.authMenus = [{ menuId: 1, menuName: '请假', menuUrl: '#/flow/holiday', state: 1 }]
    authStore.authMenuList = authStore.authMenus

    const router = createTestRouter()
    await router.push('/flow/holiday')
    closeAllSpy.mockClear()

    // 同路径仅切换 query：不清理 Toast
    await router.push('/flow/holiday?wfInstId=100')
    expect(closeAllSpy).not.toHaveBeenCalled()

    // 切换到不同路径：仅清理 error 类型残留 Toast，不误杀跨页 success/warning/info
    await router.push('/auth/noauth')
    expect(closeAllSpy).toHaveBeenCalledTimes(1)
    expect(closeAllSpy).toHaveBeenCalledWith('error')
  })

  it('14. 跨路径切换时强制 resetLoading 释放前页慢接口全局遮罩，同路径仅改 query 不误清（W3-01 P0-3）', async () => {
    vi.useFakeTimers()
    const closeSpy = vi.fn()
    setLoadingService(() => ({ close: closeSpy }))
    resetLoading()

    try {
      const authStore = useAuthStore()
      authStore.token = 'valid-token'
      authStore.isLogend = true
      authStore.sessionVerified = true
      authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'zhangsan' }
      authStore.authMenus = [{ menuId: 1, menuName: '请假', menuUrl: '#/flow/holiday', state: 1 }]
      authStore.authMenuList = authStore.authMenus

      const router = createTestRouter()
      await router.push('/flow/holiday')

      // 模拟当前页慢接口已触发全屏 Loading 遮罩
      startLoading()
      vi.advanceTimersByTime(200)
      expect(getActiveLoadingCount()).toBe(1)
      expect(isMaskVisible()).toBe(true)

      // 同路径仅改 query：不清理 Loading
      await router.push('/flow/holiday?wfInstId=200')
      expect(getActiveLoadingCount()).toBe(1)
      expect(isMaskVisible()).toBe(true)
      expect(closeSpy).not.toHaveBeenCalled()

      // 跨路径切走：立即重置计数并关闭遮罩，防止锁死后续页面交互
      await router.push('/auth/noauth')
      expect(getActiveLoadingCount()).toBe(0)
      expect(isMaskVisible()).toBe(false)
      expect(closeSpy).toHaveBeenCalledTimes(1)
    } finally {
      resetLoading()
      setLoadingService(null)
      vi.useRealTimers()
    }
  })
})

function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/auth/login', name: 'Login', component: { template: '<div>login</div>' } },
      { path: '/auth/noauth', name: 'NoAuth', component: { template: '<div>noauth</div>' } },
      { path: '/flow/holiday', name: 'Holiday', component: { template: '<div>holiday</div>' } }
    ]
  })
  setupGuards(router)
  return router
}
