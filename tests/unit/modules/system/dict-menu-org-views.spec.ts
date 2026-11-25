/**
 * T-0014 视图与交互单元测试：系统字典 / 自定义字典 / 系统菜单 / 机构部门
 * 覆盖（任务卡 §6.4）：
 * - 系统字典与自定义字典主从联动：未选 keyId 不发 pageDictVal（LI-069）、
 *   点行联动、刷新清空右侧、isAdmin 按钮控制、自定义字典批量删除闭环
 * - 系统菜单树：虚拟根标题、增删改按钮禁用联动、展开折叠、保存闭环
 * - 机构部门：点击企业节点展示 OrgInfoTable、切换下属分部/部门列表
 * - T-0063 返工：字典值/机构详情/下属列表 state 空串（后端 Jackson null -> ""）
 *   渲染「-」分支，不误判为「无效」（Number("") === 0 陷阱）
 * 弹窗均挂载到 document.body（OaDialog 默认 appendToBody=true，T-0063 内联弹窗清零），
 * 故弹窗内 DOM 交互统一经 body 查询，不能用 wrapper.find
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createOaEmptyResultMock, mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import SystemDictView from '@/modules/system/dict/views/SystemDictView.vue'
import CustomDictView from '@/modules/system/dict/views/CustomDictView.vue'
import DictKeyEditDialog from '@/modules/system/dict/components/DictKeyEditDialog.vue'
import DictValPanel from '@/modules/system/dict/components/DictValPanel.vue'
import SystemMenuView from '@/modules/system/menu/views/SystemMenuView.vue'
import MenuEditDialog from '@/modules/system/menu/components/MenuEditDialog.vue'
import SystemOrgView from '@/modules/system/org/views/SystemOrgView.vue'
import * as dictApi from '@/api/sys/dict'
import * as menuApi from '@/api/sys/menu'
import * as orgApi from '@/api/sys/org'
import { useAuthStore } from '@/stores/auth'

/* ------------------------------------------------------------------ 弹窗工具 */

/** 按标题取弹窗根元素（el-dialog 经 Teleport 挂到 document.body） */
function getDialogEl(title: string): HTMLElement {
  const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find(
    (node) => node.textContent?.trim() === title
  )
  const dialog = heading?.closest('.el-dialog') as HTMLElement | null
  if (!dialog) throw new Error(`未找到标题为「${title}」的弹窗`)
  return dialog
}

/** 取弹窗内指定文案的按钮（精确匹配） */
function getDialogButton(dialog: HTMLElement, text: string): HTMLElement {
  const button = Array.from(dialog.querySelectorAll<HTMLElement>('button')).find(
    (node) => node.textContent?.trim() === text
  )
  if (!button) throw new Error(`弹窗内未找到「${text}」按钮`)
  return button
}

/** 点击弹窗内指定文案的按钮 */
async function clickDialogButton(dialog: HTMLElement, text: string): Promise<void> {
  await new DOMWrapper(getDialogButton(dialog, text)).trigger('click')
}

/** 给弹窗内指定 placeholder 的输入框赋值（Teleport 内容，经 DOMWrapper 赋值） */
async function setDialogInput(
  dialog: HTMLElement,
  placeholder: string,
  value: string
): Promise<void> {
  const input = dialog.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`)
  if (!input) throw new Error(`弹窗内未找到 placeholder 为「${placeholder}」的输入框`)
  await new DOMWrapper(input).setValue(value)
}

/** 清理弹窗 Teleport 残留，避免跨用例串扰 */
afterEach(() => {
  document.querySelectorAll('.el-overlay').forEach((node) => node.remove())
})

const mockKeyList = [
  { keyId: 1, keyName: '信息大类', keyCode: 'infoBigCate', keyType: 1, sort: 10, state: 1 },
  { keyId: 2, keyName: '日程类型', keyCode: 'schType', keyType: 1, sort: 9, state: 1 }
]

const mockValList = [
  { valueId: 101, keyId: 1, keyValue: '1', valueName: '通知', valueDesc: '', sort: 10, state: 1 },
  { valueId: 102, keyId: 1, keyValue: '0', valueName: '公告', valueDesc: '', sort: 9, state: 0 }
]

function mockKeyPage() {
  vi.spyOn(dictApi, 'pageSmDictKeyApi').mockResolvedValue({
    list: mockKeyList,
    total: 2,
    pageNo: 1,
    pageSize: 10,
    pages: 1
  })
  vi.spyOn(dictApi, 'pageUserDictKeyApi').mockResolvedValue({
    list: mockKeyList,
    total: 2,
    pageNo: 1,
    pageSize: 10,
    pages: 1
  })
}

function mockValPage() {
  vi.spyOn(dictApi, 'pageSmDictValApi').mockResolvedValue({
    list: mockValList,
    total: 2,
    pageNo: 1,
    pageSize: 10,
    pages: 1
  })
  vi.spyOn(dictApi, 'pageUserDictValApi').mockResolvedValue({
    list: mockValList,
    total: 2,
    pageNo: 1,
    pageSize: 10,
    pages: 1
  })
}

function mockDictMutations() {
  vi.spyOn(dictApi, 'addSmDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'updateSmDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'deleteSmDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'addSmDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'updateSmDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'deleteSmDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'addUserDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'updateUserDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'deleteUserDictKeyApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'addUserDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'updateUserDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'deleteUserDictValApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(dictApi, 'deleteUserDictValBatchApi').mockResolvedValue(createOaEmptyResultMock())
}

/** 以管理员身份挂载（自定义字典 isAdmin 控制） */
function mountWithAuth(isAdmin: number) {
  setActivePinia(createPinia())
  const authStore = useAuthStore()
  authStore.userInfo = {
    userId: 1,
    userName: '管理员',
    loginCode: 'admin',
    isAdmin,
    entId: '888888888888'
  }
}

describe('T-0014 视图测试：系统字典 SystemDictView（LI-069 主从联动）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mockKeyPage()
    mockValPage()
    mockDictMutations()
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('初始仅加载 KEY 分页，未选 KEY 不发 pageDictVal 且右侧按钮禁用', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(dictApi.pageSmDictKeyApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, keyName: '', state: '' })
    )
    expect(dictApi.pageSmDictValApi).not.toHaveBeenCalled()

    // 右侧添加/刷新按钮禁用（selectedKeyId = -1）
    const valPanel = wrapper.findComponent({ name: 'DictValPanel' })
    const addBtn = valPanel.findAll('.toolbar-left button')[0]
    expect(addBtn.attributes('disabled')).toBeDefined()

    // KEY 行渲染
    expect(wrapper.text()).toContain('信息大类')
    expect(wrapper.text()).toContain('infoBigCate')
    wrapper.unmount()
  })

  it('点击 KEY 行后按 keyId 加载字典值分页并回显', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('row-click', mockKeyList[0])
    await flushPromises()

    expect(dictApi.pageSmDictValApi).toHaveBeenCalledWith(
      expect.objectContaining({ keyId: 1, pageNo: 1 })
    )
    expect(wrapper.text()).toContain('通知')
    wrapper.unmount()
  })

  it('点击刷新重置搜索关键字并清空右侧选中与数据（LI-069）', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 先选中一行联动右侧
    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('row-click', mockKeyList[0])
    await flushPromises()
    expect(dictApi.pageSmDictValApi).toHaveBeenCalledTimes(1)

    // 点击 KEY 面板「刷新」
    const keyPanel = wrapper.findComponent({ name: 'DictKeyPanel' })
    await keyPanel.findAll('.toolbar-left button')[1].trigger('click')
    await flushPromises()

    // 重新加载 KEY（参数重置）
    expect(dictApi.pageSmDictKeyApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyName: '', pageNo: 1 })
    )
    // 选中被清除：未再发起新的字典值请求，且右侧按钮重新禁用
    expect(dictApi.pageSmDictValApi).toHaveBeenCalledTimes(1)
    const valPanel = wrapper.findComponent({ name: 'DictValPanel' })
    expect(valPanel.findAll('.toolbar-left button')[0].attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('删除字典 KEY 走确认文案与删除接口并重新加载', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('delete', mockKeyList[0])
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除字典【信息大类】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(dictApi.deleteSmDictKeyApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    expect(dictApi.pageSmDictKeyApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('新增字典 KEY 经弹窗提交 addDictKey 并刷新列表', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('add')
    await flushPromises()

    const dialog = wrapper.findComponent(DictKeyEditDialog)
    expect(dialog.props('modelValue')).toBe(true)
    // 填写必填项并确认（弹窗内容已 Teleport 至 document.body）
    const dialogEl = getDialogEl('字典编辑')
    await setDialogInput(dialogEl, '请输入字典名称', '新字典')
    await setDialogInput(dialogEl, '请输入字典编码', 'new_code')
    await clickDialogButton(dialogEl, '确定')
    await flushPromises()

    expect(dictApi.addSmDictKeyApi).toHaveBeenCalledWith(
      expect.objectContaining({
        keyName: '新字典',
        keyCode: 'new_code',
        keyType: 1,
        sort: 10,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    expect(dictApi.pageSmDictKeyApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('修改字典 KEY 失败时提示「修改失败！」（LI-069 修正旧「添加失败！」笔误）', async () => {
    vi.spyOn(dictApi, 'updateSmDictKeyApi').mockRejectedValue(new Error('biz'))
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('edit', mockKeyList[0])
    await flushPromises()

    await clickDialogButton(getDialogEl('字典编辑'), '确定')
    await flushPromises()

    expect(dictApi.updateSmDictKeyApi).toHaveBeenCalled()
    expect(ElMessage.error).toHaveBeenCalledWith('修改失败！')
    expect(ElMessage.error).not.toHaveBeenCalledWith('添加失败！')
    wrapper.unmount()
  })

  it('删除字典值走确认文案与删除接口', async () => {
    const wrapper = mount(SystemDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('row-click', mockKeyList[0])
    await flushPromises()

    await wrapper.findComponent({ name: 'DictValPanel' }).vm.$emit('delete', mockValList[0])
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除字典值【通知】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(dictApi.deleteSmDictValApi).toHaveBeenCalledWith(101)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })
})

describe('T-0063 返工视图测试：字典值状态列空串渲染「-」（Number("") === 0 陷阱）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDictMutations()
  })

  it('state 为空串（后端 Jackson null -> ""）时渲染「-」而非「无效」', async () => {
    const wrapper = mount(DictValPanel, {
      props: {
        list: [{ valueId: 101, keyId: 1, keyValue: '1', valueName: '通知', sort: 10, state: '' }],
        selectedKeyId: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 空串不得命中 Number("") === 0 的「无效」分支，须落入 v-else 的「-」
    const cells = wrapper.findAll('td')
    expect(cells.some((cell) => cell.text() === '-')).toBe(true)
    expect(wrapper.text()).not.toContain('无效')
    expect(wrapper.text()).not.toContain('有效')
    wrapper.unmount()
  })

  it('state 为 0/1 时仍正常渲染「无效/有效」', async () => {
    const wrapper = mount(DictValPanel, {
      props: {
        list: [
          { valueId: 101, keyId: 1, keyValue: '1', valueName: '通知', sort: 10, state: 1 },
          { valueId: 102, keyId: 1, keyValue: '0', valueName: '公告', sort: 9, state: 0 }
        ],
        selectedKeyId: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('有效')
    expect(wrapper.text()).toContain('无效')
    expect(wrapper.findAll('td').some((cell) => cell.text() === '-')).toBe(false)
    wrapper.unmount()
  })
})

describe('T-0014 视图测试：自定义字典 CustomDictView（isAdmin 与批量删除）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockKeyPage()
    mockValPage()
    mockDictMutations()
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('管理员可见 KEY 添加与操作列，未选 KEY 不发 pageDictVal（LI-069）', async () => {
    mountWithAuth(1)
    const wrapper = mount(CustomDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(dictApi.pageUserDictKeyApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, keyName: '', state: '' })
    )
    expect(dictApi.pageUserDictValApi).not.toHaveBeenCalled()

    const keyPanel = wrapper.findComponent({ name: 'DictKeyPanel' })
    expect(keyPanel.props('showActions')).toBe(true)
    // 工具栏含「添加」与「刷新」
    expect(keyPanel.findAll('.toolbar-left button')).toHaveLength(2)
    expect(wrapper.text()).toContain('编辑')
    expect(wrapper.text()).toContain('删除')
    wrapper.unmount()
  })

  it('非管理员隐藏 KEY 添加按钮与操作列', async () => {
    mountWithAuth(0)
    const wrapper = mount(CustomDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const keyPanel = wrapper.findComponent({ name: 'DictKeyPanel' })
    expect(keyPanel.props('showActions')).toBe(false)
    // 仅剩「刷新」按钮，且无编辑/删除操作列
    expect(keyPanel.findAll('.toolbar-left button')).toHaveLength(1)
    expect(keyPanel.text()).not.toContain('编辑')
    wrapper.unmount()
  })

  it('选中 KEY 后加载字典值，批量删除走确认文案并传 valueId 数组', async () => {
    mountWithAuth(1)
    const wrapper = mount(CustomDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('row-click', mockKeyList[0])
    await flushPromises()
    expect(dictApi.pageUserDictValApi).toHaveBeenCalledWith(expect.objectContaining({ keyId: 1 }))

    // 勾选两行字典值（经面板内部 OaTable 触发 selection-change）
    const valPanel = wrapper.findComponent({ name: 'DictValPanel' })
    await valPanel.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockValList)
    await flushPromises()

    // 批量删除按钮可用，点击后确认
    const batchBtn = valPanel
      .findAll('.toolbar-left button')
      .find((b) => b.text().includes('批量删除'))
    expect(batchBtn).toBeDefined()
    expect(batchBtn!.attributes('disabled')).toBeUndefined()
    await batchBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()

    expect(dictApi.deleteUserDictValBatchApi).toHaveBeenCalledWith([101, 102])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    // 删除后回到第 1 页重新加载
    expect(dictApi.pageUserDictValApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyId: 1, pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('未勾选时批量删除按钮禁用', async () => {
    mountWithAuth(1)
    const wrapper = mount(CustomDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const valPanel = wrapper.findComponent({ name: 'DictValPanel' })
    const batchBtn = valPanel
      .findAll('.toolbar-left button')
      .find((b) => b.text().includes('批量删除'))
    expect(batchBtn!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('自定义字典新增 KEY 默认排序为 9', async () => {
    mountWithAuth(1)
    const wrapper = mount(CustomDictView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'DictKeyPanel' }).vm.$emit('add')
    await flushPromises()
    const dialog = wrapper.findComponent(DictKeyEditDialog)
    expect(dialog.props('mode')).toBe('custom')

    const dialogEl = getDialogEl('字典编辑')
    await setDialogInput(dialogEl, '请输入字典名称', '自定义字典')
    await setDialogInput(dialogEl, '请输入字典编码', 'custom_code')
    await clickDialogButton(dialogEl, '确定')
    await flushPromises()

    expect(dictApi.addUserDictKeyApi).toHaveBeenCalledWith(
      expect.objectContaining({ keyName: '自定义字典', keyCode: 'custom_code', sort: 9 })
    )
    wrapper.unmount()
  })
})

/* ------------------------------ 系统菜单 ------------------------------ */

const mockMenuTree = [
  {
    menuId: 1,
    menuName: '系统管理',
    menuCode: 'system',
    menuIcon: 'icon-puzzle',
    menuType: 1,
    menuUrl: '/system',
    state: 1,
    subMenus: [{ menuId: 11, menuName: '系统字典', menuCode: 'smdict', menuType: 1, state: 1 }]
  },
  { menuId: 2, menuName: '流程中心', menuCode: 'flow', menuType: 1, state: 1 }
]

/** 点击菜单树第 index 个节点（0 为虚拟根；真实节点顺序：系统管理/系统字典/流程中心） */
async function clickMenuNode(wrapper: ReturnType<typeof mount>, index: number) {
  const nodes = wrapper.findAll('.el-tree-node__content')
  await nodes[index].trigger('click')
  await flushPromises()
}

describe('T-0014 视图测试：系统菜单 SystemMenuView（LI-070）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(menuApi, 'listSmMenuApi').mockResolvedValue(mockMenuTree)
    vi.spyOn(menuApi, 'addSmMenuApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(menuApi, 'updateSmMenuApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(menuApi, 'deleteSmMenuApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('挂载加载菜单树并渲染虚拟根「系统菜单」与全部节点', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(menuApi.listSmMenuApi).toHaveBeenCalled()
    const text = wrapper.text()
    expect(text).toContain('系统管理')
    expect(text).toContain('系统字典')
    expect(text).toContain('流程中心')
    wrapper.unmount()
  })

  it('后端返回空数组时虚拟根标题为「系统菜单【尚未配置】」', async () => {
    vi.spyOn(menuApi, 'listSmMenuApi').mockResolvedValue([])
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('系统菜单【尚未配置】')
    wrapper.unmount()
  })

  it('未选中真实节点时添加子级/编辑/删除禁用，点击虚拟根不选中', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbar = wrapper.find('.menu-toolbar')
    const btnByText = (label: string) =>
      toolbar.findAll('button').find((b) => b.text().includes(label))
    expect(btnByText('添加子级')!.attributes('disabled')).toBeDefined()
    expect(btnByText('编辑')!.attributes('disabled')).toBeDefined()
    expect(btnByText('删除')!.attributes('disabled')).toBeDefined()

    // 点击虚拟根节点（无 menuId）不产生选中
    await clickMenuNode(wrapper, 0)
    expect(btnByText('编辑')!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('点击真实菜单节点后编辑/删除/添加子级可用，删除走确认文案与接口', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 第 1 个节点为「系统管理」（虚拟根之后的第一个真实节点）
    await clickMenuNode(wrapper, 1)

    const toolbar = wrapper.find('.menu-toolbar')
    const btnByText = (label: string) =>
      toolbar.findAll('button').find((b) => b.text().includes(label))
    expect(btnByText('编辑')!.attributes('disabled')).toBeUndefined()

    await btnByText('删除')!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除菜单【系统管理】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(menuApi.deleteSmMenuApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    // 删除后重新加载菜单树
    expect(menuApi.listSmMenuApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('搜索按菜单名称过滤（保留祖先链，其他顶级节点消失）', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.text()).toContain('流程中心')

    await wrapper.find('input[placeholder="菜单名称"]').setValue('字典')
    await wrapper.find('.menu-search button').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('系统字典')
    expect(wrapper.text()).not.toContain('流程中心')
    wrapper.unmount()
  })

  it('全部展开/全部折叠不抛错且不影响数据', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbar = wrapper.find('.menu-toolbar')
    await toolbar
      .findAll('button')
      .find((b) => b.text().includes('全部展开'))!
      .trigger('click')
    await toolbar
      .findAll('button')
      .find((b) => b.text().includes('全部折叠'))!
      .trigger('click')
    await flushPromises()
    expect(menuApi.listSmMenuApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('添加顶级菜单提交 upperMenuId=0 与新增默认值', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .find('.menu-toolbar')
      .findAll('button')
      .find((b) => b.text().includes('添加顶级'))!
      .trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(MenuEditDialog)
    expect(dialog.props('title')).toBe('菜单编辑【顶级菜单】')
    const dialogEl = getDialogEl('菜单编辑【顶级菜单】')
    await setDialogInput(dialogEl, '名称,必填', '新菜单')
    await setDialogInput(dialogEl, '编码必填,且必须唯一', 'new_menu')
    await clickDialogButton(dialogEl, '确定')
    await flushPromises()

    expect(menuApi.addSmMenuApi).toHaveBeenCalledWith(
      expect.objectContaining({
        menuName: '新菜单',
        menuCode: 'new_menu',
        menuIcon: 'icon-puzzle',
        menuType: 1,
        menuUrl: '#',
        upperMenuId: 0,
        sort: 10,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    wrapper.unmount()
  })

  it('添加子级菜单标题含上级名称且 upperMenuId 取上级 menuId', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await clickMenuNode(wrapper, 1)
    await wrapper
      .find('.menu-toolbar')
      .findAll('button')
      .find((b) => b.text().includes('添加子级'))!
      .trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(MenuEditDialog)
    expect(dialog.props('title')).toBe('菜单编辑【上级菜单：系统管理】')
    const dialogEl = getDialogEl('菜单编辑【上级菜单：系统管理】')
    await setDialogInput(dialogEl, '名称,必填', '子菜单')
    await setDialogInput(dialogEl, '编码必填,且必须唯一', 'sub_menu')
    await clickDialogButton(dialogEl, '确定')
    await flushPromises()

    expect(menuApi.addSmMenuApi).toHaveBeenCalledWith(
      expect.objectContaining({ menuName: '子菜单', upperMenuId: 1 })
    )
    wrapper.unmount()
  })

  it('编辑选中节点走 updateSmMenuApi 并回填行数据', async () => {
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await clickMenuNode(wrapper, 1)
    await wrapper
      .find('.menu-toolbar')
      .findAll('button')
      .find((b) => b.text().trim() === '编辑')!
      .trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(MenuEditDialog)
    expect(dialog.props('title')).toBe('菜单编辑')
    // 回填行数据（弹窗内容已 Teleport 至 document.body）
    const dialogEl = getDialogEl('菜单编辑')
    const nameInput = dialogEl.querySelector<HTMLInputElement>('input[placeholder="名称,必填"]')
    expect(nameInput?.value).toBe('系统管理')
    await clickDialogButton(dialogEl, '确定')
    await flushPromises()

    expect(menuApi.updateSmMenuApi).toHaveBeenCalledWith(
      expect.objectContaining({ menuId: 1, menuName: '系统管理', upperMenuId: 0 })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
    wrapper.unmount()
  })

  it('修改菜单失败时提示「修改失败！」（LI-070 修正旧笔误）', async () => {
    vi.spyOn(menuApi, 'updateSmMenuApi').mockRejectedValue(new Error('biz'))
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await clickMenuNode(wrapper, 1)
    await wrapper
      .find('.menu-toolbar')
      .findAll('button')
      .find((b) => b.text().trim() === '编辑')!
      .trigger('click')
    await flushPromises()
    await clickDialogButton(getDialogEl('菜单编辑'), '确定')
    await flushPromises()

    expect(ElMessage.error).toHaveBeenCalledWith('修改失败！')
    expect(ElMessage.error).not.toHaveBeenCalledWith('添加失败！')
    wrapper.unmount()
  })

  it('状态圆点改用语义类名（启用/停用），空串状态不渲染圆点且无内联 style', async () => {
    vi.spyOn(menuApi, 'listSmMenuApi').mockResolvedValue([
      { menuId: 1, menuName: '启用菜单', menuCode: 'm1', menuType: 1, state: 1 },
      { menuId: 2, menuName: '停用菜单', menuCode: 'm2', menuType: 1, state: 0 },
      { menuId: 3, menuName: '空态菜单', menuCode: 'm3', menuType: 1, state: '' }
    ])
    const wrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const dots = wrapper.findAll('.menu-node-dot')
    expect(dots).toHaveLength(2)
    expect(dots[0].classes()).toContain('menu-node-dot--enabled')
    expect(dots[1].classes()).toContain('menu-node-dot--disabled')
    expect(dots[0].attributes('style')).toBeUndefined()
    expect(dots[1].attributes('style')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ------------------------------ 机构部门 ------------------------------ */

const mockOrgTree = [
  {
    orgId: 9,
    upOrgId: 0,
    entId: '888888888888',
    orgType: 1,
    shortName: '宏发',
    fullName: '宏发路桥',
    state: 1,
    subOrgs: [
      {
        orgId: 5,
        upOrgId: 9,
        entId: '888888888888',
        orgType: 2,
        shortName: '一部',
        state: 1,
        subOrgs: []
      }
    ],
    children: []
  }
]

const mockOrgInfo = {
  orgId: 9,
  fullName: '宏发路桥',
  shortName: '宏发',
  orgType: 1,
  orgManName: '张三',
  orgLeaderName: '李四',
  jobStaffNum: 12,
  state: 1,
  sort: 10
}

const mockOrgSubList = [
  {
    orgId: 21,
    fullName: '宏发分部甲',
    shortName: '分部甲',
    orgType: 2,
    orgManName: '王五',
    orgLeaderName: '赵六',
    jobStaffNum: 3,
    state: 1,
    sort: 1
  },
  {
    orgId: 22,
    fullName: '宏发分部乙',
    shortName: '分部乙',
    orgType: 2,
    orgManName: '孙七',
    orgLeaderName: '周八',
    jobStaffNum: 5,
    state: 1,
    sort: 2
  }
]

/** 以本企业用户挂载机构页 */
function mountOrgPage() {
  setActivePinia(createPinia())
  const authStore = useAuthStore()
  authStore.userInfo = {
    userId: 1,
    userName: '管理员',
    loginCode: 'admin',
    isAdmin: 1,
    entId: '888888888888'
  }
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue(mockOrgTree)
  vi.spyOn(orgApi, 'getOrgInfoApi').mockResolvedValue(mockOrgInfo)
  vi.spyOn(orgApi, 'pageOrgApi').mockResolvedValue({
    list: mockOrgSubList,
    total: 2,
    pageNo: 1,
    pageSize: 10,
    pages: 1
  })
  vi.spyOn(orgApi, 'addOrgApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(orgApi, 'updateOrgApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(orgApi, 'deleteOrgApi').mockResolvedValue(createOaEmptyResultMock())
}

describe('T-0014 视图测试：机构部门 SystemOrgView（LI-071）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mountOrgPage()
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('挂载仅加载机构树，未选中机构不发起 /sm/org/info 请求（LI-071）', async () => {
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(orgApi.getOrgTreeApi).toHaveBeenCalledWith({ state: 1, excludeVirtual: true })
    expect(orgApi.getOrgInfoApi).not.toHaveBeenCalled()
    expect(orgApi.pageOrgApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('点击企业节点渲染 OrgInfoTable 并按 orgId 请求详情（LI-071 企业节点不再空白）', async () => {
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'OrgTreePanel' }).vm.$emit('node-click', mockOrgTree[0])
    await flushPromises()

    expect(orgApi.getOrgInfoApi).toHaveBeenCalledWith(9)
    const infoTable = wrapper.findComponent({ name: 'OrgInfoTable' })
    expect(infoTable.exists()).toBe(true)
    expect(wrapper.text()).toContain('宏发路桥')
    // 顶栏当前机构名称回显
    expect(wrapper.text()).toContain('宏发路桥')
    wrapper.unmount()
  })

  it('企业节点下切换「分部」渲染 OrgSubGrid 且 upOrgId 传空串（旧 OrgGrid.vue:243 规则）', async () => {
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await wrapper.findComponent({ name: 'OrgTreePanel' }).vm.$emit('node-click', mockOrgTree[0])
    await flushPromises()

    const subBtn = wrapper.findAll('.org-switch-bar button').find((b) => b.text().includes('分部'))
    expect(subBtn).toBeDefined()
    await subBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findComponent({ name: 'OrgSubGrid' }).exists()).toBe(true)
    expect(orgApi.pageOrgApi).toHaveBeenCalledWith(
      expect.objectContaining({ upOrgId: '', orgType: 2, deleteMark: 0, state: '1' })
    )
    expect(wrapper.text()).toContain('分部甲')
    wrapper.unmount()
  })

  it('分部节点下切换「部门」时 upOrgId 传选中机构 orgId', async () => {
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findComponent({ name: 'OrgTreePanel' })
      .vm.$emit('node-click', mockOrgTree[0].subOrgs[0])
    await flushPromises()

    const deptBtn = wrapper.findAll('.org-switch-bar button').find((b) => b.text().includes('部门'))
    expect(deptBtn).toBeDefined()
    await deptBtn!.trigger('click')
    await flushPromises()

    expect(orgApi.pageOrgApi).toHaveBeenCalledWith(
      expect.objectContaining({ upOrgId: 5, orgType: 3 })
    )
    wrapper.unmount()
  })

  it('删除下属分部走确认文案与删除接口并刷新', async () => {
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await wrapper.findComponent({ name: 'OrgTreePanel' }).vm.$emit('node-click', mockOrgTree[0])
    await flushPromises()
    await wrapper
      .findAll('.org-switch-bar button')
      .find((b) => b.text().includes('分部'))!
      .trigger('click')
    await flushPromises()

    await wrapper.findComponent({ name: 'OrgSubGrid' }).vm.$emit('delete', mockOrgSubList[0])
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除分部【宏发分部甲】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(orgApi.deleteOrgApi).toHaveBeenCalledWith(21)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    // 删除后刷新机构树
    expect(orgApi.getOrgTreeApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('下属机构操作在非同企业时禁用', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 2,
      userName: '他企用户',
      loginCode: 'other',
      isAdmin: 1,
      entId: '999999999999'
    }
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'OrgTreePanel' }).vm.$emit('node-click', mockOrgTree[0])
    await flushPromises()

    const subBtn = wrapper.findAll('.org-switch-bar button').find((b) => b.text().includes('分部'))
    expect(subBtn!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('T-0063 返工：详情表与下属列表 state 空串渲染「-」而非「无效」', async () => {
    // 后端 Jackson null -> ""，Number('') === 0 为真，旧实现把空值误判为「无效」
    vi.spyOn(orgApi, 'getOrgInfoApi').mockResolvedValue({ ...mockOrgInfo, state: '' })
    vi.spyOn(orgApi, 'pageOrgApi').mockResolvedValue({
      list: [{ ...mockOrgSubList[0], state: '' }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    const wrapper = mount(SystemOrgView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findComponent({ name: 'OrgTreePanel' }).vm.$emit('node-click', mockOrgTree[0])
    await flushPromises()

    // 机构详情表：状态列落入 v-else 的「-」
    const infoTable = wrapper.findComponent({ name: 'OrgInfoTable' })
    expect(infoTable.text()).not.toContain('无效')
    expect(infoTable.findAll('td').some((cell) => cell.text() === '-')).toBe(true)

    // 下属分部列表：状态列同样落入「-」
    await wrapper
      .findAll('.org-switch-bar button')
      .find((b) => b.text().includes('分部'))!
      .trigger('click')
    await flushPromises()

    const subGrid = wrapper.findComponent({ name: 'OrgSubGrid' })
    expect(subGrid.text()).toContain('分部甲')
    expect(subGrid.text()).not.toContain('无效')
    expect(subGrid.findAll('td').some((cell) => cell.text() === '-')).toBe(true)
    wrapper.unmount()
  })
})
