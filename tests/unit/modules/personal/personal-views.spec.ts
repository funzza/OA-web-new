/**
 * 个人中心视图交互单元测试
 * 覆盖：
 * - ChangePwdView.vue：密码复杂度拦截、提交成功调用 modPasswdApi、logout 与跳转 (LI-066)
 * - CurrUserView.vue：页签联动、信息展示、头像文案切换与上传链路闭环 (LI-067)
 * - PersonalScheduleView.vue：列表加载、重置恢复当天筛选 (LI-068)、删除闭环
 *
 * 日程新增/修改弹窗（teleport 挂载 document.body）用例见 schedule-edit-dialog.spec.ts
 */

import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { LocationQueryRaw } from 'vue-router'
import ElementPlus from 'element-plus'
import { DEFAULT_AVATAR_SVG } from '@/api'
import { httpClient } from '@/core/http/instance'
import ChangePwdView from '@/modules/personal/views/ChangePwdView.vue'
import CurrUserView from '@/modules/personal/views/CurrUserView.vue'
import PersonalScheduleView from '@/modules/personal/views/PersonalScheduleView.vue'
import * as userApi from '@/api/sys/user'
import * as homeApi from '@/api/home'
import * as fileApi from '@/api/file'
import * as dictApi from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'
import { getTodayYmd } from '@/modules/personal/utils/personalPure'
import {
  asDirtyBackendPayload,
  createOaEmptyResultMock,
  installObjectUrlMock,
  mockElMessage,
  mockElMessageBoxConfirm,
  resetPlatformAdaptersForTest,
  type ObjectUrlMockHandle
} from '../../../helpers'

const routerPushMock = vi.fn()
const routerReplaceMock = vi.fn()
const currentRouteState: { path: string; query: LocationQueryRaw } = {
  path: '/personal/curruser',
  query: {}
}

vi.mock('vue-router', () => ({
  useRoute: () => currentRouteState,
  useRouter: () => ({
    push: routerPushMock,
    replace: routerReplaceMock
  })
}))

describe('ChangePwdView.vue 修改密码页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('输入弱密码提交被拦截，不调用 modPasswdApi (LI-066)', async () => {
    const modPasswdSpy = vi
      .spyOn(userApi, 'modPasswdApi')
      .mockResolvedValue(createOaEmptyResultMock())
    const { warning: warningSpy } = mockElMessage()

    const wrapper = mount(ChangePwdView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 填入弱密码（纯数字，不满足复杂度正则）
    const inputs = wrapper.findAll('input[type="password"]')
    expect(inputs.length).toBe(3)
    await inputs[0].setValue('000000')
    await inputs[1].setValue('12345678')
    await inputs[2].setValue('12345678')

    // 点击提交按钮
    const submitBtn = wrapper.find('button.submit-btn')
    await submitBtn.trigger('click')
    await flushPromises()

    expect(modPasswdSpy).not.toHaveBeenCalled()
    expect(warningSpy).toHaveBeenCalledWith(
      '新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项'
    )
  })

  it('合法复杂密码提交成功：调用 modPasswdApi、logout 并跳转 /auth/login', async () => {
    const authStore = useAuthStore()
    const logoutSpy = vi.spyOn(authStore, 'logout').mockResolvedValue()
    const modPasswdSpy = vi
      .spyOn(userApi, 'modPasswdApi')
      .mockResolvedValue(createOaEmptyResultMock())
    const { success: successSpy } = mockElMessage()

    const wrapper = mount(ChangePwdView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const inputs = wrapper.findAll('input[type="password"]')
    await inputs[0].setValue('OldPass123')
    await inputs[1].setValue('NewPass456')
    await inputs[2].setValue('NewPass456')

    const submitBtn = wrapper.find('button.submit-btn')
    await submitBtn.trigger('click')
    await flushPromises()

    expect(modPasswdSpy).toHaveBeenCalled()
    expect(successSpy).toHaveBeenCalledWith('密码修改成功。')
    expect(logoutSpy).toHaveBeenCalledWith(true)
    expect(routerPushMock).toHaveBeenCalledWith('/auth/login')
  })

  it('三个密码框均开启 show-password 并渲染安全说明卡片（W3-01 P2-3）', async () => {
    const wrapper = mount(ChangePwdView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const pwdInputs = wrapper.findAllComponents({ name: 'ElInput' })
    expect(pwdInputs).toHaveLength(3)
    pwdInputs.forEach((input) => {
      expect(input.props('showPassword')).toBe(true)
    })
    expect(wrapper.find('.security-notice').exists()).toBe(true)
    expect(wrapper.text()).toContain('密码安全要求')
  })
})

describe('CurrUserView.vue 用户信息页', () => {
  let urlEnv: ObjectUrlMockHandle

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    resetPlatformAdaptersForTest()
    urlEnv = installObjectUrlMock('blob:http://localhost/curr-user-avatar-')
    vi.spyOn(httpClient, 'request').mockResolvedValue({
      data: new Blob(['fake-avatar-bytes'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    currentRouteState.query = {}
  })

  afterEach(() => {
    urlEnv.restore()
    resetPlatformAdaptersForTest()
  })

  it('回显当前登录用户信息、经受保护媒体桥加载头像并默认脱敏只读手机号（M3 / SEC-036）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      roles: '项目经理',
      lastTime: '2026-11-05 10:00:00',
      loginTimes: 12,
      entName: '宏发路桥集团',
      orgName: '工程管理部',
      stationName: '高级工程师',
      staffName: '张三峰',
      mobile: '13800000000',
      avatarId: 555
    }

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 默认展示登录信息
    expect(wrapper.text()).toContain('【张三】的系统登录信息')
    expect(wrapper.text()).toContain('宏发路桥集团')
    expect(wrapper.text()).toContain('张三峰')

    // M3：头像走受保护媒体 Blob 桥，URL 零 token=
    expect(httpClient.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: '/dlid/555/1',
        responseType: 'blob'
      })
    )
    const avatarSrc = wrapper.find('.avatar-img').attributes('src') ?? ''
    expect(avatarSrc).toMatch(/^blob:http:\/\/localhost\/curr-user-avatar-/)
    expect(avatarSrc).not.toContain('token=')

    // SEC-036：个人中心登录信息只读手机号默认脱敏，点击显隐可切换明文
    expect(wrapper.text()).toContain('138****0000')
    expect(wrapper.text()).not.toContain('13800000000')
    await wrapper.find('.oa-sensitive-toggle').trigger('click')
    expect(wrapper.text()).toContain('13800000000')

    // 切换到更换头像
    const navButtons = wrapper.findAll('button.nav-item')
    await navButtons[1].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('【张三】的系统头像')
    // 有 avatarId 时显示“更换用户系统头像” (LI-067)
    expect(wrapper.text()).toContain('更换用户系统头像')

    // 切换到系统介绍
    await navButtons[2].trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('协同办公系统是一款以企业内部沟通为基础')
    wrapper.unmount()
  })

  it('无 avatarId 时不发媒体请求、兜底默认头像并完整跑通上传链路 (LI-067 / M3)', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 102,
      userName: '李四',
      loginCode: 'lisi',
      avatarId: 0
    }

    mockElMessage()
    const uploadAttachmentSpy = vi
      .spyOn(fileApi, 'uploadAttachmentApi')
      .mockResolvedValue([{ fileId: 999, fileName: 'avatar.png' }])
    const uploadAvatarSpy = vi
      .spyOn(userApi, 'uploadUserAvatarApi')
      .mockResolvedValue(createOaEmptyResultMock())
    const fetchUserSpy = vi.spyOn(authStore, 'fetchCurrentUser').mockResolvedValue({
      userId: 102,
      userName: '李四',
      loginCode: 'lisi',
      avatarId: 999
    })

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // avatarId 为 0 时不发 /dlid/0/1 请求，回退 DEFAULT_AVATAR_SVG
    expect(httpClient.request).not.toHaveBeenCalled()
    expect(wrapper.find('.avatar-img').attributes('src')).toBe(DEFAULT_AVATAR_SVG)

    // 切换到更换头像页签
    const navButtons = wrapper.findAll('button.nav-item')
    await navButtons[1].trigger('click')
    await flushPromises()

    // avatarId 为 0 时按钮文案显示“上传用户系统头像” (LI-067)
    expect(wrapper.text()).toContain('上传用户系统头像')

    // 模拟文件选择并触发上传
    const fileInput = wrapper.find('input[type="file"]')
    const mockFile = new File(['fake-png-content'], 'test-avatar.png', { type: 'image/png' })
    Object.defineProperty(fileInput.element, 'files', {
      value: [mockFile]
    })
    await fileInput.trigger('change')
    await flushPromises()

    expect(uploadAttachmentSpy).toHaveBeenCalledWith(mockFile)
    expect(uploadAvatarSpy).toHaveBeenCalledWith(999)
    expect(fetchUserSpy).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('累计登录次数空串回落 0（Jackson2Object null -> "" 守卫，铁律④）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 103,
      userName: '王五',
      loginCode: 'wangwu',
      // 后端把 null 的 loginTimes 序列化为空字符串，展示必须回落 0
      loginTimes: asDirtyBackendPayload<number>('')
    }

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('累计登录次数：0')
  })

  it('登录信息网格采用键值对展示且状态徽章为柔和样式（W3-01 P2-2）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 104,
      userName: '赵六',
      loginCode: 'zhaoliu',
      entName: '宏发路桥',
      orgName: '信息部'
    }

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.status-badge .status-dot').exists()).toBe(true)
    expect(wrapper.findAll('.detail-grid .detail-item')).toHaveLength(6)
    expect(wrapper.findAll('.detail-grid .el-tag')).toHaveLength(0)
  })
})

describe('PersonalScheduleView.vue 个人日程列表 (LI-068)', () => {
  const mockScheduleList = [
    {
      schId: 1,
      schTitle: '年度工作规划',
      schRecord: '梳理阶段目标',
      createUserName: '王主管',
      schToUserName: '张三',
      startTime: 1762310400000,
      endTime: 1762317600000,
      schType: '1',
      schTypeName: '会议'
    }
  ]

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    vi.spyOn(homeApi, 'listScheduleApi').mockResolvedValue(mockScheduleList)
    vi.spyOn(homeApi, 'removeScheduleApi').mockResolvedValue(null)
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
      { keyValue: '1', valueName: '会议' },
      { keyValue: '2', valueName: '外勤' }
    ])
  })

  it('列表初始默认加载当天日程，点击重置恢复当天日期并重新拉取 (LI-068)', async () => {
    const listSpy = vi.spyOn(homeApi, 'listScheduleApi')

    const wrapper = mount(PersonalScheduleView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const today = getTodayYmd()
    expect(listSpy).toHaveBeenCalledWith({ someDay: today })
    expect(wrapper.text()).toContain('年度工作规划')
    expect(wrapper.text()).toContain('王主管')

    // 改变日期并查询
    const dateInput = wrapper.findComponent({ name: 'ElDatePicker' })
    await dateInput.vm.$emit('update:modelValue', '2026-10-01')
    const searchBtn = wrapper.findAll('button').find((b) => b.text().includes('查询'))
    await searchBtn?.trigger('click')
    await flushPromises()
    expect(listSpy).toHaveBeenCalledWith({ someDay: '2026-10-01' })

    // 点击重置按钮，恢复为当天日期 (LI-068)
    const resetBtn = wrapper.findAll('button').find((b) => b.text().includes('重置'))
    await resetBtn?.trigger('click')
    await flushPromises()
    expect(listSpy).toHaveBeenLastCalledWith({ someDay: today })
  })

  it('点击操作列删除时弹出确认框并成功调用 removeScheduleApi', async () => {
    const confirmSpy = mockElMessageBoxConfirm('confirm')
    const removeSpy = vi.spyOn(homeApi, 'removeScheduleApi')

    const wrapper = mount(PersonalScheduleView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const deleteBtn = wrapper.findAll('button').find((b) => b.text().includes('删除'))
    await deleteBtn?.trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith(
      '您确认删除该条信息吗？',
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(removeSpy).toHaveBeenCalledWith({ schId: 1 })
  })

  it('添加按钮使用主操作 primary 且空列表渲染 el-empty（W3-01 P2-1）', async () => {
    vi.spyOn(homeApi, 'listScheduleApi').mockResolvedValueOnce([])
    const wrapper = mount(PersonalScheduleView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const addBtn = wrapper.find('.table-toolbar button')
    expect(addBtn.classes()).toContain('el-button--primary')
    expect(wrapper.findComponent({ name: 'ElEmpty' }).exists()).toBe(true)
  })
})
