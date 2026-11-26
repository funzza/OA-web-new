import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const mountMock = vi.fn()
const useMock = vi.fn()
const createAppMock = vi.fn(() => ({
  use: useMock,
  mount: mountMock
}))
const registerPluginsMock = vi.fn()
const setupGuardsMock = vi.fn()
const setupAppHttpHooksMock = vi.fn()
const setupGlobalErrorCaptureMock = vi.fn()
const hydrateMock = vi.fn<() => Promise<void>>()
const registerFileNameResolverMock = vi.fn()
const getFileNameApiMock = vi.fn()
const useSettingStoreMock = vi.fn()

vi.mock('vue', () => ({
  createApp: createAppMock
}))
vi.mock('@/App.vue', () => ({ default: { name: 'AppStub' } }))
vi.mock('@/app/plugins', () => ({ registerPlugins: registerPluginsMock }))
vi.mock('@/app/router', () => ({ router: { name: 'RouterStub' } }))
vi.mock('@/app/guards', () => ({ setupGuards: setupGuardsMock }))
vi.mock('@/core/setup', () => ({
  setupAppHttpHooks: setupAppHttpHooksMock,
  setupGlobalErrorCapture: setupGlobalErrorCaptureMock
}))
vi.mock('@/core/platform', () => ({
  hydrateFromNativeSecureStorage: hydrateMock,
  registerFileNameResolver: registerFileNameResolverMock
}))
vi.mock('@/api/file', () => ({
  getFileNameApi: getFileNameApiMock
}))
vi.mock('@/stores/setting', () => ({ useSettingStore: useSettingStoreMock }))
vi.mock('element-plus/theme-chalk/base.css', () => ({}))
vi.mock('element-plus/theme-chalk/el-message.css', () => ({}))
vi.mock('element-plus/theme-chalk/el-message-box.css', () => ({}))
vi.mock('element-plus/theme-chalk/el-notification.css', () => ({}))
vi.mock('element-plus/theme-chalk/el-loading.css', () => ({}))
vi.mock('@/styles/index.scss', () => ({}))

describe('应用入口异步引导降级保底 (main-bootstrap.spec.ts · T-0082 遗留修补 #4)', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('hydrateFromNativeSecureStorage 抛错时记录 console.error 并降级继续执行 app.mount("#app")', async () => {
    const hydrateError = new Error('native-secure-storage-unavailable')
    hydrateMock.mockRejectedValueOnce(hydrateError)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await import('@/main')
    await Promise.resolve()
    await Promise.resolve()

    expect(hydrateMock).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('原生安全存储预热失败'),
      hydrateError
    )
    expect(registerFileNameResolverMock).toHaveBeenCalledWith(getFileNameApiMock)
    expect(createAppMock).toHaveBeenCalledTimes(1)
    expect(registerPluginsMock).toHaveBeenCalledTimes(1)
    // DEF-P3-003：Pinia 就绪后、挂载前实例化 setting store 以同步持久化主题
    expect(useSettingStoreMock).toHaveBeenCalledTimes(1)
    expect(useSettingStoreMock.mock.invocationCallOrder[0]).toBeGreaterThan(
      registerPluginsMock.mock.invocationCallOrder[0]
    )
    expect(useSettingStoreMock.mock.invocationCallOrder[0]).toBeLessThan(
      mountMock.mock.invocationCallOrder[0]
    )
    expect(setupGuardsMock).toHaveBeenCalledTimes(1)
    expect(setupAppHttpHooksMock).toHaveBeenCalledTimes(1)
    expect(setupGlobalErrorCaptureMock).toHaveBeenCalledTimes(1)
    expect(useMock).toHaveBeenCalledTimes(1)
    expect(mountMock).toHaveBeenCalledWith('#app')
  })
})
