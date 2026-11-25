import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createOaEmptyResultMock, mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import SystemUserView from '@/modules/system/user/views/SystemUserView.vue'
import UserEditDialog from '@/modules/system/user/components/UserEditDialog.vue'
import * as userApi from '@/api/sys/user'
import * as staffApi from '@/api/staff'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

/**
 * 按标题取弹窗根元素
 * T-0063 移除 UserEditDialog 的内联挂载属性后，OaDialog 默认经 el-dialog Teleport
 * 挂到 body，无法用 wrapper.find 查询，统一按标题取弹窗根元素
 */
function getDialogEl(title: string): HTMLElement {
  const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
    node.textContent?.includes(title)
  )
  const dialog = heading?.closest('.el-dialog, .el-overlay') as HTMLElement | null
  if (!dialog) throw new Error(`未找到标题包含「${title}」的弹窗`)
  return dialog
}

/** 清理弹窗 Teleport 残留，避免跨用例串扰 */
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

describe('系统用户管理模块 (system-user-view.spec.ts)', () => {
  const mockUserList = [
    {
      userId: 1,
      staffId: 10,
      userName: '管理员甲',
      loginCode: 'admin1',
      userType: 1,
      orgName: '综合部',
      lockState: 0,
      state: 1
    },
    {
      userId: 2,
      staffId: 20,
      userName: '普通用户乙',
      loginCode: 'user2',
      userType: 3,
      orgName: '财务部',
      lockState: 1,
      state: 0
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(userApi, 'pageUserApi').mockResolvedValue({
      list: mockUserList,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(userApi, 'addUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'updateUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'deleteUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'enableUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'disableUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'lockUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'unlockUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'resetPwdApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'resetPwdBatchApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'enableUserBatchApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'disableUserBatchApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'lockUserBatchApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(userApi, 'unlockUserBatchApi').mockResolvedValue(createOaEmptyResultMock())

    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [
        {
          staffId: 30,
          staffName: '王五',
          stationName: '出纳',
          mobile: '13800000000',
          orgName: '财务部'
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })

    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('列表初始加载并正确回显状态文本与标签', async () => {
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(userApi.pageUserApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        deleteMark: 0
      })
    )

    const text = wrapper.text()
    expect(text).toContain('管理员甲')
    expect(text).toContain('普通用户乙')
    expect(text).toContain('系统管理员')
    expect(text).toContain('普通用户')
    expect(text).toContain('未锁定')
    expect(text).toContain('已锁定')
    expect(text).toContain('已启用')
    expect(text).toContain('已停用')
  })

  it('查询与重置触发分页参数联动并重载数据', async () => {
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const inputs = wrapper.findAll('input')
    // 用户名输入
    await inputs[0].setValue('测试用户')
    // 机构名输入
    await inputs[1].setValue('综合部')

    // 点击查询
    const searchBtn = wrapper.find('.search-actions button.el-button--primary')
    await searchBtn.trigger('click')
    await flushPromises()

    expect(userApi.pageUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        loginName: '测试用户',
        keyword: '综合部',
        pageNo: 1
      })
    )

    // 点击重置
    const resetBtn = wrapper.find('.search-actions button.reset-btn')
    await resetBtn.trigger('click')
    await flushPromises()

    expect(userApi.pageUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        loginName: '',
        keyword: '',
        state: null,
        pageNo: 1
      })
    )
  })

  it('行内操作：编辑、停用/启用、解锁/锁定、删除、重置密码与配置权限跳转', async () => {
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 1. 配置权限跳转
    const authBtn = wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('配置权限'))
    expect(authBtn).toBeTruthy()
    await authBtn!.trigger('click')
    expect(pushMock).toHaveBeenCalledWith({
      path: '/system/authmanage'
    })

    // 2. 停用第 1 行（当前 state=1）
    const disableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('停用'))
    expect(disableBtn).toBeTruthy()
    await disableBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【管理员甲】用户吗？',
      '提示',
      expect.anything()
    )
    expect(userApi.disableUserApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    // 3. 启用第 2 行（当前 state=0）
    const enableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('启用'))
    expect(enableBtn).toBeTruthy()
    await enableBtn!.trigger('click')
    expect(userApi.enableUserApi).toHaveBeenCalledWith(2)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    // 4. 锁定第 1 行（当前 lockState=0）
    const lockBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('锁定'))
    expect(lockBtn).toBeTruthy()
    await lockBtn!.trigger('click')
    expect(userApi.lockUserApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已锁定！')

    // 5. 解锁第 2 行（当前 lockState=1）
    const unlockBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('解锁'))
    expect(unlockBtn).toBeTruthy()
    await unlockBtn!.trigger('click')
    expect(userApi.unlockUserApi).toHaveBeenCalledWith(2)
    expect(ElMessage.success).toHaveBeenCalledWith('已解锁！')

    // 6. 重置密码
    const resetPwdBtn = wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('重置密码'))
    expect(resetPwdBtn).toBeTruthy()
    await resetPwdBtn!.trigger('click')
    expect(userApi.resetPwdApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('密码重置成功！')

    // 7. 删除
    const deleteBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('删除'))
    expect(deleteBtn).toBeTruthy()
    await deleteBtn!.trigger('click')
    expect(userApi.deleteUserApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
  })

  it('批量操作：选中行校验、批量接口调用与防误操作拦截', async () => {
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    // 模拟全选选中两行：1(启用/未锁定), 2(停用/已锁定)
    oaTable.vm.$emit('selection-change', mockUserList)
    await flushPromises()

    // 批量启用校验拦截（第 1 行为 state=1 已启用）
    const batchEnableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量启用'))
    await batchEnableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(userApi.enableUserBatchApi).not.toHaveBeenCalled()

    // 批量停用校验拦截（第 2 行为 state=0 已停用）
    const batchDisableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量停用'))
    await batchDisableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能停用已经停用的信息！')
    expect(userApi.disableUserBatchApi).not.toHaveBeenCalled()

    // 批量重置密码（无状态拦截限制）
    const batchResetPwdBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量重置密码'))
    await batchResetPwdBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认重置选中的用户的密码吗？',
      '提示',
      expect.anything()
    )
    expect(userApi.resetPwdBatchApi).toHaveBeenCalledWith([1, 2])
    expect(ElMessage.success).toHaveBeenCalledWith('重置密码成功！')

    // 重新选中行以测试批量删除
    oaTable.vm.$emit('selection-change', mockUserList)
    await flushPromises()

    // 批量删除
    const batchDeleteBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))
    await batchDeleteBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除用户吗？',
      '提示',
      expect.anything()
    )
    expect(userApi.deleteUserApi).toHaveBeenCalledWith('1,2')
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
  })

  it('UserEditDialog 双页签员工选择与保存校验闭环', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(UserEditDialog, {
      props: {
        modelValue: true,
        editingUser: null
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 1. 直接触发确定，触发必填校验
    const oaDialog = wrapper.findComponent({ name: 'OaDialog' })
    oaDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('员工必选')

    const dialog = getDialogEl('用户编辑')

    // 2. 点击“选择员工”按钮，切换到员工选择页签并加载员工数据
    const selectStaffBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
      (node) => node.textContent?.trim() === '选择员工'
    )
    expect(selectStaffBtn).toBeTruthy()
    await new DOMWrapper(selectStaffBtn as HTMLButtonElement).trigger('click')
    await flushPromises()

    expect(staffApi.pageStaffApi).toHaveBeenCalled()
    expect(dialog.textContent).toContain('王五')

    // 3. 点击员工行回填（经 OaTable 组件树派发 row-click）
    const staffTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    staffTable.vm.$emit('row-click', {
      staffId: 30,
      staffName: '王五'
    })
    await flushPromises()

    // 回填后验证切换回信息编辑，且有员工姓名
    const userNameInput = dialog.querySelector<HTMLInputElement>('.staff-input input')
    expect((userNameInput as HTMLInputElement).value).toBe('王五')

    // 4. 输入账号并保存（新增）
    const loginCodeInput = dialog.querySelectorAll<HTMLInputElement>('.user-form input')[1]
    await new DOMWrapper(loginCodeInput).setValue('wangwu_oa')

    oaDialog.vm.$emit('confirm')
    await flushPromises()

    expect(userApi.addUserApi).toHaveBeenCalledWith(
      expect.objectContaining({
        staffId: 30,
        userName: '王五',
        loginCode: 'wangwu_oa',
        userType: 3
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()

    wrapper.unmount()
    container.remove()
  })

  it('UserEditDialog 直接点击顶部“企业员工”页签头切换时自动触发员工数据加载', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(UserEditDialog, {
      props: {
        modelValue: true,
        editingUser: null
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 初始状态下处于 info 页签，尚未拉取员工数据
    expect(staffApi.pageStaffApi).not.toHaveBeenCalled()

    // 模拟直接切换 el-tabs 到 staff 页签
    const tabs = wrapper.findComponent({ name: 'ElTabs' })
    tabs.vm.$emit('update:modelValue', 'staff')
    await flushPromises()

    // 验证触发 pageStaffApi 请求，移动电话列默认脱敏，点击显隐不触发行选中
    expect(staffApi.pageStaffApi).toHaveBeenCalled()
    const dialog = getDialogEl('用户编辑')
    expect(dialog.textContent).toContain('王五')
    expect(dialog.textContent).toContain('138****0000')
    expect(dialog.textContent).not.toContain('13800000000')
    const toggleBtn = dialog.querySelector<HTMLButtonElement>('.oa-sensitive-toggle')
    expect(toggleBtn).toBeTruthy()
    await new DOMWrapper(toggleBtn as HTMLButtonElement).trigger('click')
    await flushPromises()
    expect(dialog.textContent).toContain('13800000000')

    wrapper.unmount()
    container.remove()
  })

  it('UserEditDialog 编辑态回填并做 Jackson 空串防御：userType/state 空串回退默认值', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(UserEditDialog, {
      props: {
        modelValue: true,
        // 后端 Jackson2Object 全局 null -> ""：userType/state 为空串
        editingUser: {
          userId: 5,
          staffId: 30,
          userName: '王五',
          loginCode: 'wangwu_oa',
          userType: '',
          state: ''
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 空串不得裸 Number('') 变 0，必须回退默认值 3 / 1
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(userApi.updateUserApi).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 5,
        staffId: 30,
        userName: '王五',
        loginCode: 'wangwu_oa',
        userType: 3,
        state: 1
      })
    )
    wrapper.unmount()
    container.remove()
  })

  it('UserEditDialog 关闭后重开新增态全量重置，不残留上一条记录', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(UserEditDialog, {
      props: {
        modelValue: true,
        editingUser: {
          userId: 5,
          staffId: 30,
          userName: '王五',
          loginCode: 'wangwu_oa',
          userType: 1,
          state: 0
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 关闭再以新增态打开（模拟弹窗重开）
    await wrapper.setProps({ modelValue: false, editingUser: null })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const dialog = getDialogEl('用户编辑')
    // 员工姓名与登录账号输入框必须清空，不得残留上一条记录
    const formInputs = dialog.querySelectorAll<HTMLInputElement>('.user-form input')
    expect((formInputs[0] as HTMLInputElement).value).toBe('')
    expect((formInputs[1] as HTMLInputElement).value).toBe('')

    // 账号类型回到默认「普通用户」，不得残留上一条的「系统管理员」
    const typeSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    expect(typeSelect.props('modelValue')).toBe(3)

    // 空表单提交被必填校验拦截，证明 staffId/userId 无残留
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('员工必选')
    expect(userApi.addUserApi).not.toHaveBeenCalled()
    expect(userApi.updateUserApi).not.toHaveBeenCalled()
    wrapper.unmount()
    container.remove()
  })

  it('P1-2b：state/lockState 为 Jackson 空串时落入 - 分支且不显启停/锁定按钮', async () => {
    vi.mocked(userApi.pageUserApi).mockResolvedValue({
      list: [
        {
          userId: 3,
          staffId: 30,
          userName: '空值用户',
          loginCode: 'empty',
          userType: 3,
          orgName: '综合部',
          lockState: '',
          state: ''
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('空值用户')
    // 锁定状态列与启用状态列均落入 v-else 的 '-' 分支（不得 Number("")===0 误显未锁定/已停用）
    expect(wrapper.text()).toContain('-')
    // state/lockState 空串：不显示停用/启用/锁定/解锁任一按钮
    const rowButtons = wrapper.findAll('.row-actions button').map((b) => b.text())
    expect(rowButtons).not.toContain('停用')
    expect(rowButtons).not.toContain('启用')
    expect(rowButtons).not.toContain('锁定')
    expect(rowButtons).not.toContain('解锁')
    wrapper.unmount()
  })
})
