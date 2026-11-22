/**
 * W3-07A 分片 A（crm-hr）回归单测
 * 覆盖：
 * - P1-1：CrmDutyView 网格 minmax(0, 1fr) minmax(0, 1.35fr) 与 min-width: 0 防溢出
 * - P1-2：5 处工具栏批量启停语义色纠偏（danger/success/warning plain）且事件绑定零变动 + 9 处实心绿钮澄空化
 * - P1-3：CrmRosterManageView 移除冗余 .roster-jump，useRosterManage 删除死函数 goToPage 且切 pageSize 归第 1 页
 * - P2-1：StaffGridPanel 查询栏消除「只显示有效员工」重复文案
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElButton, ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import StaffGridPanel from '@/modules/crm-hr/components/StaffGridPanel.vue'
import PostPanel from '@/modules/crm-hr/components/PostPanel.vue'
import PostCatePanel from '@/modules/crm-hr/components/PostCatePanel.vue'
import ContractTplPanel from '@/modules/crm-hr/components/ContractTplPanel.vue'
import ContractCatePanel from '@/modules/crm-hr/components/ContractCatePanel.vue'
import StaffAttachmentPanel from '@/modules/crm-hr/components/StaffAttachmentPanel.vue'
import StaffDetailPanel from '@/modules/crm-hr/components/StaffDetailPanel.vue'
import StaffExperiencePanel from '@/modules/crm-hr/components/StaffExperiencePanel.vue'
import TrainPlanPanel from '@/modules/crm-hr/components/TrainPlanPanel.vue'
import TrainRecordPanel from '@/modules/crm-hr/components/TrainRecordPanel.vue'
import CrmStaffStateView from '@/modules/crm-hr/views/CrmStaffStateView.vue'
import CrmPostView from '@/modules/crm-hr/views/CrmPostView.vue'
import CrmRosterManageView from '@/modules/crm-hr/views/CrmRosterManageView.vue'
import { useRosterManage } from '@/modules/crm-hr/composables/useRosterManage'
import { createStaffDetailForm } from '@/modules/crm-hr/composables/staffPure'
import * as hrApi from '@/api/crm/hr'

const CONFIRMED_BOX = { value: '', action: 'confirm' } as MessageBoxData

function pageStub<T>(list: T[], total = list.length) {
  return { list, total, pages: 1, pageSize: 10, pageNo: 1 }
}

/** 按按钮文案查找 ElButton 组件 */
function findBtnByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAllComponents(ElButton).find((btn) => btn.text().trim() === text)
}

describe('W3-07A P1-1：CrmDutyView 双栏网格防溢出样式护栏', () => {
  it('CrmDutyView 采用 minmax(0, 1fr) minmax(0, 1.35fr) 并为子项设置 min-width: 0', () => {
    const dutySrc = readFileSync(resolve('src/modules/crm-hr/views/CrmDutyView.vue'), 'utf-8')
    expect(dutySrc).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);')
    expect(dutySrc).toMatch(/\.duty-panel-item\s*\{[^}]*min-width:\s*0;/)

    const postPanelSrc = readFileSync(
      resolve('src/modules/crm-hr/components/PostPanel.vue'),
      'utf-8'
    )
    expect(postPanelSrc).toContain('min-width: 0;')
    expect(postPanelSrc).toContain('flex-wrap: wrap;')
  })
})

describe('W3-07A P1-2：5 处批量启停语义色纠偏与 9 处实心绿钮澄空化', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
    vi.spyOn(ElMessage, 'success')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRMED_BOX)
  })

  it('StaffGridPanel：批量删除/启用/停用语义色正确且事件与 P2-1 复选框去重生效', async () => {
    const wrapper = mount(StaffGridPanel, {
      props: {
        list: [{ staffId: 1, staffName: '张三', state: 0 }],
        total: 1,
        loading: false,
        pageNo: 1,
        pageSize: 10,
        staffName: '',
        stationName: '',
        onlyValid: true,
        selectedRows: [{ staffId: 1, staffName: '张三', state: 0 }],
        crossEnterprise: false,
        selectedStaffId: ''
      },
      global: { plugins: [ElementPlus] }
    })

    const delBtn = findBtnByText(wrapper, '批量删除')
    const enableBtn = findBtnByText(wrapper, '批量启用')
    const disableBtn = findBtnByText(wrapper, '批量停用')
    expect(delBtn?.props()).toMatchObject({ type: 'danger', plain: true })
    expect(enableBtn?.props()).toMatchObject({ type: 'success', plain: true })
    expect(disableBtn?.props()).toMatchObject({ type: 'warning', plain: true })

    // 事件绑定绝未颠倒
    await enableBtn?.trigger('click')
    await disableBtn?.trigger('click')
    await delBtn?.trigger('click')
    expect(wrapper.emitted('batch')).toEqual([['enable'], ['disable'], ['delete']])

    // P2-1：查询栏仅出现一次「只显示有效员工」，不再重复 label 前缀
    const textMatches = wrapper.text().match(/只显示有效员工/g) ?? []
    expect(textMatches).toHaveLength(1)
    expect(wrapper.text()).not.toContain('只显示有效员工：')
    wrapper.unmount()
  })

  it('PostPanel 与 ContractTplPanel：批量启停语义色与添加主按钮全部纠正', async () => {
    const postWrapper = mount(PostPanel, {
      props: {
        loading: false,
        list: [{ postId: 1, shortName: '经理', state: 0 }],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        selectedRows: [{ postId: 1, shortName: '经理', state: 0 }],
        hasSelectedCate: true
      },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(postWrapper, '添加')?.props('type')).toBe('primary')
    expect(findBtnByText(postWrapper, '批量删除')?.props()).toMatchObject({
      type: 'danger',
      plain: true
    })
    expect(findBtnByText(postWrapper, '批量启用')?.props()).toMatchObject({
      type: 'success',
      plain: true
    })
    expect(findBtnByText(postWrapper, '批量停用')?.props()).toMatchObject({
      type: 'warning',
      plain: true
    })
    await findBtnByText(postWrapper, '批量启用')?.trigger('click')
    await findBtnByText(postWrapper, '批量停用')?.trigger('click')
    expect(postWrapper.emitted('batch-enable')).toHaveLength(1)
    expect(postWrapper.emitted('batch-disable')).toHaveLength(1)
    postWrapper.unmount()

    const tplWrapper = mount(ContractTplPanel, {
      props: {
        loading: false,
        list: [{ tplId: 1, tplName: '合同甲', state: 0 }],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        selectedTplId: '',
        selectedRows: [{ tplId: 1, tplName: '合同甲', state: 0 }]
      },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(tplWrapper, '添加')?.props('type')).toBe('primary')
    expect(findBtnByText(tplWrapper, '批量删除')?.props()).toMatchObject({
      type: 'danger',
      plain: true
    })
    expect(findBtnByText(tplWrapper, '批量启用')?.props()).toMatchObject({
      type: 'success',
      plain: true
    })
    expect(findBtnByText(tplWrapper, '批量停用')?.props()).toMatchObject({
      type: 'warning',
      plain: true
    })
    await findBtnByText(tplWrapper, '批量启用')?.trigger('click')
    await findBtnByText(tplWrapper, '批量停用')?.trigger('click')
    expect(tplWrapper.emitted('batch-enable')).toHaveLength(1)
    expect(tplWrapper.emitted('batch-disable')).toHaveLength(1)
    tplWrapper.unmount()
  })

  it('CrmStaffStateView 与 CrmPostView：批量按钮语义色纠正且保持原事件逻辑', async () => {
    vi.spyOn(hrApi, 'pageStaffStateApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'pageStationApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'pagePostApi').mockResolvedValue(pageStub([]))

    const stateWrapper = mount(CrmStaffStateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(findBtnByText(stateWrapper, '批量删除')?.props()).toMatchObject({
      type: 'danger',
      plain: true
    })
    expect(findBtnByText(stateWrapper, '批量启用')?.props()).toMatchObject({
      type: 'success',
      plain: true
    })
    expect(findBtnByText(stateWrapper, '批量停用')?.props()).toMatchObject({
      type: 'warning',
      plain: true
    })
    stateWrapper.unmount()

    const postViewWrapper = mount(CrmPostView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(findBtnByText(postViewWrapper, '批量删除')?.props()).toMatchObject({
      type: 'danger',
      plain: true
    })
    expect(findBtnByText(postViewWrapper, '批量启用')?.props()).toMatchObject({
      type: 'success',
      plain: true
    })
    expect(findBtnByText(postViewWrapper, '批量停用')?.props()).toMatchObject({
      type: 'warning',
      plain: true
    })
    postViewWrapper.unmount()
  })

  it('其余 7 处绿钮澄空化：主操作统一 primary，附件类型改默认次按钮', () => {
    const postCate = mount(PostCatePanel, {
      props: {
        loading: false,
        list: [],
        total: 0,
        pageNo: 1,
        pageSize: 10,
        selectedCateId: '',
        selectedRows: []
      },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(postCate, '添加')?.props('type')).toBe('primary')
    postCate.unmount()

    const contractCate = mount(ContractCatePanel, {
      props: { loading: false, list: [], selectedRows: [], hasSelectedTpl: true },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(contractCate, '添加')?.props('type')).toBe('primary')
    contractCate.unmount()

    const attach = mount(StaffAttachmentPanel, {
      props: { attachTypeItems: [], usedAttachTypes: [], attachs: [] },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(attach, '附件类型')?.props('type')).toBe('')
    attach.unmount()

    const detail = mount(StaffDetailPanel, {
      props: {
        detailForm: createStaffDetailForm(),
        detailLoading: false,
        attachTypeItems: [],
        usedAttachTypes: [],
        attachs: [],
        precvs: [],
        projects: [],
        educations: [],
        precvForm: { companyName: '', post: '', beginDate: '', endDate: '' },
        projectForm: { beginDate: '', endDate: '', scale: '', post: '' },
        eduForm: { education: '', mode: '', beginDate: '', endDate: '', school: '', major: '' },
        educationItems: [],
        experienceDialogVisible: false,
        experienceMode: 'precv'
      },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(detail, '保存')?.props('type')).toBe('primary')
    detail.unmount()

    const exp = mount(StaffExperiencePanel, {
      props: {
        mode: 'precv',
        label: '工作经历',
        precvs: [],
        projects: [],
        educations: [],
        precvForm: { companyName: '', post: '', beginDate: '', endDate: '' },
        projectForm: { beginDate: '', endDate: '', scale: '', post: '' },
        eduForm: { education: '', mode: '', beginDate: '', endDate: '', school: '', major: '' },
        educationItems: [],
        experienceDialogVisible: false
      },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(exp, '添加')?.props()).toMatchObject({ type: 'primary', plain: true })
    exp.unmount()

    const plan = mount(TrainPlanPanel, {
      props: { loading: false, list: [], total: 0, pageNo: 1, pageSize: 10, selectedPlanId: '' },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(plan, '添加')?.props('type')).toBe('primary')
    plan.unmount()

    const rec = mount(TrainRecordPanel, {
      props: { loading: false, list: [], total: 0, pageNo: 1, pageSize: 10, trainNameFilter: '' },
      global: { plugins: [ElementPlus] }
    })
    expect(findBtnByText(rec, '添加')?.props('type')).toBe('primary')
    rec.unmount()
  })
})

describe('W3-07A P1-3：花名册去手写跳转条、删死函数 goToPage 与切 pageSize 归 1', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(hrApi, 'pageRosterApi').mockResolvedValue(pageStub([{ id: 1 }], 210))
  })

  it('CrmRosterManageView 移除 .roster-jump，仅保留 OaTable 原生分页', async () => {
    const wrapper = mount(CrmRosterManageView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.find('.roster-jump').exists()).toBe(false)
    expect(wrapper.find('.el-pagination').exists()).toBe(true)
    wrapper.unmount()
  })

  it('useRosterManage 移除 goToPage 导出，pageSize 变更时 pageNo 归 1', async () => {
    const vm = useRosterManage()
    expect('goToPage' in vm).toBe(false)

    vm.query.pageNo = 21
    vm.query.pageSize = 10
    await vm.handlePaginationChange({ pageNo: 21, pageSize: 100 })
    expect(vm.query.pageNo).toBe(1)
    expect(vm.query.pageSize).toBe(100)
    expect(hrApi.pageRosterApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 100 })

    // 页容量不变时正常翻页
    await vm.handlePaginationChange({ pageNo: 2, pageSize: 100 })
    expect(vm.query.pageNo).toBe(2)
    expect(hrApi.pageRosterApi).toHaveBeenLastCalledWith({ pageNo: 2, pageSize: 100 })
  })
})
