/**
 * T-0016 视图与交互单元测试：企业开通、企业菜单分配、地域管理、系统日历与短信配置
 * 对照任务卡 §6 第 4 条；旧源码位置标注于各用例名（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * 覆盖：
 * 1. EntOpenView：初始契约传参、查询/重置、省市联动、弹窗打开与保存重查、启停删、重置密码、按钮显隐、分配菜单跳转
 * 2. EntAdminConfigDialog：LI-075 默认账号 ${shortName}_admin、标题笔误修复、entId 缺失拦截
 * 3. EntEditDialog：必填校验、LI-075 webSite 选填三态、编辑态城市回填、载荷 state/sort
 * 4. EntMenuConfigView：query 取参、菜单树加载与保存、LI-075 展开折叠不调废弃接口、返回
 * 5. SystemAreaView：省份挂载、懒加载、删除、顶级/子级/编辑载荷
 * 6. SystemCalendarView：LI-076 三个接口、12 月网格、令牌类名、节假日/调休保存、禁用与取消、切换年份
 * 7. SystemCalendarDayDialog：默认类别推导、取消设置仅本次会话新增可用
 * 8. WorkScheduleDialog：LI-076 必填校验、保存载荷、取消
 * 9. SystemSmsView：LI-076 按 seqId 勾选、批量/单行删除、新增、字典下拉
 * 10. SmsStaffSelectDialog：默认参数、姓名查询、行点击选中
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { AxiosHeaders } from 'axios'
import ElementPlus, { ElMessage, ElMessageBox, ElTree } from 'element-plus'
import { createRouter, createMemoryHistory } from 'vue-router'
import {
  captureLastApiPayload,
  createOaEmptyResultMock,
  installObjectUrlMock,
  mockElMessage,
  mockElMessageBoxConfirm
} from '../../../helpers'
import * as entConfigApi from '@/api/system/entConfig'
import * as fileApi from '@/api/file'
import * as staffApi from '@/api/staff'
import { httpClient } from '@/core/http/instance'
import { resetPlatformAdaptersForTest } from '@/core/platform'
import type { SmEntItem, SmsUserItem } from '@/api/system/entConfig'
import EntOpenView from '@/modules/system/ent-config/views/EntOpenView.vue'
import EntMenuConfigView from '@/modules/system/ent-config/views/EntMenuConfigView.vue'
import SystemAreaView from '@/modules/system/ent-config/views/SystemAreaView.vue'
import SystemCalendarView from '@/modules/system/ent-config/views/SystemCalendarView.vue'
import SystemSmsView from '@/modules/system/ent-config/views/SystemSmsView.vue'
import EntEditDialog from '@/modules/system/ent-config/components/EntEditDialog.vue'
import EntAdminConfigDialog from '@/modules/system/ent-config/components/EntAdminConfigDialog.vue'
import WorkScheduleDialog from '@/modules/system/ent-config/components/WorkScheduleDialog.vue'
import SystemCalendarDayDialog from '@/modules/system/ent-config/components/SystemCalendarDayDialog.vue'
import SmsStaffSelectDialog from '@/modules/system/ent-config/components/SmsStaffSelectDialog.vue'
import AreaEditDialog from '@/modules/system/ent-config/components/AreaEditDialog.vue'
import {
  buildYearMonths,
  getWeekdayOf
} from '@/modules/system/ent-config/composables/entConfigPure'

/* ------------------------------------------------------------------ 共享工具 */

/** 创建 T-0016 五条路由的最小内存路由（保证 router.push 可被断言） */
function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/system/open', name: 'SystemOpenEnt', component: { render: () => null } },
      { path: '/system/entmenu', name: 'SystemEntMenu', component: { render: () => null } },
      { path: '/system/area', name: 'SystemArea', component: { render: () => null } },
      { path: '/system/sysCalendar', name: 'SystemCalendar', component: { render: () => null } },
      { path: '/system/sms', name: 'SystemSms', component: { render: () => null } },
      // 兜底路由：避免内存路由初始地址无匹配告警
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

/**
 * OaDialog 默认 appendToBody=true，弹窗内容经 el-dialog Teleport 挂到 body，
 * 无法用 wrapper.find 查询，统一按标题取弹窗根元素
 */
function getDialogEl(title: string): HTMLElement {
  const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
    node.textContent?.includes(title)
  )
  const dialog = heading?.closest('.el-dialog, .el-overlay') as HTMLElement | null
  if (!dialog) throw new Error(`未找到标题包含「${title}」的弹窗`)
  return dialog
}

/** 取弹窗内指定文案的按钮（精确匹配，避免「取消」误中「取消设置」） */
function getDialogButton(dialog: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
    (node) => node.textContent?.trim() === text
  )
  if (!button) throw new Error(`弹窗内未找到「${text}」按钮`)
  return button
}

/** 按标题取弹窗组件（OaDialog 子树含 Teleport 内容，可按组件树查询） */
function findOaDialogByTitle(wrapper: VueWrapper, title: string) {
  const dialog = wrapper
    .findAllComponents({ name: 'OaDialog' })
    .find((node) => node.props('title') === title)
  if (!dialog) throw new Error(`未找到标题为「${title}」的弹窗组件`)
  return dialog
}

/** 取弹窗内指定 placeholder 的输入框（Teleport 内容，经 DOMWrapper 赋值） */
async function setDialogInput(dialog: HTMLElement, placeholder: string, value: string) {
  const input = dialog.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`)
  if (!input) throw new Error(`弹窗内未找到 placeholder 为「${placeholder}」的输入框`)
  await new DOMWrapper(input).setValue(value)
}

/** 清理弹窗 Teleport 残留与受保护媒体缓存，避免跨用例串扰 */
afterEach(() => {
  resetPlatformAdaptersForTest()
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/* ------------------------------------------------------------ 企业开通主视图 */

const mockEntRows: SmEntItem[] = [
  {
    entId: 1,
    fullName: '甲公司',
    shortName: '甲',
    areaName: '华北大区',
    province: '北京市',
    city: '北京市',
    entAddress: '某街道1号',
    sort: 10,
    state: 1,
    entLoginCode: '',
    sysLoginCode: ''
  },
  {
    entId: 2,
    fullName: '乙公司',
    shortName: '乙',
    sort: 20,
    state: 1,
    entLoginCode: 'entuser',
    entUserId: 99,
    sysLoginCode: 'admin'
  },
  {
    entId: 3,
    fullName: '丙公司',
    shortName: '丙',
    sort: 30,
    state: 0,
    entLoginCode: 'admin',
    entUserId: 98
  }
]

const mockProvinces = [
  { areaId: 110000, areaName: '北京市', areaCode: '110000', areaLevel: 1 },
  { areaId: 120000, areaName: '天津市', areaCode: '120000', areaLevel: 1 }
]

const mockCities = [{ areaId: 110100, areaName: '北京市辖区', upAreaId: 110000, areaLevel: 2 }]

describe('T-0016 视图单测：企业开通管理（EntOpenView，/system/open）', () => {
  let router: ReturnType<typeof createTestRouter>

  beforeEach(() => {
    vi.clearAllMocks()
    router = createTestRouter()
    vi.spyOn(entConfigApi, 'pageSmEntApi').mockResolvedValue({
      list: mockEntRows,
      total: 3,
      pageNo: 1,
      pageSize: 5,
      pages: 1
    })
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue(mockProvinces)
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue(mockCities)
    vi.spyOn(entConfigApi, 'enableSmEntApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'disableSmEntApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'deleteSmEntApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'resetEntPwdApi').mockResolvedValue(createOaEmptyResultMock())
    // 子弹窗（EntEditDialog / EntAdminConfigDialog）打开时用到的接口一并隔离
    vi.spyOn(entConfigApi, 'addSmEntApi').mockResolvedValue(101)
    vi.spyOn(entConfigApi, 'updateSmEntApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'getEntAreaDictApi').mockResolvedValue([
      { keyValue: 1, valueName: '华北大区' }
    ])
    vi.spyOn(entConfigApi, 'assignEntUserApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('初始加载按旧契约传参（entName/deleteMark:0/pageSize:5）并回显列表（旧 EntGrid.vue:79-87）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    expect(entConfigApi.pageSmEntApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 5, entName: '', deleteMark: 0 })
    )
    const text = wrapper.text()
    expect(text).toContain('甲公司')
    expect(text).toContain('乙公司')
    expect(text).toContain('已启用')
    expect(text).toContain('未启用')
    wrapper.unmount()
  })

  it('查询与重置联动分页参数（旧 EntGrid.vue:300-315）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper.find('input[placeholder="企业全称/简称/拼音"]').setValue('甲公司')
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')
    await flushPromises()
    expect(entConfigApi.pageSmEntApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ entName: '甲公司', pageNo: 1 })
    )

    await wrapper.find('.search-actions button.reset-btn').trigger('click')
    await flushPromises()
    expect(entConfigApi.pageSmEntApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ entName: '', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('省份切换联动城市下拉，listSubAreaApi 以 upAreaId 传参（旧 EntEdit.vue:36 @input=getCurCities）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const provinceSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    await provinceSelect.vm.$emit('change', 120000)
    await flushPromises()
    expect(entConfigApi.listSubAreaApi).toHaveBeenCalledWith(120000)

    // 城市下拉渲染联动结果
    const citySelect = wrapper.findAllComponents({ name: 'ElSelect' })[1]
    const cityOptions = citySelect.findAllComponents({ name: 'ElOption' })
    expect(cityOptions.map((node) => node.props('label'))).toContain('北京市辖区')
    wrapper.unmount()
  })

  it('添加/编辑弹窗打开并保存成功后按当前查询重查（旧 EntGrid.vue:327-361）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '添加')!
      .trigger('click')
    await flushPromises()
    const editDialog = wrapper.findComponent({ name: 'EntEditDialog' })
    expect(editDialog.props('modelValue')).toBe(true)
    expect(editDialog.props('entRow')).toBeNull()

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '编辑')!
      .trigger('click')
    await flushPromises()
    expect(editDialog.props('entRow')).toEqual(mockEntRows[0])

    const beforeCount = vi.mocked(entConfigApi.pageSmEntApi).mock.calls.length
    await editDialog.vm.$emit('saved', {})
    await flushPromises()
    expect(vi.mocked(entConfigApi.pageSmEntApi).mock.calls.length).toBeGreaterThan(beforeCount)
    wrapper.unmount()
  })

  it('停用/启用确认后调 disableSmEntApi/enableSmEntApi（旧 EntGrid.vue:285-303）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '停用')!
      .trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【甲公司】企业吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.disableSmEntApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '启用')!
      .trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定启用【丙公司】企业吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.enableSmEntApi).toHaveBeenCalledWith(3)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')
    wrapper.unmount()
  })

  it('删除确认后调 deleteSmEntApi 并重置查询回第 1 页（旧 EntGrid.vue:266-282）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '删除')!
      .trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除企业【甲公司】吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.deleteSmEntApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    await flushPromises()
    expect(entConfigApi.pageSmEntApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ entName: '', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('重置密码确认后调 resetEntPwdApi({ entId })（旧 EntGrid.vue:397-409）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '重置密码')!
      .trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定将企业【乙公司】企业管理员密码重置为初始密码(000000) 吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.resetEntPwdApi).toHaveBeenCalledWith({ entId: 2 })
    expect(ElMessage.success).toHaveBeenCalledWith('密码重置成功！')
    wrapper.unmount()
  })

  it('「分配账号」「重置密码」「分配菜单」按 entLoginCode/sysLoginCode 显隐（旧 EntGrid.vue:31-32,433-443）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const rowButtonTexts = wrapper
      .findAll('.row-actions')
      .map((node) =>
        Array.from(node.element.querySelectorAll('button')).map((button) =>
          button.textContent?.trim()
        )
      )
    // 未设管理员且非平台 admin：仅「分配账号」可见
    expect(rowButtonTexts[0]).toEqual(['编辑', '停用', '删除', '分配账号'])
    // 已设企业管理员且平台侧为 admin：「重置密码」「分配菜单」可见
    expect(rowButtonTexts[1]).toEqual(['编辑', '停用', '删除', '重置密码', '分配菜单'])
    // 企业管理员账号为 admin：不展示「分配菜单」
    expect(rowButtonTexts[2]).toEqual(['编辑', '启用', '删除', '重置密码'])
    wrapper.unmount()
  })

  it('「分配菜单」跳转 query 携带 entId 与 entUserId（旧 EntGrid.vue 经 vuex 传 smEnt，新实现改 query）', async () => {
    const wrapper = mount(EntOpenView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((node) => node.text() === '分配菜单')!
      .trigger('click')
    await flushPromises()
    const fullPath = router.currentRoute.value.fullPath
    expect(fullPath).toContain('entId=2')
    expect(fullPath).toContain('entUserId=99')
    wrapper.unmount()
  })
})

/* -------------------------------------------------- 企业管理员配置弹窗（LI-075） */

describe('T-0016 视图单测：企业管理员配置弹窗（EntAdminConfigDialog，LI-075）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'assignEntUserApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('未设置管理员时账号输入框预填 ${shortName}_admin 且标题含企业名（旧 EntAdminConfig.vue:68-69 formatField 笔误）', async () => {
    const wrapper = mount(EntAdminConfigDialog, {
      props: {
        modelValue: true,
        entRow: { entId: 9, fullName: '某某科技有限公司', shortName: '某某科技', entLoginCode: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const dialog = getDialogEl('分配账号')
    expect(dialog.querySelector('h2')?.textContent).toContain('分配账号【某某科技有限公司】')
    expect(dialog.querySelector('input')?.value).toBe('某某科技_admin')
    expect(dialog.textContent).toContain('该企业尚未设置管理员')
    expect(dialog.textContent).toContain('某某科技_admin')
    wrapper.unmount()
  })

  it('提交调 assignEntUserApi({ entId, loginCode }) 并关闭弹窗（后端 EntController.java:59-68）', async () => {
    const wrapper = mount(EntAdminConfigDialog, {
      props: {
        modelValue: true,
        entRow: { entId: 9, fullName: '某某科技有限公司', shortName: '某某科技', entLoginCode: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await setDialogInput(getDialogEl('分配账号'), '系统管理员账号,必填', 'custom_admin')
    getDialogButton(getDialogEl('分配账号'), '确定').click()
    await flushPromises()

    expect(entConfigApi.assignEntUserApi).toHaveBeenCalledWith({
      entId: 9,
      loginCode: 'custom_admin'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('操作成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
  })

  it('未修改时按默认账号 ${shortName}_admin 直接提交（LI-075）', async () => {
    const wrapper = mount(EntAdminConfigDialog, {
      props: {
        modelValue: true,
        entRow: { entId: 12, fullName: '丁氏集团', shortName: '丁氏', entLoginCode: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    getDialogButton(getDialogEl('分配账号'), '确定').click()
    await flushPromises()
    expect(entConfigApi.assignEntUserApi).toHaveBeenCalledWith({
      entId: 12,
      loginCode: '丁氏_admin'
    })
    wrapper.unmount()
  })

  it('已设置管理员时回填原账号', async () => {
    const wrapper = mount(EntAdminConfigDialog, {
      props: {
        modelValue: true,
        entRow: { entId: 13, fullName: '戊公司', shortName: '戊', entLoginCode: 'exist_code' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(getDialogEl('分配账号').querySelector('input')?.value).toBe('exist_code')
    wrapper.unmount()
  })

  it('entId 缺失时提示「未获取到您选择的企业,请重新选择！」且不提交（旧 EntAdminConfig.vue 提示语义）', async () => {
    const wrapper = mount(EntAdminConfigDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    getDialogButton(getDialogEl('分配账号'), '确定').click()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('未获取到您选择的企业,请重新选择！')
    expect(entConfigApi.assignEntUserApi).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue')).toBeFalsy()
    wrapper.unmount()
  })
})

/* -------------------------------------------------- 企业编辑弹窗（LI-075） */

describe('T-0016 视图单测：企业编辑弹窗（EntEditDialog，LI-075）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'addSmEntApi').mockResolvedValue(101)
    vi.spyOn(entConfigApi, 'updateSmEntApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue(mockProvinces)
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue(mockCities)
    vi.spyOn(entConfigApi, 'getEntAreaDictApi').mockResolvedValue([
      { keyValue: 1, valueName: '华北大区' },
      { keyValue: 2, valueName: '华南大区' }
    ])
    mockElMessage()
  })

  /** 按模板顺序：0 全称 / 1 简称 / 2 电话 / 3 联系人 / 4 邮箱 / 5 地址 / 6 官网 / 7 简介 */
  async function fillRequiredFields(wrapper: VueWrapper) {
    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    await inputs[0].find('input').setValue('某某科技有限公司')
    await inputs[1].find('input').setValue('某某科技')
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    // 模板顺序：0 大区 / 1 省份 / 2 城市
    await selects[1].vm.$emit('update:modelValue', 110000)
    await selects[2].vm.$emit('update:modelValue', 110100)
    await selects[0].vm.$emit('update:modelValue', 1)
  }

  it('必填校验依次拦截全称/简称/省份/城市/大区（旧 EntEdit.vue:97-183 rules）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const confirm = () => getDialogButton(getDialogEl('企业编辑'), '确定').click()

    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('企业全称不能为空')

    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    await inputs[0].find('input').setValue('某某科技有限公司')
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('企业简称不能为空')

    await inputs[1].find('input').setValue('某某科技')
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('所在省份不能为空')

    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    await selects[1].vm.$emit('update:modelValue', 110000)
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('所在城市不能为空')

    await selects[2].vm.$emit('update:modelValue', 110100)
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('所在大区不能为空')
    expect(entConfigApi.addSmEntApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-075：webSite 选填三态——空放行、非法 URL 拦截、合法通过（旧 EntEdit.vue:167-173）', async () => {
    // 空值放行
    const emptyWrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillRequiredFields(emptyWrapper)
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(entConfigApi.addSmEntApi).toHaveBeenCalledTimes(1)
    emptyWrapper.unmount()

    // 非法 URL 拦截
    vi.mocked(entConfigApi.addSmEntApi).mockClear()
    const invalidWrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillRequiredFields(invalidWrapper)
    await invalidWrapper.findAllComponents({ name: 'ElInput' })[6].find('input').setValue('abc.com')
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('官网地址必须以http开头')
    expect(entConfigApi.addSmEntApi).not.toHaveBeenCalled()
    invalidWrapper.unmount()

    // 合法 URL 通过
    vi.mocked(entConfigApi.addSmEntApi).mockClear()
    const validWrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillRequiredFields(validWrapper)
    await validWrapper
      .findAllComponents({ name: 'ElInput' })[6]
      .find('input')
      .setValue('http://a.com')
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(entConfigApi.addSmEntApi).toHaveBeenCalledTimes(1)
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    validWrapper.unmount()
  })

  it('LI-075：编辑态打开且带 provinceId 时自动加载城市下拉并回填 cityId（旧 EntEdit.vue:285 漏加载）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: {
        modelValue: true,
        entRow: {
          entId: 5,
          fullName: '甲公司',
          shortName: '甲',
          provinceId: 110000,
          cityId: 110100,
          area: 1,
          sort: 3,
          state: 1
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(entConfigApi.listSubAreaApi).toHaveBeenCalledWith(110000)
    const citySelect = wrapper.findAllComponents({ name: 'ElSelect' })[2]
    expect(citySelect.props('modelValue')).toBe(110100)
    const cityOptions = citySelect.findAllComponents({ name: 'ElOption' })
    expect(cityOptions.map((node) => node.props('label'))).toContain('北京市辖区')
    wrapper.unmount()
  })

  it('新增提交载荷 state 为 0/1、sort 为数字（旧 EntEdit.vue:333-339）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillRequiredFields(wrapper)
    // 默认启用（state=true → 提交 1）
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(entConfigApi.addSmEntApi).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: '某某科技有限公司',
        shortName: '某某科技',
        provinceId: 110000,
        cityId: 110100,
        area: 1,
        sort: 10,
        state: 1
      })
    )
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()

    // 停用后提交 state=0（先卸载上一个弹窗并清空调用记录，避免同标题弹窗串扰）
    vi.mocked(entConfigApi.addSmEntApi).mockClear()
    const disabledWrapper = mount(EntEditDialog, {
      props: { modelValue: true, entRow: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillRequiredFields(disabledWrapper)
    await disabledWrapper
      .findAllComponents({ name: 'ElSwitch' })[0]
      .vm.$emit('update:modelValue', false)
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(entConfigApi.addSmEntApi).toHaveBeenCalledTimes(1)
    expect(entConfigApi.addSmEntApi).toHaveBeenLastCalledWith(expect.objectContaining({ state: 0 }))
    disabledWrapper.unmount()
  })

  it('编辑提交走 updateSmEntApi 且载荷带 entId（旧 EntGrid.vue:327-361 分支）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: {
        modelValue: true,
        entRow: {
          entId: 5,
          fullName: '甲公司',
          shortName: '甲',
          provinceId: 110000,
          cityId: 110100,
          area: 1,
          sort: 3,
          state: 1
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()
    expect(entConfigApi.updateSmEntApi).toHaveBeenCalledWith(
      expect.objectContaining({ entId: 5, fullName: '甲公司', sort: 3, state: 1 })
    )
    expect(entConfigApi.addSmEntApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
    wrapper.unmount()
  })

  it('弹窗关闭后以新增态重开全量重置，不残留上一条企业的 entId 与表单值（T-0063 铁律五）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: {
        modelValue: true,
        entRow: {
          entId: 5,
          fullName: '甲公司',
          shortName: '甲',
          provinceId: 110000,
          cityId: 110100,
          area: 1,
          sort: 3,
          state: 1
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 关闭后以新增态重开（editingUser 置空）
    await wrapper.setProps({ modelValue: false, entRow: null })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const dialog = getDialogEl('企业编辑')
    const fullNameInput = dialog.querySelector<HTMLInputElement>(
      'input[placeholder="企业全称,必填"]'
    )
    const shortNameInput = dialog.querySelector<HTMLInputElement>(
      'input[placeholder="企业简称,必填"]'
    )
    expect((fullNameInput as HTMLInputElement).value).toBe('')
    expect((shortNameInput as HTMLInputElement).value).toBe('')

    // 空表单提交被首个必填项拦截，证明 entId 等无残留（不会误走 update 分支）
    getDialogButton(dialog, '确定').click()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('企业全称不能为空')
    expect(entConfigApi.addSmEntApi).not.toHaveBeenCalled()
    expect(entConfigApi.updateSmEntApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('P0-2：编辑关闭后以新增态提交必走 addSmEntApi 且载荷不含 entId（铁律五全字段重置）', async () => {
    const wrapper = mount(EntEditDialog, {
      props: {
        modelValue: true,
        entRow: {
          entId: 5,
          fullName: '甲公司',
          shortName: '甲',
          provinceId: 110000,
          cityId: 110100,
          area: 1,
          sort: 3,
          state: 1
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 关闭后以新增态重开（entRow 置空）
    await wrapper.setProps({ modelValue: false, entRow: null })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 填满必填项后提交，验证不会因残留 entId 误走 updateSmEntApi
    await fillRequiredFields(wrapper)
    getDialogButton(getDialogEl('企业编辑'), '确定').click()
    await flushPromises()

    expect(entConfigApi.addSmEntApi).toHaveBeenCalledTimes(1)
    expect(entConfigApi.updateSmEntApi).not.toHaveBeenCalled()
    const payload = captureLastApiPayload(vi.mocked(entConfigApi.addSmEntApi))
    expect(payload.entId).toBeUndefined()
    wrapper.unmount()
  })

  it('M5：LOGO 预览改走 useProtectedFileObjectUrl（Header token Blob），支持打开/上传/重开重置', async () => {
    const requestSpy = vi.spyOn(httpClient, 'request').mockImplementation(async (config) => ({
      data: new Blob(['img'], { type: 'image/png' }),
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'image/png' },
      config: { ...config, headers: new AxiosHeaders() }
    }))
    const objectUrlMock = installObjectUrlMock('blob:ent-logo-')
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([
      { fileId: 888, fileName: 'new-logo.png', filePath: '/logo/new.png' }
    ])

    try {
      const wrapper = mount(EntEditDialog, {
        props: {
          modelValue: true,
          entRow: {
            entId: 5,
            fullName: '甲公司',
            shortName: '甲',
            provinceId: 110000,
            cityId: 110100,
            area: 1,
            logoId: 42,
            sort: 3,
            state: 1
          }
        },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      // 打开编辑态：按受保护 /dlid/42/1 Blob 通道拉取并展示 ObjectURL，严禁 URL ?token=
      expect(requestSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'GET',
          url: '/dlid/42/1',
          responseType: 'blob'
        })
      )
      const img = getDialogEl('企业编辑').querySelector<HTMLImageElement>('img.logo-preview')
      expect(img).toBeTruthy()
      expect(img?.getAttribute('src')).toBe('blob:ent-logo-1')
      expect(img?.getAttribute('src')).not.toContain('token=')

      // 上传新 LOGO 后响应式切换至新 fileId 对应的受保护 ObjectURL
      const uploadComp = wrapper.findComponent({ name: 'ElUpload' })
      const onChange = uploadComp.props('onChange') as (file: { raw?: File }) => Promise<void>
      await onChange({ raw: new File(['png'], 'new-logo.png', { type: 'image/png' }) })
      await flushPromises()
      expect(requestSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'GET',
          url: '/dlid/888/1',
          responseType: 'blob'
        })
      )
      expect(
        getDialogEl('企业编辑')
          .querySelector<HTMLImageElement>('img.logo-preview')
          ?.getAttribute('src')
      ).toBe('blob:ent-logo-2')

      // 关闭并以新增态重开：LOGO 预览立即清空，无残留图片
      await wrapper.setProps({ modelValue: false, entRow: null })
      await wrapper.setProps({ modelValue: true })
      await flushPromises()
      expect(getDialogEl('企业编辑').querySelector('img.logo-preview')).toBeNull()
      expect(objectUrlMock.createSpy).toHaveBeenCalledTimes(2)

      wrapper.unmount()
    } finally {
      objectUrlMock.restore()
      requestSpy.mockRestore()
    }
  })
})

/* ---------------------------------------- 企业菜单分配视图（/system/entmenu，LI-075） */

const mockEntMenuTree = [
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

describe('T-0016 视图单测：企业菜单分配（EntMenuConfigView，LI-075）', () => {
  let router: ReturnType<typeof createTestRouter>

  beforeEach(() => {
    vi.clearAllMocks()
    router = createTestRouter()
    vi.spyOn(entConfigApi, 'getSmEntInfoApi').mockResolvedValue({
      entId: 7,
      fullName: '丁公司',
      entLoginCode: 'entuser'
    })
    vi.spyOn(entConfigApi, 'listEntUserMenuApi').mockResolvedValue(mockEntMenuTree)
    vi.spyOn(entConfigApi, 'saveEntUserMenuApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('从 query 取 entId/entUserId 并回显企业信息与菜单树（旧 EntMenuConfig.vue:178-215）', async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    expect(entConfigApi.getSmEntInfoApi).toHaveBeenCalledWith('7')
    expect(entConfigApi.listEntUserMenuApi).toHaveBeenCalledWith({ entId: '7', entUserId: '99' })
    const text = wrapper.text()
    expect(text).toContain('丁公司【系统管理员：entuser】')
    expect(text).toContain('系统管理')
    expect(text).toContain('角色管理')
    expect(text).toContain('系统菜单')
    wrapper.unmount()
  })

  it('已授权菜单经 default-checked-keys 回显真实勾选态：全选 [11]、半选父 [1]（el-tree 不读 data.checked）', async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const tree = wrapper.findComponent(ElTree)
    // 默认勾选键只收 checked 为真的叶子节点；父节点 1 的全选/半选由 el-tree 自动计算
    expect(tree.props('defaultCheckedKeys')).toEqual([11])
    const checkedIds = tree.vm.getCheckedNodes().map((n) => Number(Reflect.get(n, 'menuId')))
    const halfCheckedIds = tree.vm
      .getHalfCheckedNodes()
      .map((n) => Number(Reflect.get(n, 'menuId')))
    expect(checkedIds).toEqual([11])
    expect(halfCheckedIds).toEqual([1])
    wrapper.unmount()
  })

  it('保存时按真实勾选态提交 menuIds：全选 + 半选（11,1），不含未勾选的 12 与 2（旧 EntMenuConfig.vue:227-247）', async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('.panel-toolbar button')
      .find((node) => node.text() === '保存')!
      .trigger('click')
    await flushPromises()
    expect(entConfigApi.saveEntUserMenuApi).toHaveBeenCalledWith({
      entId: '7',
      entUserId: '99',
      menuIds: '11,1'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('配置成功！')
    wrapper.unmount()
  })

  it('LI-075：全部展开/全部折叠不调用 listEntUserMenu 相关接口（旧 EntMenuConfig.vue:302-329 废弃 listEntRoleMenu）', async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()
    expect(vi.mocked(entConfigApi.listEntUserMenuApi).mock.calls.length).toBe(1)

    await wrapper
      .findAll('.panel-toolbar button')
      .find((node) => node.text() === '全部展开')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .findAll('.panel-toolbar button')
      .find((node) => node.text() === '全部折叠')!
      .trigger('click')
    await flushPromises()

    expect(vi.mocked(entConfigApi.listEntUserMenuApi).mock.calls.length).toBe(1)
    // 新 API 层不存在废弃的 listEntRoleMenu 接口（源码级约束）
    expect('listEntRoleMenuApi' in entConfigApi).toBe(false)
    wrapper.unmount()
  })

  it('无 entUserId 时展示「系统菜单【未获取到企业管理员用户】」且不加载菜单树', async () => {
    router.push('/system/entmenu?entId=7')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    expect(wrapper.text()).toContain('系统菜单【未获取到企业管理员用户】')
    expect(entConfigApi.listEntUserMenuApi).not.toHaveBeenCalled()
    const saveBtn = wrapper.findAll('.panel-toolbar button').find((node) => node.text() === '保存')
    expect(saveBtn!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it("「返回」触发 router.replace('/system/open')（旧 EntMenuConfig.vue:332-335 goBack）", async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((node) => node.text() === '返回')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/system/open')
    wrapper.unmount()
  })

  it('P1-2a：同路由仅切换 query 的 entId/entUserId 时重置并重查（不残留上一企业菜单树）', async () => {
    router.push('/system/entmenu?entId=7&entUserId=99')
    await router.isReady()
    const wrapper = mount(EntMenuConfigView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()
    expect(entConfigApi.listEntUserMenuApi).toHaveBeenLastCalledWith({
      entId: '7',
      entUserId: '99'
    })
    const infoCallsBefore = vi.mocked(entConfigApi.getSmEntInfoApi).mock.calls.length

    // 同路由仅改 query（组件实例不销毁，模拟从企业列表连续分配不同企业菜单）
    await router.push('/system/entmenu?entId=8&entUserId=88')
    await flushPromises()

    expect(vi.mocked(entConfigApi.getSmEntInfoApi).mock.calls.length).toBeGreaterThan(
      infoCallsBefore
    )
    expect(entConfigApi.getSmEntInfoApi).toHaveBeenLastCalledWith('8')
    expect(entConfigApi.listEntUserMenuApi).toHaveBeenLastCalledWith({
      entId: '8',
      entUserId: '88'
    })
    wrapper.unmount()
  })
})

/* -------------------------------------------------- 地域管理视图（/system/area） */

describe('T-0016 视图单测：地域管理（SystemAreaView，/system/area）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue(mockProvinces)
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue(mockCities)
    vi.spyOn(entConfigApi, 'removeAreaApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'saveAreaApi').mockResolvedValue(201)
    vi.spyOn(entConfigApi, 'updateAreaApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  /** 挂载并等待懒加载树渲染出省份 */
  async function mountAreaView() {
    const wrapper = mount(SystemAreaView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await nextTick()
    await flushPromises()
    return wrapper
  }

  it('listProvinceApi 加载省份并挂到「系统区域」根节点（旧 Area.vue:114-124）', async () => {
    const wrapper = await mountAreaView()
    expect(entConfigApi.listProvinceApi).toHaveBeenCalled()
    const text = wrapper.text()
    expect(text).toContain('系统区域')
    expect(text).toContain('北京市')
    expect(text).toContain('天津市')
    wrapper.unmount()
  })

  it('节点展开懒加载 listSubAreaApi({ upAreaId })（旧 Area.vue:239-253 loadSubNodes）', async () => {
    const wrapper = await mountAreaView()
    const tree = wrapper.findComponent(ElTree)
    const store: unknown = Reflect.get(tree.vm, 'store')
    const root: unknown = store && typeof store === 'object' ? Reflect.get(store, 'root') : null
    const rootChildren: unknown =
      root && typeof root === 'object' ? Reflect.get(root, 'childNodes') : null
    const systemRoot: unknown = Array.isArray(rootChildren) ? rootChildren[0] : null
    const provinceNodes: unknown =
      systemRoot && typeof systemRoot === 'object' ? Reflect.get(systemRoot, 'childNodes') : null
    // store.root.childNodes[0] 为「系统区域」，其下挂省份
    const provinceNode: unknown = Array.isArray(provinceNodes) ? provinceNodes[0] : null
    const expandFn: unknown =
      provinceNode && typeof provinceNode === 'object' ? Reflect.get(provinceNode, 'expand') : null
    expect(typeof expandFn).toBe('function')
    if (typeof expandFn === 'function') {
      expandFn.call(provinceNode)
    }
    await flushPromises()

    expect(entConfigApi.listSubAreaApi).toHaveBeenCalledWith(110000)
    expect(wrapper.text()).toContain('北京市辖区')
    wrapper.unmount()
  })

  it('删除确认后调 removeAreaApi({ areaId })（旧 Area.vue:141-153）', async () => {
    const wrapper = await mountAreaView()
    await wrapper.findAll('.el-tree-node')[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    const deleteBtn = wrapper.findAll('button').find((node) => node.text() === '删除')
    expect(deleteBtn!.attributes('disabled')).toBeUndefined()
    await deleteBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除区域【北京市】吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.removeAreaApi).toHaveBeenCalledWith(110000)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('新增顶级弹窗标题为「区域编辑【顶级区域】」且提交载荷 upAreaId=0、areaLevel=1（旧 Area.vue:128-138,185-199）', async () => {
    const wrapper = await mountAreaView()
    await wrapper
      .findAll('button')
      .find((node) => node.text() === '添加顶级')!
      .trigger('click')
    await flushPromises()

    const dialog = getDialogEl('区域编辑')
    expect(dialog.querySelector('h2')?.textContent).toContain('区域编辑【顶级区域】')
    // 顶级新增：addType=top 且无选中节点
    const areaDialog = wrapper.findComponent({ name: 'AreaEditDialog' })
    expect(areaDialog.props('addType')).toBe('top')
    expect(areaDialog.props('selectedArea')).toBeNull()
    await setDialogInput(dialog, '区域名称,必填', '测试省')
    getDialogButton(dialog, '确定').click()
    await flushPromises()

    expect(entConfigApi.saveAreaApi).toHaveBeenCalledWith(
      expect.objectContaining({ areaName: '测试省', upAreaId: 0, areaLevel: 1 })
    )
    wrapper.unmount()
  })

  it('新增子级弹窗标题区分上级且提交载荷 upAreaId=选中节点、areaLevel=2（旧 Area.vue:185-199）', async () => {
    const wrapper = await mountAreaView()
    await wrapper.findAll('.el-tree-node')[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((node) => node.text() === '添加子级')!
      .trigger('click')
    await flushPromises()

    const dialog = getDialogEl('区域编辑')
    expect(dialog.querySelector('h2')?.textContent).toContain('区域编辑【上级区域：北京市】')
    // 子级新增：addType=sub 且 selectedArea 为选中节点
    const areaDialog = wrapper.findComponent({ name: 'AreaEditDialog' })
    expect(areaDialog.props('addType')).toBe('sub')
    expect(areaDialog.props('selectedArea')).toMatchObject({ areaId: 110000, areaName: '北京市' })
    await setDialogInput(dialog, '区域名称,必填', '测试市')
    getDialogButton(dialog, '确定').click()
    await flushPromises()

    expect(entConfigApi.saveAreaApi).toHaveBeenCalledWith(
      expect.objectContaining({ areaName: '测试市', upAreaId: 110000, areaLevel: 2 })
    )
    wrapper.unmount()
  })

  it('编辑提交走 updateAreaApi 且载荷带 areaId（旧 Area.vue:156-165）', async () => {
    const wrapper = await mountAreaView()
    await wrapper.findAll('.el-tree-node')[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((node) => node.text() === '编辑')!
      .trigger('click')
    await flushPromises()

    const dialog = getDialogEl('区域编辑')
    // 编辑传选中节点拷贝且 addType 为 top，标题仍为顶级区域
    expect(dialog.querySelector('h2')?.textContent).toContain('区域编辑【顶级区域】')
    expect(dialog.querySelector('input')?.value).toBe('北京市')
    const areaDialog = wrapper.findComponent({ name: 'AreaEditDialog' })
    expect(areaDialog.props('addType')).toBe('top')
    expect(areaDialog.props('areaRow')).toMatchObject({ areaId: 110000, areaName: '北京市' })
    getDialogButton(dialog, '确定').click()
    await flushPromises()

    expect(entConfigApi.updateAreaApi).toHaveBeenCalledWith(
      expect.objectContaining({ areaId: 110000, areaName: '北京市' })
    )
    expect(entConfigApi.saveAreaApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ------------------------------- 地域编辑弹窗（P0-2 铁律五：新增态主键必为空） */

describe('T-0016 视图单测：地域编辑弹窗（AreaEditDialog，P0-2 铁律五）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'saveAreaApi').mockResolvedValue(201)
    vi.spyOn(entConfigApi, 'updateAreaApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('P0-2：编辑关闭后以新增态提交必走 saveAreaApi 且载荷不含 areaId', async () => {
    const wrapper = mount(AreaEditDialog, {
      props: {
        modelValue: true,
        areaRow: {
          areaId: 110000,
          areaName: '北京市',
          areaCode: '110000',
          upAreaId: 0,
          areaLevel: 1,
          sort: 1,
          state: 1
        },
        addType: 'top',
        selectedArea: null
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 关闭后以新增态重开（areaRow 置空）
    await wrapper.setProps({ modelValue: false, areaRow: null })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const dialog = getDialogEl('区域编辑')
    await setDialogInput(dialog, '区域名称,必填', '测试新省')
    getDialogButton(dialog, '确定').click()
    await flushPromises()

    expect(entConfigApi.saveAreaApi).toHaveBeenCalledTimes(1)
    expect(entConfigApi.updateAreaApi).not.toHaveBeenCalled()
    const payload = captureLastApiPayload(vi.mocked(entConfigApi.saveAreaApi))
    expect(payload.areaId).toBeUndefined()
    wrapper.unmount()
  })
})

/* ------------------------------------- 系统日历视图（/system/sysCalendar，LI-076） */

/** 当前年份（被测视图以 new Date().getFullYear() 初始化） */
const CALENDAR_YEAR = new Date().getFullYear()
const festivalDate = `${CALENDAR_YEAR}-01-01`

/** 1 月前 4 个周末日（避开已设为法定节假日的 01-01） */
const januaryWeekends = (() => {
  const days: string[] = []
  for (let day = 1; day <= 31 && days.length < 4; day += 1) {
    const key = `${CALENDAR_YEAR}-01-${String(day).padStart(2, '0')}`
    if (key !== festivalDate && (getWeekdayOf(key) === 0 || getWeekdayOf(key) === 6)) {
      days.push(key)
    }
  }
  return days
})()
const weekendWorkDate = januaryWeekends[0]
const plainWeekendDate = januaryWeekends[1]

/** 1 月第一个普通工作日（避开法定节假日） */
const workdayDate = (() => {
  for (let day = 1; day <= 31; day += 1) {
    const key = `${CALENDAR_YEAR}-01-${String(day).padStart(2, '0')}`
    if (key !== festivalDate && getWeekdayOf(key) !== 0 && getWeekdayOf(key) !== 6) return key
  }
  return `${CALENDAR_YEAR}-01-05`
})()

/** 按 buildYearMonths 的网格顺序定位某一天的格子 */
function findDayCell(wrapper: VueWrapper, date: string): DOMWrapper<Element> {
  const [year, month] = date.split('-').map(Number)
  const flatDays = buildYearMonths(year)[month - 1].weeks.flat()
  const index = flatDays.findIndex((item) => item.date === date)
  return wrapper.findAll('.month-card')[month - 1].findAll('.day-cell')[index]
}

describe('T-0016 视图单测：系统日历（SystemCalendarView，LI-076）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'getThisYearFestivalApi').mockResolvedValue([
      { date: festivalDate, note: '元旦' }
    ])
    vi.spyOn(entConfigApi, 'getThisYearWeekendWorkDayApi').mockResolvedValue([
      { date: weekendWorkDate, note: '周末补班' }
    ])
    vi.spyOn(entConfigApi, 'getWorkScheduleTimesApi').mockResolvedValue({
      season: 1,
      effectiveDate: '05-01',
      endDate: '09-30',
      morningStartTime: '08:00',
      morningEndTime: '12:00',
      afternoonStartTime: '13:30',
      afternoonEndTime: '17:30'
    })
    vi.spyOn(entConfigApi, 'saveFestivalApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'saveWeekendWorkDayApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('进入页面调节假日/调休上班/当前排班三个接口并渲染 12 个月网格（旧 SysCalendar.vue:315-327）', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(entConfigApi.getThisYearFestivalApi).toHaveBeenCalled()
    expect(entConfigApi.getThisYearWeekendWorkDayApi).toHaveBeenCalled()
    expect(entConfigApi.getWorkScheduleTimesApi).toHaveBeenCalled()
    expect(wrapper.text()).toContain('夏令时')
    expect(wrapper.findAll('.month-card')).toHaveLength(12)
    expect(wrapper.text()).toContain('1月')
    expect(wrapper.text()).toContain('12月')
    wrapper.unmount()
  })

  it('LI-076：节假日格与调休上班格按令牌类名 kind-festival/kind-weekendWork 区分、备注上屏且不用 DOM 上色（旧 SysCalendar.vue getHoliday 上色写法已废弃）', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const festivalCell = findDayCell(wrapper, festivalDate)
    expect(festivalCell.classes()).toContain('kind-festival')
    const workCell = findDayCell(wrapper, weekendWorkDate)
    expect(workCell.classes()).toContain('kind-weekendWork')

    const text = wrapper.text()
    expect(text).toContain('元旦')
    expect(text).toContain('周末补班')

    // 响应式令牌渲染：日期格一律无 style 属性（不出现 background-color 硬编码上色）
    wrapper.findAll('.day-cell').forEach((cell) => {
      expect(cell.attributes('style')).toBeUndefined()
    })
    wrapper.unmount()
  })

  it('点击工作日 → 弹窗确定 → 「保存设置」调 saveFestivalApi({ year, date, note })（旧 SysCalendar.vue:539-577）', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await findDayCell(wrapper, workdayDate).trigger('click')
    await flushPromises()
    const dayDialog = getDialogEl('设置日期')
    await setDialogInput(dayDialog, '请输入备注信息', '测试节假日')
    getDialogButton(dayDialog, '确定').click()
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((node) => node.text() === '保存设置')
    expect(saveBtn!.attributes('disabled')).toBeUndefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(entConfigApi.saveFestivalApi).toHaveBeenCalledWith({
      year: String(CALENDAR_YEAR),
      date: workdayDate,
      note: '测试节假日'
    })
    // 周末调休上班列表仍按工作副本全量保存（接口幂等），但绝不包含刚新增的工作日
    expect(entConfigApi.saveWeekendWorkDayApi).not.toHaveBeenCalledWith(
      expect.objectContaining({ date: workdayDate })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')
    wrapper.unmount()
  })

  it('点击周末 → 弹窗确定 → 「保存设置」调 saveWeekendWorkDayApi({ year, date, note })', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await findDayCell(wrapper, plainWeekendDate).trigger('click')
    await flushPromises()
    const dayDialog = getDialogEl('设置日期')
    await setDialogInput(dayDialog, '请输入备注信息', '测试调休')
    getDialogButton(dayDialog, '确定').click()
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((node) => node.text() === '保存设置')
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(entConfigApi.saveWeekendWorkDayApi).toHaveBeenCalledWith({
      year: String(CALENDAR_YEAR),
      date: plainWeekendDate,
      note: '测试调休'
    })
    wrapper.unmount()
  })

  it('无变更时「保存设置」禁用（LI-076：变更判断基于工作副本与原快照）', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((node) => node.text() === '保存设置')
    expect(saveBtn!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('「取消」关闭弹窗且不调用任何保存接口（LI-076 补齐旧代码缺失的取消回滚语义）', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await findDayCell(wrapper, workdayDate).trigger('click')
    await flushPromises()
    const dayDialog = getDialogEl('设置日期')
    getDialogButton(dayDialog, '取消').click()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'SystemCalendarDayDialog' }).props('modelValue')).toBe(
      false
    )
    expect(entConfigApi.saveFestivalApi).not.toHaveBeenCalled()
    expect(entConfigApi.saveWeekendWorkDayApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('切换年份重新拉取节假日与周末调休上班两个列表', async () => {
    const wrapper = mount(SystemCalendarView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findAll('.year-switch button')[1].trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(`${CALENDAR_YEAR + 1}年`)
    expect(vi.mocked(entConfigApi.getThisYearFestivalApi).mock.calls.length).toBe(2)
    expect(vi.mocked(entConfigApi.getThisYearWeekendWorkDayApi).mock.calls.length).toBe(2)
    wrapper.unmount()
  })
})

/* ------------------------------------- 设置日期弹窗（SystemCalendarDayDialog） */

describe('T-0016 视图单测：设置日期弹窗（SystemCalendarDayDialog，LI-076）', () => {
  const dayMaps = {
    festivalMap: { '2026-01-01': '元旦' },
    weekendWorkMap: { '2026-01-03': '周末补班' }
  }

  /** 2026-01-05 为周一（普通工作日），2026-01-04 为周日（普通周末） */
  async function mountDayDialog(overrides: {
    date: string
    isPersisted?: boolean
    canCancelSetting?: boolean
  }) {
    const wrapper = mount(SystemCalendarDayDialog, {
      props: {
        modelValue: true,
        maps: dayMaps,
        isPersisted: overrides.isPersisted ?? false,
        canCancelSetting: overrides.canCancelSetting ?? false,
        date: overrides.date
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    return wrapper
  }

  it('日期类别默认值按当前态推导：普通工作日/已节假日→节假日，普通周末/已调休→调休上班（LI-076）', async () => {
    const workdayWrapper = await mountDayDialog({ date: '2026-01-05' })
    expect(workdayWrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(0)
    workdayWrapper.unmount()

    const festivalWrapper = await mountDayDialog({ date: '2026-01-01' })
    expect(festivalWrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(0)
    expect(
      (
        getDialogEl('设置日期').querySelector(
          'input[placeholder="请输入备注信息"]'
        ) as HTMLInputElement | null
      )?.value
    ).toBe('元旦')
    festivalWrapper.unmount()

    const weekendWrapper = await mountDayDialog({ date: '2026-01-04' })
    expect(weekendWrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(1)
    weekendWrapper.unmount()

    const weekendWorkWrapper = await mountDayDialog({ date: '2026-01-03' })
    expect(weekendWorkWrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(1)
    weekendWorkWrapper.unmount()
  })

  it('「取消设置」仅本次会话新增条目可用，is-persisted 为 true 时禁用并给出说明（LI-076）', async () => {
    const persistedWrapper = await mountDayDialog({
      date: '2026-01-01',
      isPersisted: true,
      canCancelSetting: false
    })
    const cancelBtn = persistedWrapper
      .findAllComponents({ name: 'ElButton' })
      .find((node) => node.text() === '取消设置')
    expect(cancelBtn!.attributes('disabled')).toBeDefined()
    expect(getDialogEl('设置日期').textContent).toContain('已保存的设置暂不支持取消')
    persistedWrapper.unmount()

    const addedWrapper = await mountDayDialog({
      date: '2026-01-05',
      isPersisted: false,
      canCancelSetting: true
    })
    const addedBtn = addedWrapper
      .findAllComponents({ name: 'ElButton' })
      .find((node) => node.text() === '取消设置')
    expect(addedBtn!.attributes('disabled')).toBeUndefined()
    await addedBtn!.trigger('click')
    await flushPromises()
    expect(addedWrapper.emitted('cancel-setting')).toBeTruthy()
    expect(addedWrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    addedWrapper.unmount()
  })

  it('确定写入所选类别与备注，取消仅关闭不写入（LI-076）', async () => {
    const wrapper = await mountDayDialog({ date: '2026-01-05' })
    await setDialogInput(getDialogEl('设置日期'), '请输入备注信息', '备注甲')
    getDialogButton(getDialogEl('设置日期'), '确定').click()
    await flushPromises()
    expect(wrapper.emitted('confirm')?.[0][0]).toEqual({
      date: '2026-01-05',
      type: 0,
      note: '备注甲'
    })

    getDialogButton(getDialogEl('设置日期'), '取消').click()
    await flushPromises()
    expect(wrapper.emitted('confirm')?.length).toBe(1)
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([false])
    wrapper.unmount()
  })
})

/* ------------------------------------- 工作时间设置弹窗（WorkScheduleDialog，LI-076） */

describe('T-0016 视图单测：工作时间设置弹窗（WorkScheduleDialog，LI-076）', () => {
  const summerValues = {
    effectiveDate: '05-01',
    endDate: '09-30',
    times: ['08:00', '12:00', '13:30', '17:30']
  }
  const winterValues = {
    effectiveDate: '10-01',
    endDate: '04-30',
    times: ['08:30', '12:00', '13:00', '18:00']
  }

  /** 模板顺序：日期选择器 4 个（夏令时起/止、冬令时起/止），时间下拉 8 个（夏 4 + 冬 4） */
  async function fillSeason(wrapper: VueWrapper, season: 0 | 1, values: typeof summerValues) {
    const datePickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    const dateOffset = season === 0 ? 0 : 2
    const selectOffset = season === 0 ? 0 : 4
    await datePickers[dateOffset].vm.$emit('update:modelValue', values.effectiveDate)
    await datePickers[dateOffset + 1].vm.$emit('update:modelValue', values.endDate)
    values.times.forEach((time, index) => {
      selects[selectOffset + index].vm.$emit('update:modelValue', time)
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'getWorkScheduleInfoApi').mockResolvedValue([])
    vi.spyOn(entConfigApi, 'saveWorkScheduleApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('打开时拉取当前上下班时间配置', async () => {
    const wrapper = mount(WorkScheduleDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(entConfigApi.getWorkScheduleInfoApi).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('10 字段缺任一项时提示「夏令时/冬令时…不能为空」且不调 saveWorkScheduleApi（LI-076）', async () => {
    const wrapper = mount(WorkScheduleDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const confirm = () => getDialogButton(getDialogEl('工作时间设置'), '确定').click()

    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('夏令时开始日期不能为空')

    await fillSeason(wrapper, 0, summerValues)
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('冬令时开始日期不能为空')

    await fillSeason(wrapper, 1, { ...winterValues, times: ['08:30', '12:00', '13:00', ''] })
    confirm()
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith('冬令时下午下班时间不能为空')
    expect(entConfigApi.saveWorkScheduleApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('补齐后保存调 saveWorkScheduleApi，载荷为夏/冬令时两条、时间 HH:mm:00、日期 MM-dd（任务卡 §3.2）', async () => {
    const wrapper = mount(WorkScheduleDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillSeason(wrapper, 0, summerValues)
    await fillSeason(wrapper, 1, winterValues)

    getDialogButton(getDialogEl('工作时间设置'), '确定').click()
    await flushPromises()
    expect(entConfigApi.saveWorkScheduleApi).toHaveBeenCalledWith([
      {
        season: 1,
        effectiveDate: '05-01',
        endDate: '09-30',
        morningStartTime: '08:00:00',
        morningEndTime: '12:00:00',
        afternoonStartTime: '13:30:00',
        afternoonEndTime: '17:30:00'
      },
      {
        season: 2,
        effectiveDate: '10-01',
        endDate: '04-30',
        morningStartTime: '08:30:00',
        morningEndTime: '12:00:00',
        afternoonStartTime: '13:00:00',
        afternoonEndTime: '18:00:00'
      }
    ])
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
  })

  it('「取消」仅关闭弹窗不保存（LI-076 补齐旧代码 @cancel=onCancel 未定义问题）', async () => {
    const wrapper = mount(WorkScheduleDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await fillSeason(wrapper, 0, summerValues)
    await fillSeason(wrapper, 1, winterValues)

    getDialogButton(getDialogEl('工作时间设置'), '取消').click()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    expect(entConfigApi.saveWorkScheduleApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ------------------------------------- 短信配置视图（/system/sms，LI-076） */

const mockSmsRows: SmsUserItem[] = [
  {
    seqId: 101,
    userId: 7,
    userName: '张三',
    smsType: 1,
    smsTypeName: '节日祝福',
    orgName: '综合部'
  },
  {
    seqId: 102,
    userId: 7,
    userName: '张三',
    smsType: 2,
    smsTypeName: '会议通知',
    orgName: '综合部'
  },
  {
    seqId: 103,
    userId: 8,
    userName: '李四',
    smsType: 1,
    smsTypeName: '节日祝福',
    orgName: '财务部'
  }
]

describe('T-0016 视图单测：短信配置（SystemSmsView，LI-076）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(entConfigApi, 'pageSmsUserApi').mockResolvedValue({
      list: mockSmsRows,
      total: 3,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(entConfigApi, 'getSmsTypeDictApi').mockResolvedValue([
      { keyValue: 1, valueName: '节日祝福' },
      { keyValue: 2, valueName: '会议通知' }
    ])
    vi.spyOn(entConfigApi, 'addSmsUserApi').mockResolvedValue(401)
    vi.spyOn(entConfigApi, 'deleteSmsUserApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(entConfigApi, 'pageSmsStaffApi').mockResolvedValue({
      list: [
        { staffId: 1, staffName: '张三', orgName: '综合部', mobile: '13800000000', userId: 7 },
        { staffId: 2, staffName: '李四', orgName: '财务部', mobile: '13900000000', userId: 8 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 5,
      pages: 1
    })
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('初始 pageSmsUserApi 传参 { pageNo, pageSize, userName, smsType } 且短信类型字典渲染下拉（旧 Sms.vue:245-263）', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(entConfigApi.pageSmsUserApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, userName: '', smsType: '' })
    )
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('李四')

    // 打开新增弹窗，短信类型下拉渲染字典项（经 OaDialog 组件树定位，避开分页器下拉）
    await wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '添加')!
      .trigger('click')
    await flushPromises()
    const addDialog = findOaDialogByTitle(wrapper, '新增短信人员')
    const dialogSelect = addDialog.findAllComponents({ name: 'ElSelect' })[0]
    const optionLabels = dialogSelect
      .findAllComponents({ name: 'ElOption' })
      .map((node) => node.props('label'))
    expect(optionLabels).toEqual(['节日祝福', '会议通知'])
    wrapper.unmount()
  })

  it('LI-076：按 seqId 勾选，同一 userId 多条不同 seqId 互不干扰（旧 Sms.vue:338-370 按 userId 维护选中态）', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' })
    expect(checkboxes).toHaveLength(3)

    // 同一 userId=7 的两条（seqId 101/102）可同时勾选
    await checkboxes[0].vm.$emit('change', true)
    await checkboxes[1].vm.$emit('change', true)
    await flushPromises()
    expect(checkboxes[0].props('modelValue')).toBe(true)
    expect(checkboxes[1].props('modelValue')).toBe(true)
    expect(checkboxes[2].props('modelValue')).toBe(false)

    // 取消其中一条不影响另一条
    await checkboxes[0].vm.$emit('change', true)
    await flushPromises()
    expect(checkboxes[0].props('modelValue')).toBe(false)
    expect(checkboxes[1].props('modelValue')).toBe(true)

    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '批量删除')
    expect(batchBtn!.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('LI-076：选中行已被删除导致空选时提示「请选择需要删除的信息」', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 选中 seqId=102
    const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' })
    await checkboxes[1].vm.$emit('change', true)
    await flushPromises()

    // 删除该行后重查，列表不再包含 seqId=102
    vi.mocked(entConfigApi.pageSmsUserApi).mockResolvedValueOnce({
      list: [mockSmsRows[0], mockSmsRows[2]],
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    await wrapper.findAll('tbody tr')[1].findAll('button')[0].trigger('click')
    await flushPromises()
    expect(entConfigApi.deleteSmsUserApi).toHaveBeenCalledWith([102])

    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '批量删除')
    expect(batchBtn!.attributes('disabled')).toBeUndefined()
    await batchBtn!.trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要删除的信息')
    expect(entConfigApi.deleteSmsUserApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('批量删除确认后 deleteSmsUserApi([seqId...]) 传 seqId 数组（旧 Sms.vue:295-334）', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const checkboxes = wrapper.findAllComponents({ name: 'ElCheckbox' })
    await checkboxes[0].vm.$emit('change', true)
    await checkboxes[1].vm.$emit('change', true)
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '批量删除')!
      .trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.deleteSmsUserApi).toHaveBeenCalledWith([101, 102])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('单行删除 deleteSmsUserApi([row.seqId])（旧 Sms.vue:286-291,372-380）', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findAll('tbody tr')[2].findAll('button')[0].trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该短信配置人员?',
      '提示',
      expect.anything()
    )
    expect(entConfigApi.deleteSmsUserApi).toHaveBeenCalledWith([103])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('新增保存 addSmsUserApi({ userId, staffName, smsType }) 并关闭弹窗重查（旧 Sms.vue:382-407）', async () => {
    const wrapper = mount(SystemSmsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((node) => node.text() === '添加')!
      .trigger('click')
    await flushPromises()

    // 经选人弹窗回填 userId 与 staffName
    const addOaDialog = findOaDialogByTitle(wrapper, '新增短信人员')
    getDialogButton(getDialogEl('新增短信人员'), '选择员工').click()
    await flushPromises()
    const staffDialog = wrapper.findComponent({ name: 'SmsStaffSelectDialog' })
    await staffDialog.vm.$emit('selected', {
      staffId: 1,
      staffName: '张三',
      orgName: '综合部',
      mobile: '13800000000',
      userId: 7
    })
    await flushPromises()

    // 选择短信类型（弹窗内下拉，经 OaDialog 组件树定位，避开分页器下拉）
    const dialogSelect = addOaDialog.findAllComponents({ name: 'ElSelect' })[0]
    await dialogSelect.vm.$emit('update:modelValue', 1)

    getDialogButton(getDialogEl('新增短信人员'), '确定').click()
    await flushPromises()
    expect(entConfigApi.addSmsUserApi).toHaveBeenCalledWith({
      userId: 7,
      staffName: '张三',
      smsType: 1
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    expect(addOaDialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })
})

/* ------------------------------------- 选择员工弹窗（SmsStaffSelectDialog） */

describe('T-0016 视图单测：选择员工弹窗（SmsStaffSelectDialog）', () => {
  beforeEach(() => {
    // 还原前面 describe 对 pageSmsStaffApi 的 spy，让真实包装函数把默认参数合并后
    // 透传给 @/api/staff 的 pageStaffApi，从而断言完整默认契约
    vi.restoreAllMocks()
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [
        { staffId: 1, staffName: '张三', orgName: '综合部', mobile: '13800000000', userId: 7 },
        { staffId: 2, staffName: '李四', orgName: '财务部', mobile: '13900000000', userId: 8 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 5,
      pages: 1
    })
    mockElMessage()
  })

  /**
   * SmsStaffSelectDialog 的 modelValue watch 未设 immediate（与其余弹窗不一致），
   * 需先以 false 挂载再打开，模拟父级从关闭到打开的真实时序
   */
  async function mountStaffDialog() {
    const wrapper = mount(SmsStaffSelectDialog, {
      props: { modelValue: false },
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    return wrapper
  }

  it('pageSmsStaffApi 默认参数含 hasMobile:1/state:1/hasUser:1/deleteMark:0/pageSize:5（旧 UserGrid.vue:51-58）', async () => {
    const wrapper = await mountStaffDialog()

    // pageSmsStaffApi 内部合并默认参数后透传给 pageStaffApi（GET /staff/base/page）
    expect(staffApi.pageStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 5,
        staffName: '',
        hasMobile: 1,
        state: 1,
        hasUser: 1,
        deleteMark: 0
      })
    )
    const dialog = getDialogEl('选择员工')
    const text = dialog.textContent ?? ''
    expect(text).toContain('张三')
    expect(text).toContain('综合部')
    // 移动电话默认脱敏展示，不泄露明文；点击显隐按钮切换明文且不触发行选关闭弹窗
    expect(text).toContain('138****0000')
    expect(text).not.toContain('13800000000')
    const toggleBtn = dialog.querySelector<HTMLButtonElement>('.oa-sensitive-toggle')
    expect(toggleBtn).toBeTruthy()
    await new DOMWrapper(toggleBtn as HTMLButtonElement).trigger('click')
    await flushPromises()
    expect(dialog.textContent).toContain('13800000000')
    expect(wrapper.emitted('selected')).toBeFalsy()
    wrapper.unmount()
  })

  it('姓名查询传 staffName（旧 UserGrid.vue:145 loadData）', async () => {
    const wrapper = await mountStaffDialog()

    const dialog = getDialogEl('选择员工')
    await setDialogInput(dialog, '请输入姓名', '张三')
    getDialogButton(dialog, '查询').click()
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '张三', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it("行点击 emit('selected', row) 并关闭弹窗（旧 UserGrid.vue:174-177 rowClicked）", async () => {
    const wrapper = await mountStaffDialog()

    const row = { staffId: 1, staffName: '张三', orgName: '综合部', userId: 7 }
    await wrapper.findComponent({ name: 'OaTable' }).vm.$emit('row-click', row, {}, {})
    await flushPromises()

    expect(wrapper.emitted('selected')?.[0][0]).toEqual(row)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
  })
})
