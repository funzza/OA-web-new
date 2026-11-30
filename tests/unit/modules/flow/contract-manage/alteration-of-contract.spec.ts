/**
 * 合同变更流程（/flow/AlterationOfContract）与路由大小写兼容单元测试（任务卡 T-0099）
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import { useAuthStore } from '@/stores/auth'
import * as contractManageApi from '@/api/flow/contract-manage'
import * as instApi from '@/api/flow/inst'
import * as lodop from '@/core/lodop'
import { flowContractManageRoutes } from '@/modules/flow/contract-manage/routes'
import AlterationOfContractView from '@/modules/flow/contract-manage/views/AlterationOfContractView.vue'
import ContractChangeSelectDialog from '@/modules/flow/contract-manage/components/contract-alteration/ContractChangeSelectDialog.vue'
import {
  applyContractChangeDetail,
  buildAlterationDetailFields,
  buildContractAlterationPayload,
  createInitialAlterationForm,
  resolveRelatedSignFlowPath,
  validateContractAlterationForSubmit
} from '@/modules/flow/contract-manage/composables/useAlterationOfContractForm'

const routerPushMock = vi.fn()
const routerBackMock = vi.fn()
const currentRouteState = reactive({
  path: '/flow/AlterationOfContract',
  query: {} as Record<string, string>
})

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return {
    ...actual,
    useRoute: () => currentRouteState,
    useRouter: () => ({
      push: routerPushMock,
      back: routerBackMock
    })
  }
})

describe('flowContractManageRoutes 路由注册与大小写兼容', () => {
  it('注册 2 条合同流程路由且均标 skipMenuAuth，sensitive: false 兼容驼峰与小写跳转', async () => {
    expect(flowContractManageRoutes).toHaveLength(2)
    expect(flowContractManageRoutes.every((r) => r.meta?.skipMenuAuth === true)).toBe(true)

    const testRouter = createRouter({
      history: createMemoryHistory(),
      sensitive: false,
      strict: false,
      routes: flowContractManageRoutes
    })

    // 兼容 SignRecordView / ArchiveTable 的驼峰跳转 /flow/contractCachetApplyNew?wfInstId=123
    const camelResolved = testRouter.resolve('/flow/contractCachetApplyNew?wfInstId=123456')
    expect(camelResolved.name).toBe('flowContractCachetApplynew')
    expect(camelResolved.query.wfInstId).toBe('123456')
    expect(camelResolved.meta.skipMenuAuth).toBe(true)

    // 兼容全小写 /flow/alterationofcontract?wfId=88
    const alterResolved = testRouter.resolve('/flow/alterationofcontract?wfId=88')
    expect(alterResolved.name).toBe('AlterationOfContract')
    expect(alterResolved.query.wfId).toBe('88')
    expect(alterResolved.meta.skipMenuAuth).toBe(true)
  })
})

describe('useAlterationOfContractForm 纯函数：防空串校验、详情回填与载荷组装', () => {
  it('applyContractChangeDetail 将后端数值 changeCategory 归一为字符串并防御 null -> ""', () => {
    const form = createInitialAlterationForm()
    applyContractChangeDetail(form, {
      wfBaseMsg: {
        wfInstId: '9001001',
        wfId: '5001',
        wfTitle: '张三_测试项目_合同变更_申请',
        importance: 1
      },
      contractChangeExtend: {
        projectId: '3001',
        projectName: '测试项目',
        contractId: '7001',
        contractName: '甲公司_分包合同_HT01____合同额：10000.00元',
        changeCategory: 1,
        originalContractAmount: 10000,
        revisedContractAmount: '',
        paidAmount: null,
        signatory: '甲公司',
        remark: '增补工程量'
      }
    })

    expect(form.changeCategory).toBe('1')
    expect(form.changeCategoryName).toBe('变更')
    expect(form.originalContractAmount).toBe(10000)
    expect(form.revisedContractAmount).toBe('')
    expect(form.paidAmount).toBe('')
  })

  it('validateContractAlterationForSubmit 精准校验变更/解除/中止三分类并拦截空串 "" 且放行 0', () => {
    const base = createInitialAlterationForm('', '5001')
    base.projectId = '3001'
    base.contractId = '7001'
    base.remark = '补充说明'

    // 1. 变更：空串 "" 不得被 Number("") 误当成 0 放行；显式 0 合法
    base.changeCategory = '1'
    base.revisedContractAmount = ''
    expect(validateContractAlterationForSubmit(base)).toEqual({
      valid: false,
      message: '请填写变更后金额'
    })
    base.revisedContractAmount = 0
    expect(validateContractAlterationForSubmit(base).valid).toBe(true)

    // 2. 解除：无需填写金额即可通过
    base.changeCategory = '2'
    expect(validateContractAlterationForSubmit(base).valid).toBe(true)

    // 3. 中止：依次校验已付/已收发票/结算金额
    base.changeCategory = '3'
    base.paidAmount = ''
    expect(validateContractAlterationForSubmit(base).message).toBe('请填写已支付金额')
    base.paidAmount = 100
    base.receivedInvoiceAmount = ''
    expect(validateContractAlterationForSubmit(base).message).toBe('请填写已开票金额')
    base.receivedInvoiceAmount = 80
    base.settlementAmount = ''
    expect(validateContractAlterationForSubmit(base).message).toBe('请先填写结算金额')
    base.settlementAmount = 90
    expect(validateContractAlterationForSubmit(base).valid).toBe(true)
  })

  it('buildContractAlterationPayload 按方案 5-A1 区分 save/submit 金额策略、清洗签约方并防 corporateSeal 残留', () => {
    const form = createInitialAlterationForm('', '5001')
    form.projectId = '3001'
    form.contractId = '7001'
    form.changeCategory = '1'
    form.revisedContractAmount = 88000
    form.paidAmount = 1234
    form.signatory = ' 某 建 设 集 团 '
    form.remark = '调价说明'

    const sampleAttachs = [
      {
        fileId: 'f-1',
        fileName: '变更协议.pdf',
        corporateSeal: true,
        disableSignStatus: false,
        sealList: [{ seqId: 's-1', sealName: '公司合同章' }]
      }
    ]

    // 1. mode='save'：非当前分类金额保持发送 ''（不写入伪 0），当前分类保留表单值
    const savePayload = buildContractAlterationPayload({
      form,
      wfTitle: '张三_项目A_合同变更_申请',
      attachs: sampleAttachs,
      settingEnableStatus: true,
      mode: 'save'
    })
    expect(savePayload.contractChangeExtend.signatory).toBe('某建设集团')
    expect(savePayload.contractChangeExtend.revisedContractAmount).toBe(88000)
    expect(savePayload.contractChangeExtend.paidAmount).toBe('')
    expect(savePayload.contractChangeExtend.receivedInvoiceAmount).toBe('')
    expect(savePayload.contractChangeExtend.settlementAmount).toBe('')
    expect(savePayload.fileSealList).toEqual([
      { fileId: 'f-1', corporateSeal: true, sealIdList: ['s-1'] }
    ])

    // 2. mode='submit'：已选变更类别时非当前分类金额显式传 0 覆写库表旧列
    const submitPayload = buildContractAlterationPayload({
      form,
      wfTitle: '张三_项目A_合同变更_申请',
      attachs: sampleAttachs,
      settingEnableStatus: true,
      mode: 'submit'
    })
    expect(submitPayload.contractChangeExtend.revisedContractAmount).toBe(88000)
    expect(submitPayload.contractChangeExtend.paidAmount).toBe(0)
    expect(submitPayload.contractChangeExtend.receivedInvoiceAmount).toBe(0)
    expect(submitPayload.contractChangeExtend.settlementAmount).toBe(0)

    // 3. 切至解除（2）且清空签约方：save 保持 ''、submit 显式传 0 覆写清零，corporateSeal 复位 false
    form.changeCategory = '2'
    form.signatory = '   '
    const cancelSavePayload = buildContractAlterationPayload({
      form,
      wfTitle: '张三_项目A_合同解除_申请',
      attachs: [
        {
          fileId: 'f-1',
          fileName: '解除协议.pdf',
          corporateSeal: true,
          disableSignStatus: false,
          sealList: [{ seqId: 's-1', sealName: '公司合同章' }]
        }
      ],
      settingEnableStatus: true,
      mode: 'save'
    })
    expect(cancelSavePayload.contractChangeExtend.revisedContractAmount).toBe('')
    expect(cancelSavePayload.contractChangeExtend.paidAmount).toBe('')
    expect(cancelSavePayload.contractChangeExtend.receivedInvoiceAmount).toBe('')
    expect(cancelSavePayload.contractChangeExtend.settlementAmount).toBe('')

    const cancelSubmitPayload = buildContractAlterationPayload({
      form,
      wfTitle: '张三_项目A_合同解除_申请',
      attachs: [
        {
          fileId: 'f-1',
          fileName: '解除协议.pdf',
          corporateSeal: true,
          disableSignStatus: false,
          sealList: [{ seqId: 's-1', sealName: '公司合同章' }]
        }
      ],
      settingEnableStatus: true,
      mode: 'submit'
    })
    expect(cancelSubmitPayload.contractChangeExtend.revisedContractAmount).toBe(0)
    expect(cancelSubmitPayload.contractChangeExtend.paidAmount).toBe(0)
    expect(cancelSubmitPayload.contractChangeExtend.receivedInvoiceAmount).toBe(0)
    expect(cancelSubmitPayload.contractChangeExtend.settlementAmount).toBe(0)
    expect(cancelSubmitPayload.attaches[0].corporateSeal).toBe(false)
    expect(cancelSubmitPayload.fileSealList).toEqual([
      { fileId: 'f-1', corporateSeal: false, sealIdList: ['s-1'] }
    ])

    // 关联签章流程路径分流 + 签约方电话脱敏配置
    expect(resolveRelatedSignFlowPath('820116725460992')).toBe('/flow/contractcachetapplynew')
    expect(resolveRelatedSignFlowPath('1276823719124992')).toBe('/flow/StaffContractSignApply')
    expect(resolveRelatedSignFlowPath('8801')).toBe('/flow/AlterationOfContract')
    expect(
      buildAlterationDetailFields('1').find((f) => f.key === 'signatoryPhone')?.sensitiveType
    ).toBe('phone')
  })
})

describe('ContractChangeSelectDialog 变更合同分页选择弹窗', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('打开时拉取 getAllContract、支持关键词筛选与分页，重开时全量重置状态', async () => {
    const mockList = Array.from({ length: 10 }, (_, idx) => ({
      contractId: `c-${idx + 1}`,
      contractName:
        idx === 9 ? '特例单位_材料合同_HT10____合同额：888.00元' : `单位${idx + 1}_合同`,
      contractPrice: (idx + 1) * 100
    }))
    const listSpy = vi
      .spyOn(contractManageApi, 'listProjectContractsForChangeApi')
      .mockResolvedValue(mockList)

    const wrapper = mount(ContractChangeSelectDialog, {
      props: { visible: true, projectId: 'p-100' },
      global: { plugins: [ElementPlus] },
      attachTo: document.body
    })
    await flushPromises()

    expect(listSpy).toHaveBeenCalledWith('p-100')
    // 默认每页 8 条
    expect(document.body.querySelectorAll('.contract-change-select-dialog tbody tr')).toHaveLength(
      8
    )

    // 关键词筛选命中第 10 条
    const input = document.body.querySelector<HTMLInputElement>(
      '.contract-change-select-dialog .keyword-input input'
    )
    expect(input).not.toBeNull()
    input!.value = '特例单位'
    input!.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(document.body.querySelectorAll('.contract-change-select-dialog tbody tr')).toHaveLength(
      1
    )

    // 选中行并点击确定
    const row = document.body.querySelector<HTMLElement>('.contract-change-select-dialog tbody tr')
    row!.click()
    await flushPromises()
    const confirmBtn = document.body.querySelector<HTMLButtonElement>(
      '.contract-change-select-dialog .confirm-btn'
    )
    confirmBtn!.click()
    await flushPromises()

    expect(wrapper.emitted('confirm')?.[0]?.[0]).toEqual(mockList[9])

    // 重开后搜索词被重置，重新恢复 8 条首页展示
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    expect(document.body.querySelectorAll('.contract-change-select-dialog tbody tr')).toHaveLength(
      8
    )

    wrapper.unmount()
  })
})

describe('AlterationOfContractView 合同变更流程全生命周期交互', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.path = '/flow/AlterationOfContract'
    currentRouteState.query = {}
    useAuthStore().userInfo = createMockUserInfo({ userId: 1001, userName: '张三' })
    vi.spyOn(contractManageApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pages: 0,
      pageNum: 1,
      pageSize: 10
    })
  })

  it('新建态选项目与变更合同自动拉取原合同/已签章附件，提交时透传完整载荷', async () => {
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    const origSpy = vi
      .spyOn(contractManageApi, 'getContractOriginalFilesApi')
      .mockResolvedValue([{ fileId: 'orig-1', fileName: '原合同扫描件.pdf' }])
    const signedSpy = vi
      .spyOn(contractManageApi, 'getContractSignedFilesApi')
      .mockResolvedValue([{ fileId: 'sign-1', fileName: '原已签章合同.pdf' }])
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const submitSpy = vi
      .spyOn(contractManageApi, 'submitContractChangeApi')
      .mockResolvedValue('99001')
    const printSpy = vi
      .spyOn(lodop, 'printWithFallback')
      .mockResolvedValue({ channel: 'browser', ok: true })

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 模拟选项目 -> 选合同
    const buildDialog = wrapper.findComponent({ name: 'OaBuildProjectSelectDialog' })
    buildDialog.vm.$emit('confirm', { projectId: '3001', projectName: '大桥建设工程' })
    await flushPromises()

    const contractDialog = wrapper.findComponent(ContractChangeSelectDialog)
    contractDialog.vm.$emit('confirm', {
      contractId: '7001',
      contractName: '宏发分包_HT001____合同额：50000.00元',
      contractPrice: 50000
    })
    await flushPromises()

    expect(origSpy).toHaveBeenCalledWith('7001')
    expect(signedSpy).toHaveBeenCalledWith('7001')
    expect(wrapper.text()).toContain('原合同扫描件.pdf')
    expect(wrapper.text()).toContain('原已签章合同.pdf')

    // 填写变更类别=1、变更后金额、带空格的签约方，验证切换分类清非当前金额及清空签约方复位 corporateSeal
    const vm = wrapper.vm
    vm.form.changeCategory = '1'
    vm.form.revisedContractAmount = 55000
    await flushPromises()
    vm.form.changeCategory = '3'
    await flushPromises()
    expect(vm.form.revisedContractAmount).toBe('')
    vm.form.paidAmount = 1000
    vm.form.changeCategory = '1'
    await flushPromises()
    expect(vm.form.paidAmount).toBe('')

    vm.attachs = [{ fileId: 'a-1', fileName: '补充协议.pdf', corporateSeal: true, sealList: [] }]
    vm.form.signatory = ' 合作 单位 '
    await flushPromises()
    vm.form.signatory = ''
    await flushPromises()
    expect(vm.attachs[0].corporateSeal).toBe(false)

    vm.form.revisedContractAmount = 55000
    vm.form.signatory = ' 合作 单位 '
    vm.form.remark = '工程变更增加合同额'
    vm.attachs = []
    await flushPromises()

    // 触发提交 + 核验 FlowShell 透传 projectId 及签章关联流程分流跳转
    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    expect(flowShell.props('projectId')).toBe('3001')
    flowShell.vm.$emit('submit')
    await flushPromises()

    const attachSection = wrapper.findComponent({ name: 'ContractSignAttachmentSection' })
    attachSection.vm.$emit('open-flow', { wfId: '8801', wfInstId: '9001' })
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/flow/AlterationOfContract',
      query: { wfInstId: '9001', wfId: '8801', isH: '1' }
    })

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const sentPayload = submitSpy.mock.calls[0][0]
    expect(sentPayload.wfBaseMsg.wfTitle).toBe('张三_大桥建设工程_合同变更_申请')
    expect(sentPayload.contractChangeExtend.contractId).toBe('7001')
    expect(sentPayload.contractChangeExtend.originalContractAmount).toBe(50000)
    expect(sentPayload.contractChangeExtend.revisedContractAmount).toBe(55000)
    expect(sentPayload.contractChangeExtend.signatory).toBe('合作单位')
    expect(sentPayload.fileSealList).toEqual([])

    // 打印走 printWithFallback
    flowShell.vm.$emit('print')
    expect(printSpy).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('审批只读态回填详情并支持「知晓」快捷审批，切换路由至新建态时全量重置无残留', async () => {
    currentRouteState.query = {
      wfInstId: '9001',
      procInstId: '7001',
      tacheCode: 'audit',
      taskId: '6001',
      userId: '1001',
      isH: '0'
    }
    vi.spyOn(contractManageApi, 'getContractChangeInfoApi').mockResolvedValue({
      wfBaseMsg: {
        wfInstId: '9001',
        wfId: '8801',
        wfTitle: '李四_旧项目_合同中止_申请'
      },
      contractChangeExtend: {
        projectId: '4001',
        projectName: '旧项目',
        contractId: '8001',
        contractName: '旧合同',
        changeCategory: 3,
        paidAmount: 2000,
        receivedInvoiceAmount: 1500,
        settlementAmount: 2500,
        applyMan: 2002,
        applyManName: '李四',
        remark: '提前中止履行'
      },
      attaches: [{ fileId: 'att-1', fileName: '中止协议.pdf', sealList: [] }]
    })
    vi.spyOn(contractManageApi, 'getContractOriginalFilesApi').mockResolvedValue([
      { fileId: 'orig-9', fileName: '旧原合同.pdf' }
    ])
    vi.spyOn(contractManageApi, 'getContractSignedFilesApi').mockResolvedValue([])
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    const finishSpy = vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')

    const wrapper = mount(AlterationOfContractView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('旧项目')
    expect(wrapper.text()).toContain('中止')
    expect(wrapper.text()).toContain('旧原合同.pdf')

    // 点击「知晓」快捷按钮
    const ackBtn = wrapper.find('.ack-btn')
    expect(ackBtn.exists()).toBe(true)
    await ackBtn.trigger('click')
    await flushPromises()

    expect(finishSpy).toHaveBeenCalledWith({ taskId: '6001', note: '知晓' })

    // 切换路由到全新发起态，验证全部状态全量重置（无旧项目/旧合同/旧附件残留）
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    currentRouteState.query = { wfId: '8801', tacheCode: 'wfApply' }
    await flushPromises()

    expect(wrapper.vm.form.wfInstId).toBe('')
    expect(wrapper.vm.form.projectId).toBe('')
    expect(wrapper.vm.form.contractId).toBe('')
    expect(wrapper.vm.form.remark).toBe('')
    expect(wrapper.vm.attachs).toEqual([])
    expect(wrapper.vm.originalContractFileList).toEqual([])
    warnSpy.mockRestore()

    wrapper.unmount()
  })
})
