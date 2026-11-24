import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { configureRemoteLogoutHandler, useAuthStore } from '@/stores/auth'
import { swStorage } from '@/core/storage'
import { onSessionCleanup, sessionTempStorage } from '@/core/platform'
import * as authApi from '@/api/sys/auth'

/**
 * 认证 Store 平台薄适配层接线测试（T-0082）
 * 1. 登出/清会话首行断流：abortInFlightOnLogout 先于后端登出请求触发清理钩子；
 * 2. 登出/清会话同步清空平台临时会话存储；
 * 3. 跨标签同步经平台桥订阅，返回的解绑函数真实解绑（防泄漏契约）；
 * 4. 既有 D15/LI-009 语义零回归（被动同步不清理、rememberStatus/loginCode 保留）。
 * 本文件走真实 Web 平台适配器（默认实现），不 mock platform。
 */
describe('认证 Store 平台接线：登出断流与跨标签同步桥 (tests/unit/stores/auth-platform.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    configureRemoteLogoutHandler(null)
    vi.restoreAllMocks()
  })

  it('logout：断流清理钩子先于后端登出请求触发，临时会话存储被清空', async () => {
    const cleanupHook = vi.fn()
    const offHook = onSessionCleanup(cleanupHook)

    sessionTempStorage.setItem('flow-draft', '未提交草稿')
    swStorage.set('token', 'active-token')
    swStorage.set('rememberStatus', 'accepted')
    swStorage.set('loginCode', 'saved-admin')
    const logoutApiSpy = vi.spyOn(authApi, 'logoutApi').mockResolvedValue()

    const authStore = useAuthStore()
    authStore.token = 'active-token'
    authStore.isLogend = true

    await authStore.logout(true)

    // 断流钩子收到统一登出原因，且先于 logoutApi 发出
    expect(cleanupHook).toHaveBeenCalledWith('auth-logout')
    expect(cleanupHook.mock.invocationCallOrder[0]).toBeLessThan(
      logoutApiSpy.mock.invocationCallOrder[0]
    )

    // 平台临时会话存储同步清空
    expect(sessionTempStorage.getItem('flow-draft')).toBeNull()

    // D15/LI-009 语义零回归：仅清本前缀，记住账号信息保留
    expect(authStore.token).toBeNull()
    expect(swStorage.get('token')).toBeNull()
    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('saved-admin')

    offHook()
  })

  it('跨标签被动退出（token 被清空事件）：内存重置且同步断流，不重复清理 localStorage', () => {
    const cleanupHook = vi.fn()
    const offHook = onSessionCleanup(cleanupHook)
    const clearSpy = vi.spyOn(swStorage, 'clearOwnPrefix')

    const authStore = useAuthStore()
    authStore.token = 'existing-token'
    authStore.isLogend = true

    const stop = authStore.initCrossTabSync()
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: swStorage.prefix + 'token',
        newValue: null
      })
    )

    // 其他标签页退出：仅重置本页面内存状态，同时经 resetLocalState 断流
    expect(authStore.token).toBeNull()
    expect(authStore.isLogend).toBe(false)
    expect(cleanupHook).toHaveBeenCalledWith('auth-logout')
    // 被动响应严禁重复写回或清理 localStorage
    expect(clearSpy).not.toHaveBeenCalled()

    stop()
    offHook()
  })

  it('initCrossTabSync 返回的解绑函数真实解绑 storage 监听（防泄漏契约，AppShell 卸载侧依赖）', () => {
    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')

    const authStore = useAuthStore()
    const stop = authStore.initCrossTabSync()

    const boundHandler = addSpy.mock.calls.find(([type]) => type === 'storage')?.[1]
    expect(boundHandler).toBeDefined()

    stop()
    expect(removeSpy).toHaveBeenCalledWith('storage', boundHandler)

    // 解绑后再次派发事件不再触发内存重置
    authStore.token = 'post-unbind-token'
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: swStorage.prefix + 'token',
        newValue: null
      })
    )
    expect(authStore.token).toBe('post-unbind-token')

    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  it('跨标签换号（multipleUserId 信封）：解析 value 透传 onUserChanged 回调', () => {
    const onUserChanged = vi.fn()
    const authStore = useAuthStore()
    authStore.token = 'current-session-token'
    authStore.isLogend = true

    const stop = authStore.initCrossTabSync(onUserChanged)
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: swStorage.prefix + 'multipleUserId',
        newValue: JSON.stringify({ value: 42, expires: 0, time: 0 })
      })
    )

    expect(onUserChanged).toHaveBeenCalledWith(42)
    // 换号通知不影响当前会话内存态（不触发 resetLocalState）
    expect(authStore.token).toBe('current-session-token')
    expect(authStore.isLogend).toBe(true)

    stop()
  })

  it('跨标签被动登出（SEC-033）：优先触发 onRemoteLogout 回调，缺省走已注册的全局登录页回跳处理', () => {
    const onRemoteLogout = vi.fn()
    const defaultRedirect = vi.fn()
    configureRemoteLogoutHandler(defaultRedirect)

    const authStore = useAuthStore()
    authStore.token = 'tok-1'
    authStore.isLogend = true

    const stop1 = authStore.initCrossTabSync({ onRemoteLogout })
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: swStorage.prefix + 'token',
        newValue: null
      })
    )
    expect(onRemoteLogout).toHaveBeenCalledTimes(1)
    expect(defaultRedirect).not.toHaveBeenCalled()
    stop1()

    // 未显式传 onRemoteLogout 时，回退触发全局注册的跳回 /auth/login 回调
    const stop2 = authStore.initCrossTabSync()
    window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }))
    expect(defaultRedirect).toHaveBeenCalledTimes(1)
    stop2()
  })
})
