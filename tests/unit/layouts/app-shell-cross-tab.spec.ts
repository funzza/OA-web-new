/**
 * T-0082 AppShell 跨标签页会话同步生命周期单测
 * 回归缺陷：AppShell.vue 挂载时调用 authStore.initCrossTabSync() 却丢弃返回的解绑函数，
 * 每次重登/外壳重建都会累积一个 storage 监听器（内存泄漏）。修复后必须在 onUnmounted 释放。
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import AppShell from '@/layouts/AppShell.vue'

/* initCrossTabSync 返回值契约保持不变：返回解绑函数（Slice B 锁定，严禁改动语义） */
const { initCrossTabSyncMock, stopCrossTabSyncMock } = vi.hoisted(() => {
  const stop = vi.fn()
  const init = vi.fn(() => stop)
  return { initCrossTabSyncMock: init, stopCrossTabSyncMock: stop }
})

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
    token: 'unit-token',
    isLogend: true,
    userInfo: { userName: '张三' },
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
  isIgnoreLoginRoute: vi.fn(() => false)
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/index/mfindex', meta: {} })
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
})
