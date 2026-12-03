/**
 * T-0082 侧栏企业 Logo（M1）与顶栏头像（M2）受保护媒体 Blob 桥接线单测
 * 覆盖：
 * 1. logoId / avatarId 为空时把空值交给 useProtectedFileObjectUrl（由其保证零请求、零 ?token= DOM 暴露）；
 * 2. 有值时 getter 返回真实 ID，且经 mock 的 Blob 通道生成 url 渲染到 <img>；
 * 3. 顶栏头像加载失败时回退首字字标（原 avatarLoadError 语义平移）。
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import AppSidebar from '@/layouts/components/AppSidebar.vue'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import * as sysAuthApi from '@/api/sys/auth'

/* 受保护媒体 Composable 整体 mock：记录入参 getter，返回可控 url 状态 */
const { useProtectedFileObjectUrlMock } = vi.hoisted(() => ({
  useProtectedFileObjectUrlMock: vi.fn<
    (getFileId: () => string | number | null | undefined) => {
      url: ReturnType<typeof ref<string>>
      loading: ReturnType<typeof ref<boolean>>
      error: ReturnType<typeof ref<boolean>>
      reload: () => Promise<void>
    }
  >()
}))

vi.mock('@/core/platform/protectedMedia', () => ({
  useProtectedFileObjectUrl: useProtectedFileObjectUrlMock
}))

/* 会话状态 mock：直接控制 userInfo，避免引入真实 pinia 与登录态水合 */
const { mockAuthStore } = vi.hoisted(() => {
  const state: {
    token: string
    isLogend: boolean
    authMenus: unknown[]
    userInfo: {
      logoId?: number
      avatarId?: number
      userName?: string
      orgName?: string
      entShortName?: string
    } | null
  } = {
    token: 'unit-token',
    isLogend: true,
    authMenus: [],
    userInfo: null
  }
  return { mockAuthStore: state }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mockAuthStore
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ path: '/index/mfindex', meta: {} })
}))

/** 让 mock 表现出与真实 Composable 一致的空值语义：url 保持空串、不发起任何请求 */
function mockProtectedMediaUrl(url: string): void {
  useProtectedFileObjectUrlMock.mockReset()
  useProtectedFileObjectUrlMock.mockImplementation(() => ({
    url: ref(url),
    loading: ref(false),
    error: ref(false),
    reload: async () => {}
  }))
}

describe('AppSidebar 企业 Logo 经受保护媒体 Blob 桥渲染（M1）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthStore.userInfo = null
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue([])
  })

  it('userInfo 为空时 getter 返回空值（不发请求），BrandMark 回退 1:1 矢量红标', () => {
    mockProtectedMediaUrl('')
    const wrapper = mount(AppSidebar, {
      global: { plugins: [ElementPlus] }
    })

    expect(useProtectedFileObjectUrlMock).toHaveBeenCalledTimes(1)
    const mediaGetter = useProtectedFileObjectUrlMock.mock.calls[0]?.[0]
    expect(typeof mediaGetter).toBe('function')
    expect(mediaGetter?.()).toBeUndefined()

    expect(wrapper.find('.brand-logo-img').exists()).toBe(false)
    expect(wrapper.find('.brand-letter').exists()).toBe(false)
    expect(wrapper.find('.brand-default-plate .brand-default-mark').exists()).toBe(true)
    // T-0103：侧栏已移除重复用户卡与底部 /next/ 灰度状态卡
    expect(wrapper.find('.sidebar-user-section').exists()).toBe(false)
    expect(wrapper.find('.gray-status-card').exists()).toBe(false)

    wrapper.unmount()
  })

  it('logoId 有值时 getter 返回真实 ID，并渲染 Blob 通道生成的 Logo 图片', () => {
    mockAuthStore.userInfo = { logoId: 88, userName: '李四' }
    mockProtectedMediaUrl('blob:mock-logo-88')
    const wrapper = mount(AppSidebar, {
      global: { plugins: [ElementPlus] }
    })

    const mediaGetter = useProtectedFileObjectUrlMock.mock.calls[0]?.[0]
    expect(mediaGetter?.()).toBe(88)

    const logoImg = wrapper.find('.brand-logo-img')
    expect(logoImg.exists()).toBe(true)
    expect(logoImg.attributes('src')).toBe('blob:mock-logo-88')

    wrapper.unmount()
  })
})

describe('AppTopbar 顶栏头像经受保护媒体 Blob 桥渲染（M2）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthStore.userInfo = null
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue([])
  })

  function mountTopbar() {
    return mount(AppTopbar, {
      props: { collapsed: false },
      global: {
        /* AppTopbar 依赖真实 useSettingStore（偏好开关），authStore 已在本文件顶部 mock */
        plugins: [createPinia(), ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div class="stub-msg" />' },
          FeedbackDialog: { template: '<div class="stub-feedback" />' }
        }
      }
    })
  }

  it('avatarId 为空时 getter 返回空值（不发请求），显示首字字标兜底', async () => {
    mockProtectedMediaUrl('')
    const wrapper = mountTopbar()
    await flushPromises()

    expect(useProtectedFileObjectUrlMock).toHaveBeenCalledTimes(1)
    const mediaGetter = useProtectedFileObjectUrlMock.mock.calls[0]?.[0]
    expect(typeof mediaGetter).toBe('function')
    expect(mediaGetter?.()).toBeUndefined()

    expect(wrapper.find('.user-avatar-img').exists()).toBe(false)
    expect(wrapper.find('.user-avatar-fallback').exists()).toBe(true)

    wrapper.unmount()
  })

  it('avatarId 有值时渲染 Blob 通道生成的头像图片', async () => {
    mockAuthStore.userInfo = { avatarId: 66, userName: '王五' }
    mockProtectedMediaUrl('blob:mock-avatar-66')
    const wrapper = mountTopbar()
    await flushPromises()

    const mediaGetter = useProtectedFileObjectUrlMock.mock.calls[0]?.[0]
    expect(mediaGetter?.()).toBe(66)

    const avatarImg = wrapper.find('.user-avatar-img')
    expect(avatarImg.exists()).toBe(true)
    expect(avatarImg.attributes('src')).toBe('blob:mock-avatar-66')

    wrapper.unmount()
  })

  it('头像图片加载失败时回退首字字标，切换为新头像地址后自动复位失败标记（对齐 BrandMark）', async () => {
    const urlRef = ref('blob:mock-avatar-66')
    useProtectedFileObjectUrlMock.mockReset()
    useProtectedFileObjectUrlMock.mockImplementation(() => ({
      url: urlRef,
      loading: ref(false),
      error: ref(false),
      reload: async () => {}
    }))
    mockAuthStore.userInfo = { avatarId: 66, userName: '王五' }
    const wrapper = mountTopbar()
    await flushPromises()

    await wrapper.find('.user-avatar-img').trigger('error')
    expect(wrapper.find('.user-avatar-img').exists()).toBe(false)
    expect(wrapper.find('.user-avatar-fallback').exists()).toBe(true)

    // 切换账号/头像 URL 后应复位 avatarLoadError，重新展示新头像
    urlRef.value = 'blob:mock-avatar-77'
    await flushPromises()
    expect(wrapper.find('.user-avatar-img').exists()).toBe(true)
    expect(wrapper.find('.user-avatar-img').attributes('src')).toBe('blob:mock-avatar-77')

    wrapper.unmount()
  })
})
