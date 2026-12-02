import { defineComponent, h, type PropType } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { StaffPartTimeJob } from '@/api'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import {
  CHENGKONG_THEME,
  DARK_THEME,
  DEFAULT_THEME,
  OBSIDIAN_BLUE_THEME,
  OBSIDIAN_COPPER_THEME,
  THEME_PRESETS,
  useSettingStore
} from '@/stores/setting'
import LoginView from '@/modules/auth/views/LoginView.vue'
import {
  createMockLoginTokenData,
  createMockNavData,
  createMockUserInfo,
  mockElMessage,
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers'

interface LoginFormState {
  loginCode: string
  loginPwd: string
}

interface LoginFieldRule {
  required?: boolean
  message?: string
}

const pushMock = vi.fn<(...args: unknown[]) => Promise<void>>(() => Promise.resolve())
const routeQuery: Record<string, string | string[]> = {}

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock }),
  useRoute: () => ({ query: routeQuery })
}))

const PartTimeJobDialogStub = {
  name: 'PartTimeJobDialog',
  props: ['visible', 'jobs', 'loading'],
  template: '<div class="job-dialog-stub"></div>'
}

const ElFormStub = defineComponent({
  name: 'ElFormStub',
  props: {
    model: {
      type: Object as PropType<LoginFormState>,
      default: undefined
    },
    rules: {
      type: Object as PropType<Record<string, LoginFieldRule[]>>,
      default: undefined
    }
  },
  setup(_props, { slots, expose }) {
    expose({
      validate: () => Promise.resolve(true)
    })
    return () => h('form', slots.default?.())
  }
})

const ElDropdownStub = defineComponent({
  name: 'ElDropdown',
  emits: ['command'],
  setup(_props, { slots, emit }) {
    return () =>
      h('div', { class: 'el-dropdown-stub' }, [
        slots.default?.(),
        h(
          'div',
          {
            class: 'el-dropdown-slot',
            onClick: (event: MouseEvent) => {
              const target =
                event.target instanceof HTMLElement ? event.target.closest('[data-command]') : null
              const cmd = target?.getAttribute('data-command')
              if (cmd) emit('command', cmd)
            }
          },
          slots.dropdown?.()
        )
      ])
  }
})

const stubs = {
  'el-card': { template: '<div><slot /></div>' },
  'el-form': ElFormStub,
  'el-form-item': { template: '<div><slot /></div>' },
  'el-input': {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template:
      '<input :value="modelValue" v-bind="$attrs" @input="$emit(\'update:modelValue\', $event.target.value)" />'
  },
  'el-checkbox': {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template:
      '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)" /><slot /></label>'
  },
  'el-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
  'el-dropdown': ElDropdownStub,
  'el-dropdown-menu': { template: '<div class="login-theme-menu-stub"><slot /></div>' },
  'el-dropdown-item': {
    props: ['command'],
    template:
      '<button type="button" class="login-theme-item-stub" :data-command="command"><slot /></button>'
  },
  PartTimeJobDialog: PartTimeJobDialogStub
}

describe('登录页 LoginView 挂载单测 (login-view.spec.ts)', () => {
  let platformSpies: PlatformTestSpies

  beforeEach(() => {
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    pushMock.mockClear()
    mockElMessage()
    platformSpies = setupPlatformTestSpies()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('记住账号：勾选后提交时写入 rememberStatus=accepted 与 loginCode，并经平台适配器同步标题', async () => {
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockResolvedValue({
      isPartTimeJob: false,
      tokenData: createMockLoginTokenData()
    })
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('zhangsan')
    expect(platformSpies.navigation.setPageTitle).toHaveBeenCalledWith('宏发OA协同平台')
  })

  it('取消记住账号：写入 not_accepted 并删除已保存的 loginCode', async () => {
    swStorage.set('loginCode', 'old-user')
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockResolvedValue({
      isPartTimeJob: false,
      tokenData: createMockLoginTokenData()
    })
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[type="checkbox"]').setValue(false)
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    expect(swStorage.get('rememberStatus')).toBe('not_accepted')
    expect(swStorage.get('loginCode')).toBeNull()
  })

  it('已记住账号时挂载即回填 loginCode', async () => {
    swStorage.set('rememberStatus', 'accepted')
    swStorage.set('loginCode', 'saved-user')

    const wrapper = mount(LoginView, { global: { stubs } })
    await flushPromises()
    // 同时断言表单 model 状态与输入框绑定值，区分“状态未回填”与“DOM 未刷新”
    expect(wrapper.findComponent(ElFormStub).props('model')?.loginCode).toBe('saved-user')
    expect(wrapper.find<HTMLInputElement>('input[autocomplete="username"]').element.value).toBe(
      'saved-user'
    )
  })

  it('login() 返回 isPartTimeJob 时弹出选岗弹窗，不立即跳转', async () => {
    const authStore = useAuthStore()
    const jobs: StaffPartTimeJob[] = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs })
    const fetchUserSpy = vi.spyOn(authStore, 'fetchCurrentUser')

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(PartTimeJobDialogStub)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('jobs')).toEqual(jobs)
    expect(fetchUserSpy).not.toHaveBeenCalled()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('表单必填规则：loginCode 与 loginPwd 声明为 required', () => {
    const wrapper = mount(LoginView, { global: { stubs } })
    const rules = wrapper.findComponent(ElFormStub).props('rules')

    expect(rules?.loginCode[0]).toMatchObject({ required: true, message: '账号不能为空' })
    expect(rules?.loginPwd[0]).toMatchObject({ required: true, message: '密码不能为空' })
  })

  it('选岗确认未选择岗位时兜底 partTimeJobId 为 0', async () => {
    const authStore = useAuthStore()
    const jobs: StaffPartTimeJob[] = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs })
    const selectSpy = vi
      .spyOn(authStore, 'selectJobLogin')
      .mockResolvedValue(createMockLoginTokenData())
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 0)
    await flushPromises()

    expect(selectSpy).toHaveBeenCalledWith(expect.objectContaining({ partTimeJobId: 0 }))
  })

  it('选岗确认后调用 selectJobLogin 并携带所选岗位 seqId', async () => {
    const authStore = useAuthStore()
    const jobs: StaffPartTimeJob[] = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs })
    const selectSpy = vi
      .spyOn(authStore, 'selectJobLogin')
      .mockResolvedValue(createMockLoginTokenData())
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 101)
    await flushPromises()

    expect(selectSpy).toHaveBeenCalledWith(
      expect.objectContaining({ loginCode: 'zhangsan', partTimeJobId: 101, clientType: 'web' })
    )
    expect(pushMock).toHaveBeenCalledWith('/index/mfindex')
  })

  it('视觉门面重设计：展示每日一景实景组件、红白 BrandMark、全角标语并移除 /next/ 胶囊，支持主题切换', async () => {
    const wrapper = mount(LoginView, {
      global: {
        stubs
      }
    })

    expect(wrapper.find('.showcase-photo').exists()).toBe(true)
    expect(wrapper.find('.brand-mark-plate .brand-mark--lg').exists()).toBe(true)
    expect(wrapper.find('.brand-default-plate .brand-default-mark').exists()).toBe(true)
    expect(wrapper.find('.brand-letter').exists()).toBe(false)
    expect(wrapper.text()).toContain('宏发路桥')
    expect(wrapper.text()).toContain('协同办公平台')
    expect(wrapper.find('.login-footer').text()).toContain(
      '© 江西省宏发路桥建筑工程有限公司 版权所有'
    )
    expect(wrapper.text()).not.toContain('宏发路桥建设有限公司')
    expect(wrapper.text()).not.toContain('/next/')
    expect(wrapper.find('.brand-slogan').attributes('aria-label')).toBe('取精用宏，踔厉奋发')
    expect(wrapper.text()).not.toContain('笃行实干')

    // 右上角主题胶囊支持展开点选全部 7 套主题并即时回显当前主题名
    const settingStore = useSettingStore()
    const themeBtn = wrapper.find('.login-theme-toggle')
    expect(themeBtn.exists()).toBe(true)
    expect(themeBtn.text()).toContain('象牙清朗')

    const themeItems = wrapper.findAll('.login-theme-item-stub')
    expect(themeItems).toHaveLength(THEME_PRESETS.length)

    await wrapper
      .find(`.login-theme-item-stub[data-command="${OBSIDIAN_BLUE_THEME}"]`)
      .trigger('click')
    expect(settingStore.theme).toBe(OBSIDIAN_BLUE_THEME)
    expect(settingStore.isDark).toBe(true)
    expect(themeBtn.text()).toContain('曜墨深色')

    await wrapper
      .find(`.login-theme-item-stub[data-command="${OBSIDIAN_COPPER_THEME}"]`)
      .trigger('click')
    expect(settingStore.theme).toBe(OBSIDIAN_COPPER_THEME)
    expect(themeBtn.text()).toContain('曜墨鎏金')

    await wrapper.find(`.login-theme-item-stub[data-command="${CHENGKONG_THEME}"]`).trigger('click')
    expect(settingStore.theme).toBe(CHENGKONG_THEME)
    expect(settingStore.isDark).toBe(false)
    expect(themeBtn.text()).toContain('澄空浅色')

    await wrapper.find(`.login-theme-item-stub[data-command="${DARK_THEME}"]`).trigger('click')
    expect(settingStore.theme).toBe(DARK_THEME)
    expect(themeBtn.text()).toContain('星夜深色')

    await wrapper.find(`.login-theme-item-stub[data-command="${DEFAULT_THEME}"]`).trigger('click')
    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(themeBtn.text()).toContain('象牙清朗')
  })

  it('免登录文件预览入口（LI-043）点击跳转到预览路由', async () => {
    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('.preview-entry-btn').trigger('click')
    expect(pushMock).toHaveBeenCalledWith('/notLoginOnlineFilePreview/Index')
  })

  it('密码框开启 CapsLock 时显示大写锁定提示，关闭后隐藏', async () => {
    const wrapper = mount(LoginView, { global: { stubs } })
    const pwdInput = wrapper.find('input[autocomplete="current-password"]')
    const onEvent = new KeyboardEvent('keydown', { key: 'A' })
    Object.defineProperty(onEvent, 'getModifierState', { value: (k: string) => k === 'CapsLock' })
    pwdInput.element.dispatchEvent(onEvent)
    await flushPromises()
    expect(wrapper.find('.caps-tip').exists()).toBe(true)
    expect(wrapper.find('.caps-tip').text()).toContain('大写锁定已开启')

    const offEvent = new KeyboardEvent('keyup', { key: 'a' })
    Object.defineProperty(offEvent, 'getModifierState', { value: () => false })
    pwdInput.element.dispatchEvent(offEvent)
    await flushPromises()
    expect(wrapper.find('.caps-tip').exists()).toBe(false)
  })

  it.each([
    ['协议相对开放重定向 //evil.example/phish', '//evil.example/phish', '/index/mfindex'],
    ['反斜杠开放重定向 /\\evil.example', '/\\evil.example', '/index/mfindex'],
    ['大小写认证回路 /AUTH/login', '/AUTH/login', '/index/mfindex'],
    ['精确认证路径 /auth', '/auth', '/index/mfindex'],
    ['重复 query 数组参数（首个合法）', ['/dashboard?tab=1', '/other'], '/dashboard?tab=1'],
    ['重复 query 数组参数（首个恶意）', ['//evil.example', '/dashboard'], '/index/mfindex']
  ])('SEC-020 直接登录重定向防护：%s', async (_label, rawRedirect, expectedTarget) => {
    routeQuery.redirect = rawRedirect
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockResolvedValue({
      isPartTimeJob: false,
      tokenData: createMockLoginTokenData()
    })
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    expect(pushMock).toHaveBeenCalledWith(expectedTarget)
  })

  it('SEC-020 多岗选岗登录分支同样净化 redirect 且导航失败时自动兜底首页', async () => {
    routeQuery.redirect = '//evil.example/phish'
    const authStore = useAuthStore()
    const jobs: StaffPartTimeJob[] = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs })
    vi.spyOn(authStore, 'selectJobLogin').mockResolvedValue(createMockLoginTokenData())
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 101)
    await flushPromises()

    expect(pushMock).toHaveBeenCalledWith('/index/mfindex')
  })
})
