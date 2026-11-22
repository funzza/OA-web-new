import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import ReimburseApplyView from '@/modules/flow/reimburse/views/ReimburseApplyView.vue'
import PaymentInfoSection from '@/modules/flow/reimburse/components/PaymentInfoSection.vue'
import InvoiceUploadSection from '@/modules/flow/reimburse/components/InvoiceUploadSection.vue'
import ReimbursementItemsTable from '@/modules/flow/reimburse/components/ReimbursementItemsTable.vue'
import {
  computeReimburseProgress,
  hasNonEmptyValue,
  resolveReimburseSaveHint
} from '@/modules/flow/reimburse/utils/reimburseProgress'
import type { ReimburseFormModel, ReimbursementItemModel } from '@/modules/flow/reimburse/types'
import { useAuthStore } from '@/stores/auth'
import * as reimburseApi from '@/api/flow/reimburse'
import * as instApi from '@/api/flow/inst'
import type { FlowSectionItem } from '@/flow/types'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() })
}))

function createBaseForm(overrides: Partial<ReimburseFormModel> = {}): ReimburseFormModel {
  return {
    wfInstId: '',
    wfId: '10',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '1001',
    applyManName: '张三',
    applyDate: '2026-10-10',
    orgName: '财务部',
    entId: '1',
    orgId: '2001',
    taxpayer: '',
    isProject: '',
    isCorporateAccount: '',
    accountOwner: '',
    depositBank: '',
    accountNumber: '',
    invalid: '0',
    totalAmount: '',
    remark: '',
    projectName: '',
    projectId: '',
    ...overrides
  }
}

function createItem(overrides: Partial<ReimbursementItemModel> = {}): ReimbursementItemModel {
  return {
    id: 'row-1',
    expenseType: 1,
    haveInvoice: 0,
    amount: 120,
    expenseDate: '2026-10-10',
    description: '办公用品采购',
    voucherFiles: [],
    allocatedAmount: 0,
    fullAllocated: false,
    invoiceBindings: [],
    ...overrides
  }
}

describe('W3-04 分片 A：费用报销进度计算与分态提示 (reimburseProgress)', () => {
  it('hasNonEmptyValue 防御 Jackson null->"" 陷阱且保留数值 0 与字符串 "0"', () => {
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)
    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue('0')).toBe(true)
    expect(hasNonEmptyValue(1)).toBe(true)
  })

  it('编辑态根据收款必填项与明细覆盖率实时计算 sectionStatus 与 saveHint', () => {
    const emptyProgress = computeReimburseProgress({
      form: createBaseForm(),
      items: [],
      invoiceCount: 0,
      attachCount: 0,
      taskLogCount: 0,
      state: { isFormEdit: true, isOprate: false, isH: false },
      canUpdateAccount: false,
      isCashier: false
    })
    expect(emptyProgress.sectionStatus['section-base']).toBe('done')
    expect(emptyProgress.sectionStatus['section-payment']).toBe('todo')
    expect(emptyProgress.sectionStatus['section-invoices']).toBe('optional')
    expect(emptyProgress.sectionStatus['section-items']).toBe('todo')
    expect(emptyProgress.sectionStatus['section-attaches']).toBe('optional')
    expect(emptyProgress.sectionStatus['section-logs']).toBeUndefined()
    expect(emptyProgress.paymentStatusText).toBe('待填 5 项')
    expect(emptyProgress.itemsStatusText).toBe('待添加明细')
    expect(emptyProgress.saveHint).toContain('还差 6 项必填')

    // 对公付款时额外要求账号所有人；非对公（0）不强制账号所有人
    const corpMissingOwner = computeReimburseProgress({
      form: createBaseForm({
        taxpayer: '91350000',
        isCorporateAccount: 1,
        isProject: 0,
        accountNumber: '622201',
        depositBank: '工行'
      }),
      items: [createItem({ haveInvoice: 1, amount: 200, allocatedAmount: 100 })],
      invoiceCount: 1,
      attachCount: 1,
      taskLogCount: 0,
      state: { isFormEdit: true, isOprate: false, isH: false },
      canUpdateAccount: false,
      isCashier: false
    })
    expect(corpMissingOwner.sectionStatus['section-payment']).toBe('todo')
    expect(corpMissingOwner.sectionStatus['section-invoices']).toBe('done')
    expect(corpMissingOwner.sectionStatus['section-items']).toBe('todo')
    expect(corpMissingOwner.sectionStatus['section-attaches']).toBe('done')
    expect(corpMissingOwner.itemsStatusText).toBe('明细待完善')
    expect(corpMissingOwner.saveHint).toContain('账号所有人')

    // 全部就绪后转为 done 与可提交提示
    const readyProgress = computeReimburseProgress({
      form: createBaseForm({
        taxpayer: '91350000',
        isCorporateAccount: 0,
        isProject: 0,
        accountNumber: '622202',
        depositBank: '建行'
      }),
      items: [createItem({ haveInvoice: 1, amount: 200, allocatedAmount: 200 })],
      invoiceCount: 1,
      attachCount: 0,
      taskLogCount: 2,
      state: { isFormEdit: true, isOprate: false, isH: false },
      canUpdateAccount: false,
      isCashier: false
    })
    expect(readyProgress.sectionStatus['section-payment']).toBe('done')
    expect(readyProgress.sectionStatus['section-items']).toBe('done')
    expect(readyProgress.sectionStatus['section-logs']).toBe('done')
    expect(readyProgress.paymentStatusText).toBeUndefined()
    expect(readyProgress.itemsStatusText).toBe('共 1 项')
    expect(readyProgress.saveHint).toBe('必填信息已完整，可保存或提交申请。')
  })

  it('分态底部提示覆盖更正账户、审批办理、出纳付款、已归档与普通只读态', () => {
    expect(
      resolveReimburseSaveHint({
        state: { isFormEdit: false, isOprate: false, isH: false },
        canUpdateAccount: true,
        isCashier: true,
        missingLabels: []
      })
    ).toContain('更正账户信息')

    expect(
      resolveReimburseSaveHint({
        state: { isFormEdit: false, isOprate: true, isH: false },
        canUpdateAccount: false,
        isCashier: false,
        missingLabels: []
      })
    ).toContain('审批办理态')

    expect(
      resolveReimburseSaveHint({
        state: { isFormEdit: false, isOprate: true, isH: false },
        canUpdateAccount: false,
        isCashier: true,
        missingLabels: []
      })
    ).toContain('出纳付款节点')

    expect(
      resolveReimburseSaveHint({
        state: { isFormEdit: false, isOprate: false, isH: true },
        canUpdateAccount: false,
        isCashier: false,
        missingLabels: []
      })
    ).toContain('已归档只读查阅态')
  })
})

describe('W3-04 分片 A：ReimburseApplyView 与子组件 P1/P2 回归验证', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    }

    vi.spyOn(reimburseApi, 'getTaxpayerSelectListApi').mockResolvedValue([
      { identificationId: 1, taxNumber: '91350000', nameView: '宏发路桥集团' }
    ])
    vi.spyOn(reimburseApi, 'getBankAccountsApi').mockRejectedValue(new Error('LI-171 AES-32'))
    vi.spyOn(reimburseApi, 'getExpenseCategoryLeafListApi').mockResolvedValue([
      { id: 1, name: '办公用品' }
    ])
    vi.spyOn(reimburseApi, 'getTripForLastYearByUserApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 100,
      pages: 0
    })
  })

  it('P1-2 / P1-3 / P1-4 / P1-6 / P2-1：新建态无幽灵审批记录、区块01接入FlowFieldGrid、#extra与#instructions合规', async () => {
    routeQuery.wfId = '10'
    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    const sections = flowShell.props('sections') as FlowSectionItem[]
    expect(sections.map((s) => `${s.number}:${s.id}`)).toEqual([
      '01:section-base',
      '02:section-payment',
      '03:section-invoices',
      '04:section-items',
      '05:section-attaches'
    ])
    expect(wrapper.find('#section-logs').exists()).toBe(false)

    // P1-3：传入实时 section-status 与缺失提示 save-hint
    expect(flowShell.props('sectionStatus')).toMatchObject({
      'section-base': 'done',
      'section-payment': 'todo',
      'section-invoices': 'optional',
      'section-items': 'todo',
      'section-attaches': 'optional'
    })
    expect(String(flowShell.props('saveHint'))).toContain('还差')

    // P1-4：区块 01 迁入 FlowFieldGrid（系统生成只读灰底）
    const baseSection = wrapper.find('#section-base')
    expect(baseSection.findComponent({ name: 'FlowFieldGrid' }).exists()).toBe(true)
    expect(baseSection.findAll('.ro-val')).toHaveLength(3)
    expect(baseSection.text()).toContain('系统生成')
    expect(baseSection.text()).toContain('张三')
    expect(baseSection.text()).toContain('财务部')

    // P1-6：子表无重复小标题、空态提示清晰，添加明细迁入 FlowSection #extra 且为 primary plain
    const itemsSectionComp = wrapper
      .findAllComponents({ name: 'FlowSection' })
      .find((sec) => sec.props('id') === 'section-items')
    expect(itemsSectionComp).toBeDefined()
    expect(itemsSectionComp!.find('.table-header-bar').exists()).toBe(false)
    expect(itemsSectionComp!.text()).toContain('暂无报销明细，请点击右上角「添加明细」')
    const extraAddBtn = itemsSectionComp!
      .findAllComponents({ name: 'ElButton' })
      .find((b) => b.text().includes('添加明细'))
    expect(extraAddBtn).toBeDefined()
    expect(extraAddBtn?.props('type')).toBe('primary')
    expect(extraAddBtn?.props('plain')).toBe(true)
    expect(itemsSectionComp!.find('.heading-extra').text()).toContain('添加明细')

    // P2-1：填表说明经由 FlowShell #instructions 插槽渲染（不重复手写独立 FlowInstructions）
    expect(flowShell.findAllComponents({ name: 'FlowInstructions' })).toHaveLength(1)
    expect(flowShell.find('.form-instructions').text()).toContain('填写说明')
  })

  it('P1-2 & P2-1：非编辑态隐藏发票区块后主区与侧栏编号严格连续同步，有日志时才追加 section-logs', async () => {
    routeQuery.isH = '1'
    routeQuery.wfInstId = '888'
    routeQuery.procInstId = 'proc-888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '' },
      reimbursement: { wfInstId: 888, applyMan: '1001', applyManName: '', orgName: '' },
      reimbursementItems: []
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [
        { actName: '财务审核', dealUserName: '李四', actionName: '同意', dealTime: '2026-10-10' }
      ],
      total: 1,
      pageSize: 100,
      pages: 1
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    const sections = flowShell.props('sections') as FlowSectionItem[]
    expect(sections.map((s) => `${s.number}:${s.id}`)).toEqual([
      '01:section-base',
      '02:section-payment',
      '03:section-items',
      '04:section-attaches',
      '05:section-logs'
    ])

    // 主区 FlowSection 编号与侧栏 100% 一致（无 04/05 错位）
    expect(wrapper.find('#section-items .section-number').text().trim()).toBe('03')
    expect(wrapper.find('#section-attaches .section-number').text().trim()).toBe('04')
    expect(wrapper.find('#section-logs').exists()).toBe(true)
    expect(flowShell.props('saveHint')).toBe('当前为已归档只读查阅态，仅支持流转查阅与打印。')
    // 只读态空字段优雅回显 —
    expect(wrapper.findAll('#section-base .ro-val.is-empty')).toHaveLength(3)
    // 只读态不展示填写说明插槽
    expect(flowShell.findAllComponents({ name: 'FlowInstructions' })).toHaveLength(0)
  })

  it('P1-5：PaymentInfoSection 关联项目编辑态含搜索图标与 primary plain 按钮，只读态纯文本回显', async () => {
    const baseProps = {
      form: createBaseForm({ isProject: 1, projectName: '福厦高铁一标' }),
      taxNumbers: [],
      bankAccounts: [],
      canUpdateAccount: false,
      isCashier: false,
      isSubmitPaperDocuments: false,
      disableOnSelectTaxpayer: false,
      totalAmount: 0
    }

    const editWrapper = mount(PaymentInfoSection, {
      props: { ...baseProps, isFormEdit: true },
      global: { plugins: [ElementPlus] }
    })
    const selectBtn = editWrapper.findComponent({ name: 'ElButton' })
    expect(selectBtn.exists()).toBe(true)
    expect(selectBtn.props('type')).toBe('primary')
    expect(selectBtn.props('plain')).toBe(true)
    expect(selectBtn.text()).toContain('选择项目')
    await selectBtn.trigger('click')
    expect(editWrapper.emitted('select-project')).toHaveLength(1)

    const readonlyWrapper = mount(PaymentInfoSection, {
      props: {
        ...baseProps,
        form: createBaseForm({ isProject: 1, projectName: '' }),
        isFormEdit: false
      },
      global: { plugins: [ElementPlus] }
    })
    expect(readonlyWrapper.find('.btn-select-project').exists()).toBe(false)
    expect(readonlyWrapper.find('.readonly-project-value').text().trim()).toBe('—')
  })

  it('P1-6：InvoiceUploadSection 与 ReimbursementItemsTable 操作按钮清零 type="success" 并保留状态标签', async () => {
    const uploadWrapper = mount(InvoiceUploadSection, {
      props: {
        isFormEdit: true,
        invoices: [
          {
            fileId: 'f1',
            fileName: 'inv.pdf',
            amountTotal: 100,
            allocatedAmount: 0,
            verificationStatus: true
          }
        ],
        stats: {
          total: 1,
          totalAmount: 100,
          usableCount: 1,
          usableAmount: 100,
          manualCount: 0,
          manualAmount: 0,
          unusableCount: 0,
          unusableAmount: 0
        }
      },
      global: { plugins: [ElementPlus] }
    })
    const removeInvalidBtn = uploadWrapper
      .findAllComponents({ name: 'ElButton' })
      .find((b) => b.text().includes('删除无效发票'))
    expect(removeInvalidBtn?.props('type')).toBe('primary')
    expect(removeInvalidBtn?.props('plain')).toBe(true)
    // 语义状态标签仍保留 success
    expect(
      uploadWrapper.findAllComponents({ name: 'ElTag' }).some((t) => t.props('type') === 'success')
    ).toBe(true)

    const tableWrapper = mount(ReimbursementItemsTable, {
      props: {
        items: [createItem()],
        expenseCategories: [{ id: 1, name: '办公用品' }],
        canOperateTripFlowList: [],
        isFormEdit: true
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const buttons = tableWrapper.findAllComponents({ name: 'ElButton' })
    expect(buttons.some((b) => b.props('type') === 'success')).toBe(false)
    const uploadVoucherBtn = buttons.find((b) => b.text().includes('上传凭证'))
    const selectInvoiceBtn = buttons.find((b) => b.text().includes('选择发票'))
    expect(uploadVoucherBtn?.props('type')).toBe('primary')
    expect(uploadVoucherBtn?.props('plain')).toBe(true)
    expect(selectInvoiceBtn?.props('type')).toBe('primary')
    expect(selectInvoiceBtn?.props('plain')).toBe(true)
  })
})
