import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import type { Component } from 'vue'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as projectCoreApi from '@/api/project/core'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import FinExpenseBaseInfoSection from '@/modules/flow/fin-expense/components/shared/FinExpenseBaseInfoSection.vue'
import InterTransferApplyView from '@/modules/flow/fin-expense/views/InterTransferApplyView.vue'
import ExpenseApprovalView from '@/modules/flow/fin-expense/views/ExpenseApprovalView.vue'
import PrivateCarUseView from '@/modules/flow/fin-expense/views/PrivateCarUseView.vue'
import HotelExpenseView from '@/modules/flow/fin-expense/views/HotelExpenseView.vue'
import BoardExpenseView from '@/modules/flow/fin-expense/views/BoardExpenseView.vue'
import ConstructorExpenseView from '@/modules/flow/fin-expense/views/ConstructorExpenseView.vue'
import ConstructorLicenceExpenseView from '@/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue'
import PerformanceOfContractView from '@/modules/flow/fin-expense/views/PerformanceOfContractView.vue'
import {
  buildFinExpenseSections,
  computeBoardExpenseProgress,
  computeConstructorExpenseProgress,
  computeConstructorLicenceProgress,
  computeExpenseApprovalProgress,
  computeHotelExpenseProgress,
  computeInterTransferProgress,
  computePerformanceOfContractProgress,
  computePrivateCarUseProgress,
  formatDisplayWfTitle,
  getSectionNumber,
  hasNonEmptyValue
} from '@/modules/flow/fin-expense/composables/finExpenseProgress'
import type { FlowSectionItem } from '@/flow/types'
import type { FinExpenseFormBase } from '@/modules/flow/fin-expense/types'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const VALID_ACCOUNT = '6222021200018888888'

const EDIT_STATE = { isFormEdit: true, isOprate: false, isH: false }
const OPRATE_STATE = { isFormEdit: false, isOprate: true, isH: false }
const ARCHIVED_STATE = { isFormEdit: false, isOprate: false, isH: true }

const ALL_VIEWS: Array<{ name: string; component: Component; baseCount: number }> = [
  { name: 'InterTransferApplyView', component: InterTransferApplyView, baseCount: 5 },
  { name: 'ExpenseApprovalView', component: ExpenseApprovalView, baseCount: 5 },
  { name: 'PrivateCarUseView', component: PrivateCarUseView, baseCount: 4 },
  { name: 'HotelExpenseView', component: HotelExpenseView, baseCount: 3 },
  { name: 'BoardExpenseView', component: BoardExpenseView, baseCount: 3 },
  { name: 'ConstructorExpenseView', component: ConstructorExpenseView, baseCount: 3 },
  { name: 'ConstructorLicenceExpenseView', component: ConstructorLicenceExpenseView, baseCount: 5 },
  { name: 'PerformanceOfContractView', component: PerformanceOfContractView, baseCount: 4 }
]

function setupDefaultMocks() {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]

  const authStore = useAuthStore()
  authStore.userInfo = {
    userId: '1001',
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: '2001',
    orgName: '财务部',
    entId: '1',
    userType: 0
  }

  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
    projectId: 'P01',
    projectName: '福厦高铁二标段'
  })
  vi.spyOn(finExpenseApi, 'getInterTransferApi').mockResolvedValue({ wfBaseMsg: { wfInstId: 1 } })
  vi.spyOn(finExpenseApi, 'getExpApprovalApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    finexpense: { isProject: '1', projectName: '福厦高铁二标段', projectCode: 'PC-01' }
  })
  vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    privateCarUseExtend: { projectId: 'P01', carType: '0', havePublicTransport: 0 }
  })
  vi.spyOn(finExpenseApi, 'getHotelExpenseApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    hotelExpenseExtend: { projectId: 'P01', location: '福州酒店' }
  })
  vi.spyOn(finExpenseApi, 'getBoardExpenseApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    boardExpenseExtend: { projectId: 'P01', location: '福州饭店' }
  })
  vi.spyOn(finExpenseApi, 'getConstructorExpenseApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    constructorExpenseExtend: { applyMan: '1001' }
  })
  vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    constructorLicenceCostExtend: { applyMan: '1001' },
    records: []
  })
  vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 1 },
    performanceOfContract: { projectId: 'P01', cause: 0, details: [] }
  })
}

describe('W3-04 分片 B：finExpenseProgress 纯函数', () => {
  it('hasNonEmptyValue 防御 Jackson null -> "" 并将 0/"0" 视为有效值', () => {
    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue('0')).toBe(true)
    expect(hasNonEmptyValue(['1'])).toBe(true)
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)
    expect(hasNonEmptyValue([])).toBe(false)
  })

  it('formatDisplayWfTitle 仅清理展示层空段双下划线与首尾下划线', () => {
    expect(formatDisplayWfTitle('张三__金额:(元)_内转资金申请')).toBe('张三_金额:(元)_内转资金申请')
    expect(formatDisplayWfTitle('张三__费用审批单（不用于费用报销）')).toBe(
      '张三_费用审批单（不用于费用报销）'
    )
    expect(formatDisplayWfTitle('张三_建造师费用审批申请表___元')).toBe(
      '张三_建造师费用审批申请表_元'
    )
    expect(formatDisplayWfTitle('_前导下划线_')).toBe('前导下划线')
    expect(formatDisplayWfTitle('')).toBe('—')
    expect(formatDisplayWfTitle(null)).toBe('—')
  })

  it('buildFinExpenseSections 按审批记录动态拼接连续序号，消除跳号', () => {
    const seeds = [
      { id: 'section-base', title: '申请信息' },
      { id: 'section-attaches', title: '附件区域' }
    ]
    const withoutLogs = buildFinExpenseSections(seeds, false)
    expect(withoutLogs.map((s) => `${s.number}-${s.id}`)).toEqual([
      '01-section-base',
      '02-section-attaches'
    ])
    expect(getSectionNumber(withoutLogs, 'section-logs')).toBe('')

    const withLogs = buildFinExpenseSections(seeds, true)
    expect(withLogs.map((s) => `${s.number}-${s.id}`)).toEqual([
      '01-section-base',
      '02-section-attaches',
      '03-section-logs'
    ])
    expect(getSectionNumber(withLogs, 'section-logs')).toBe('03')
  })

  it('8 张视图 progress 计算覆盖编辑/办理/归档分态与边界规则', () => {
    const tEmpty = computeInterTransferProgress({ form: {}, attachCount: 0, state: EDIT_STATE })
    expect(tEmpty.sectionStatus['section-out']).toBe('todo')
    expect(tEmpty.saveHint).toContain('还差')

    const tDone = computeInterTransferProgress({
      form: {
        openAccountName: 'A',
        outBankName: '工行',
        outAccount: '1',
        outMoney: '10',
        inOpenAccountName: 'B',
        inBankName: '建行',
        inAccount: '2',
        inMoney: '10',
        purpose: '周转',
        remark: '备注'
      },
      attachCount: 1,
      state: EDIT_STATE
    })
    expect(tDone.sectionStatus['section-attaches']).toBe('done')
    expect(tDone.saveHint).toBe('必填信息已完整，可保存或提交申请。')

    const expNoProj = computeExpenseApprovalProgress({
      form: {
        isProject: '0',
        payTypes: ['1'],
        payCompanys: ['2'],
        payMoney: '100',
        payMonth: '2026-10',
        outName: '甲',
        outAccount: '6222',
        outBank: '中行',
        remark: '水电'
      },
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(expNoProj.sectionStatus['section-payment']).toBe('done')

    const carZero = computePrivateCarUseProgress({
      form: {
        useDate: '2026-10-10',
        carType: '0',
        beginLocation: 'A',
        endLocation: 'B',
        miles: '10',
        colleague: '1人',
        havePublicTransport: 0,
        costOrg: '工程部',
        expense: '50',
        reason: '出差'
      },
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(carZero.sectionStatus['section-car-use']).toBe('done')

    const hotelBadDate = computeHotelExpenseProgress({
      form: {
        location: '酒店',
        guest: '张三',
        roomsNum: 1,
        checkInDate: '2026-10-10',
        leftDate: '2026-10-10',
        expense: '300',
        costOrg: '部门',
        reason: '接待'
      },
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(hotelBadDate.sectionStatus['section-info']).toBe('todo')
    expect(hotelBadDate.saveHint).toContain('离开时间须晚于入住时间')

    const boardArchived = computeBoardExpenseProgress({
      form: {},
      attachCount: 0,
      state: ARCHIVED_STATE
    })
    expect(boardArchived.saveHint).toContain('已归档只读查阅态')

    const ctorBadAcc = computeConstructorExpenseProgress({
      form: {
        contractor: '李四',
        subject: '市政',
        hiringDate: '2026-10-01',
        bank: '工行',
        account: '123456'
      },
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(ctorBadAcc.saveHint).toContain('19位有效银行账号')

    const ctorOk = computeConstructorExpenseProgress({
      form: {
        contractor: '李四',
        subject: '市政',
        hiringDate: '2026-10-01',
        bank: '工行',
        account: VALID_ACCOUNT
      },
      attachCount: 0,
      state: OPRATE_STATE
    })
    expect(ctorOk.saveHint).toContain('审批办理态')

    const licHalfBank = computeConstructorLicenceProgress({
      form: { ownerName: '李四', idCard: '350102199001011234', bank: '工行', bankAccount: '' },
      records: [],
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(licHalfBank.sectionStatus['section-account']).toBe('todo')
    expect(licHalfBank.saveHint).toContain('银行卡账号')

    const perfZeroCause = computePerformanceOfContractProgress({
      form: { cause: 0, flowDate: '2026-10-10' },
      itemCount: 0,
      attachCount: 0,
      canDoUpdate: true,
      state: OPRATE_STATE
    })
    expect(perfZeroCause.sectionStatus['section-performance']).toBe('done')
    expect(perfZeroCause.saveHint).toContain('财务审批办理态')
  })
})

describe('W3-04 分片 B：8 张视图 P1-2 / P1-3 / P1-4 / P1-5 / P1-6 / P2-1 / P2-2 回归', () => {
  beforeEach(setupDefaultMocks)

  it.each(ALL_VIEWS)(
    'P1-2 & P1-3 & P2-1：$name 新建态无幽灵审批记录、无跳号，接入进度/提示与 #instructions',
    async ({ component, baseCount }) => {
      routeQuery.wfId = 'wf-1'
      const wrapper = mount(component, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const shell = wrapper.findComponent(FlowShell)
      const sections = shell.props('sections') as FlowSectionItem[]
      expect(sections).toHaveLength(baseCount)
      expect(sections.some((s) => s.id === 'section-logs')).toBe(false)
      expect(sections.map((s) => s.number)).toEqual(
        Array.from({ length: baseCount }, (_, idx) => String(idx + 1).padStart(2, '0'))
      )
      expect(wrapper.find('#section-logs').exists()).toBe(false)
      // FlowShell 内置「您的意见」编号紧接最后分节，无跳号
      expect(wrapper.find('#section-opinion .section-number').text()).toBe(
        String(baseCount + 1).padStart(2, '0')
      )
      expect(shell.props('sectionStatus')).toBeDefined()
      expect(shell.props('saveHint')).toBeTruthy()
      // P2-1：通过 FlowShell #instructions 插槽渲染填写说明
      expect(wrapper.find('.form-instructions').exists()).toBe(true)
      wrapper.unmount()
    }
  )

  it('P1-2：存在审批记录时追加 section-logs 且主区与侧栏编号 100% 同步', async () => {
    routeQuery.wfInstId = '101'
    routeQuery.procInstId = '202'
    routeQuery.isH = '1'
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [
        {
          actName: '部门审批',
          dealUserName: '李四',
          actionName: '同意',
          dealTime: '2026-10-10 10:00',
          suggest: '同意办理'
        }
      ],
      total: 1,
      pageSize: 10,
      pages: 1
    })

    const wrapper = mount(InterTransferApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    const sections = shell.props('sections') as FlowSectionItem[]
    expect(sections).toHaveLength(6)
    expect(sections[5]).toEqual({ id: 'section-logs', title: '审批记录', number: '06' })
    expect(wrapper.find('#section-logs .section-number').text()).toBe('06')
    expect(shell.props('saveHint')).toContain('已归档只读查阅态')
    // 归档非编辑态不渲染填表说明
    expect(wrapper.find('.form-instructions').exists()).toBe(false)
  })

  it('P1-4 & P2-2：FinExpenseBaseInfoSection 迁移至 FlowFieldGrid，空值显示 —，展示层清理 __ 不改原值', () => {
    const form: FinExpenseFormBase = {
      wfInstId: '',
      wfId: '1',
      wfTitle: '张三__金额:(元)_内转资金申请',
      importance: '1',
      isHide: '0',
      nextStaffId: null,
      applyMan: '1001',
      applyManName: '张三',
      applyDate: '',
      orgName: '',
      entId: '1',
      orgId: '1'
    }
    const wrapper = mount(FinExpenseBaseInfoSection, {
      props: { form, showOrg: true },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.findComponent(FlowFieldGrid).exists()).toBe(true)
    expect(wrapper.findAll('.ro-val').length).toBeGreaterThanOrEqual(4)
    expect(wrapper.text()).toContain('张三_金额:(元)_内转资金申请')
    expect(wrapper.text()).toContain('—')
    // 原始 form.wfTitle 契约零变更
    expect(form.wfTitle).toBe('张三__金额:(元)_内转资金申请')
  })

  it('P1-4：4 处日期选择器均补齐 width: 100%', async () => {
    routeQuery.wfId = 'wf-1'
    const targets: Component[] = [
      PrivateCarUseView,
      HotelExpenseView,
      BoardExpenseView,
      ConstructorExpenseView
    ]
    for (const comp of targets) {
      const wrapper = mount(comp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const editors = wrapper.findAll('.el-date-editor')
      expect(editors.length).toBeGreaterThan(0)
      for (const editor of editors) {
        expect(editor.attributes('style')).toContain('width: 100%')
      }
      wrapper.unmount()
    }
  })

  it('P1-5：5 张选项目视图编辑态带搜索图标与 primary plain 选择按钮，只读态纯文本回显', async () => {
    const projectViews: Component[] = [
      ExpenseApprovalView,
      PrivateCarUseView,
      HotelExpenseView,
      BoardExpenseView,
      PerformanceOfContractView
    ]

    for (const comp of projectViews) {
      for (const key of Object.keys(routeQuery)) delete routeQuery[key]
      routeQuery.wfId = 'wf-1'
      const editWrap = mount(comp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(editWrap.find('.project-search-icon').exists()).toBe(true)
      const selectBtn = editWrap
        .findAllComponents({ name: 'ElButton' })
        .find((btn) => btn.text().trim() === '选择')
      expect(selectBtn).toBeDefined()
      expect(selectBtn?.props('type')).toBe('primary')
      expect(selectBtn?.props('plain')).toBe(true)
      editWrap.unmount()

      routeQuery.wfInstId = '1'
      routeQuery.isH = '1'
      const roWrap = mount(comp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      await flushPromises()
      expect(roWrap.find('.project-search-icon').exists()).toBe(false)
      expect(roWrap.findAll('.ro-val').some((el) => el.text().includes('福厦高铁二标段'))).toBe(
        true
      )
      roWrap.unmount()
    }
  })

  it('P1-6：履约明细表去重标题并迁入 FlowSection #extra，住宿/签单无绿色 success 按钮', async () => {
    routeQuery.wfId = 'wf-1'
    const perfWrap = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(perfWrap.find('.table-header-bar').exists()).toBe(false)
    const addBtn = perfWrap.find('#section-details .heading-extra .btn-add-detail')
    expect(addBtn.exists()).toBe(true)
    const addBtnComp = perfWrap
      .findAllComponents({ name: 'ElButton' })
      .find((b) => b.classes().includes('btn-add-detail'))
    expect(addBtnComp?.props('type')).toBe('primary')
    expect(addBtnComp?.props('plain')).toBe(true)
    perfWrap.unmount()

    for (const comp of [HotelExpenseView, BoardExpenseView]) {
      const wrap = mount(comp, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const successBtns = wrap
        .findAllComponents({ name: 'ElButton' })
        .filter((b) => b.props('type') === 'success')
      expect(successBtns).toHaveLength(0)
      wrap.unmount()
    }
  })
})
