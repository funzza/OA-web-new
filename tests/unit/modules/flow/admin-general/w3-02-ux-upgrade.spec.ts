/**
 * W3-02 分片 A 行政办公类 6 张流程视图体验升级单测
 * 覆盖：
 * - P1-2：6 张视图实时 :section-status、动态 :save-hint（编辑态/只读归档态）与统一 eyebrow
 * - P1-3：OfficeToolApplyView & PurchaseApplyView 迁入 FlowFieldGrid、#extra 按钮与 el-empty 空态
 * - P1-7：FinancialInvitationApplyView 选项目 flex 按钮交互与只读回显
 * - P2-4：UseCarApplyView 等空段双下划线展示层收敛且提交协议 form.wfTitle 保持旧前端原样
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive, type ComponentPublicInstance } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import UseCarApplyView from '@/modules/flow/admin-general/views/UseCarApplyView.vue'
import CarSpottingView from '@/modules/flow/admin-general/views/CarSpottingView.vue'
import OfficeToolApplyView from '@/modules/flow/admin-general/views/OfficeToolApplyView.vue'
import PurchaseApplyView from '@/modules/flow/admin-general/views/PurchaseApplyView.vue'
import FinancialInvitationApplyView from '@/modules/flow/admin-general/views/FinancialInvitationApplyView.vue'
import StateOutApplyView from '@/modules/flow/admin-general/views/StateOutApplyView.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as adminGeneralApi from '@/api/flow/admin-general'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as buildApi from '@/api/project/build'
import {
  OPERATE_SAVE_HINT,
  READONLY_SAVE_HINT,
  buildAdminGeneralSaveHint,
  formatWfTitleDisplay,
  hasNonEmptyText
} from '@/modules/flow/admin-general/utils/adminGeneralPure'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

function setLoginUser(overrides: Partial<UserInfo> = {}) {
  useAuthStore().userInfo = {
    userId: 101,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    staffId: 1001,
    userType: 3,
    ...overrides
  }
}

function mockCommonApis() {
  vi.spyOn(adminGeneralApi, 'listCanUseCarApi').mockResolvedValue([])
  vi.spyOn(adminGeneralApi, 'getCarUserTypeDictApi').mockResolvedValue([
    { keyValue: '1', valueName: '市内办公' }
  ])
  vi.spyOn(adminGeneralApi, 'getUseCarInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '张三_出差_用车申请' },
    carUse: { applyMan: 101, applyManName: '张三', applyDate: 1767225600000, useReason: '出差' }
  })
  vi.spyOn(adminGeneralApi, 'listCarSpottingSubCompanyApi').mockResolvedValue([])
  vi.spyOn(adminGeneralApi, 'getCarSpottingInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 11, wfId: 2 },
    carSpottingExtend: { applyMan: 101, applyManName: '张三', applyDate: 1767225600000 },
    attaches: []
  })
  vi.spyOn(adminGeneralApi, 'getOsUseInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 12, wfId: 3, wfTitle: '张三_办公用品领用登记' },
    applyMan: 101,
    applyManName: '张三',
    applyDate: 1767225600000,
    resultList: []
  })
  vi.spyOn(adminGeneralApi, 'getPurchaseInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 13, wfId: 4, wfTitle: '张三_采购申请_采购原因:_' },
    applyMan: 101,
    applyManName: '张三',
    applyDate: 1767225600000,
    osList: []
  })
  vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 14, wfId: 5 },
    finPay: { applyMan: 101, applyManName: '张三', applyDate: 1767225600000 },
    attachs: []
  })
  vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 15, wfId: 6 },
    stay: { applyMan: 101, applyManName: '张三', applyDate: 1767225600000 },
    fileInfos: []
  })
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: { list: [], total: 0, pageNum: 1, pageSize: 5, pages: 0 }
  })
}

describe('W3-02 admin-general 纯函数助手', () => {
  it('hasNonEmptyText 防御 Jackson 空串与空白串，保留数字 0', () => {
    expect(hasNonEmptyText('')).toBe(false)
    expect(hasNonEmptyText('   ')).toBe(false)
    expect(hasNonEmptyText(null)).toBe(false)
    expect(hasNonEmptyText(undefined)).toBe(false)
    expect(hasNonEmptyText(0)).toBe(true)
    expect(hasNonEmptyText('0')).toBe(true)
    expect(hasNonEmptyText('南昌')).toBe(true)
  })

  it('buildAdminGeneralSaveHint 分态返回编辑/办理/只读归档提示', () => {
    expect(
      buildAdminGeneralSaveHint({ isFormEdit: true, isH: false, isOprate: false }, ['目的地'])
    ).toBe('还差 1 项必填：目的地')
    expect(buildAdminGeneralSaveHint({ isFormEdit: true, isH: false, isOprate: false }, [])).toBe(
      '必填信息已完整，可保存或提交申请。'
    )
    expect(buildAdminGeneralSaveHint({ isFormEdit: false, isH: false, isOprate: true }, [])).toBe(
      OPERATE_SAVE_HINT
    )
    expect(buildAdminGeneralSaveHint({ isFormEdit: false, isH: true, isOprate: false }, [])).toBe(
      READONLY_SAVE_HINT
    )
    expect(buildAdminGeneralSaveHint({ isFormEdit: false, isH: false, isOprate: false }, [])).toBe(
      READONLY_SAVE_HINT
    )
  })

  it('formatWfTitleDisplay 收敛双下划线与首尾空段，正常标题原样保留', () => {
    expect(formatWfTitleDisplay('内部系统管理员__用车申请')).toBe('内部系统管理员_用车申请')
    expect(formatWfTitleDisplay('张三_接客户_用车申请')).toBe('张三_接客户_用车申请')
    expect(formatWfTitleDisplay('张三__采购申请_采购原因:_')).toBe('张三_采购申请_采购原因:')
    expect(formatWfTitleDisplay('')).toBe('—')
  })
})

describe('W3-02 行政办公 6 视图 P1-2 / P1-3 / P1-7 / P2-4 体验升级', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]
    setLoginUser()
    mockCommonApis()
  })

  type TestGridInstance = ComponentPublicInstance<{
    fields: FlowFieldSchema[]
    modelValue: { wfTitle?: string; reason?: string; projectName?: string }
  }>

  it('P2-4 & P1-2：UseCarApplyView 展示层收敛双下划线、提交模型保真，并实时联动进度与分态 saveHint', async () => {
    const wrapper = mount(UseCarApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const grids = wrapper.findAllComponents<TestGridInstance>(FlowFieldGrid)
    // 提交模型保持旧前端原样，展示层不出现双下划线
    expect(grids[0].props('modelValue').wfTitle).toBe('张三__用车申请')
    expect(wrapper.find('.ro-val').text()).toBe('张三_用车申请')
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(wrapper.find('.action-hint').text()).toContain('还差 5 项必填：申请用途、目的地')
    expect(wrapper.text()).toContain('待填 5 项')

    grids[1].vm.$emit('update:modelValue', {
      useType: '1',
      destination: '南昌西站',
      beginTime: '2026-03-01',
      expectBackTime: '2026-03-02',
      useReason: '接客户'
    })
    await flushPromises()

    expect(wrapper.find('.action-hint').text()).toContain('必填信息已完整，可保存或提交申请。')
    expect(wrapper.find('.ro-val').text()).toBe('张三_接客户_用车申请')

    // 切换已归档只读态
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })

  it('P1-2：CarSpottingView 联动条件必填项计数与只读归档提示', async () => {
    const wrapper = mount(CarSpottingView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const grids = wrapper.findAllComponents(FlowFieldGrid)
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(wrapper.text()).toContain('待填 9 项')

    // 切换车辆原所在地为项目部，待填提示动态纳入「车辆所在项目部」
    grids[1].vm.$emit('update:modelValue', { original: 3 })
    await flushPromises()
    expect(wrapper.text()).toContain('待填 9 项')
    expect(wrapper.find('.action-hint').text()).toContain('车辆所在项目部')

    routeQuery.wfInstId = '11'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })

  it('P1-3 & P1-2：OfficeToolApplyView 区块 01 迁入 FlowFieldGrid、空部门回显 —、#extra 主按钮与 el-empty 空态', async () => {
    setLoginUser({ orgName: '' })
    const wrapper = mount(OfficeToolApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    // 区块 01 使用 FlowFieldGrid，只读字段呈现系统生成与空部门 —
    expect(wrapper.findComponent(FlowFieldGrid).exists()).toBe(true)
    expect(wrapper.text()).toContain('系统生成')
    const roTexts = wrapper.findAll('.ro-val').map((node) => node.text())
    expect(roTexts).toContain('—')
    // 无重复蓝色 .table-header-bar，空态使用 el-empty，#extra 存在添加物资按钮
    expect(wrapper.find('.table-header-bar').exists()).toBe(false)
    expect(wrapper.find('.el-empty').exists()).toBe(true)
    expect(wrapper.find('.heading-extra button').text()).toContain('添加物资')
    expect(wrapper.find('.action-hint').text()).toContain('还差 1 项必填：领用明细')

    routeQuery.wfInstId = '12'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })

  it('P1-3 & P1-2：PurchaseApplyView 区块 01 迁入 FlowFieldGrid、采购原因原地写回、#extra 与 el-empty', async () => {
    setLoginUser({ orgName: '' })
    const wrapper = mount(PurchaseApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const grid = wrapper.findComponent<TestGridInstance>(FlowFieldGrid)
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(grid.exists()).toBe(true)
    expect(wrapper.find('.table-header-bar').exists()).toBe(false)
    expect(wrapper.find('.el-empty').exists()).toBe(true)
    expect(wrapper.find('.heading-extra button').text()).toContain('添加物品')
    expect(wrapper.find('.action-hint').text()).toContain('还差 1 项必填：采购明细')

    // 通过 FlowFieldGrid 内置 textarea 写入采购原因，验证原地写回与标题重算
    await wrapper.find('textarea[placeholder="请输入采购原因"]').setValue('项目急需')
    await flushPromises()
    expect(grid.props('modelValue').reason).toBe('项目急需')
    expect(grid.props('modelValue').wfTitle).toBe('张三_采购申请_采购原因:_项目急需')

    routeQuery.wfInstId = '13'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })

  it('P1-7 & P1-2：FinancialInvitationApplyView 选项目 flex 按钮交互、进度联动与只读归档态', async () => {
    const wrapper = mount(FinancialInvitationApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const grids = wrapper.findAllComponents<TestGridInstance>(FlowFieldGrid)
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    // 编辑态呈现 flex 组合控件与「选择项目」按钮
    const pickerBtn = wrapper.find('.project-picker-btn')
    expect(pickerBtn.exists()).toBe(true)
    expect(pickerBtn.text()).toContain('选择项目')
    expect(wrapper.find('.action-hint').text()).toContain(
      '还差 4 项必填：项目名称、申请金额、累计付款金额、转出开户行'
    )

    // 点击「选择项目」打开弹窗并确认回填
    await pickerBtn.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'ProjectSelectDialog' })
    expect(dialog.props('visible')).toBe(true)
    dialog.vm.$emit('confirm', { projectId: 88, projectName: '昌九改扩建', projectCode: 'CJ-01' })
    await flushPromises()

    expect(grids[1].props('modelValue').projectName).toBe('昌九改扩建')
    expect(wrapper.find('.action-hint').text()).toContain(
      '还差 3 项必填：申请金额、累计付款金额、转出开户行'
    )

    // 归档只读态：无选项目按钮、优雅回显项目或 —、底部显示只读提示
    routeQuery.wfInstId = '14'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.project-picker-btn').exists()).toBe(false)
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })

  it('P1-2：StateOutApplyView 统一 eyebrow、实时进度更新、无强制星号且归档态显示只读提示', async () => {
    const wrapper = mount(StateOutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(wrapper.findAll('.field-grid .required').length).toBe(0)
    expect(wrapper.text()).toContain('待填写')

    await wrapper.find('input[placeholder="请输入入住人"]').setValue('李四')
    await flushPromises()
    expect(wrapper.text()).toContain('已填 1 项')
    expect(wrapper.find('.action-hint').text()).toContain('入退宿信息已填写，可保存或提交申请。')

    routeQuery.wfInstId = '15'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(READONLY_SAVE_HINT)
  })
})
