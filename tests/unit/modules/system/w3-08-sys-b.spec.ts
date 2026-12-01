import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import * as roleAuthApi from '@/api/system/roleAuth'
import * as userApi from '@/api/sys/user'
import * as staffApi from '@/api/staff'
import UserSelectGrid from '@/modules/system/role-auth/components/UserSelectGrid.vue'
import RoleSelectGrid from '@/modules/system/role-auth/components/RoleSelectGrid.vue'
import RoleAssignDialog from '@/modules/system/role-auth/components/RoleAssignDialog.vue'
import RoleUserConfigView from '@/modules/system/role-auth/views/RoleUserConfigView.vue'
import SystemRoleView from '@/modules/system/role-auth/views/SystemRoleView.vue'
import SystemUserView from '@/modules/system/user/views/SystemUserView.vue'
import UserEditDialog from '@/modules/system/user/components/UserEditDialog.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() })
}))

const ROOT = resolve(process.cwd())

function readSource(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8')
}

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

describe('W3-08 分片 C：左栏分页防裁切样式护栏（P1-2）', () => {
  it.each([
    'src/modules/system/role-auth/components/UserSelectGrid.vue',
    'src/modules/system/role-auth/components/RoleAssignDialog.vue'
  ])('%s 分页区启用换行右对齐与容器溢出防御', (file) => {
    const content = readSource(file)
    expect(content).toContain(':deep(.table-pagination .el-pagination)')
    expect(content).toContain('flex-wrap: wrap;')
    expect(content).toContain('justify-content: flex-end;')
    expect(content).toContain('gap: 6px 0;')
    expect(content).toContain('min-width: 0;')
    expect(content).toContain('overflow: hidden;')
  })

  it('RoleSelectGrid.vue 采用精简单行分页防折行与容器溢出防御（T-0109）', () => {
    const content = readSource('src/modules/system/role-auth/components/RoleSelectGrid.vue')
    expect(content).toContain('layout="total, prev, pager, next"')
    expect(content).toContain('.compact-pagination')
    expect(content).toContain('justify-content: flex-end;')
    expect(content).toContain('min-width: 0;')
    expect(content).toContain('overflow: hidden;')
  })

  it.each([
    'src/modules/system/role-auth/views/UserMenuAuthView.vue',
    'src/modules/system/role-auth/views/UserFlowAuthView.vue',
    'src/modules/system/role-auth/views/UserSearchAuthView.vue',
    'src/modules/system/role-auth/views/RoleMenuAuthView.vue',
    'src/modules/system/role-auth/views/RoleFlowAuthView.vue'
  ])('%s 双栏 el-col 配置 min-width: 0 防止子卡片撑破', (file) => {
    const content = readSource(file)
    expect(content).toContain(':deep(.el-col)')
    expect(content).toContain('min-width: 0;')
  })
})

describe('W3-08 分片 C：按钮澄空统一与彩虹批处理降噪（P1-4）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageAuthUserApi').mockResolvedValue({
      list: [
        {
          userId: 1,
          userName: '管理员甲',
          loginCode: 'admin',
          userType: 1,
          orgName: '综合部',
          hasAuth: 1,
          lockState: 0,
          state: 1
        }
      ],
      total: 135,
      pageNo: 1,
      pageSize: 10,
      pages: 14
    })
    vi.spyOn(roleAuthApi, 'listAllUserRoleApi').mockResolvedValue({
      list: [
        {
          userId: 1,
          loginCode: 'admin',
          userName: '管理员甲',
          orgName: '综合部',
          stationName: '部长',
          roles: []
        }
      ],
      total: 25,
      pageNo: 1,
      pageSize: 10,
      pages: 3
    })
    vi.spyOn(roleAuthApi, 'listOrgApi').mockResolvedValue([])
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: [
        { roleId: 1, roleName: '系统管理员', roleDesc: '全部权限', sort: 1, state: 1 },
        { roleId: 2, roleName: '普通角色', roleDesc: '部分权限', sort: 2, state: 0 }
      ],
      total: 25,
      pageNo: 1,
      pageSize: 10,
      pages: 3
    })
    vi.spyOn(userApi, 'pageUserApi').mockResolvedValue({
      list: [
        {
          userId: 1,
          staffId: 10,
          userName: '管理员甲',
          loginCode: 'admin1',
          userType: '',
          orgName: '综合部',
          lockState: 1,
          state: 0
        }
      ],
      total: 35,
      pageNo: 1,
      pageSize: 10,
      pages: 4
    })
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('UserSelectGrid「考照赋权」改为 primary plain，不再使用实心 success', async () => {
    const wrapper = mount(UserSelectGrid, {
      props: { mode: 'multi', showHasAuthFilter: true, showCopyButton: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const copyBtn = wrapper
      .findAll('.panel-actions button')
      .find((b) => b.text().includes('考照赋权'))
    expect(copyBtn).toBeDefined()
    expect(copyBtn!.classes()).toContain('el-button--primary')
    expect(copyBtn!.classes()).toContain('is-plain')
    expect(copyBtn!.classes()).not.toContain('el-button--success')
    wrapper.unmount()
  })

  it('RoleUserConfigView「全选」改默认次按钮，切「取消」呈 warning plain', async () => {
    const wrapper = mount(RoleUserConfigView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toggleBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('全选'))
    expect(toggleBtn).toBeDefined()
    expect(toggleBtn!.classes()).not.toContain('el-button--success')
    expect(toggleBtn!.classes()).not.toContain('el-button--warning')

    await toggleBtn!.trigger('click')
    await flushPromises()
    const cancelBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('取消'))
    expect(cancelBtn).toBeDefined()
    expect(cancelBtn!.classes()).toContain('el-button--warning')
    expect(cancelBtn!.classes()).toContain('is-plain')
    wrapper.unmount()
  })

  it('SystemRoleView 批处理钮统一 plain，保留添加主钮与行内启用语义绿', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbarBtns = wrapper.findAll('.toolbar-actions button')
    const addBtn = toolbarBtns.find((b) => b.text().includes('添加'))
    expect(addBtn!.classes()).toContain('el-button--primary')
    expect(addBtn!.classes()).not.toContain('is-plain')

    const expectedBatch: Array<[string, string]> = [
      ['批量删除', 'el-button--danger'],
      ['批量启用', 'el-button--success'],
      ['批量停用', 'el-button--warning']
    ]
    for (const [label, typeClass] of expectedBatch) {
      const btn = toolbarBtns.find((b) => b.text().includes(label))
      expect(btn).toBeDefined()
      expect(btn!.classes()).toContain(typeClass)
      expect(btn!.classes()).toContain('is-plain')
    }

    const rowEnableBtn = wrapper.findAll('.row-actions button').find((b) => b.text() === '启用')
    expect(rowEnableBtn).toBeDefined()
    expect(rowEnableBtn!.classes()).toContain('is-link')
    expect(rowEnableBtn!.classes()).toContain('el-button--success')
    wrapper.unmount()
  })

  it('SystemUserView 未勾选时 6 颗批处理钮统一中性灰、勾选后呈语义 plain，保留添加主钮、行内操作收纳与空串兜底', async () => {
    const wrapper = mount(SystemUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbarBtns = wrapper.findAll('.toolbar-actions button')
    const addBtn = toolbarBtns.find((b) => b.text().includes('添加'))
    expect(addBtn!.classes()).toContain('el-button--primary')
    expect(addBtn!.classes()).not.toContain('is-plain')

    const expectedBatch: Array<[string, string]> = [
      ['批量删除', 'el-button--danger'],
      ['批量启用', 'el-button--success'],
      ['批量停用', 'el-button--warning'],
      ['批量锁定', 'el-button--info'],
      ['批量解锁', 'el-button--warning'],
      ['批量重置密码', 'el-button--danger']
    ]
    for (const [label, typeClass] of expectedBatch) {
      const btn = toolbarBtns.find((b) => b.text().includes(label))
      expect(btn).toBeDefined()
      expect(btn!.classes()).toContain('is-disabled')
      expect(btn!.classes()).not.toContain(typeClass)
    }

    // 勾选一行后恢复语义化 plain 样式
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', [
      {
        userId: 1,
        staffId: 10,
        userName: '管理员甲',
        loginCode: 'admin1',
        userType: '',
        orgName: '综合部',
        lockState: 1,
        state: 0
      }
    ])
    await flushPromises()
    for (const [label, typeClass] of expectedBatch) {
      const btn = toolbarBtns.find((b) => b.text().includes(label))
      expect(btn!.classes()).toContain(typeClass)
      expect(btn!.classes()).toContain('is-plain')
    }

    // 行内操作收敛为「编辑 + 角色 + 更多」
    const rowBtns = wrapper.findAll('.row-actions button').map((b) => b.text().trim())
    expect(rowBtns).toContain('编辑')
    expect(rowBtns).toContain('角色')
    expect(rowBtns.some((text) => text.startsWith('更多'))).toBe(true)

    // Jackson null -> "" 时 userType 兜底显示 '-'
    expect(wrapper.text()).toContain('-')
    wrapper.unmount()
  })
})

describe('W3-08 分片 C：role-auth 与 user 全量 OaTable pageSize 变更归第 1 页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(roleAuthApi, 'pageAuthUserApi').mockResolvedValue({
      list: [],
      total: 100,
      pageNo: 1,
      pageSize: 10,
      pages: 10
    })
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: [],
      total: 100,
      pageNo: 1,
      pageSize: 10,
      pages: 10
    })
    vi.spyOn(roleAuthApi, 'listAllUserRoleApi').mockResolvedValue({
      list: [],
      total: 100,
      pageNo: 1,
      pageSize: 10,
      pages: 10
    })
    vi.spyOn(roleAuthApi, 'listOrgApi').mockResolvedValue([])
    vi.spyOn(userApi, 'pageUserApi').mockResolvedValue({
      list: [],
      total: 100,
      pageNo: 1,
      pageSize: 10,
      pages: 10
    })
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 100,
      pageNo: 1,
      pageSize: 10,
      pages: 10
    })
  })

  it('UserSelectGrid：pageSize 变更强制归第 1 页，同容量翻页正常透传', async () => {
    const wrapper = mount(UserSelectGrid, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 10 })
    await flushPromises()
    expect(roleAuthApi.pageAuthUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 3, pageSize: 10 })
    )

    table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
    await flushPromises()
    expect(roleAuthApi.pageAuthUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })

  it('RoleSelectGrid：pageSize 变更强制归第 1 页', async () => {
    const wrapper = mount(RoleSelectGrid, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 10 })
    )

    table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 50 })
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 50 })
    )
    wrapper.unmount()
  })

  it('RoleUserConfigView：pageSize 变更强制归第 1 页', async () => {
    const wrapper = mount(RoleUserConfigView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()
    expect(roleAuthApi.listAllUserRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })

  it('SystemRoleView：pageSize 变更强制归第 1 页', async () => {
    const wrapper = mount(SystemRoleView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })

  it('RoleAssignDialog：pageSize 变更强制归第 1 页', async () => {
    const wrapper = mount(RoleAssignDialog, {
      props: { modelValue: true, user: null, batchUserIds: [1] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 4, pageSize: 20 })
    await flushPromises()
    expect(roleAuthApi.pageRoleApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })

  it('SystemUserView：pageSize 变更强制归第 1 页，同容量翻页正常透传', async () => {
    const wrapper = mount(SystemUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(userApi.pageUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 10 })
    )

    table.vm.$emit('pagination-change', { pageNo: 2, pageSize: 50 })
    await flushPromises()
    expect(userApi.pageUserApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 50 })
    )
    wrapper.unmount()
  })

  it('UserEditDialog 员工选择表：pageSize 变更强制归第 1 页', async () => {
    const wrapper = mount(UserEditDialog, {
      props: { modelValue: true, editingUser: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'OaTable' })
    table.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
    wrapper.unmount()
  })
})
