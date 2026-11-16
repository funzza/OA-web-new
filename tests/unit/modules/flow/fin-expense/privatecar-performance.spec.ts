import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import PrivateCarUseView from '@/modules/flow/fin-expense/views/PrivateCarUseView.vue'
import PerformanceOfContractView from '@/modules/flow/fin-expense/views/PerformanceOfContractView.vue'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as projectCoreApi from '@/api/project/core'
import * as instApi from '@/api/flow/inst'
import type {
  PerformanceOfContractDetailItem,
  PerformanceOfContractFormModel,
  PrivateCarUseFormModel
} from '@/modules/flow/fin-expense/types'
import { usePrivateCarUseForm } from '@/modules/flow/fin-expense/composables/usePrivateCarUseForm'
import {
  computeDetailSubtotal,
  computeTotalCost,
  usePerformanceOfContractForm
} from '@/modules/flow/fin-expense/composables/usePerformanceOfContractForm'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() })
}))

/** 在挂载组件中实例化组合式函数（返回 setup 内的引用） */
function mountComposable<T>(factory: () => T): T {
  let result!: T
  mount({
    setup() {
      result = factory()
      return () => null
    }
  })
  return result
}

/** 构造一行履约出场明细 */
function createDetail(
  overrides: Partial<PerformanceOfContractDetailItem> = {}
): PerformanceOfContractDetailItem {
  return {
    name: '',
    standard: '',
    airFee: '',
    trainFee: '',
    taxiFee: '',
    hotelFee: '',
    mealFee: '',
    oilFee: '',
    otherFee: '',
    subtotal: 0,
    remark: '',
    ...overrides
  }
}

/** 某天的毫秒时间戳（本地时区，避免依赖 UTC 解析） */
function tsOf(dateText: string): number {
  return new Date(dateText).getTime()
}

describe('分片 C：私车公用与履约出场（composable 层）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never

    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({})
    vi.spyOn(finExpenseApi, 'savePrivateCarUseApi').mockResolvedValue({ wfInstId: 1 })
    vi.spyOn(finExpenseApi, 'submitPrivateCarUseApi').mockResolvedValue({ wfInstId: 1 })
    vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({} as never)
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({} as never)
    vi.spyOn(finExpenseApi, 'savePerformanceOfContractApi').mockResolvedValue({ wfInstId: 1 })
    vi.spyOn(finExpenseApi, 'submitPerformanceOfContractApi').mockResolvedValue({ wfInstId: 1 })
    vi.spyOn(finExpenseApi, 'updatePerformanceOfContractApi').mockResolvedValue({})
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: 'P01',
      projectName: '福厦高铁二标段'
    } as never)
  })

  /* ---------------- 私车公用费用审批 ---------------- */

  it('私车公用：wfTitle 按 `${申请人}_私车公用费用审批申请表` 计算', () => {
    const vm = mountComposable(() => usePrivateCarUseForm())
    vm.form.applyManName = '张三'
    expect(vm.defWfTitle.value).toBe('张三_私车公用费用审批申请表')
  })

  it('私车公用：载荷中 useDate 转毫秒时间戳、wfBaseMsg 六键、剥离 applyDate', () => {
    const vm = mountComposable(() => usePrivateCarUseForm())
    vm.form.applyManName = '张三'
    vm.form.wfInstId = 12
    vm.form.wfId = 'wf-1'
    vm.form.useDate = '2026-11-05'

    const payload = vm.buildPayload()

    expect(payload.privateCarUseExtend.wfCode).toBe('privateCarUse')
    expect(payload.privateCarUseExtend.useDate).toBe(tsOf('2026-11-05'))
    expect(payload.privateCarUseExtend.applyDate).toBeUndefined()
    expect(Object.keys(payload.wfBaseMsg)).toEqual([
      'wfInstId',
      'wfId',
      'wfTitle',
      'importance',
      'isHide',
      'nextStaffId'
    ])
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_私车公用费用审批申请表')
    expect(payload.attaches).toEqual([])
  })

  it('私车公用：isProject 反直觉口径（未选项目 → 1，已选项目 → 0）原样保留', () => {
    const vm = mountComposable(() => usePrivateCarUseForm())
    vm.form.projectId = ''
    expect(vm.buildPayload().privateCarUseExtend.isProject).toBe(1)

    vm.form.projectId = 'P01'
    expect(vm.buildPayload().privateCarUseExtend.isProject).toBe(0)
  })

  it('私车公用：详情回填派生 carTypeName / havePublicTransportName 并回填项目名', async () => {
    routeQuery.wfInstId = '99'
    vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 99, wfId: 'wf-9', wfTitle: '旧标题' },
      privateCarUseExtend: {
        wfInstId: 99,
        carType: '1',
        havePublicTransport: 1,
        projectId: 'P01',
        applyDate: tsOf('2026-10-01'),
        useDate: tsOf('2026-11-05'),
        reason: '赴项目现场',
        miles: '120'
      },
      attaches: [{ fileId: 1, fileName: 'a.pdf' }]
    } as never)

    const vm = mountComposable(() => usePrivateCarUseForm())
    await vm.init()
    await flushPromises()

    expect(vm.form.wfInstId).toBe(99)
    expect(vm.form.carType).toBe('1')
    expect(vm.form.carTypeName).toBe('纯电车')
    expect(vm.form.havePublicTransport).toBe(1)
    expect(vm.form.havePublicTransportName).toBe('有')
    expect(vm.form.applyDate).toBe('2026-10-01')
    expect(vm.form.useDate).toBe('2026-11-05')
    expect(vm.form.projectName).toBe('福厦高铁二标段')
    expect(vm.attaches.value).toHaveLength(1)
  })

  it('私车公用：油车 + 无公共交通的只读展示名派生', async () => {
    routeQuery.wfInstId = '98'
    vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 98 },
      privateCarUseExtend: { wfInstId: 98, carType: '0', havePublicTransport: 0, projectId: '' }
    } as never)

    const vm = mountComposable(() => usePrivateCarUseForm())
    await vm.init()
    await flushPromises()

    expect(vm.form.carTypeName).toBe('油车')
    expect(vm.form.havePublicTransportName).toBe('无')
    // 未选项目时不回填项目名
    expect(projectCoreApi.getProjectFormInfoApi).not.toHaveBeenCalled()
  })

  /* ---------------- 履约出场审批 ---------------- */

  it('履约出场：小计七项费用 floatAdd 累加（含空值与部分填写）', () => {
    expect(computeDetailSubtotal(createDetail())).toBe('0.00')
    expect(
      computeDetailSubtotal(createDetail({ standard: '100', airFee: '200.5', otherFee: '0.25' }))
    ).toBe('300.75')
    expect(computeDetailSubtotal(createDetail({ mealFee: '1', oilFee: '2', taxiFee: '3' }))).toBe(
      '6.00'
    )
  })

  it('履约出场：总计逐行汇总，无明细行时保留数字 0', () => {
    expect(computeTotalCost([])).toBe(0)
    expect(
      computeTotalCost([createDetail({ subtotal: '100.00' }), createDetail({ subtotal: '50.25' })])
    ).toBe('150.25')
  })

  it('履约出场：wfTitle 无下划线（`${申请人}履约出场审批`）', () => {
    const vm = mountComposable(() => usePerformanceOfContractForm())
    vm.form.applyManName = '李四'
    expect(vm.defWfTitle.value).toBe('李四履约出场审批')
  })

  it('履约出场：增行初值 subtotal 为数字 0，删行只移除行不重算总计', () => {
    const vm = mountComposable(() => usePerformanceOfContractForm())
    expect(vm.items.value).toHaveLength(0)

    vm.addDetailItem()
    expect(vm.items.value).toHaveLength(1)
    expect(vm.items.value[0].subtotal).toBe(0)
    expect(vm.items.value[0].name).toBe('')

    vm.items.value[0].airFee = '100'
    vm.recalcRow(0)
    expect(vm.items.value[0].subtotal).toBe('100.00')
    expect(vm.form.totalCost).toBe('100.00')

    vm.addDetailItem()
    vm.items.value[1].airFee = '50'
    vm.recalcRow(1)
    expect(vm.form.totalCost).toBe('150.00')

    // 旧 onDeleteItem :693-695 仅 splice，不重算 totalCost
    vm.deleteDetailItem(0)
    expect(vm.items.value).toHaveLength(1)
    expect(vm.form.totalCost).toBe('150.00')
  })

  it('履约出场：保存载荷只含约定字段且 applyDate 为毫秒时间戳', () => {
    const vm = mountComposable(() => usePerformanceOfContractForm())
    vm.form.applyManName = '李四'
    vm.form.wfInstId = 55
    vm.form.wfId = 'wf-5'
    vm.form.projectId = 'P01'
    vm.form.cause = 1
    vm.form.flowDate = '2026-11-20'
    vm.form.applyDate = '2026-11-16'
    vm.addDetailItem()
    vm.items.value[0].name = '王五'
    vm.items.value[0].airFee = '100'
    vm.recalcRow(0)

    const payload = vm.buildSavePayload()

    expect(Object.keys(payload)).toEqual(['wfBaseMsg', 'performanceOfContract', 'attaches'])
    expect(Object.keys(payload.performanceOfContract).sort()).toEqual(
      ['applyDate', 'cause', 'details', 'flowDate', 'projectId', 'wfCode', 'wfInstId'].sort()
    )
    expect(payload.performanceOfContract.applyDate).toBe(tsOf('2026-11-16'))
    expect(payload.performanceOfContract.wfCode).toBe('PerformanceOfContract')
    expect(payload.performanceOfContract.details).toHaveLength(1)
    // 旧代码 wfBaseMsg 不发 isHide
    expect(payload.wfBaseMsg.isHide).toBeUndefined()
    expect(payload.wfBaseMsg.wfTitle).toBe('李四履约出场审批')
  })

  it('履约出场：更新载荷为 { wfInstId, totalCost, detailList }', () => {
    const vm = mountComposable(() => usePerformanceOfContractForm())
    vm.form.wfInstId = 55
    vm.addDetailItem()
    vm.items.value[0].airFee = '100'
    vm.recalcRow(0)

    const payload = vm.buildUpdatePayload()

    expect(Object.keys(payload).sort()).toEqual(['detailList', 'totalCost', 'wfInstId'])
    expect(payload.wfInstId).toBe(55)
    expect(payload.totalCost).toBe('100.00')
    expect(payload.detailList).toBe(vm.items.value)
  })

  it('履约出场：详情回填 details 明细行、日期格式化与总计', async () => {
    routeQuery.wfInstId = '77'
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 77, wfId: 'wf-7', wfTitle: '旧标题' },
      performanceOfContract: {
        wfInstId: 77,
        wfId: 'wf-7',
        projectId: 'P02',
        cause: 2,
        flowDate: '2026-12-01',
        totalCost: '350.00',
        applyDate: tsOf('2026-11-16'),
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      },
      attaches: []
    } as never)

    const vm = mountComposable(() => usePerformanceOfContractForm())
    await vm.init()
    await flushPromises()

    expect(vm.items.value).toHaveLength(1)
    expect(vm.items.value[0].seqId).toBe(1)
    expect(vm.form.cause).toBe(2)
    expect(vm.form.totalCost).toBe('350.00')
    expect(vm.form.applyDate).toBe('2026-11-16')
    expect(vm.form.projectName).toBe('福厦高铁二标段')
  })

  it('履约出场：旧代码无业务校验，空表单也可保存/提交（不对新增校验放行）', async () => {
    const vm = mountComposable(() => usePerformanceOfContractForm())
    await vm.handleSave()
    await flushPromises()

    // 旧 onSave :697-707 无任何拦截，空表单直接落库
    expect(finExpenseApi.savePerformanceOfContractApi).toHaveBeenCalledTimes(1)
  })
})

describe('分片 C：私车公用视图组件 (PrivateCarUseView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never

    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: 'P01',
      projectName: '福厦高铁二标段'
    } as never)
  })

  it('新建模式初始化申请人与申请日期，并渲染流程标题', async () => {
    routeQuery.wfId = 'wf-1'
    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('私车公用费用审批')
    const baseSection = wrapper.findComponent({ name: 'FinExpenseBaseInfoSection' })
    expect((baseSection.props('form') as { wfTitle: string }).wfTitle).toBe(
      '张三_私车公用费用审批申请表'
    )
    // 旧 :193 附件区行内标签为「附件区域：」
    expect(wrapper.text()).toContain('附件区域')
    // 旧 :54 部门行内标签为「所在部门：」（经共享组件 orgLabel prop 传入）
    expect(wrapper.text()).toContain('所在部门')
    const vm = wrapper.vm as unknown as { form: PrivateCarUseFormModel }
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.orgName).toBe('财务部')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('编辑态显示保存与提交申请，归档态全部隐藏', async () => {
    routeQuery.wfId = 'wf-1'
    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))
    expect(findBtn('保存')).toBeDefined()
    expect(findBtn('提交申请')).toBeDefined()
    expect(findBtn('打印')).toBeDefined()

    wrapper.unmount()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]
    routeQuery.isH = '1'
    routeQuery.wfInstId = '5'
    vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 5, wfId: 'wf-1', wfTitle: '历史单' },
      privateCarUseExtend: { wfInstId: 5, applyMan: '1001', carType: '0' }
    } as never)

    const archived = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const findBtn2 = (text: string) =>
      archived.findAll('button').find((b) => b.text().includes(text))
    expect(findBtn2('保存')).toBeUndefined()
    expect(findBtn2('提交申请')).toBeUndefined()
    expect(findBtn2('打印')).toBeDefined()
  })

  it('私车公用：车辆类型下拉三项与是否有公共交通两项', async () => {
    routeQuery.wfId = 'wf-1'
    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as {
      carTypeOptions: Array<{ text: string; value: string }>
      publicTransportOptions: Array<{ text: string; value: number }>
    }
    expect(vm.carTypeOptions.map((o) => o.text)).toEqual(['油车', '纯电车', '油电混动车'])
    expect(vm.publicTransportOptions.map((o) => o.text)).toEqual(['无', '有'])

    // 车辆类型下拉：旧 :485 首项为空值占位选项 + 3 个车型，共 4 个 el-option
    const carTypeSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    expect(carTypeSelect).toBeDefined()
    expect(carTypeSelect.findAllComponents({ name: 'ElOption' })).toHaveLength(4)

    const radios = wrapper.findAllComponents({ name: 'ElRadio' })
    expect(radios.map((r) => r.text())).toEqual(['无', '有'])
  })

  it('私车公用：只读态展示 carTypeName 与 havePublicTransportName', async () => {
    routeQuery.isH = '1'
    routeQuery.wfInstId = '5'
    vi.spyOn(finExpenseApi, 'getPrivateCarUseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 5, wfId: 'wf-1', wfTitle: '历史单' },
      privateCarUseExtend: {
        wfInstId: 5,
        applyMan: '1001',
        carType: '2',
        havePublicTransport: 1,
        useDate: tsOf('2026-11-05')
      },
      attaches: []
    } as never)

    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as { form: PrivateCarUseFormModel }
    expect(vm.form.carTypeName).toBe('油电混动车')
    expect(vm.form.havePublicTransportName).toBe('有')
    // 只读态通过只读输入框展示派生名称
    const readonlyValues = wrapper
      .findAllComponents({ name: 'ElInput' })
      .map((c) => c.props('modelValue'))
    expect(readonlyValues).toContain('油电混动车')
    expect(readonlyValues).toContain('有')
    // 只读态不渲染下拉与单选
    expect(wrapper.findAllComponents({ name: 'ElSelect' }).length).toBe(0)
    expect(wrapper.findAllComponents({ name: 'ElRadio' }).length).toBe(0)
  })

  it('私车公用：保存与提交触发对应接口且参数形状正确', async () => {
    routeQuery.wfId = 'wf-1'
    const saveSpy = vi
      .spyOn(finExpenseApi, 'savePrivateCarUseApi')
      .mockResolvedValue({ wfInstId: 88 })
    const submitSpy = vi
      .spyOn(finExpenseApi, 'submitPrivateCarUseApi')
      .mockResolvedValue({ wfInstId: 88 })

    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as { form: PrivateCarUseFormModel }
    vm.form.useDate = '2026-11-05'
    vm.form.carType = '0'
    vm.form.beginLocation = '公司'
    vm.form.endLocation = '项目部'
    vm.form.miles = '120'
    vm.form.colleague = '张三、李四'
    vm.form.havePublicTransport = 0
    vm.form.costOrg = '工程部'
    vm.form.expense = '500'
    vm.form.reason = '赴项目现场'
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))

    // 保存
    await findBtn('保存')?.trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const saveArg = saveSpy.mock.calls[0][0]
    expect(Object.keys(saveArg)).toEqual(['privateCarUseExtend', 'wfBaseMsg', 'attaches'])
    expect(saveArg.privateCarUseExtend.isProject).toBe(1)
    expect(saveArg.privateCarUseExtend.useDate).toBe(tsOf('2026-11-05'))
    expect(vm.form.wfInstId).toBe(88)

    // 提交（checkManTask 返回 false，直接提交）
    await findBtn('提交申请')?.trigger('click')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].privateCarUseExtend.wfCode).toBe('privateCarUse')
  })

  it('私车公用：空表单保存不拦截、提交拦截并提示', async () => {
    routeQuery.wfId = 'wf-1'
    const saveSpy = vi.spyOn(finExpenseApi, 'savePrivateCarUseApi').mockResolvedValue({})
    const submitSpy = vi
      .spyOn(finExpenseApi, 'submitPrivateCarUseApi')
      .mockResolvedValue({ wfInstId: 88 })
    const warnSpy = vi.spyOn(ElMessage, 'warning')

    const wrapper = mount(PrivateCarUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))

    // 保存：旧 onSave :854-875 仅跑无 rules 的 validateForm（恒真），不调 checkForm，空表单放行
    await findBtn('保存')?.trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy).not.toHaveBeenCalled()

    // 提交：旧 onSubmit :888 调 checkForm，空表单拦截并提示首条必填文案
    await findBtn('提交申请')?.trigger('click')
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith('请填写用车时间！')
  })
})

describe('分片 C：履约出场视图组件 (PerformanceOfContractView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never

    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: 'P01',
      projectName: '福厦高铁二标段'
    } as never)
  })

  it('新建模式初始化申请人与申请日期，并渲染无下划线流程标题', async () => {
    routeQuery.wfId = 'wf-2'
    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('履约出场审批')
    const baseSection = wrapper.findComponent({ name: 'FinExpenseBaseInfoSection' })
    expect((baseSection.props('form') as { wfTitle: string }).wfTitle).toBe('张三履约出场审批')
    // 旧 :185 附件区行内标签为「附件区域：」
    expect(wrapper.text()).toContain('附件区域')
    // 旧 :55 部门行内标签为「所在部门：」（经共享组件 orgLabel prop 传入）
    expect(wrapper.text()).toContain('所在部门')
    const vm = wrapper.vm as unknown as { form: PerformanceOfContractFormModel }
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('编辑态显示保存与提交申请，归档态隐藏', async () => {
    routeQuery.wfId = 'wf-2'
    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.findAll('button').find((b) => b.text().includes('保存'))).toBeDefined()
    expect(wrapper.findAll('button').find((b) => b.text().includes('提交申请'))).toBeDefined()

    wrapper.unmount()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]
    routeQuery.isH = '1'
    routeQuery.wfInstId = '6'
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '历史单' },
      performanceOfContract: { wfInstId: 6, applyMan: '1001', cause: 1, details: [] }
    } as never)

    const archived = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(archived.findAll('button').find((b) => b.text().includes('保存'))).toBeUndefined()
    expect(archived.findAll('button').find((b) => b.text().includes('提交申请'))).toBeUndefined()
  })

  it('履约出场：明细表 12 列渲染（申请编辑态含操作列）', async () => {
    routeQuery.wfId = 'wf-2'
    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    expect(table.exists()).toBe(true)
    // 编辑态：11 个数据列 + 1 个操作列
    expect(table.findAllComponents({ name: 'ElTableColumn' })).toHaveLength(12)
    // 申请编辑态：姓名可输入、费用列只读（旧 `editable && isOprate` 才可输入）
    expect(table.props('basicEditable')).toBe(true)
    expect(table.props('feeEditable')).toBe(false)
  })

  it('履约出场：申请编辑态可增行改姓名，但费用列为只读（旧 editable && isOprate 才可输入）', async () => {
    routeQuery.wfId = 'wf-2'
    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    expect(table.props('items')).toHaveLength(0)

    // 增行
    table.vm.$emit('add-item')
    await flushPromises()
    expect(table.props('items')).toHaveLength(1)

    // 姓名列渲染输入框，费用列渲染只读文本
    const nameInputs = table.findAll('input')
    expect(nameInputs).toHaveLength(1)
    expect(table.text()).toContain('-')

    // 删行可用
    const delBtn = table.findAll('button').find((b) => b.text().includes('删除'))
    expect(delBtn).toBeDefined()
    table.vm.$emit('remove-item', 0)
    await flushPromises()
    expect(table.props('items')).toHaveLength(0)
  })

  it('履约出场：审批态白名单用户可编辑费用并联动小计与总计，且显示额外提交按钮', async () => {
    routeQuery.wfInstId = '6'
    routeQuery.procInstId = '7'
    routeQuery.tacheCode = 'audit'
    routeQuery.userId = '424209072271360'

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '424209072271360',
      userName: '财务专员',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never

    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '待审单' },
      performanceOfContract: {
        wfInstId: 6,
        applyMan: '9999',
        cause: 1,
        totalCost: '350.00',
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    const vm = wrapper.vm as unknown as { form: PerformanceOfContractFormModel }

    // 白名单审批态：费用列可输入，姓名列与增删不可用（旧 :121-178）
    expect(table.props('feeEditable')).toBe(true)
    expect(table.props('basicEditable')).toBe(false)
    expect(table.findAllComponents({ name: 'ElTableColumn' })).toHaveLength(11)
    expect(table.findAll('button')).toHaveLength(0)

    // 修改某行费用 → 小计与总计联动（旧 input(detail) :831-858）
    const rows = table.props('items') as PerformanceOfContractDetailItem[]
    rows[0].standard = '100'
    rows[0].airFee = '200.5'
    table.vm.$emit('recalc-row', 0)
    await flushPromises()
    expect((table.props('items') as PerformanceOfContractDetailItem[])[0].subtotal).toBe('300.50')
    expect(vm.form.totalCost).toBe('300.50')

    // 旧 :19 的额外「提交」按钮（editable && isOprate）
    const doUpdateBtn = wrapper.find('.btn-do-update')
    expect(doUpdateBtn.exists()).toBe(true)
    expect(doUpdateBtn.text()).toContain('提交')
  })

  it('履约出场：非白名单审批态不显示额外提交按钮且费用列只读', async () => {
    routeQuery.wfInstId = '6'
    routeQuery.procInstId = '7'
    routeQuery.tacheCode = 'audit'
    routeQuery.userId = '1001'

    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '待审单' },
      performanceOfContract: {
        wfInstId: 6,
        applyMan: '9999',
        cause: 1,
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    expect(table.props('feeEditable')).toBe(false)
    expect(wrapper.find('.btn-do-update').exists()).toBe(false)
    // 动作栏调度提交仍可见
    expect(wrapper.findAll('button').find((b) => b.text().includes('提交'))).toBeDefined()
  })

  it('履约出场：只读态禁用明细增删与输入', async () => {
    routeQuery.isH = '1'
    routeQuery.wfInstId = '6'
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '历史单' },
      performanceOfContract: {
        wfInstId: 6,
        applyMan: '1001',
        cause: 1,
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    expect(table.props('basicEditable')).toBe(false)
    expect(table.props('feeEditable')).toBe(false)
    // 只读态无操作列（10 列）
    expect(table.findAllComponents({ name: 'ElTableColumn' })).toHaveLength(11)
    expect(table.findAll('button')).toHaveLength(0)
    expect(table.text()).toContain('赵六')
    expect(table.text()).toContain('350.00')
  })

  it('履约出场：履约时间为自由文本输入（旧 :99 b-form-input type="text"），非日期控件', async () => {
    routeQuery.isH = '1'
    routeQuery.wfInstId = '8'
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 8, wfId: 'wf-2', wfTitle: '历史单' },
      performanceOfContract: {
        wfInstId: 8,
        applyMan: '1001',
        cause: 1,
        flowDate: '2026年11月20日 全天',
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 按标签定位「履约时间」单元格：应为文本输入框，且自由文本原样回显
    const cells = wrapper.findAll('.field-cell')
    const cell = cells.find((c) => c.find('label').text() === '履约时间')
    const input = cell?.findComponent({ name: 'ElInput' })
    expect(input?.exists()).toBe(true)
    expect(input?.props('modelValue')).toBe('2026年11月20日 全天')
    // 旧 :99 为纯文本输入、后端 flow_date 为 String，故不使用日期控件
    expect(cell?.findAllComponents({ name: 'ElDatePicker' }).length).toBe(0)
    expect(wrapper.findAllComponents({ name: 'ElDatePicker' }).length).toBe(0)
  })

  it('履约出场：保存与提交触发对应接口且参数形状正确（旧代码无业务校验拦截）', async () => {
    routeQuery.wfId = 'wf-2'
    const saveSpy = vi
      .spyOn(finExpenseApi, 'savePerformanceOfContractApi')
      .mockResolvedValue({ wfInstId: 66 })
    const submitSpy = vi
      .spyOn(finExpenseApi, 'submitPerformanceOfContractApi')
      .mockResolvedValue({ wfInstId: 66 })

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const table = wrapper.findComponent({ name: 'PerformanceDetailTable' })
    const vm = wrapper.vm as unknown as { form: PerformanceOfContractFormModel }
    vm.form.cause = 1
    vm.form.flowDate = '2026-11-20'
    table.vm.$emit('add-item')
    await flushPromises()
    const rows = table.props('items') as PerformanceOfContractDetailItem[]
    rows[0].name = '王五'
    rows[0].airFee = '100'
    table.vm.$emit('recalc-row', 0)
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))

    // 旧代码无业务校验：即使留空也应放行，此处验证参数形状
    await findBtn('保存')?.trigger('click')
    await flushPromises()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const saveArg = saveSpy.mock.calls[0][0]
    expect(Object.keys(saveArg)).toEqual(['wfBaseMsg', 'performanceOfContract', 'attaches'])
    expect(saveArg.performanceOfContract.details).toHaveLength(1)
    expect(saveArg.performanceOfContract.applyDate).toBe(tsOf(vm.form.applyDate))

    await findBtn('提交申请')?.trigger('click')
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)
    expect(submitSpy.mock.calls[0][0].performanceOfContract.wfCode).toBe('PerformanceOfContract')
  })

  it('履约出场：额外提交按钮同样走先 update 再 finishTask 链路', async () => {
    routeQuery.taskId = 'task-2'
    routeQuery.wfInstId = '6'
    routeQuery.procInstId = '7'
    routeQuery.tacheCode = 'audit'
    routeQuery.userId = '424209072271360'

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '424209072271360',
      userName: '财务专员',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never

    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '待审单' },
      performanceOfContract: {
        wfInstId: 6,
        applyMan: '9999',
        cause: 1,
        totalCost: '350.00',
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    flowShell.vm.$emit('update:opinion', '同意出场')
    await flushPromises()

    await wrapper.find('.btn-do-update').trigger('click')
    await flushPromises()
    await flushPromises()

    expect(finExpenseApi.updatePerformanceOfContractApi).toHaveBeenCalledTimes(1)
    expect(finExpenseApi.updatePerformanceOfContractApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfInstId: 6, totalCost: '350.00' })
    )
    expect(instApi.finishTaskApi).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: 'task-2', note: '同意出场' })
    )
  })

  it('履约出场：审批调度先 update 落库再 finishTask（无需选人分支）', async () => {
    routeQuery.taskId = 'task-1'
    routeQuery.wfInstId = '6'
    routeQuery.procInstId = '7'
    routeQuery.userId = '1001'
    routeQuery.tacheCode = 'audit'
    vi.spyOn(finExpenseApi, 'getPerformanceOfContractApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 6, wfId: 'wf-2', wfTitle: '待审单' },
      performanceOfContract: {
        wfInstId: 6,
        applyMan: '9999',
        cause: 1,
        totalCost: '350.00',
        details: [createDetail({ name: '赵六', subtotal: '350.00', seqId: 1 })]
      }
    } as never)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)

    const wrapper = mount(PerformanceOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const flowShell = wrapper.findComponent({ name: 'FlowShell' })
    flowShell.vm.$emit('update:opinion', '同意出场')
    await flushPromises()
    flowShell.vm.$emit('finishProc')
    await flushPromises()
    await flushPromises()

    expect(finExpenseApi.updatePerformanceOfContractApi).toHaveBeenCalledTimes(1)
    expect(finExpenseApi.updatePerformanceOfContractApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfInstId: 6, totalCost: '350.00' })
    )
    expect(instApi.finishTaskApi).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: 'task-1', note: '同意出场' })
    )
  })
})
