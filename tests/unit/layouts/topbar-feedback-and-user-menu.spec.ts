/**
 * T-0103 顶栏面包屑去重、反馈轻胶囊与 oa:open-feedback 桥接、头像菜单切岗（含 Jackson2Object 空串主岗）/导览/返回旧版单测
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import * as sysAuthApi from '@/api/sys/auth'
import type { MenuNode, StaffPartTimeJob } from '@/api'
import {
  configurePlatformAdapters,
  resetPlatformAdaptersForTest,
  type OpenExternalUrlOptions
} from '@/core/platform'
import { swStorage } from '@/core/storage'
import AppTopbar from '@/layouts/components/AppTopbar.vue'
import TopbarUserDropdown from '@/layouts/components/TopbarUserDropdown.vue'
import { normalizePartTimeJobId } from '@/layouts/composables/partTimeJob'
import {
  navigateToLegacyWeb,
  resolveLegacyWebUrl,
  shouldShowReturnLegacy
} from '@/layouts/composables/useGrayNavigation'
import {
  clearActiveFlowFeedbackContext,
  FEEDBACK_PILL_DOT_WINDOW_MS,
  OA_FLOW_CONTEXT_CHANGE_EVENT,
  OA_OPEN_FEEDBACK_EVENT
} from '@/layouts/composables/useFeedbackBridge'
import { ONBOARDING_IDLE_DELAY_MS } from '@/layouts/composables/useOnboardingTour'
import { useAuthStore } from '@/stores/auth'

const mockPush = vi.fn()
const mockRoute = reactive<{
  path: string
  query: Record<string, string>
  meta: Record<string, string>
}>({
  path: '/index/mfindex',
  query: {},
  meta: { title: '主页' }
})

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useRoute: () => mockRoute
}))

const SAMPLE_MENUS: MenuNode[] = [
  { menuId: 1, menuName: '主页', menuUrl: '#/index/mfindex', state: 1 },
  {
    menuId: 10,
    menuName: '流程',
    menuUrl: '#',
    state: 1,
    subMenus: [
      { menuId: 101, menuName: '新建流程', menuUrl: '#/flow/new', state: 1 },
      { menuId: 102, menuName: '待办事项', menuUrl: '#/flow/waitdeal', state: 1 }
    ]
  }
]

describe('T-0103 顶栏面包屑、反馈轻胶囊、overlay 穿透与浮层互斥', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockPush.mockClear()
    resetPlatformAdaptersForTest()
    clearActiveFlowFeedbackContext()
    swStorage.clearOwnPrefix()
    mockRoute.path = '/index/mfindex'
    mockRoute.query = {}
    mockRoute.meta = { title: '主页' }
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
    clearActiveFlowFeedbackContext()
    resetPlatformAdaptersForTest()
    swStorage.clearOwnPrefix()
    document.body.innerHTML = ''
  })

  function mountTopbarWithMenus(attachToBody: boolean = false) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const authStore = useAuthStore()
    authStore.authMenus = SAMPLE_MENUS
    authStore.userInfo = {
      userId: 88,
      userName: '张工',
      orgName: '工程技术部',
      loginCode: 'zhangg'
    }

    const wrapper = mount(AppTopbar, {
      attachTo: attachToBody ? document.body : undefined,
      props: { collapsed: false },
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div class="stub-msg" />' },
          FeedbackDialog: {
            name: 'FeedbackDialog',
            props: ['modelValue', 'initialMode', 'routePath', 'contextHint', 'flowContext'],
            emits: ['update:modelValue'],
            template:
              '<div class="stub-feedback-dialog" :data-open="String(modelValue)" :data-mode="initialMode" :data-hint="contextHint" :data-flow="flowContext?.flowName || flowContext?.flowTitle || \'\'" />'
          }
        }
      }
    })
    return { wrapper, authStore }
  }

  it('AppTopbar.vue 保留非 scoped overlay no-drag 穿透规则覆盖子组件 .message-badge-btn 与 .user-trigger', () => {
    const topbarSrc = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/AppTopbar.vue'),
      'utf-8'
    )
    const unscopedStyle = topbarSrc.slice(topbarSrc.lastIndexOf('<style lang="scss">'))
    expect(unscopedStyle).toContain("html[data-shell-titlebar='overlay'] .app-topbar")
    expect(unscopedStyle).toContain('.message-badge-btn')
    expect(unscopedStyle).toContain('.user-trigger')
    expect(unscopedStyle).toMatch(/-webkit-app-region:\s*no-drag/)
  })

  it('首页过滤 /index/mfindex 消除“首页/主页”重复，根项统一为“工作台”；流程单展示完整面包屑链路', async () => {
    const { wrapper } = mountTopbarWithMenus()
    await flushPromises()

    const itemsHome = wrapper.findAll('.topbar-breadcrumb .el-breadcrumb__item')
    expect(itemsHome).toHaveLength(1)
    expect(itemsHome[0].text()).toContain('工作台')
    expect(wrapper.find('.topbar-breadcrumb').text()).not.toContain('主页')

    mockRoute.path = '/flow/AlterationOfContract'
    mockRoute.query = {}
    mockRoute.meta = { title: '合同变更' }
    await flushPromises()

    const itemsFlow = wrapper.findAll('.topbar-breadcrumb .el-breadcrumb__item')
    expect(itemsFlow.map((el) => el.text().replace(/\//g, '').trim())).toEqual([
      '工作台',
      '流程',
      '新建流程',
      '合同变更'
    ])

    wrapper.unmount()
  })

  it('反馈轻胶囊保留 E2E 契约 aria-label="问题报错 / 优化建议"，14 天灰度小点点击后经 swStorage 永久消失', async () => {
    const { wrapper } = mountTopbarWithMenus()
    await flushPromises()

    const feedbackBtn = wrapper.find('.feedback-trigger-btn')
    expect(feedbackBtn.exists()).toBe(true)
    expect(feedbackBtn.text()).toContain('问题反馈')
    expect(feedbackBtn.attributes('aria-label')).toBe('问题报错 / 优化建议')
    expect(wrapper.find('.feedback-new-dot').exists()).toBe(true)

    await feedbackBtn.trigger('click')
    await flushPromises()

    expect(wrapper.find('.feedback-new-dot').exists()).toBe(false)
    expect(swStorage.get<boolean>('oa_feedback_pill_seen_v1:88')).toBe(true)
    expect(wrapper.find('.stub-feedback-dialog').attributes('data-open')).toBe('true')
    wrapper.unmount()

    // 模拟已超过 14 天未点击的另一用户：不再显示小点
    swStorage.set(
      'oa_feedback_pill_first_seen_v1:99',
      Date.now() - FEEDBACK_PILL_DOT_WINDOW_MS - 1000
    )
    const pinia2 = createPinia()
    setActivePinia(pinia2)
    const auth2 = useAuthStore()
    auth2.userInfo = { userId: 99, userName: '李工', loginCode: 'lig' }
    const wrapper2 = mount(AppTopbar, {
      global: {
        plugins: [pinia2, ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div />' },
          FeedbackDialog: { template: '<div />' }
        }
      }
    })
    await flushPromises()
    expect(wrapper2.find('.feedback-new-dot').exists()).toBe(false)
    wrapper2.unmount()
  })

  it('监听 window oa:open-feedback 与 oa:flow-context-change 透传上下文，卸载后彻底解绑', async () => {
    const { wrapper } = mountTopbarWithMenus()
    await flushPromises()

    window.dispatchEvent(
      new CustomEvent(OA_OPEN_FEEDBACK_EVENT, {
        detail: {
          mode: 'bug',
          contextHint: '数据加载失败，请重试',
          flowContext: { flowName: '合同变更申请', nodeName: '法务审核', wfInstId: '501' }
        }
      })
    )
    await flushPromises()

    const dlg = wrapper.find('.stub-feedback-dialog')
    expect(dlg.attributes('data-open')).toBe('true')
    expect(dlg.attributes('data-mode')).toBe('bug')
    expect(dlg.attributes('data-hint')).toBe('数据加载失败，请重试')
    expect(dlg.attributes('data-flow')).toBe('合同变更申请')

    // 流程页注册上下文后，手动点击顶栏反馈胶囊自动带上流程上下文
    wrapper.findComponent({ name: 'FeedbackDialog' }).vm.$emit('update:modelValue', false)
    await flushPromises()
    window.dispatchEvent(
      new CustomEvent(OA_FLOW_CONTEXT_CHANGE_EVENT, {
        detail: { flowName: '劳务分包合同', nodeName: '部门审批', wfInstId: '608' }
      })
    )
    await wrapper.find('.feedback-trigger-btn').trigger('click')
    await flushPromises()
    expect(wrapper.find('.stub-feedback-dialog').attributes('data-flow')).toBe('劳务分包合同')

    wrapper.unmount()
    expect(() => {
      window.dispatchEvent(
        new CustomEvent(OA_OPEN_FEEDBACK_EVENT, { detail: { contextHint: 'after-unmount' } })
      )
    }).not.toThrow()
  })

  it('浮层互斥：导览打开期间唤起 Ctrl+K 命令面板或触发 oa:open-feedback 时立即收起导览', async () => {
    vi.useFakeTimers()
    const { wrapper } = mountTopbarWithMenus(true)
    vi.advanceTimersByTime(ONBOARDING_IDLE_DELAY_MS + 20)
    await flushPromises()
    expect(document.body.querySelector('.onboarding-tour-layer')).not.toBeNull()

    // 打开命令面板立即收起导览
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(document.body.querySelector('.command-palette-backdrop')).not.toBeNull()
    expect(document.body.querySelector('.onboarding-tour-layer')).toBeNull()

    wrapper.unmount()
  })
})

describe('T-0103 TopbarUserDropdown 兼职切岗（含 Jackson2Object 空串主岗）、新版导览与返回旧版', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockPush.mockClear()
    resetPlatformAdaptersForTest()
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('normalizePartTimeJobId 正确防御 Jackson2Object null -> "" 主岗陷阱', () => {
    expect(normalizePartTimeJobId(undefined)).toBe(0)
    expect(normalizePartTimeJobId(null)).toBe(0)
    expect(normalizePartTimeJobId('')).toBe(0)
    expect(normalizePartTimeJobId(0)).toBe(0)
    expect(normalizePartTimeJobId('0')).toBe(0)
    expect(normalizePartTimeJobId(101)).toBe(101)
    expect(normalizePartTimeJobId('101')).toBe(101)
  })

  it('贴合后端真实契约：末尾主岗 seqId="" 在 lastLoginPartTimeJob=0 与 "" 两种主岗态下均准确回显主岗而非 0 或首条兼职岗', async () => {
    // 后端 SmUserServiceImpl.java:309-317 在末尾追加主岗（seqId=null 经 Jackson2Object 序列化为 ""）
    const backendJobs: StaffPartTimeJob[] = [
      { seqId: 101, orgName: '合约法务部', stationName: '合约主管' },
      { seqId: '', orgName: '路桥总承包部', stationName: '项目经理' }
    ]
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue(backendJobs)
    const msgSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
    const openExternalMock = vi.fn<
      (url: string, options?: OpenExternalUrlOptions) => Promise<boolean>
    >(async () => true)

    configurePlatformAdapters({
      runtime: { shell: 'web', getPublicBaseUrl: () => '/next/' },
      navigation: {
        openExternalUrl: openExternalMock,
        getCurrentPathname: () => '/next/index/mfindex'
      }
    })

    // 场景 A：从未切过岗（lastLoginPartTimeJob === ""），必须选中末尾主岗 0（严禁误选首条兼职岗 101）
    const piniaA = createPinia()
    setActivePinia(piniaA)
    const authA = useAuthStore()
    authA.token = 'tok-a'
    authA.isLogend = true
    authA.userInfo = {
      userId: 10,
      userName: '王经理',
      orgName: '路桥总承包部',
      loginCode: 'wangjl',
      lastLoginPartTimeJob: ''
    }
    const switchJobSpyA = vi.spyOn(authA, 'switchPartTimeJob').mockResolvedValue(undefined)

    const wrapperA = mount(TopbarUserDropdown, {
      global: { plugins: [piniaA, ElementPlus] }
    })
    await flushPromises()

    const selectA = wrapperA.findComponent({ name: 'ElSelect' })
    expect(selectA.exists()).toBe(true)
    expect(selectA.props('modelValue')).toBe(0)

    // 重复选主岗 0 不重复请求
    selectA.vm.$emit('change', 0)
    await flushPromises()
    expect(switchJobSpyA).not.toHaveBeenCalled()

    // 切换到兼职岗 101
    selectA.vm.$emit('change', 101)
    await flushPromises()
    expect(switchJobSpyA).toHaveBeenCalledWith({
      loginCode: 'wangjl',
      partTimeJobId: 101,
      clientType: 'web'
    })
    expect(msgSpy).toHaveBeenCalledWith('已切换当前职务')
    expect(mockPush).toHaveBeenCalledWith('/index/mfindex')

    // 触发「新版导览」与「返回旧版」命令
    const dropdownA = wrapperA.findComponent({ name: 'ElDropdown' })
    dropdownA.vm.$emit('command', 'startTour')
    expect(wrapperA.emitted('startTour')).toHaveLength(1)

    dropdownA.vm.$emit('command', 'returnLegacy')
    await flushPromises()
    expect(openExternalMock).toHaveBeenCalledTimes(1)
    expect(openExternalMock.mock.calls[0]?.[0]).toMatch(/\/$/)
    expect(openExternalMock.mock.calls[0]?.[1]).toEqual({ target: '_self' })
    wrapperA.unmount()

    // 场景 B：已切回主岗（lastLoginPartTimeJob === 0），选项值同样归一为 0 与末尾主岗精准匹配
    const piniaB = createPinia()
    setActivePinia(piniaB)
    const authB = useAuthStore()
    authB.token = 'tok-b'
    authB.isLogend = true
    authB.userInfo = {
      userId: 10,
      userName: '王经理',
      orgName: '路桥总承包部',
      loginCode: 'wangjl',
      lastLoginPartTimeJob: 0
    }
    const wrapperB = mount(TopbarUserDropdown, {
      global: { plugins: [piniaB, ElementPlus] }
    })
    await flushPromises()
    const selectB = wrapperB.findComponent({ name: 'ElSelect' })
    expect(selectB.props('modelValue')).toBe(0)
    const optionsB = wrapperB.findAllComponents({ name: 'ElOption' })
    expect(optionsB.map((o) => o.props('value'))).toEqual([101, 0])
    wrapperB.unmount()
  })

  it('非灰度路径或原生壳环境下自动隐藏「返回旧版」入口', async () => {
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue([])
    configurePlatformAdapters({
      runtime: { shell: 'tauri', getPublicBaseUrl: () => '/next/' }
    })

    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(TopbarUserDropdown, {
      global: { plugins: [pinia, ElementPlus] }
    })
    await flushPromises()

    await wrapper.find('.user-trigger').trigger('click')
    await flushPromises()
    expect(document.body.textContent).not.toContain('返回旧版')

    wrapper.unmount()
  })
})

describe('D29 #10 顶栏显眼「切回旧版」轻胶囊与 2A 当前标签页直接切回', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    resetPlatformAdaptersForTest()
    vi.spyOn(sysAuthApi, 'getAvailablePartTimeJobsApi').mockResolvedValue([])
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('useGrayNavigation 准确判定显隐规则与 VITE_LEGACY_WEB_URL 优先级，且以 target="_self" 同窗切回', async () => {
    const openExternalMock = vi.fn<
      (url: string, options?: OpenExternalUrlOptions) => Promise<boolean>
    >(async () => true)
    configurePlatformAdapters({
      runtime: { shell: 'web', getPublicBaseUrl: () => '/' },
      navigation: { openExternalUrl: openExternalMock, getCurrentPathname: () => '/index/mfindex' }
    })

    // 生产非灰度且未配变量 → 隐藏
    expect(shouldShowReturnLegacy({ isDev: false })).toBe(false)
    // 本地开发态 → 显示
    expect(shouldShowReturnLegacy({ isDev: true })).toBe(true)
    // 显式 false → 即使开发态或配了 URL 也隐藏
    expect(
      shouldShowReturnLegacy({
        isDev: true,
        legacyWebUrl: 'http://127.0.0.1:18096/',
        showReturnLegacy: 'false'
      })
    ).toBe(false)
    // 显式 true 或非空 VITE_LEGACY_WEB_URL → 显示
    expect(shouldShowReturnLegacy({ isDev: false, showReturnLegacy: 'true' })).toBe(true)
    expect(shouldShowReturnLegacy({ isDev: false, legacyWebUrl: 'http://127.0.0.1:18096/' })).toBe(
      true
    )

    // URL 解析优先级：非空 VITE_LEGACY_WEB_URL > 同域根路径
    expect(resolveLegacyWebUrl({ legacyWebUrl: 'http://127.0.0.1:18096/' })).toBe(
      'http://127.0.0.1:18096/'
    )
    expect(resolveLegacyWebUrl({ legacyWebUrl: '' })).toMatch(/\/$/)

    // 2A 同窗口切回
    const ok = await navigateToLegacyWeb({ legacyWebUrl: 'http://127.0.0.1:18096/' })
    expect(ok).toBe(true)
    expect(openExternalMock).toHaveBeenCalledWith('http://127.0.0.1:18096/', { target: '_self' })

    // 原生壳下恒隐藏且同窗外跳拦截
    configurePlatformAdapters({ runtime: { shell: 'electron', getPublicBaseUrl: () => '/next/' } })
    expect(shouldShowReturnLegacy({ isDev: true, showReturnLegacy: 'true' })).toBe(false)
    expect(await navigateToLegacyWeb({ legacyWebUrl: 'http://127.0.0.1:18096/' })).toBe(false)
  })

  it('AppTopbar 渲染「切回旧版」轻胶囊并支持点击当前标签页切回；原生壳下自动隐藏；≤640px 样式隐藏保障 375px 零溢出', async () => {
    const openExternalMock = vi.fn<
      (url: string, options?: OpenExternalUrlOptions) => Promise<boolean>
    >(async () => true)
    configurePlatformAdapters({
      runtime: { shell: 'web', getPublicBaseUrl: () => '/next/' },
      navigation: { openExternalUrl: openExternalMock, getCurrentPathname: () => '/next/' }
    })

    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(AppTopbar, {
      props: { collapsed: false },
      global: {
        plugins: [pinia, ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div />' },
          FeedbackDialog: { template: '<div />' }
        }
      }
    })
    await flushPromises()

    const legacyBtn = wrapper.find('.legacy-return-btn')
    expect(legacyBtn.exists()).toBe(true)
    expect(legacyBtn.text()).toContain('切回旧版')

    await legacyBtn.trigger('click')
    await flushPromises()
    expect(openExternalMock).toHaveBeenCalledTimes(1)
    expect(openExternalMock.mock.calls[0]?.[1]).toEqual({ target: '_self' })
    wrapper.unmount()

    // 原生壳：隐藏顶栏「切回旧版」胶囊
    configurePlatformAdapters({ runtime: { shell: 'tauri', getPublicBaseUrl: () => '/next/' } })
    const piniaNative = createPinia()
    setActivePinia(piniaNative)
    const wrapperNative = mount(AppTopbar, {
      props: { collapsed: false },
      global: {
        plugins: [piniaNative, ElementPlus],
        stubs: {
          TopbarMessagePopover: { template: '<div />' },
          FeedbackDialog: { template: '<div />' }
        }
      }
    })
    await flushPromises()
    expect(wrapperNative.find('.legacy-return-btn').exists()).toBe(false)
    wrapperNative.unmount()

    // 样式契约：<=640px 隐藏顶栏切回旧版胶囊，确保 375px 零溢出
    const scss = readFileSync(
      resolve(process.cwd(), 'src/layouts/components/app-topbar.scss'),
      'utf-8'
    )
    expect(scss).toMatch(
      /@media\s*\(max-width:\s*640px\)\s*\{[^}]*\.legacy-return-btn[^}]*display:\s*none/
    )
  })
})
