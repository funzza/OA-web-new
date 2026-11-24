/**
 * T-0082 AppShell 跨标签页会话同步生命周期单测
 * 回归缺陷：AppShell.vue 挂载时调用 authStore.initCrossTabSync() 却丢弃返回的解绑函数，
 * 每次重登/外壳重建都会累积一个 storage 监听器（内存泄漏）。修复后必须在 onUnmounted 释放。
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { h, nextTick, onMounted, reactive, type Slots } from 'vue'
import { mount } from '@vue/test-utils'
import AppShell from '@/layouts/AppShell.vue'

interface CrossTabHandlers {
  onRemoteLogout?: () => void
}

/* initCrossTabSync 返回值契约保持不变：返回解绑函数（Slice B 锁定，严禁改动语义） */
const { initCrossTabSyncMock, stopCrossTabSyncMock, replaceMock, mockAuthState, mockRoute } =
  vi.hoisted(() => {
    const stop = vi.fn()
    const init = vi.fn<(handlers?: CrossTabHandlers) => () => void>(() => stop)
    const replace = vi.fn()
    const authState: {
      token: string
      isLogend: boolean
      sessionScopeVersion: number
      userInfo: {
        userName: string
        staffId?: number
        entId?: number
        lastLoginPartTimeJob?: number
        orgId?: number
      }
    } = {
      token: 'unit-token',
      isLogend: true,
      sessionScopeVersion: 0,
      userInfo: {
        userName: '张三',
        staffId: 101,
        entId: 10,
        lastLoginPartTimeJob: 1,
        orgId: 500
      }
    }
    const route = { path: '/index/mfindex', query: {} as Record<string, string>, meta: {} }
    return {
      initCrossTabSyncMock: init,
      stopCrossTabSyncMock: stop,
      replaceMock: replace,
      mockAuthState: authState,
      mockRoute: route
    }
  })

const reactiveAuthState = reactive(mockAuthState)

const { mountWatermarkMock, unmountWatermarkMock, pollerStartMock, pollerDestroyMock } = vi.hoisted(
  () => ({
    mountWatermarkMock:
      vi.fn<(name: string | null | undefined, options: { stickyTop?: string }) => void>(),
    unmountWatermarkMock: vi.fn(),
    pollerStartMock: vi.fn(),
    pollerDestroyMock: vi.fn()
  })
)

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    get token() {
      return reactiveAuthState.token
    },
    get isLogend() {
      return reactiveAuthState.isLogend
    },
    get sessionScopeVersion() {
      return reactiveAuthState.sessionScopeVersion
    },
    get userInfo() {
      return reactiveAuthState.userInfo
    },
    initCrossTabSync: initCrossTabSyncMock
  })
}))

vi.mock('@/stores/setting', () => ({
  useSettingStore: () => ({
    sidebarCollapsed: false,
    voiceStatus: false,
    msgWinAllowed: false,
    toggleSidebarCollapsed: vi.fn(),
    setSidebarCollapsed: vi.fn()
  })
}))

vi.mock('@/core/watermark', () => ({
  mountWatermark: mountWatermarkMock,
  unmountWatermark: unmountWatermarkMock
}))

vi.mock('@/core/polling/useMessagePolling', () => ({
  createMessagePoller: vi.fn(() => ({ start: pollerStartMock, destroy: pollerDestroyMock }))
}))

vi.mock('@/api', () => ({
  getNewestMsgApi: vi.fn(),
  listUnreadMsgApi: vi.fn()
}))

vi.mock('@/core/permission', () => ({
  isIgnoreLoginRoute: vi.fn(() => false),
  isPathSegmentMatched: vi.fn((p: string, pat: string) => {
    const a = p.toLowerCase()
    const b = pat.toLowerCase()
    return a === b || a.startsWith(b + '/')
  })
}))

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ replace: replaceMock })
}))

/* 壳内子组件与本单测无关，替换为空壳以隔离真实侧栏/顶栏的深层依赖 */
vi.mock('@/layouts/components/AppSidebar.vue', () => ({
  default: { name: 'AppSidebar', template: '<div class="stub-sidebar" />' }
}))
vi.mock('@/layouts/components/AppTopbar.vue', () => ({
  default: { name: 'AppTopbar', template: '<div class="stub-topbar" />' }
}))

function mountShell() {
  return mount(AppShell, {
    global: {
      stubs: {
        RouterView: { template: '<div class="stub-router-view" />' }
      }
    }
  })
}

describe('AppShell 跨标签页同步解绑句柄生命周期（T-0082 泄漏修复）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('挂载时保存 initCrossTabSync 解绑句柄并启动水印与轮询', () => {
    const wrapper = mountShell()

    expect(initCrossTabSyncMock).toHaveBeenCalledTimes(1)
    expect(mountWatermarkMock).toHaveBeenCalledTimes(1)
    expect(pollerStartMock).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('水印 stickyTop 引用顶栏有效高度令牌（基值 + 安全区 + 标题栏内缩）', () => {
    const wrapper = mountShell()

    const watermarkOptions = mountWatermarkMock.mock.calls[0]?.[1]
    expect(watermarkOptions?.stickyTop).toBe('var(--topbar-effective-height)')

    wrapper.unmount()
  })

  it('卸载时调用解绑函数，重复挂载卸载不累积 storage 监听器', () => {
    const firstShell = mountShell()
    firstShell.unmount()
    expect(stopCrossTabSyncMock).toHaveBeenCalledTimes(1)

    /* 第二次挂载（模拟重登重建外壳）后必须同样释放，监听器数量恒为 1 对/次 */
    const secondShell = mountShell()
    expect(initCrossTabSyncMock).toHaveBeenCalledTimes(2)
    secondShell.unmount()
    expect(stopCrossTabSyncMock).toHaveBeenCalledTimes(2)
    expect(pollerDestroyMock).toHaveBeenCalledTimes(2)
    expect(unmountWatermarkMock).toHaveBeenCalledTimes(2)
  })

  it('跨标签被动登出回调（SEC-033）：当前在受保护路由时触发 router.replace("/auth/login")', () => {
    mockRoute.path = '/index/mfindex'
    const wrapper = mountShell()

    const handlers = initCrossTabSyncMock.mock.calls[0]?.[0]
    expect(typeof handlers?.onRemoteLogout).toBe('function')
    handlers?.onRemoteLogout?.()
    expect(replaceMock).toHaveBeenCalledWith('/auth/login')

    replaceMock.mockClear()
    mockRoute.path = '/auth/login'
    handlers?.onRemoteLogout?.()
    expect(replaceMock).not.toHaveBeenCalled()

    wrapper.unmount()
  })

  it('同员工同企业切岗刷新（SEC-029）：staffId 与 entId 不变但岗位/sessionScopeVersion 变化时强制重建子视图（挂载次数 1 -> 2）', async () => {
    mockRoute.path = '/index/mfindex'
    reactiveAuthState.sessionScopeVersion = 0
    reactiveAuthState.userInfo = {
      userName: '张三',
      staffId: 101,
      entId: 10,
      lastLoginPartTimeJob: 1,
      orgId: 500
    }

    let childMountCount = 0
    const HomeChildView = {
      name: 'HomeChildView',
      setup() {
        onMounted(() => {
          childMountCount += 1
        })
        return () => h('div', { class: 'home-child-view' }, `count:${childMountCount}`)
      }
    }

    const RouterViewPassThrough = {
      name: 'RouterView',
      setup(_props: object, { slots }: { slots: Slots }) {
        return () => slots.default?.({ Component: HomeChildView, route: mockRoute })
      }
    }

    const wrapper = mount(AppShell, {
      global: {
        stubs: {
          RouterView: RouterViewPassThrough
        }
      }
    })

    expect(childMountCount).toBe(1)

    // 同员工(staffId=101)、同企业(entId=10) 切换兼职岗位（后端 SmUserMapper.xml 仅变 lastLoginPartTimeJob / orgId 与会话版本）
    reactiveAuthState.userInfo = {
      userName: '张三',
      staffId: 101,
      entId: 10,
      lastLoginPartTimeJob: 2,
      orgId: 501
    }
    reactiveAuthState.sessionScopeVersion += 1
    await nextTick()

    expect(childMountCount).toBe(2)

    // 仅改变 query 不改路径与会话作用域时，保持不误销毁重挂载
    mockRoute.query = { tab: '2' }
    await nextTick()
    expect(childMountCount).toBe(2)

    wrapper.unmount()
  })
})
