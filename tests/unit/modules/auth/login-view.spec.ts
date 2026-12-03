import { defineComponent, h, ref, type PropType } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { StaffPartTimeJob } from '@/api'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import { THEME_PRESETS, UI_SCALE_PRESETS, useSettingStore } from '@/stores/setting'
import LoginView from '@/modules/auth/views/LoginView.vue'
import {
  createMockLoginTokenData,
  createMockNavData,
  createMockUserInfo,
  mockElMessage,
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type ElMessageSpies,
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
    const expanded = ref<boolean>(false)
    return () =>
      h('div', { class: 'el-dropdown-stub' }, [
        h(
          'div',
          {
            class: 'el-dropdown-trigger',
            onClick: () => {
              expanded.value = !expanded.value
            }
          },
          slots.default?.()
        ),
        expanded.value
          ? h(
              'div',
              {
                class: 'el-dropdown-slot',
                onClick: (event: MouseEvent) => {
                  const target =
                    event.target instanceof HTMLElement
                      ? event.target.closest('[data-command]')
                      : null
                  const cmd = target?.getAttribute('data-command')
                  if (cmd) emit('command', cmd)
                }
              },
              slots.dropdown?.()
            )
          : null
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
  const mountedWrappers: VueWrapper[] = []
  let platformSpies: PlatformTestSpies
  let messageSpies: ElMessageSpies

  function mountLoginView(): VueWrapper {
    const wrapper = mount(LoginView, { global: { stubs } })
    mountedWrappers.push(wrapper)
    return wrapper
  }

  function mockDirectLoginApis(authStore: ReturnType<typeof useAuthStore>): void {
    vi.spyOn(authStore, 'login').mockResolvedValue({
      isPartTimeJob: false,
      tokenData: createMockLoginTokenData()
    })
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())
  }

  function mockPartTimeLoginApis(authStore: ReturnType<typeof useAuthStore>) {
    const jobs: StaffPartTimeJob[] = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs })
    const selectSpy = vi
      .spyOn(authStore, 'selectJobLogin')
      .mockResolvedValue(createMockLoginTokenData())
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue(
      createMockUserInfo({ entShortName: '宏发' })
    )
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue(createMockNavData())
    return { jobs, selectSpy }
  }

  async function submitCredentials(
    wrapper: VueWrapper,
    code = 'zhangsan',
    pwd = 'pwd'
  ): Promise<void> {
    await wrapper.find('input[autocomplete="username"]').setValue(code)
    await wrapper.find('input[autocomplete="current-password"]').setValue(pwd)
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    pushMock.mockClear()
    messageSpies = mockElMessage()
    platformSpies = setupPlatformTestSpies()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  })

  afterEach(() => {
    while (mountedWrappers.length > 0) {
      mountedWrappers.pop()?.unmount()
    }
    resetPlatformAdaptersForTest()
    vi.restoreAllMocks()
  })

  it('记住账号：勾选后提交时写入 rememberStatus=accepted 与 loginCode，并经平台适配器同步标题', async () => {
    mockDirectLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await submitCredentials(wrapper)

    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('zhangsan')
    expect(platformSpies.navigation.setPageTitle).toHaveBeenCalledWith('宏发OA协同平台')
  })

  it('取消记住账号：写入 not_accepted 并删除已保存的 loginCode', async () => {
    swStorage.set('loginCode', 'old-user')
    mockDirectLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await wrapper.find('input[type="checkbox"]').setValue(false)
    await submitCredentials(wrapper)

    expect(swStorage.get('rememberStatus')).toBe('not_accepted')
    expect(swStorage.get('loginCode')).toBeNull()
  })

  it('已记住账号时挂载即回填 loginCode', async () => {
    swStorage.set('rememberStatus', 'accepted')
    swStorage.set('loginCode', 'saved-user')

    const wrapper = mountLoginView()
    await flushPromises()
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

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    const dialog = wrapper.findComponent(PartTimeJobDialogStub)
    expect(dialog.props('visible')).toBe(true)
    expect(dialog.props('jobs')).toEqual(jobs)
    expect(fetchUserSpy).not.toHaveBeenCalled()
    expect(pushMock).not.toHaveBeenCalled()
  })

  it('表单必填规则：loginCode 与 loginPwd 声明为 required', () => {
    const wrapper = mountLoginView()
    const rules = wrapper.findComponent(ElFormStub).props('rules')

    expect(rules?.loginCode[0]).toMatchObject({ required: true, message: '账号不能为空' })
    expect(rules?.loginPwd[0]).toMatchObject({ required: true, message: '密码不能为空' })
  })

  it('选岗确认未选择岗位时兜底 partTimeJobId 为 0', async () => {
    const { selectSpy } = mockPartTimeLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 0)
    await flushPromises()

    expect(selectSpy).toHaveBeenCalledWith(expect.objectContaining({ partTimeJobId: 0 }))
  })

  it('选岗确认后调用 selectJobLogin 并携带所选岗位 seqId', async () => {
    const { selectSpy } = mockPartTimeLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 101)
    await flushPromises()

    expect(selectSpy).toHaveBeenCalledWith(
      expect.objectContaining({ loginCode: 'zhangsan', partTimeJobId: 101, clientType: 'web' })
    )
    expect(pushMock).toHaveBeenCalledWith('/index/mfindex')
  })

  it('方案 B 视觉门面：品牌入框、移除免登录按钮与分割线、展示全屏 5 帧画廊及页脚版权', () => {
    const wrapper = mountLoginView()

    // 1. 方案 B 品牌入框（BrandMark size="md" + 公司全称 + OA 协同办公平台）
    const card = wrapper.find('.login-card')
    const brandHeader = card.find('.card-brand-header')
    expect(brandHeader.exists()).toBe(true)
    expect(brandHeader.find('.card-brand-mark .brand-mark--md').exists()).toBe(true)
    expect(brandHeader.find('.brand-default-mark').attributes('src')).toMatch(
      /(hongfa-mark\.svg|^data:image\/svg\+xml)/
    )
    expect(wrapper.find('.brand-letter').exists()).toBe(false)
    expect(brandHeader.find('.card-brand-name').text()).toBe('江西省宏发路桥建筑工程有限公司')
    expect(brandHeader.find('.card-brand-sub').text()).toBe('OA 协同办公平台')
    expect(wrapper.text()).not.toContain('建设')

    // 2. 卡片标题、禁用冗余英文/路径文本、移除免登录预览入口与分割线、保留多岗位提示
    expect(card.find('.card-title').text()).toBe('账号登录')
    const cardText = card.text()
    expect(cardText).not.toContain('HONGFA OA')
    expect(cardText).not.toContain('Welcome back')
    expect(cardText).not.toContain('/next/')
    expect(wrapper.find('.preview-entry-btn').exists()).toBe(false)
    expect(wrapper.find('.login-divider').exists()).toBe(false)
    expect(card.find('.card-parttime-tip').text()).toBe('兼职多岗位人员登录后可选择岗位')

    // 3. 全屏实景舞台与底部版权
    expect(wrapper.find('.showcase-photo').exists()).toBe(true)
    expect(wrapper.find('.brand-slogan').attributes('aria-label')).toBe('取精用宏，踔厉奋发')
    expect(wrapper.findAll('.showcase-dot')).toHaveLength(5)
    expect(wrapper.find('.login-footer').text()).toContain(
      '© 江西省宏发路桥建筑工程有限公司 版权所有 · 推荐使用 Chrome / Edge / 360 极速模式'
    )
  })

  it('右上角外观胶囊展开支持点选全部 7 套主题并联动四档字号比例', async () => {
    const wrapper = mountLoginView()
    const settingStore = useSettingStore()

    const themeBtn = wrapper.find('.login-theme-toggle')
    expect(themeBtn.exists()).toBe(true)
    expect(themeBtn.text()).toContain('象牙清朗')
    expect(wrapper.find('.login-scale-badge').text()).toBe('110%')

    // 点击展开下拉菜单
    await themeBtn.trigger('click')
    expect(wrapper.findAll('.login-theme-item-stub')).toHaveLength(THEME_PRESETS.length)
    expect(wrapper.findAll('.login-scale-btn')).toHaveLength(UI_SCALE_PRESETS.length)

    // 逐一点选全部 7 套主题（先切至其余 6 套，最后切回默认象牙清朗）
    const orderedThemes = [...THEME_PRESETS.slice(1), THEME_PRESETS[0]]
    for (const preset of orderedThemes) {
      await wrapper.find(`.login-theme-item-stub[data-command="${preset.id}"]`).trigger('click')
      expect(settingStore.theme).toBe(preset.id)
      expect(settingStore.isDark).toBe(preset.isDark)
      expect(themeBtn.text()).toContain(preset.label)
    }

    // 逐一点选四档字号比例并验证徽标与激活态联动
    const orderedScales = [
      ...UI_SCALE_PRESETS.filter((preset) => preset.id !== settingStore.uiScale),
      ...UI_SCALE_PRESETS.filter((preset) => preset.id === settingStore.uiScale)
    ]
    for (const preset of orderedScales) {
      const btn = wrapper.find(`.login-scale-btn[data-scale-id="${preset.id}"]`)
      await btn.trigger('click')
      expect(settingStore.uiScale).toBe(preset.id)
      expect(wrapper.find('.login-scale-badge').text()).toBe(preset.ratioLabel)
      expect(btn.classes()).toContain('is-active')
      expect(btn.attributes('aria-checked')).toBe('true')
    }
  })

  it('密码框开启 CapsLock 时显示大写锁定提示，关闭后隐藏', async () => {
    const wrapper = mountLoginView()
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

  it('临时密码空串防御：isTemporary=true 且 lastChgPwdTime="" 提示初始密码而非已过去0天并跳转改密', async () => {
    swStorage.set('isTemporary', true)
    swStorage.set('lastChgPwdTime', '')
    mockDirectLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    expect(messageSpies.warning).toHaveBeenCalledWith(
      '您的密码为初始密码，为保障系统数据安全，请您更改密码后再使用本系统。'
    )
    expect(String(messageSpies.warning.mock.calls[0]?.[0] ?? '')).not.toContain('已过去0天')
    expect(messageSpies.success).not.toHaveBeenCalled()
    expect(pushMock).toHaveBeenCalledWith('/system/change')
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
    mockDirectLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    expect(pushMock).toHaveBeenCalledWith(expectedTarget)
  })

  it('SEC-020 多岗选岗登录分支同样净化 redirect 且导航失败时自动兜底首页', async () => {
    routeQuery.redirect = '//evil.example/phish'
    mockPartTimeLoginApis(useAuthStore())

    const wrapper = mountLoginView()
    await submitCredentials(wrapper)

    wrapper.findComponent(PartTimeJobDialogStub).vm.$emit('confirm', 101)
    await flushPromises()

    expect(pushMock).toHaveBeenCalledWith('/index/mfindex')
  })
})
