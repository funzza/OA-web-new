import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import LoginView from '@/modules/auth/views/LoginView.vue'

const pushMock = vi.fn()
const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock }),
  useRoute: () => ({ query: routeQuery })
}))

const PartTimeJobDialogStub = {
  name: 'PartTimeJobDialog',
  props: ['visible', 'jobs', 'loading'],
  template: '<div class="job-dialog-stub"></div>'
}

const stubs = {
  'el-card': { template: '<div><slot /></div>' },
  'el-form': {
    template: '<form><slot /></form>',
    methods: { validate: () => Promise.resolve(true) }
  },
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
  PartTimeJobDialog: PartTimeJobDialogStub
}

describe('登录页 LoginView 挂载单测 (login-view.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    pushMock.mockClear()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  })

  it('记住账号：勾选后提交时写入 rememberStatus=accepted 与 loginCode', async () => {
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: false } as never)
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue({ entShortName: '宏发' } as never)
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus: [], permissions: [] } as never)

    const wrapper = mount(LoginView, { global: { stubs } })
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await wrapper.find('input[autocomplete="username"]').setValue('zhangsan')
    await wrapper.find('input[autocomplete="current-password"]').setValue('pwd')
    await wrapper.find('.submit-btn').trigger('click')
    await flushPromises()

    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('zhangsan')
  })

  it('取消记住账号：写入 not_accepted 并删除已保存的 loginCode', async () => {
    swStorage.set('loginCode', 'old-user')
    const authStore = useAuthStore()
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: false } as never)
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue({ entShortName: '宏发' } as never)
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus: [], permissions: [] } as never)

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
    // 直接断言组件状态，区分“状态未回填”与“DOM 未刷新”两种原因
    expect((wrapper.vm as unknown as { form: { loginCode: string } }).form.loginCode).toBe(
      'saved-user'
    )
  })

  it('login() 返回 isPartTimeJob 时弹出选岗弹窗，不立即跳转', async () => {
    const authStore = useAuthStore()
    const jobs = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs } as never)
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
    const rules = (
      wrapper.vm as unknown as {
        rules: Record<string, Array<{ required?: boolean; message?: string }>>
      }
    ).rules

    expect(rules.loginCode[0]).toMatchObject({ required: true, message: '账号不能为空' })
    expect(rules.loginPwd[0]).toMatchObject({ required: true, message: '密码不能为空' })
  })

  it('选岗确认未选择岗位时兜底 partTimeJobId 为 0', async () => {
    const authStore = useAuthStore()
    const jobs = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs } as never)
    const selectSpy = vi.spyOn(authStore, 'selectJobLogin').mockResolvedValue({} as never)
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue({ entShortName: '宏发' } as never)
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus: [], permissions: [] } as never)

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
    const jobs = [{ seqId: 101, orgName: '工程部', stationName: '项目经理' }]
    vi.spyOn(authStore, 'login').mockResolvedValue({ isPartTimeJob: true, jobs } as never)
    const selectSpy = vi.spyOn(authStore, 'selectJobLogin').mockResolvedValue({} as never)
    vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue({ entShortName: '宏发' } as never)
    vi.spyOn(authStore, 'fetchNavMenus').mockResolvedValue({ menus: [], permissions: [] } as never)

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
})
