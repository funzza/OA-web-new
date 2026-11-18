import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as roleAuthApi from '@/api/system/roleAuth'
import type { FlowTreeNode } from '@/api/system/roleAuth'
import SystemRoleView from '@/modules/system/role-auth/views/SystemRoleView.vue'
import RoleMenuAuthView from '@/modules/system/role-auth/views/RoleMenuAuthView.vue'
import RoleUserConfigView from '@/modules/system/role-auth/views/RoleUserConfigView.vue'
import UserMenuAuthView from '@/modules/system/role-auth/views/UserMenuAuthView.vue'
import RoleFlowAuthView from '@/modules/system/role-auth/views/RoleFlowAuthView.vue'
import UserFlowAuthView from '@/modules/system/role-auth/views/UserFlowAuthView.vue'
import UserSearchAuthView from '@/modules/system/role-auth/views/UserSearchAuthView.vue'
import RoleEditDialog from '@/modules/system/role-auth/components/RoleEditDialog.vue'
import RoleAssignDialog from '@/modules/system/role-auth/components/RoleAssignDialog.vue'
import RoleWfOrgDialog from '@/modules/system/role-auth/components/RoleWfOrgDialog.vue'
import MenuAuthTreePanel from '@/modules/system/role-auth/components/MenuAuthTreePanel.vue'
import FlowAuthTreePanel from '@/modules/system/role-auth/components/FlowAuthTreePanel.vue'

const mockRoles = [
  { roleId: 1, roleName: '系统管理员', roleDesc: '全部权限', sort: 1, state: 1 },
  { roleId: 2, roleName: '普通角色', roleDesc: '部分权限', sort: 2, state: 0 }
]

const mockMenuTree = [
  {
    menuId: 1,
    menuName: '系统管理',
    checked: true,
    subMenus: [
      { menuId: 11, menuName: '角色管理', checked: true, subMenus: [] },
      { menuId: 12, menuName: '菜单配置', checked: false, subMenus: [] }
    ]
  },
  { menuId: 2, menuName: '流程中心', checked: false, subMenus: [] }
]

const mockFlowTree = [
  {
    id: 100,
    name: '行政分类',
    checked: false,
    childrens: [
      { id: 1001, name: '出差申请', checked: true, childrens: null },
      { id: 1002, name: '休假申请', checked: false, childrens: null }
    ]
  },
  { id: 200, name: '财务分类', checked: false, childrens: [] }
]

/**
 * P0 越权修复专用流程树 fixture：
 * 分类 100 被后端标为 checked（历史分类记录 / 查表撞号场景），其下子流程一勾一未勾；
 * 且分类 100 与财务分类下的流程 100 构成 wfCateId === wfId 同号撞号
 */
const mockFlowTreeCollision: FlowTreeNode[] = [
  {
    id: 100,
    name: '行政分类',
    checked: true,
    childrens: [
      { id: 1001, name: '出差申请', checked: true, childrens: null },
      { id: 1002, name: '休假申请', checked: false, childrens: null }
    ]
  },
  {
    id: 200,
    name: '财务分类',
    checked: false,
    childrens: [{ id: 100, name: '报销流程', checked: false, childrens: null }]
  }
]

const mockUserRoles = [
  {
    userId: 1,
    loginCode: 'admin',
    userName: '管理员甲',
    orgName: '综合部',
    stationName: '部长',
    roles: [{ roleId: 5, roleName: '系统管理员' }]
  },
  {
    userId: 2,
    loginCode: 'user2',
    userName: '普通用户乙',
    orgName: '财务部',
    stationName: '出纳',
    roles: []
  }
]

const mockAuthUsers = [
  {
    userId: 1,
    userName: '管理员甲',
    loginCode: 'admin',
    userType: 1,
    orgName: '综合部',
    hasAuth: 1,
    lockState: 0,
    state: 1
  },
  {
    userId: 2,
    userName: '普通用户乙',
    loginCode: 'user2',
    userType: 3,
    orgName: '财务部',
    hasAuth: 0,
    lockState: 1,
    state: 1
  }
]

const mockOrgs = Array.from({ length: 25 }, (_, index) => ({
  orgId: index + 1,
  fullName: `机构${index + 1}`,
  isCheck: index === 0 ? 1 : 0
}))

/** 创建弹窗容器（对齐既有测试的 attachTo 模式） */
function createContainer() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

/** 弹窗统一 appendToBody 挂载到 body，读取 body 文本用于断言 */
function bodyText(): string {
  return document.body.textContent || ''
}

describe('T-0015 视图单测：系统角色管理（SystemRoleView）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: mockRoles,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'addRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'updateRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'deleteRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'enableRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'disableRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'deleteRoleBatchApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'enableRoleBatchApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'disableRoleBatchApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载按旧契约传参并回显状态', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(roleAuthApi.pageRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, entId: '', roleName: '', state: '' })
    )
    const text = wrapper.text()
    expect(text).toContain('系统管理员')
    expect(text).toContain('普通角色')
    expect(text).toContain('已启用')
    expect(text).toContain('已停用')
    wrapper.unmount()
  })

  it('查询与重置联动分页参数', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const input = wrapper.find('input[placeholder="角色名称"]')
    await input.setValue('管理员')
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ roleName: '管理员', pageNo: 1 })
    )

    await wrapper.find('.search-actions button.reset-btn').trigger('click')
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ roleName: '', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('单行停用/启用/删除走对应接口与确认文案', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const disableBtn = wrapper.findAll('.row-actions button').find((b) => b.text() === '停用')
    await disableBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【系统管理员】角色吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.disableRoleApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    const enableBtn = wrapper.findAll('.row-actions button').find((b) => b.text() === '启用')
    await enableBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定启用【普通角色】角色吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.enableRoleApi).toHaveBeenCalledWith(2)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    const deleteBtn = wrapper.findAll('.row-actions button').find((b) => b.text() === '删除')
    await deleteBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除角色【系统管理员】吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.deleteRoleApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    // 删除后重置查询条件并回第 1 页
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ roleName: '', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('批量操作传 JSON 数组入参并做状态前置校验', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    // 选中已停用角色（state=0），批量启用合法
    oaTable.vm.$emit('selection-change', [mockRoles[1]])
    await flushPromises()

    const batchEnableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量启用'))
    await batchEnableBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认启用选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.enableRoleBatchApi).toHaveBeenCalledWith([2])
    expect(ElMessage.success).toHaveBeenCalledWith('启用成功！')

    // 选中已启用角色（state=1），批量启用被拦截
    oaTable.vm.$emit('selection-change', [mockRoles[0]])
    await flushPromises()
    await batchEnableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(roleAuthApi.enableRoleBatchApi).toHaveBeenCalledTimes(1)

    // 批量删除无状态限制
    oaTable.vm.$emit('selection-change', mockRoles)
    await flushPromises()
    const batchDeleteBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))
    await batchDeleteBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.deleteRoleBatchApi).toHaveBeenCalledWith([1, 2])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    // 批量停用：含已停用行被拦截
    vi.clearAllMocks()
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    oaTable.vm.$emit('selection-change', mockRoles)
    await flushPromises()
    const batchDisableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量停用'))
    await batchDisableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能停用已经停用的信息！')
    expect(roleAuthApi.disableRoleBatchApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('T-0015 视图单测：角色编辑弹窗（RoleEditDialog）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'addRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'updateRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('新增：必填校验拦截后提交正确请求体', async () => {
    const container = createContainer()
    const wrapper = mount(RoleEditDialog, {
      props: { modelValue: false, role: null },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 直接确定触发必填校验
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('角色名称不能为空')

    // 填写角色名称后提交（新增默认 sort=10、state=true）
    // 弹窗 appendToBody 后表单挂载到 body，改用 body 查询并触发原生 input
    const nameInput = document.body.querySelector('.role-form input') as HTMLInputElement | null
    expect(nameInput).not.toBeNull()
    nameInput!.value = '新角色'
    nameInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.addRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({ roleName: '新角色', roleDesc: '', sort: 10, state: 1 })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()

    wrapper.unmount()
    container.remove()
  })

  it('编辑：回填行数据并走 update 接口', async () => {
    const container = createContainer()
    const wrapper = mount(RoleEditDialog, {
      props: { modelValue: false, role: mockRoles[0] },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.updateRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({
        roleId: 1,
        roleName: '系统管理员',
        roleDesc: '全部权限',
        sort: 1,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    wrapper.unmount()
    container.remove()
  })
})

describe('T-0015 视图单测：角色菜单（RoleMenuAuthView + MenuAuthTreePanel，LI-073）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: mockRoles,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'listRoleMenuApi').mockResolvedValue(mockMenuTree as never)
    vi.spyOn(roleAuthApi, 'saveRoleMenuApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'clearRelaMenuApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('选中角色联动加载菜单树并展示当前角色', async () => {
    const wrapper = mount(RoleMenuAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 未选角色时空状态标题（role 模式）
    expect(wrapper.text()).toContain('系统菜单【未选择角色】')

    await wrapper.findComponent({ name: 'RoleSelectGrid' }).vm.$emit('select', {
      roleId: 7,
      roleName: '测试角色',
      state: 1
    })
    await flushPromises()
    expect(roleAuthApi.listRoleMenuApi).toHaveBeenCalledWith(7)
    expect(wrapper.text()).toContain('当前角色：【测试角色】')
    wrapper.unmount()
  })

  it('保存 menuIds 含全选与半选（祖先）节点（LI-073）', async () => {
    const wrapper = mount(MenuAuthTreePanel, {
      props: { mode: 'role', subjectId: 7, subjectName: '测试角色' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(roleAuthApi.listRoleMenuApi).toHaveBeenCalledWith(7)
    expect(wrapper.text()).toContain('系统菜单')

    const tree = wrapper.findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([{ menuId: 11 }, { menuId: 2 }] as never)
    vi.spyOn(tree.vm, 'getHalfCheckedNodes').mockReturnValue([{ menuId: 1 }] as never)

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.saveRoleMenuApi).toHaveBeenCalledWith({ roleId: 7, menuIds: '11,2,1' })
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('P0 越权修复：挂载后直接保存，未勾子菜单绝不被误勾且绝不随保存提交', async () => {
    const wrapper = mount(MenuAuthTreePanel, {
      props: { mode: 'role', subjectId: 7, subjectName: '测试角色' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(roleAuthApi.listRoleMenuApi).toHaveBeenCalledWith(7)

    // 不 mock 任何树方法：default-checked-keys 仅收叶子 11，父 1 呈半选态
    // （旧实现会把父键 1 塞进 default-checked-keys，el-tree 级联误勾子 12）
    const tree = wrapper.findComponent({ name: 'ElTree' })
    expect(tree.vm.getCheckedKeys()).toEqual([11])

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    // 载荷只含已勾选叶子 11 与半选祖先 1，绝不含未勾子菜单 12
    expect(roleAuthApi.saveRoleMenuApi).toHaveBeenCalledWith({ roleId: 7, menuIds: '11,1' })
    const payload = vi.mocked(roleAuthApi.saveRoleMenuApi).mock.calls[0][0]
    expect(payload.menuIds.split(',')).not.toContain('12')
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('未勾选任何菜单时确认后走清空接口', async () => {
    const wrapper = mount(MenuAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([] as never)
    vi.spyOn(tree.vm, 'getHalfCheckedNodes').mockReturnValue([] as never)

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您没有为该账号分配菜单，将导致该用户无法正常使用系统，确认继续提交吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.clearRelaMenuApi).toHaveBeenCalledWith(7)
    expect(ElMessage.success).toHaveBeenCalledWith('操作成功！')
    wrapper.unmount()
  })

  it('user 模式未选用户时空状态标题统一为「系统菜单【未选择用户】」', async () => {
    const wrapper = mount(MenuAuthTreePanel, {
      props: { mode: 'user', subjectId: '' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('系统菜单【未选择用户】')
    const saveBtn = wrapper.findAll('.panel-toolbar button').find((b) => b.text() === '保存')
    expect(saveBtn!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('T-0015 视图单测：角色用户（RoleUserConfigView，LI-074）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'listAllUserRoleApi').mockResolvedValue({
      list: mockUserRoles,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'listOrgApi').mockResolvedValue([
      { orgId: 9, orgName: '综合部' },
      { orgId: 10, orgName: '财务部' }
    ] as never)
    vi.spyOn(roleAuthApi, 'clearRelaRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: [{ roleId: 11, roleName: '角色甲', roleDesc: '描述甲' }],
      total: 25,
      pageNo: 1,
      pageSize: 10,
      pages: 3
    })
    vi.spyOn(roleAuthApi, 'saveUserRoleApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载用户角色分页与机构下拉', async () => {
    const wrapper = mount(RoleUserConfigView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(roleAuthApi.listAllUserRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, userName: '', orgId: '', haveRole: '' })
    )
    expect(roleAuthApi.listOrgApi).toHaveBeenCalled()
    const text = wrapper.text()
    expect(text).toContain('管理员甲')
    expect(text).toContain(' 【系统管理员】')
    expect(text).toContain('综合部')
    expect(text).toContain('财务部')
    wrapper.unmount()
  })

  it('单行清除角色走 clearRelaRole', async () => {
    const wrapper = mount(RoleUserConfigView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const clearBtn = wrapper.findAll('.row-actions button').find((b) => b.text() === '清除角色')
    await clearBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认清除用户【管理员甲】的角色吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.clearRelaRoleApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('清除成功！')
    wrapper.unmount()
  })

  it('全选按 userId 去重后批量配置角色（LI-074）', async () => {
    const wrapper = mount(RoleUserConfigView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    // 模拟勾选含重复 userId 的集合
    oaTable.vm.$emit('selection-change', [mockUserRoles[0], mockUserRoles[0], mockUserRoles[1]])
    await flushPromises()
    await wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text() === '全选')!
      .trigger('click')
    await flushPromises()

    // 批量配置角色按钮可用，弹窗收到去重后的 userId 列表
    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text() === '批量配置角色')
    expect(batchBtn!.attributes('disabled')).toBeUndefined()
    await batchBtn!.trigger('click')
    await flushPromises()

    const assignDialog = wrapper.findComponent({ name: 'RoleAssignDialog' })
    expect(assignDialog.props('batchUserIds')).toEqual([1, 2])
    // LI-074：弹窗内分页绑定角色分页自身的 total（25），而非外层用户表 total（2）
    const dialogTable = assignDialog.findComponent({ name: 'OaTable' })
    expect(dialogTable.props('total')).toBe(25)

    // 选中角色后确定提交
    dialogTable.vm.$emit('selection-change', [{ roleId: 11, roleName: '角色甲' }])
    await flushPromises()
    assignDialog.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.saveUserRoleApi).toHaveBeenCalledWith({ roleIds: '11', userIds: '1,2' })
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('角色选择弹窗分页参数使用角色分页接口', async () => {
    const container = createContainer()
    const wrapper = mount(RoleAssignDialog, {
      props: { modelValue: false, user: mockUserRoles[0], batchUserIds: [] },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(roleAuthApi.pageRoleApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, entId: '', roleName: '' })
    )
    expect(bodyText()).toContain('当前待配置角色用户：管理员甲')

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要配置的角色')

    wrapper.unmount()
    container.remove()
  })
})

describe('T-0015 视图单测：权限管理与权限复制（UserMenuAuthView）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageAuthUserApi').mockResolvedValue({
      list: mockAuthUsers,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'listUserMenuApi').mockResolvedValue(mockMenuTree as never)
    vi.spyOn(roleAuthApi, 'saveUserMenuApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'clearUserMenuApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'copyUserMenuApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('用户分页按 authmanage 契约传参并支持赋权筛选', async () => {
    const wrapper = mount(UserMenuAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(roleAuthApi.pageAuthUserApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        entId: '',
        loginName: '',
        hasAuth: '',
        state: 1,
        deleteMark: 0
      })
    )
    const text = wrapper.text()
    expect(text).toContain('用户名称')
    expect(text).toContain('是否赋权限')
    expect(text).toContain('考照赋权')
    wrapper.unmount()
  })

  it('选中用户联动加载用户菜单树', async () => {
    const wrapper = mount(UserMenuAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAllComponents({ name: 'UserSelectGrid' })[0]
      .vm.$emit('select', mockAuthUsers[0])
    await flushPromises()
    expect(roleAuthApi.listUserMenuApi).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('当前用户：【管理员甲】')
    wrapper.unmount()
  })

  it('考照赋权：目标用户多选后经源用户弹窗完成权限复制', async () => {
    const wrapper = mount(UserMenuAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const leftGrid = wrapper.findAllComponents({ name: 'UserSelectGrid' })[0]
    await leftGrid.vm.$emit('copy', [mockAuthUsers[0], mockAuthUsers[1]])
    await flushPromises()

    // 源用户弹窗打开，且源用户面板按已赋权用户查询
    const sourceDialog = wrapper.findComponent({ name: 'OaDialog' })
    expect(sourceDialog.props('modelValue')).toBe(true)
    await flushPromises()
    expect(roleAuthApi.pageAuthUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ hasAuth: 1, pageSize: 5 })
    )

    // 未选源用户时确定被拦截
    sourceDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择源用户')
    expect(roleAuthApi.copyUserMenuApi).not.toHaveBeenCalled()

    // 选中源用户后完成复制
    const sourceGrid = wrapper.findAllComponents({ name: 'UserSelectGrid' })[1]
    await sourceGrid.vm.$emit('select', { userId: 9, userName: '源用户' })
    await flushPromises()
    sourceDialog.vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.copyUserMenuApi).toHaveBeenCalledWith({ fromUserId: 9, toUserId: '1,2' })
    expect(ElMessage.success).toHaveBeenCalledWith('考照赋权成功')
    wrapper.unmount()
  })
})

describe('T-0015 视图单测：角色流程权限与机构范围（RoleFlowAuthView，LI-074）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: mockRoles,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'listRoleWfApi').mockResolvedValue(mockFlowTree as never)
    vi.spyOn(roleAuthApi, 'saveRoleWfApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'clearRoleWfApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'pageRoleMenuOrgApi').mockResolvedValue(mockOrgs as never)
    vi.spyOn(roleAuthApi, 'saveRoleWfOrgApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('选中角色联动加载流程树', async () => {
    const wrapper = mount(RoleFlowAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'RoleSelectGrid' }).vm.$emit('select', {
      roleId: 7,
      roleName: '测试角色',
      state: 1
    })
    await flushPromises()
    expect(roleAuthApi.listRoleWfApi).toHaveBeenCalledWith(7)
    expect(wrapper.text()).toContain('当前角色：【测试角色】')
    wrapper.unmount()
  })

  it('保存 wfIds 仅传叶子流程 id', async () => {
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([
      { id: 100, children: [{ id: 1001 }] },
      { id: 1001, children: [] }
    ] as never)

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.saveRoleWfApi).toHaveBeenCalledWith({ roleId: 7, wfIds: '1001' })
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('P0 越权修复：分类 checked + wfCateId===wfId 同号撞号，挂载后直接保存只提交已授权叶子', async () => {
    vi.spyOn(roleAuthApi, 'listRoleWfApi').mockResolvedValue(mockFlowTreeCollision)
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // nodeKey 命名空间隔离：分类 100 与流程 100 数值同号不撞 el-tree nodesMap 键；
    // 分类 checked:true 也不得把子流程 1002 级联误勾（旧 node-key="id" + 父键入
    // default-checked-keys 会同时触发这两个缺陷）
    const tree = wrapper.findComponent({ name: 'ElTree' })
    expect(tree.vm.getCheckedKeys()).toEqual(['wf_1001'])

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    // 保存提交仅含已授权叶子 1001，绝不含未勾子流程 1002 与同号流程 100
    expect(roleAuthApi.saveRoleWfApi).toHaveBeenCalledWith({ roleId: 7, wfIds: '1001' })
    const payload = vi.mocked(roleAuthApi.saveRoleWfApi).mock.calls[0][0]
    expect(payload.wfIds.split(',')).not.toContain('1002')
    expect(payload.wfIds.split(',')).not.toContain('100')
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('清除角色流程权限走 clearRoleWf', async () => {
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '清除权限')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.clearRoleWfApi).toHaveBeenCalledWith(7)
    expect(ElMessage.success).toHaveBeenCalledWith('操作成功！')
    wrapper.unmount()
  })

  it('勾选叶子流程打开机构弹窗并回显已选机构（LI-074）', async () => {
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    await tree.vm.$emit(
      'check',
      { id: 1001, nodeKey: 'wf_1001', children: [] },
      { checkedKeys: ['wf_1001'] }
    )
    await flushPromises()

    const orgDialog = wrapper.findComponent({ name: 'RoleWfOrgDialog' })
    expect(orgDialog.props('modelValue')).toBe(true)
    expect(orgDialog.props('roleId')).toBe(7)
    expect(orgDialog.props('wfId')).toBe(1001)
    await flushPromises()
    expect(roleAuthApi.pageRoleMenuOrgApi).toHaveBeenCalledWith({ roleId: 7, wfId: 1001 })
    // 首屏展示第 1 页（前 10 条），第 11 条机构不渲染（机构弹窗 appendToBody 挂到 body）
    expect(bodyText()).toContain('机构1')
    expect(bodyText()).not.toContain('机构11')

    // 已授权机构（isCheck=1）被回显为选中，确认后直接保存
    orgDialog.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.saveRoleWfOrgApi).toHaveBeenCalledWith({
      orgIds: '1',
      roleId: 7,
      wfId: 1001
    })
    expect(orgDialog.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
  })

  it('机构范围未选任何机构时拦截且弹窗不关闭（LI-074）', async () => {
    vi.spyOn(roleAuthApi, 'pageRoleMenuOrgApi').mockResolvedValue(
      mockOrgs.map((item) => ({ ...item, isCheck: 0 })) as never
    )
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'role', subjectId: 7 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    await tree.vm.$emit(
      'check',
      { id: 1001, nodeKey: 'wf_1001', children: [] },
      { checkedKeys: ['wf_1001'] }
    )
    await flushPromises()

    const orgDialog = wrapper.findComponent({ name: 'RoleWfOrgDialog' })
    orgDialog.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('至少需要选择一个机构！')
    expect(roleAuthApi.saveRoleWfOrgApi).not.toHaveBeenCalled()
    expect(orgDialog.emitted('update:modelValue')).toBeFalsy()
    wrapper.unmount()
  })

  it('机构范围弹窗全选当前页并保存（LI-074）', async () => {
    const container = createContainer()
    const wrapper = mount(RoleWfOrgDialog, {
      props: { modelValue: false, roleId: 7, wfId: 1001 },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(roleAuthApi.pageRoleMenuOrgApi).toHaveBeenCalledWith({ roleId: 7, wfId: 1001 })
    // currPage 初值 1：表格仅渲染前 10 条（弹窗 appendToBody 挂到 body）
    expect(document.body.querySelectorAll('tbody tr')).toHaveLength(10)
    expect(bodyText()).toContain('机构10')
    expect(bodyText()).not.toContain('机构11')

    // 全选当前页后保存，orgIds 为前 10 个机构
    const allBtn = Array.from(document.body.querySelectorAll('.org-toolbar button')).find((b) =>
      b.textContent?.includes('全选')
    ) as HTMLButtonElement | undefined
    expect(allBtn).toBeDefined()
    allBtn!.click()
    await flushPromises()
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(roleAuthApi.saveRoleWfOrgApi).toHaveBeenCalledWith({
      orgIds: '1,2,3,4,5,6,7,8,9,10',
      roleId: 7,
      wfId: 1001
    })
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
    container.remove()
  })
})

describe('T-0015 视图单测：用户流程发起/查询权限（LI-072）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageAuthUserApi').mockResolvedValue({
      list: mockAuthUsers,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(roleAuthApi, 'listUserWfApi').mockResolvedValue(mockFlowTree as never)
    vi.spyOn(roleAuthApi, 'saveUserWfApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'clearUserWfApi').mockResolvedValue({ success: true })
    vi.spyOn(roleAuthApi, 'clearRoleWfApi').mockResolvedValue({ success: true })
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('userauth：选中用户后按 wfAuthType=1 查询与保存', async () => {
    const wrapper = mount(UserFlowAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findComponent({ name: 'FlowAuthTreePanel' }).props('wfAuthType')).toBe(1)
    await wrapper.findComponent({ name: 'UserSelectGrid' }).vm.$emit('select', mockAuthUsers[0])
    await flushPromises()
    expect(roleAuthApi.listUserWfApi).toHaveBeenCalledWith({ userId: 1, wfAuthType: 1 })

    const tree = wrapper
      .findComponent({ name: 'FlowAuthTreePanel' })
      .findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([{ id: 1001, children: [] }] as never)
    await wrapper
      .findComponent({ name: 'FlowAuthTreePanel' })
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.saveUserWfApi).toHaveBeenCalledWith({
      userId: 1,
      wfIds: '1001',
      wfAuthType: 1
    })
    wrapper.unmount()
  })

  it('P0 越权修复（user 模式）：分类 checked + 同号撞号，挂载后直接保存未勾子流程不提交', async () => {
    vi.spyOn(roleAuthApi, 'listUserWfApi').mockResolvedValue(mockFlowTreeCollision)
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'user', subjectId: 3, wfAuthType: 1 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    expect(tree.vm.getCheckedKeys()).toEqual(['wf_1001'])

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.saveUserWfApi).toHaveBeenCalledWith({
      userId: 3,
      wfIds: '1001',
      wfAuthType: 1
    })
    const payload = vi.mocked(roleAuthApi.saveUserWfApi).mock.calls[0][0]
    expect(payload.wfIds.split(',')).not.toContain('1002')
    expect(payload.wfIds.split(',')).not.toContain('100')
    wrapper.unmount()
  })

  it('usersearchauth：wfAuthType=2 查询与保存', async () => {
    const wrapper = mount(UserSearchAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findComponent({ name: 'FlowAuthTreePanel' }).props('wfAuthType')).toBe(2)
    await wrapper.findComponent({ name: 'UserSelectGrid' }).vm.$emit('select', mockAuthUsers[1])
    await flushPromises()
    expect(roleAuthApi.listUserWfApi).toHaveBeenCalledWith({ userId: 2, wfAuthType: 2 })

    const tree = wrapper
      .findComponent({ name: 'FlowAuthTreePanel' })
      .findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([{ id: 1001, children: [] }] as never)
    await wrapper
      .findComponent({ name: 'FlowAuthTreePanel' })
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(roleAuthApi.saveUserWfApi).toHaveBeenCalledWith({
      userId: 2,
      wfIds: '1001',
      wfAuthType: 2
    })
    wrapper.unmount()
  })

  it('LI-072：清空用户流程权限必须调 clearUserWf 且严禁调 clearRoleWf', async () => {
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'user', subjectId: 3, wfAuthType: 2 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '清除权限')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认清除该用户的流程权限吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.clearUserWfApi).toHaveBeenCalledWith({ userId: 3, wfAuthType: 2 })
    expect(roleAuthApi.clearRoleWfApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('操作成功！')
    wrapper.unmount()
  })

  it('LI-072：user 模式保存空选确认后也走 clearUserWf', async () => {
    const wrapper = mount(FlowAuthTreePanel, {
      props: { mode: 'user', subjectId: 3, wfAuthType: 1 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tree = wrapper.findComponent({ name: 'ElTree' })
    vi.spyOn(tree.vm, 'getCheckedNodes').mockReturnValue([] as never)
    await wrapper
      .findAll('.panel-toolbar button')
      .find((b) => b.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您没有为该账号分配流程权限，将导致该用户无法正常使用系统，确认继续提交吗？',
      '提示',
      expect.anything()
    )
    expect(roleAuthApi.clearUserWfApi).toHaveBeenCalledWith({ userId: 3, wfAuthType: 1 })
    expect(roleAuthApi.clearRoleWfApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
