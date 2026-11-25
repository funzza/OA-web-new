import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMockUserInfo } from '../../../helpers'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../helpers/platformStubs'
import ReimburseApplyView from '@/modules/flow/reimburse/views/ReimburseApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import * as reimburseApi from '@/api/flow/reimburse'
import * as buildApi from '@/api/project/build'
import * as instApi from '@/api/flow/inst'
import { http } from '@/core/http'

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()
const routerPushMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: routerPushMock })
}))

describe('费用报销审批视图组件 (ReimburseApplyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = createMockUserInfo({
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    })

    vi.spyOn(reimburseApi, 'getTaxpayerSelectListApi').mockResolvedValue([
      { identificationId: 1, taxNumber: '91350000', nameView: '宏发路桥集团' }
    ])
    vi.spyOn(reimburseApi, 'getBankAccountsApi').mockResolvedValue([
      {
        accountId: 1,
        isCorporateAccount: 1,
        accountOwner: '宏发路桥',
        accountNumber: '622201',
        depositBank: '工行'
      },
      {
        accountId: 2,
        isCorporateAccount: 0,
        accountOwner: '张三',
        accountNumber: '622202',
        depositBank: '建行'
      }
    ])
    vi.spyOn(reimburseApi, 'getExpenseCategoryLeafListApi').mockResolvedValue([
      { id: 1, name: '办公用品' },
      { id: 2, name: '国内差旅费' }
    ])
    vi.spyOn(reimburseApi, 'getTripForLastYearByUserApi').mockResolvedValue([
      { wfInstId: 999, wfTitle: '张三出差福州流程' }
    ])
    vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([
      { registrant: 101, registrantName: '李四' }
    ])
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: {
        list: [{ projectId: 'P01', projectName: '福厦高铁二标段', projectCateName: '市政工程' }],
        total: 1,
        pageSize: 5,
        pages: 1
      }
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
    vi.spyOn(reimburseApi, 'saveReimburseApi').mockResolvedValue({
      wfInstId: 123,
      wfTitle: '测试流程'
    })
    vi.spyOn(reimburseApi, 'submitReimburseApi').mockResolvedValue({ wfInstId: 123 })
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('新建模式正确初始化申请人与申请日期', async () => {
    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('费用报销审批')
    const vm = wrapper.vm
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.orgName).toBe('财务部')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('明细行添加与删除拦截', async () => {
    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加明细'))
    expect(addBtn).toBeDefined()
    await addBtn?.trigger('click')
    await flushPromises()

    // 默认生成一行
    const itemsTable = wrapper.findComponent({ name: 'ReimbursementItemsTable' })
    expect(itemsTable.props('items').length).toBe(1)

    // 模拟行内已有发票绑定时删除拦截
    itemsTable.props('items')[0].invoiceBindings = [
      { fileId: 'f1', amountTotal: 100, allocatedAmount: 100 }
    ]
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    const delBtn = itemsTable.findAll('button').find((b) => b.text().includes('删除'))
    await delBtn?.trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请先删除该行已关联的发票信息')
  })

  it('PaymentByCashier 节点渲染出纳专属视图与打印动作', async () => {
    routeQuery.tacheCode = 'PaymentByCashier'
    routeQuery.userId = '1001'
    routeQuery.wfInstId = '888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_报销' },
      reimbursement: { wfInstId: 888, applyMan: '1001', invalid: '0', totalAmount: 100 },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 出纳节点应显示打印按钮
    const printBtn = wrapper.findAll('button').find((b) => b.text().includes('打印'))
    expect(printBtn).toBeDefined()
  })

  it('递交纸质单据 submitPaperDocuments 节点渲染打印', async () => {
    routeQuery.tacheCode = 'submitPaperDocuments'
    routeQuery.userId = '1001'
    routeQuery.wfInstId = '888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_报销' },
      reimbursement: { wfInstId: 888, applyMan: '1001', invalid: '0', totalAmount: 100 },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const printBtn = wrapper.findAll('button').find((b) => b.text().includes('打印'))
    expect(printBtn).toBeDefined()
  })

  it('canUpdateAccount 状态下显示更正红字告警与更正按钮', async () => {
    routeQuery.tacheCode = 'PaymentByCashier'
    routeQuery.userId = '1001'
    routeQuery.wfInstId = '888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_报销' },
      reimbursement: { wfInstId: 888, applyMan: '1001', invalid: '1', totalAmount: 100 },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('收款账户信息有误，请修订！')
    const updateBtn = wrapper.find('.btn-update-account')
    expect(updateBtn.exists()).toBe(true)

    // 点击更正账户
    const updateSpy = vi.spyOn(reimburseApi, 'updateReimburseAccountApi').mockResolvedValue('')
    await updateBtn.trigger('click')
    await flushPromises()
    // 因 accountNumber 为空拦截
    expect(updateSpy).not.toHaveBeenCalled()
  })

  it('项目选择弹窗联动回填', async () => {
    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const paymentSection = wrapper.findComponent({ name: 'PaymentInfoSection' })
    paymentSection.vm.$emit('select-project')
    await flushPromises()

    const projectDialog = wrapper.findComponent({ name: 'ProjectSelectDialog' })
    expect(projectDialog.props('visible')).toBe(true)

    projectDialog.vm.$emit('confirm', { projectId: 'P99', projectName: '漳州跨海大桥' })
    await flushPromises()

    const vm = wrapper.vm
    expect(vm.form.projectId).toBe('P99')
    expect(vm.form.projectName).toBe('漳州跨海大桥')
  })

  it('审批节点 FlowShell 事件与意见双向绑定及流转', async () => {
    routeQuery.taskId = 'task-888'
    routeQuery.wfInstId = '777'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '待审报销单' },
      reimbursement: { wfInstId: 777, applyMan: '9999', invalid: '0', totalAmount: 200 },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    expect(flowShell.exists()).toBe(true)

    // 1. 意见为空时，触发审批流转被拦截
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    flowShell.vm.$emit('finishProc')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请填写您的审批意见或建议')

    // 2. 填写意见后，触发审批流转成功调用 finishTaskApi
    flowShell.vm.$emit('update:opinion', '同意报销费用')
    await flushPromises()
    flowShell.vm.$emit('finishProc')
    await flushPromises()
    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(instApi.finishTaskApi).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: 'task-888', note: '同意报销费用' })
    )
  })

  it('只读态下关联出差流程与发票需人工核验标签渲染', async () => {
    routeQuery.isH = '1'
    routeQuery.wfInstId = '777'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '历史报销单' },
      reimbursement: { wfInstId: 777, applyMan: '1001', invalid: '0', totalAmount: 500 },
      reimbursementItems: [
        {
          id: 1,
          expenseType: 2,
          haveInvoice: 1,
          expenseDate: '2026-11-01',
          description: '出差福州费用',
          relevanceTripFlow: 999,
          relevanceTripFlowTitle: '福州出差流程',
          amount: 500,
          reimbursementInvoices: [
            {
              fileId: 'inv-1',
              fileName: 'inv-1.pdf',
              amountTotal: 500,
              amountUsed: 500,
              invoiceNumber: 'NO123456',
              manualVerificationRequired: true
            }
          ]
        }
      ]
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const itemsTable = wrapper.findComponent({ name: 'ReimbursementItemsTable' })
    expect(itemsTable.exists()).toBe(true)
    const tooltips = itemsTable.findAllComponents({ name: 'ElTooltip' })
    const tripTooltip = tooltips.find((t) => t.props('content') === '福州出差流程')
    expect(tripTooltip).toBeDefined()
    expect(tripTooltip?.props('content')).toBe('福州出差流程')
    expect(itemsTable.text()).toContain('点击查看关联出差流程')
    expect(itemsTable.text()).toContain('需人工核验')
  })

  it('文件在线预览契约统一经平台适配器 openProtectedFilePreview 发起', async () => {
    const spies = setupPlatformTestSpies()
    const authStore = useAuthStore()
    authStore.token = 'mock-token'
    authStore.userInfo = createMockUserInfo({
      userId: '1001',
      staffId: '20086',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1'
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const itemsTable = wrapper.findComponent({ name: 'ReimbursementItemsTable' })
    itemsTable.vm.$emit('preview-file', '10086')
    await flushPromises()

    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledTimes(1)
    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: '10086',
      mode: 'preview',
      token: 'mock-token',
      staffId: '20086',
      entId: '1'
    })
  })

  it('P0-1 防回归：getReimburseInfoApi 传平铺 { wfInstId } 而非双层 { params: { wfInstId } }', async () => {
    vi.restoreAllMocks()
    const httpGetSpy = vi.spyOn(http, 'get').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '报销详情' }
    })
    await reimburseApi.getReimburseInfoApi('888')
    expect(httpGetSpy).toHaveBeenCalledWith('/reimburse/getInfo', { wfInstId: '888' })
  })

  it('P1-2 防回归：归档只读态 (isH=1) 下即使 invalid=1 也绝不展示更正账户按钮与告警', async () => {
    routeQuery.isH = '1'
    routeQuery.tacheCode = 'PaymentByCashier'
    routeQuery.userId = '1001'
    routeQuery.wfInstId = '888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_报销' },
      reimbursement: { wfInstId: 888, applyMan: '1001', invalid: '1', totalAmount: 100 },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.btn-update-account').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('收款账户信息有误，请修订！')
  })

  it('P1-3 & P1-4 防回归：详情回填格式化毫秒时间戳 applyDate、过滤未声明脏字段，且审批日志传 pageNo: 1', async () => {
    routeQuery.wfInstId = '888'
    routeQuery.procInstId = 'proc-888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_报销' },
      reimbursement: {
        wfInstId: 888,
        applyMan: '1001',
        applyDate: 1715472000000,
        totalAmount: 100,
        manualVerificationRequired: true,
        manualVerificationInvoiceCount: 2
      },
      reimbursementItems: []
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = wrapper.vm
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Reflect.get(vm.form, 'manualVerificationRequired')).toBeUndefined()
    expect(instApi.pageProcTaskLogApi).toHaveBeenCalledWith({
      procInstId: 'proc-888',
      pageNo: 1,
      pageSize: 100
    })
  })

  it('Live-2 防回归：loadBaseData 中 getBankAccountsApi 失败不連坐清空费用归属单位与报销类型下拉', async () => {
    vi.spyOn(reimburseApi, 'getBankAccountsApi').mockRejectedValue(new Error('code=-1'))

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const paymentSection = wrapper.findComponent({ name: 'PaymentInfoSection' })
    const itemsTable = wrapper.findComponent({ name: 'ReimbursementItemsTable' })
    expect(paymentSection.props('taxNumbers')).toHaveLength(1)
    expect(itemsTable.props('expenseCategories')).toHaveLength(2)
  })

  it('Live-3 防回归：同路由从 ?wfInstId=888 切换到新建 ?wfId=999 时，form.wfInstId 归零且明细/附件/日志清空', async () => {
    routeQuery.wfInstId = '888'
    routeQuery.procInstId = 'proc-888'

    vi.spyOn(reimburseApi, 'getReimburseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 888, wfTitle: '张三_旧报销单' },
      reimbursement: {
        wfInstId: 888,
        applyMan: '1001',
        remark: '旧备注',
        totalAmount: 500
      },
      attaches: [{ fileId: 'att-1', fileName: 'old.pdf' }],
      reimbursementItems: [
        {
          id: 'item-1',
          expenseType: 1,
          haveInvoice: 0,
          amount: 500,
          expenseDate: 0,
          description: '旧明细'
        }
      ]
    })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [
        { actName: '部门审批', dealUserName: '李四', actionName: '同意', dealTime: '2026-01-01' }
      ],
      total: 1,
      pageSize: 100,
      pages: 1
    })

    const wrapper = mount(ReimburseApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = wrapper.vm
    expect(vm.form.wfInstId).toBe(888)
    expect(vm.form.remark).toBe('旧备注')
    expect(vm.reimbursementItems).toHaveLength(1)
    expect(vm.attaches).toHaveLength(1)
    expect(vm.taskLogList).toHaveLength(1)

    // 切换到新建态 ?wfId=999
    delete routeQuery.wfInstId
    delete routeQuery.procInstId
    routeQuery.wfId = '999'
    await vm.init()
    await flushPromises()

    expect(vm.form.wfInstId).toBe('')
    expect(vm.form.wfId).toBe('999')
    expect(vm.form.remark).toBe('')
    expect(vm.reimbursementItems).toEqual([])
    expect(vm.attaches).toEqual([])
    expect(vm.taskLogList).toEqual([])
  })
})
