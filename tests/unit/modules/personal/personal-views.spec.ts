/**
 * 个人中心与顶栏账号日常入口组件交互单元测试
 * 覆盖：
 * - ChangePwdView.vue：密码复杂度拦截、提交成功调用 modPasswdApi、logout 与跳转 (LI-066)
 * - CurrUserView.vue：页签联动、信息展示、头像文案切换与上传链路闭环 (LI-067)
 * - PersonalScheduleView.vue：列表加载、重置恢复当天筛选 (LI-068)、新增/修改/删除闭环
 * - ScheduleEditDialog.vue：动态标题、时分秒回填不截断 (LI-068)、起止时间校验与新增/修改分发
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import ChangePwdView from '@/modules/personal/views/ChangePwdView.vue'
import CurrUserView from '@/modules/personal/views/CurrUserView.vue'
import PersonalScheduleView from '@/modules/personal/views/PersonalScheduleView.vue'
import ScheduleEditDialog from '@/modules/personal/components/ScheduleEditDialog.vue'
import * as userApi from '@/api/sys/user'
import * as homeApi from '@/api/home'
import * as fileApi from '@/api/file'
import * as dictApi from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'
import { getTodayYmd } from '@/modules/personal/utils/personalPure'

const routerPushMock = vi.fn()
const routerReplaceMock = vi.fn()
const currentRouteState = {
  path: '/personal/curruser',
  query: {} as Record<string, unknown>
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
    const modPasswdSpy = vi.spyOn(userApi, 'modPasswdApi').mockResolvedValue({})
    const warningSpy = vi.spyOn(ElMessage, 'warning')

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
    const modPasswdSpy = vi.spyOn(userApi, 'modPasswdApi').mockResolvedValue({})
    const successSpy = vi.spyOn(ElMessage, 'success')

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
})

describe('CurrUserView.vue 用户信息页', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.query = {}
  })

  it('回显当前登录用户信息并支持页签切换与文案展示', async () => {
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
  })

  it('无 avatarId 时文案展示“上传用户系统头像”并完整跑通上传链路 (LI-067)', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 102,
      userName: '李四',
      loginCode: 'lisi',
      avatarId: 0
    }

    const uploadAttachmentSpy = vi
      .spyOn(fileApi, 'uploadAttachmentApi')
      .mockResolvedValue([{ fileId: 999, fileName: 'avatar.png' }])
    const uploadAvatarSpy = vi.spyOn(userApi, 'uploadUserAvatarApi').mockResolvedValue({})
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
  })
})

describe('PersonalScheduleView.vue 与 ScheduleEditDialog.vue (LI-068)', () => {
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
    vi.spyOn(homeApi, 'saveScheduleApi').mockResolvedValue({ success: true })
    vi.spyOn(homeApi, 'updateScheduleApi').mockResolvedValue({ success: true })
    vi.spyOn(homeApi, 'removeScheduleApi').mockResolvedValue({ success: true })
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

  it('新增与修改日程弹窗：动态标题切换、时分秒精度完整回填与接口调用分发 (LI-068)', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }

    const updateSpy = vi.spyOn(homeApi, 'updateScheduleApi')
    const saveSpy = vi.spyOn(homeApi, 'saveScheduleApi')

    // 1. 新增模式测试
    const addWrapper = mount(ScheduleEditDialog, {
      props: {
        modelValue: true,
        editData: null
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(addWrapper.text()).toContain('新增日程')
    const addInputs = addWrapper.findAllComponents({ name: 'ElInput' })
    // 填写必填项
    await addInputs[0].setValue('新日程任务')
    await addInputs[1].setValue('整理文档')

    const datePickers = addWrapper.findAllComponents({ name: 'ElDatePicker' })
    await datePickers[0].vm.$emit('update:modelValue', '2026-11-05 10:00:00')
    await datePickers[1].vm.$emit('update:modelValue', '2026-11-05 12:00:00')

    const select = addWrapper.findComponent({ name: 'ElSelect' })
    await select.vm.$emit('update:modelValue', '1')

    // 确认提交新增
    const confirmBtn = addWrapper.findAll('button').find((b) => b.text().includes('确定'))
    await confirmBtn?.trigger('click')
    await flushPromises()

    expect(saveSpy).toHaveBeenCalled()
    expect(updateSpy).not.toHaveBeenCalled()

    // 2. 编辑模式测试（回填保留时分秒，落实 LI-068）
    const editWrapper = mount(ScheduleEditDialog, {
      props: {
        modelValue: true,
        editData: {
          schId: 88,
          schTitle: '已有日程',
          schRecord: '内容A',
          startTime: '2026-11-05 14:15:20',
          endTime: '2026-11-05 16:30:40',
          schType: '2',
          schToUserName: '张三'
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(editWrapper.text()).toContain('修改日程')
    // 确认开始时间回填未被截断为 YYYY-MM-DD
    const editDatePickers = editWrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(editDatePickers[0].props('modelValue')).toBe('2026-11-05 14:15:20')
    expect(editDatePickers[1].props('modelValue')).toBe('2026-11-05 16:30:40')

    const editConfirmBtn = editWrapper.findAll('button').find((b) => b.text().includes('确定'))
    await editConfirmBtn?.trigger('click')
    await flushPromises()

    expect(updateSpy).toHaveBeenCalled()
  })

  it('点击操作列删除时弹出确认框并成功调用 removeScheduleApi', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const removeSpy = vi.spyOn(homeApi, 'removeScheduleApi')

    const wrapper = mount(PersonalScheduleView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const deleteBtn = wrapper.findAll('button').find((b) => b.text().includes('删除'))
    await deleteBtn?.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除该条信息吗？',
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(removeSpy).toHaveBeenCalledWith({ schId: 1 })
  })
})
