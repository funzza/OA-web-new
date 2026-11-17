import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import ConstructorExpenseView from '@/modules/flow/fin-expense/views/ConstructorExpenseView.vue'
import ConstructorLicenceExpenseView from '@/modules/flow/fin-expense/views/ConstructorLicenceExpenseView.vue'
import { useAuthStore } from '@/stores/auth'
import * as finExpenseApi from '@/api/flow/fin-expense'
import * as projectCoreApi from '@/api/project/core'
import * as instApi from '@/api/flow/inst'
import { useConstructorExpenseForm } from '@/modules/flow/fin-expense/composables/useConstructorExpenseForm'
import { useConstructorLicenceExpenseForm } from '@/modules/flow/fin-expense/composables/useConstructorLicenceExpenseForm'
import type {
  ConstructorExpenseFormModel,
  ConstructorLicenceExpenseFormModel,
  ConstructorLicenceRecordItem
} from '@/modules/flow/fin-expense/types'
import type { ConstructorLicenceRecordItem as LicenceRecordApiRow } from '@/api/flow/fin-expense'

/** 合法 19 位 Luhn 账号（与公共层单测同一口径） */
const VALID_ACCOUNT = '6222021200018888888'

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn() })
}))

interface ConstructorExpenseVm {
  form: ConstructorExpenseFormModel
}

interface ConstructorLicenceVm {
  form: ConstructorLicenceExpenseFormModel
  licenceRecords: ConstructorLicenceRecordItem[]
  autoFill: boolean
  flowState?: { isFormEdit: boolean }
}

/** 在挂载组件中使用组合式函数（与 fin-expense-shared.spec.ts 同范式） */
function mountHook<T>(use: () => T): T {
  let hook!: T
  mount({
    setup() {
      hook = use()
      return () => null
    }
  })
  return hook
}

/** 构造一行证照计费明细（模块层类型，字段齐全） */
function createRecord(
  overrides: Partial<ConstructorLicenceRecordItem> = {}
): ConstructorLicenceRecordItem {
  return {
    upCateName: '建筑工程',
    cateName: '一级建造师',
    catePrice: 800,
    payMode: 1,
    isCompany: 0,
    companyStandard: 0.8,
    companyStandardPercent: '80.0%',
    addItems: 0,
    addItemsStandard: 0.6,
    addItemsStandardPercent: '60.0%',
    amount: 800,
    realAmount: 640,
    payRemark: '年度计费',
    dateStart: '2026-01-01',
    dateEnd: '',
    ...overrides
  }
}

/** 构造接口层明细行：对象字面量可获得隐式索引签名，满足 API 类型的 [key: string]: unknown */
function createApiRecord(overrides: Partial<LicenceRecordApiRow> = {}): LicenceRecordApiRow {
  return { ...createRecord(), ...overrides }
}

/** 读取 mock 接口的首个调用参数 */
function firstCallArg<T>(spy: unknown): T {
  return (spy as { mock: { calls: unknown[][] } }).mock.calls[0][0] as T
}

describe('建造师费用审批 · 组合式函数 (useConstructorExpenseForm)', () => {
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

    vi.spyOn(finExpenseApi, 'saveConstructorExpenseApi').mockResolvedValue({ wfInstId: 123 })
    vi.spyOn(finExpenseApi, 'submitConstructorExpenseApi').mockResolvedValue({ wfInstId: 123 })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  it('wfTitle 按申请人姓名计算（旧 defWfTitle :356-358）', async () => {
    const hook = mountHook(useConstructorExpenseForm)
    hook.form.applyManName = '张三'
    expect(hook.defWfTitle.value).toBe('张三_建造师费用审批申请表')
    // 同步回 form.wfTitle 供申请信息区展示（watch 默认异步刷新）
    await flushPromises()
    expect(hook.form.wfTitle).toBe('张三_建造师费用审批申请表')
  })

  it('checkForm 六条校验的顺序与文案不可变（含银行账号 Luhn 失败分支）', () => {
    const hook = mountHook(useConstructorExpenseForm)
    const warnSpy = vi.spyOn(ElMessage, 'warning')

    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写建造师姓名！')

    hook.form.contractor = '李四'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写专业类别！')

    hook.form.subject = '市政公用工程'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写聘用时间！')

    hook.form.hiringDate = '2026-03-05'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写开户银行！')

    hook.form.bank = '中国工商银行'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写银行账号！')

    hook.form.account = '123456'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('银行账号无效，请检查！')

    hook.form.account = VALID_ACCOUNT
    expect(hook.checkForm()).toBe(true)
    expect(warnSpy).toHaveBeenCalledTimes(6)
  })

  it('载荷：hiringDate 转时间戳、wfCode 固定、wfBaseMsg 六键、applyDate 被剔除', () => {
    const hook = mountHook(useConstructorExpenseForm)
    hook.form.applyManName = '张三'
    hook.form.applyMan = '1001'
    hook.form.contractor = '李四'
    hook.form.subject = '市政公用工程'
    hook.form.hiringDate = '2026-03-05'
    hook.form.bank = '中国工商银行'
    hook.form.account = VALID_ACCOUNT
    hook.form.remark = '一级建造师聘用费用'

    const payload = hook.buildPayload()
    const entity = payload.constructorExpenseExtend as Record<string, unknown>

    expect(entity.wfCode).toBe('constructorExpense')
    expect(entity.hiringDate).toBe(Date.parse('2026-03-05'))
    expect(entity.applyDate).toBeUndefined()
    expect(entity.contractor).toBe('李四')
    expect(entity.remark).toBe('一级建造师聘用费用')
    expect(payload.wfBaseMsg).toEqual({
      wfInstId: '',
      wfId: '',
      wfTitle: '张三_建造师费用审批申请表',
      importance: '1',
      isHide: '0',
      nextStaffId: ''
    })
    expect(payload.attaches).toEqual([])
  })

  it('保存触发 saveConstructorExpenseApi 并回写 wfInstId', async () => {
    const hook = mountHook(useConstructorExpenseForm)
    hook.form.applyManName = '张三'
    hook.form.hiringDate = '2026-03-05'

    await hook.handleSave()
    await flushPromises()

    expect(finExpenseApi.saveConstructorExpenseApi).toHaveBeenCalledTimes(1)
    // T-0060：统一由 useFinExpenseBase.handleSave 回写，保留后端原值类型（数字），
    // 与详情回填 assignFinExpenseDetail 写入的 wfInstId（数字）口径一致
    expect(hook.form.wfInstId).toBe(123)
  })
})

describe('建造师证照费用审批 · 组合式函数 (useConstructorLicenceExpenseForm)', () => {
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

    vi.spyOn(finExpenseApi, 'saveConstructorLicenceExpenseApi').mockResolvedValue({
      wfInstId: 456
    })
    vi.spyOn(finExpenseApi, 'submitConstructorLicenceExpenseApi').mockResolvedValue({
      wfInstId: 456
    })
    vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表' },
      constructorLicenceCostExtend: { applyMan: '1001' },
      records: [],
      attaches: []
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  it('wfTitle 四段拼接（旧标题即写「建造师费用审批申请表」，原样保持）', () => {
    const hook = mountHook(useConstructorLicenceExpenseForm)
    hook.form.applyManName = '张三'
    hook.form.constructorOrg = '福建建工集团'
    hook.form.ownerName = '李四'
    hook.form.totalAmount = 1200

    expect(hook.defWfTitle.value).toBe('张三_建造师费用审批申请表_福建建工集团_李四_1200元')
  })

  it('详情回填：补两个百分比字段、dateStart 格式化、totalAmount 取实体值不重算', async () => {
    vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表' },
      constructorLicenceCostExtend: {
        applyMan: '1001',
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        totalAmount: 1500
      },
      records: [
        {
          upCateName: '建筑工程',
          cateName: '一级建造师',
          catePrice: 800,
          payMode: 1,
          isCompany: 0,
          companyStandard: 0.8,
          addItems: 0,
          addItemsStandard: 0.6,
          amount: 800,
          realAmount: 640,
          payRemark: '年度计费',
          dateStart: Date.parse('2026-01-01'),
          dateEnd: Date.parse('2027-01-01')
        }
      ],
      attaches: []
    })

    const hook = mountHook(useConstructorLicenceExpenseForm)
    routeQuery.wfInstId = '777'
    await hook.init()
    await flushPromises()

    expect(hook.form.ownerName).toBe('李四')
    expect(hook.form.constructorOrg).toBe('福建建工集团')
    // 旧 getDetail 中 totalAmount 累加被注释掉，合计取业务实体返回值
    expect(hook.form.totalAmount).toBe(1500)

    const row = hook.licenceRecords.value[0]
    expect(row.companyStandardPercent).toBe('80.0%')
    expect(row.addItemsStandardPercent).toBe('60.0%')
    expect(row.dateStart).toBe('2026-01-01')
  })

  it('getDateEndDisplay 覆盖月 / 年 / 三年 / 五年四个周期分支', () => {
    const hook = mountHook(useConstructorLicenceExpenseForm)

    expect(hook.getDateEndDisplay(createRecord({ payMode: 0 }))).toBe('2026-01-31')
    expect(hook.getDateEndDisplay(createRecord({ payMode: 1 }))).toBe('2027-01-01')
    expect(hook.getDateEndDisplay(createRecord({ payMode: 2 }))).toBe('2028-12-31')
    expect(hook.getDateEndDisplay(createRecord({ payMode: 3 }))).toBe('2030-12-31')
    // 起始时间缺失时无结束时间
    expect(hook.getDateEndDisplay(createRecord({ dateStart: '' }))).toBe('')
  })

  it('licenceId 自动带出：硬编码 wfId、ownerInfoDto 回填、totalAmount 从 0 累加', async () => {
    const flowSpy = vi.spyOn(finExpenseApi, 'getLicenceCostFlowByLicenceIdApi').mockResolvedValue({
      ownerInfoDto: {
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        idCard: '350102199001011234'
      },
      records: [
        createApiRecord({ realAmount: 100.1, companyStandard: 0.8, addItemsStandard: 0.6 }),
        createApiRecord({ realAmount: 200.2, companyStandard: 0.5, addItemsStandard: 0.3 })
      ],
      attaches: []
    })

    const hook = mountHook(useConstructorLicenceExpenseForm)
    routeQuery.licenceId = '888'
    await hook.init()
    await flushPromises()

    expect(flowSpy).toHaveBeenCalledWith('888')
    // P1-6 修复：自动带出态通过 queryOverride 派生状态，绝不原地 Object.assign 篡改 route.query
    expect(routeQuery.wfId).toBeUndefined()
    expect(routeQuery.tacheCode).toBeUndefined()
    expect(hook.form.wfId).toBe('995253183455232')
    expect(hook.flowState.value.isFormEdit).toBe(true)
    expect(hook.autoFill.value).toBe(true)
    expect(hook.form.ownerName).toBe('李四')
    expect(hook.form.constructorOrg).toBe('福建建工集团')
    expect(hook.form.idCard).toBe('350102199001011234')
    expect(hook.licenceRecords.value).toHaveLength(2)
    expect(hook.licenceRecords.value[1].companyStandardPercent).toBe('50.0%')
    expect(hook.licenceRecords.value[1].addItemsStandardPercent).toBe('30.0%')
    // 累加改用 addAmount，避免浮点误差（旧 += 会得 300.29999999999995）
    expect(hook.form.totalAmount).toBe(300.3)
  })

  it('idCard 自动带出：调 getCostFlowAll 并回填明细与合计', async () => {
    const flowSpy = vi.spyOn(finExpenseApi, 'getLicenceCostFlowByIdCardApi').mockResolvedValue({
      ownerInfoDto: {
        ownerName: '王五',
        constructorOrg: '厦门建总',
        idCard: '350203198805051234'
      },
      records: [createApiRecord({ realAmount: 500, dateStart: '2026-02-01' })],
      attaches: []
    })

    const hook = mountHook(useConstructorLicenceExpenseForm)
    routeQuery.idCard = '350203198805051234'
    await hook.init()
    await flushPromises()

    expect(flowSpy).toHaveBeenCalledWith('350203198805051234')
    expect(hook.form.ownerName).toBe('王五')
    expect(hook.autoFill.value).toBe(true)
    expect(hook.form.totalAmount).toBe(500)
    expect(hook.licenceRecords.value[0].dateStart).toBe('2026-02-01')
  })

  it('checkForm 三条校验的顺序与文案不可变（被注释的 Luhn 校验未启用）', () => {
    const hook = mountHook(useConstructorLicenceExpenseForm)
    const warnSpy = vi.spyOn(ElMessage, 'warning')

    // 1. 任一行计费起始时间为空
    hook.licenceRecords.value = [createRecord({ dateStart: '' })]
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写证照计费时间！')

    // 2. 填了开户银行未填银行账号
    hook.licenceRecords.value = [createRecord()]
    hook.form.bank = '中国工商银行'
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写银行卡账号！')

    // 3. 填了银行账号未填开户银行
    hook.form.bankAccount = VALID_ACCOUNT
    hook.form.bank = ''
    expect(hook.checkForm()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('请填写开户银行！')

    // 成对填写即通过（不做 Luhn 校验，与旧代码一致）
    hook.form.bank = '中国工商银行'
    expect(hook.checkForm()).toBe(true)
    expect(warnSpy).toHaveBeenCalledTimes(3)
  })

  it('载荷：records 日期转时间戳且两个百分比展示字段被剔除', () => {
    const hook = mountHook(useConstructorLicenceExpenseForm)
    hook.form.applyManName = '张三'
    hook.form.ownerName = '李四'
    hook.form.constructorOrg = '福建建工集团'
    hook.form.totalAmount = 640
    hook.licenceRecords.value = [createRecord({ payMode: 1, dateStart: '2026-01-01', dateEnd: '' })]

    const payload = hook.buildPayload()
    const entity = payload.constructorLicenceCostExtend as Record<string, unknown>
    const record = payload.records?.[0] as Record<string, unknown> | undefined

    expect(entity.wfCode).toBe('constructorLicenceCost')
    expect(entity.applyDate).toBeUndefined()
    expect(record?.dateStart).toBe(Date.parse('2026-01-01'))
    expect(record?.dateEnd).toBe(Date.parse('2027-01-01'))
    expect(record?.upCateName).toBe('建筑工程')
    expect(record?.realAmount).toBe(640)
    expect(record).not.toHaveProperty('companyStandardPercent')
    expect(record).not.toHaveProperty('addItemsStandardPercent')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_建造师费用审批申请表_福建建工集团_李四_640元')
  })

  it('保存触发 saveConstructorLicenceExpenseApi 并回写 wfInstId', async () => {
    const hook = mountHook(useConstructorLicenceExpenseForm)
    hook.licenceRecords.value = [createRecord()]

    await hook.handleSave()
    await flushPromises()

    expect(finExpenseApi.saveConstructorLicenceExpenseApi).toHaveBeenCalledTimes(1)
    // T-0060：统一由 useFinExpenseBase.handleSave 回写，保留后端原值类型（数字）
    expect(hook.form.wfInstId).toBe(456)
  })
})

describe('建造师费用审批视图 (ConstructorExpenseView.vue)', () => {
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

    vi.spyOn(finExpenseApi, 'getConstructorExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表', applyMan: '1001' },
      constructorExpenseExtend: { applyMan: '1001' },
      attaches: []
    })
    vi.spyOn(finExpenseApi, 'saveConstructorExpenseApi').mockResolvedValue({ wfInstId: 123 })
    vi.spyOn(finExpenseApi, 'submitConstructorExpenseApi').mockResolvedValue({ wfInstId: 123 })
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectName: '福厦高铁二标段'
    } as never)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  it('新建模式初始化申请人信息并渲染全部表单字段', async () => {
    const wrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('建造师费用审批')
    const vm = wrapper.vm as unknown as ConstructorExpenseVm
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.orgName).toBe('财务部')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(vm.form.wfTitle).toBe('张三_建造师费用审批申请表')

    // 标签逐字对齐旧模板 :39-115
    for (const label of [
      '流程标题',
      '申请人',
      '所在部门',
      '申请日期',
      '姓名',
      '专业',
      '聘用时间',
      '开户银行',
      '银行账号',
      '备注',
      '附件区域'
    ]) {
      expect(wrapper.text()).toContain(label)
    }
  })

  it('编辑态显示保存 / 提交申请与打印，归档态全部隐藏', async () => {
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const wrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))
    expect(findBtn('保存')).toBeDefined()
    expect(findBtn('提交申请')).toBeDefined()
    expect(findBtn('打印')).toBeDefined()

    wrapper.unmount()

    routeQuery.isH = '1'
    routeQuery.wfInstId = '777'
    const archived = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const findBtnArchived = (text: string) =>
      archived.findAll('button').find((b) => b.text().includes(text))
    expect(findBtnArchived('保存')).toBeUndefined()
    expect(findBtnArchived('提交申请')).toBeUndefined()
    expect(findBtnArchived('打印')).toBeDefined()
  })

  it('银行账号非法时提交被拦截并提示', async () => {
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const wrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const warnSpy = vi.spyOn(ElMessage, 'warning')
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn?.trigger('click')
    await flushPromises()

    expect(finExpenseApi.submitConstructorExpenseApi).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith('请填写建造师姓名！')
  })

  it('表单合法时提交调用 submitConstructorExpenseApi', async () => {
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const wrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as ConstructorExpenseVm
    vm.form.contractor = '李四'
    vm.form.subject = '市政公用工程'
    vm.form.hiringDate = '2026-03-05'
    vm.form.bank = '中国工商银行'
    vm.form.account = VALID_ACCOUNT
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn?.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(finExpenseApi.submitConstructorExpenseApi).toHaveBeenCalledTimes(1)
    const payload = firstCallArg<{
      constructorExpenseExtend: Record<string, unknown>
      wfBaseMsg: Record<string, unknown>
    }>(finExpenseApi.submitConstructorExpenseApi)
    expect(payload.constructorExpenseExtend.wfCode).toBe('constructorExpense')
    expect(payload.constructorExpenseExtend.hiringDate).toBe(Date.parse('2026-03-05'))
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_建造师费用审批申请表')
  })

  it('详情态回填并格式化聘用时间与项目名', async () => {
    vi.spyOn(finExpenseApi, 'getConstructorExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表', applyMan: '1001' },
      constructorExpenseExtend: {
        applyMan: '1001',
        applyDate: Date.parse('2026-11-16'),
        contractor: '李四',
        subject: '市政公用工程',
        hiringDate: Date.parse('2024-06-30'),
        bank: '中国工商银行',
        account: VALID_ACCOUNT,
        remark: '续聘费用',
        projectId: 'P01'
      },
      attaches: []
    })

    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const vm = wrapper.vm as unknown as ConstructorExpenseVm
    expect(vm.form.contractor).toBe('李四')
    expect(vm.form.hiringDate).toBe('2024-06-30')
    expect(vm.form.applyDate).toBe('2026-11-16')
    expect(projectCoreApi.getProjectFormInfoApi).toHaveBeenCalledWith('P01')
    expect(vm.form.projectName).toBe('福厦高铁二标段')
  })
})

describe('建造师证照费用审批视图 (ConstructorLicenceExpenseView.vue)', () => {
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

    vi.spyOn(finExpenseApi, 'saveConstructorLicenceExpenseApi').mockResolvedValue({
      wfInstId: 456
    })
    vi.spyOn(finExpenseApi, 'submitConstructorLicenceExpenseApi').mockResolvedValue({
      wfInstId: 456
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  /** 构造带两行明细的详情响应（编辑态） */
  function mockDetailWithRecords() {
    vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表', applyMan: '1001' },
      constructorLicenceCostExtend: {
        applyMan: '1001',
        applyDate: Date.parse('2026-11-16'),
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        idCard: '350102199001011234',
        totalAmount: 1140,
        bank: '中国工商银行',
        bankAccount: VALID_ACCOUNT,
        remark: '证照年度费用'
      },
      records: [
        {
          upCateName: '建筑工程',
          cateName: '一级建造师',
          catePrice: 800,
          payMode: 1,
          isCompany: 0,
          companyStandard: 0.8,
          addItems: 0,
          addItemsStandard: 0.6,
          amount: 800,
          realAmount: 640,
          payRemark: '年度计费',
          dateStart: Date.parse('2026-01-01'),
          dateEnd: Date.parse('2027-01-01')
        },
        {
          upCateName: '市政公用工程',
          cateName: '二级建造师',
          catePrice: 500,
          payMode: 2,
          isCompany: 1,
          companyStandard: 0.5,
          addItems: 1,
          addItemsStandard: 0.3,
          amount: 500,
          realAmount: 500,
          payRemark: '三年计费',
          dateStart: Date.parse('2026-03-01'),
          dateEnd: Date.parse('2029-03-01')
        }
      ],
      attaches: []
    })
  }

  it('新建模式渲染持有人字段与 13 列明细表表头', async () => {
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('建造师证照费用审批')
    // 标签逐字对齐旧模板 :39-176
    for (const label of [
      '流程标题',
      '申请人',
      '申请部门',
      '申请日期',
      '姓名',
      '所属部门',
      '身份证号',
      '费用总计',
      '开户银行',
      '银行账号',
      '备注',
      '附件区域'
    ]) {
      expect(wrapper.text()).toContain(label)
    }
    // 无明细时展示空态
    expect(wrapper.text()).toContain('暂无证照计费明细')
  })

  it('13 列明细表渲染、百分比列展示与日期推导', async () => {
    mockDetailWithRecords()
    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const table = wrapper.findComponent({ name: 'ConstructorLicenceRecordsTable' })
    expect(table.exists()).toBe(true)
    expect(table.props('records')).toHaveLength(2)

    const vm = wrapper.vm as unknown as ConstructorLicenceVm
    // 旧 getDetail :784-817 未格式化 applyDate（只读输入框直显毫秒时间戳），
    // 新实现按 D17.1 纯前端最小修复接纳 formatDateDisplay
    expect(vm.form.applyDate).toBe('2026-11-16')
    // 共享申请信息区以该值渲染「申请日期」只读输入框
    const baseSection = wrapper.findComponent({ name: 'FinExpenseBaseInfoSection' })
    expect((baseSection.props('form') as { applyDate: string }).applyDate).toBe('2026-11-16')

    const labels = [
      '证书类别',
      '证书名称',
      '标准金额（年）',
      '计费周期',
      '是否为公司标准',
      '公司标准',
      '是否增项',
      '增项标准',
      '参考金额',
      '实际金额',
      '计费说明',
      '计费起始时间',
      '计费结束时间'
    ]
    for (const label of labels) {
      expect(table.text()).toContain(label)
    }

    // 两个百分比列按行展示（0.8 → 80.0%，0.5 → 50.0%）
    expect(table.text()).toContain('80.0%')
    expect(table.text()).toContain('60.0%')
    expect(table.text()).toContain('50.0%')
    expect(table.text()).toContain('30.0%')
    // 计费周期与布尔列文案（旧 :117-142：0 是 / 1 否）
    expect(table.text()).toContain('三年')
    // dateEnd 由周期推导：2026-01-01 + 365 天 = 2027-01-01；2026-03-01 + 1095 天 = 2029-02-28
    expect(table.text()).toContain('2027-01-01')
    expect(table.text()).toContain('2029-02-28')
  })

  it('编辑态可改计费起始时间，只读态禁用编辑', async () => {
    mockDetailWithRecords()
    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const table = wrapper.findComponent({ name: 'ConstructorLicenceRecordsTable' })
    expect(table.props('isFormEdit')).toBe(true)
    expect(table.findAllComponents({ name: 'ElDatePicker' }).length).toBeGreaterThan(0)

    wrapper.unmount()

    routeQuery.isH = '1'
    const readonlyWrapper = mount(ConstructorLicenceExpenseView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const readonlyTable = readonlyWrapper.findComponent({ name: 'ConstructorLicenceRecordsTable' })
    expect(readonlyTable.props('isFormEdit')).toBe(false)
    expect(readonlyTable.findAllComponents({ name: 'ElDatePicker' }).length).toBe(0)
    // 只读态同样展示两个百分比列
    expect(readonlyTable.text()).toContain('80.0%')
    expect(readonlyTable.text()).toContain('50.0%')
  })

  it('自动带出态：姓名 / 所属部门 / 身份证号 / 费用总计保持只读（旧 :73,83,89,101）', async () => {
    vi.spyOn(finExpenseApi, 'getLicenceCostFlowByLicenceIdApi').mockResolvedValue({
      ownerInfoDto: {
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        idCard: '350102199001011234'
      },
      records: [createApiRecord({ dateStart: '2026-01-01' })],
      attaches: []
    })

    routeQuery.licenceId = '888'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const vm = wrapper.vm as unknown as ConstructorLicenceVm
    expect(vm.autoFill).toBe(true)
    expect(vm.form.ownerName).toBe('李四')
    // 自动带出场景下即使处于编辑态，持有人相关字段也只读
    expect(vm.flowState?.isFormEdit ?? true).toBe(true)

    // 按标签定位字段单元格（业务字段均无 placeholder，与旧代码一致）
    const cells = wrapper.findAll('.field-cell')
    const inputByLabel = (label: string) =>
      cells.find((cell) => cell.find('label').text() === label)?.findComponent({ name: 'ElInput' })
    expect(inputByLabel('姓名')?.props('readonly')).toBe(true)
    expect(inputByLabel('身份证号')?.props('readonly')).toBe(true)
    expect(inputByLabel('所属部门')?.props('readonly')).toBe(true)
    // 开户银行 / 银行账号不随 autoFill 只读
    expect(inputByLabel('开户银行')?.props('readonly')).toBe(false)
  })

  it('保存提交 records：日期为时间戳且不含两个百分比展示字段', async () => {
    mockDetailWithRecords()
    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn?.trigger('click')
    await flushPromises()

    expect(finExpenseApi.saveConstructorLicenceExpenseApi).toHaveBeenCalledTimes(1)
    const payload = firstCallArg<{
      constructorLicenceCostExtend: Record<string, unknown>
      records: Array<Record<string, unknown>>
    }>(finExpenseApi.saveConstructorLicenceExpenseApi)

    expect(payload.constructorLicenceCostExtend.wfCode).toBe('constructorLicenceCost')
    expect(payload.constructorLicenceCostExtend.applyDate).toBeUndefined()
    expect(payload.records).toHaveLength(2)
    payload.records.forEach((record) => {
      expect(record).not.toHaveProperty('companyStandardPercent')
      expect(record).not.toHaveProperty('addItemsStandardPercent')
      expect(typeof record.dateStart).toBe('number')
      expect(typeof record.dateEnd).toBe('number')
    })
    expect(payload.records[0].dateStart).toBe(Date.parse('2026-01-01'))
    expect(payload.records[0].dateEnd).toBe(Date.parse('2027-01-01'))
    expect(payload.records[1].dateStart).toBe(Date.parse('2026-03-01'))
    // 计费周期「三年」= 1095 天：2026-03-01 + 1095 天 = 2029-02-28
    expect(payload.records[1].dateEnd).toBe(Date.parse('2029-02-28'))
  })

  it('归档态不显示保存 / 提交申请', async () => {
    mockDetailWithRecords()
    routeQuery.isH = '1'
    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    const findBtn = (text: string) => wrapper.findAll('button').find((b) => b.text().includes(text))
    expect(findBtn('保存')).toBeUndefined()
    expect(findBtn('提交申请')).toBeUndefined()
    expect(findBtn('打印')).toBeDefined()
  })

  it('P0-4 防回归：详情与自动带出回填保留 seqId/wfInstId/licenceId/cateId/licenceNo 并在保存提交载荷中透传，且非 autoFill 编辑态可手动修改 totalAmount', async () => {
    vi.spyOn(finExpenseApi, 'getConstructorLicenceExpenseApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 777, wfTitle: '张三_建造师费用审批申请表', applyMan: '1001' },
      constructorLicenceCostExtend: {
        applyMan: '1001',
        applyDate: Date.parse('2026-11-16'),
        ownerName: '李四',
        constructorOrg: '福建建工集团',
        idCard: '350102199001011234',
        totalAmount: 640
      },
      records: [
        {
          seqId: 9001,
          wfInstId: 777,
          licenceId: 5001,
          cateId: 3001,
          licenceNo: '闽1352020202100001',
          upCateName: '建筑工程',
          cateName: '一级建造师',
          catePrice: 800,
          payMode: 1,
          isCompany: 0,
          companyStandard: 0.8,
          addItems: 0,
          addItemsStandard: 0.6,
          amount: 800,
          realAmount: 640,
          payRemark: '年度计费',
          dateStart: Date.parse('2026-01-01'),
          dateEnd: Date.parse('2027-01-01')
        }
      ],
      attaches: []
    })

    routeQuery.wfInstId = '777'
    const wrapper = mount(ConstructorLicenceExpenseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    await flushPromises()

    // 非 autoFill 编辑态下费用总计可编辑（v-model="form.totalAmount"）
    const totalInput = wrapper.find('.total-amount-input').findComponent({ name: 'ElInput' })
    expect(totalInput.props('readonly')).toBe(false)
    totalInput.vm.$emit('update:modelValue', '880')
    await flushPromises()

    const vm = wrapper.vm as unknown as ConstructorLicenceVm
    expect(vm.form.totalAmount).toBe('880')

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn?.trigger('click')
    await flushPromises()

    const payload = firstCallArg<{
      constructorLicenceCostExtend: Record<string, unknown>
      records: Array<Record<string, unknown>>
    }>(finExpenseApi.saveConstructorLicenceExpenseApi)

    expect(payload.constructorLicenceCostExtend.totalAmount).toBe('880')
    expect(payload.records[0]).toMatchObject({
      seqId: 9001,
      wfInstId: 777,
      licenceId: 5001,
      cateId: 3001,
      licenceNo: '闽1352020202100001'
    })

    // Live-3 防回归：同组件从 ?wfInstId=777 切换到新建 ?wfId=999 时，form.wfInstId 归零且明细/附件清空
    delete routeQuery.wfInstId
    routeQuery.wfId = '999'
    const vmWithInit = wrapper.vm as unknown as ConstructorLicenceVm & {
      attaches: unknown[]
      init: () => Promise<void>
    }
    await vmWithInit.init()
    await flushPromises()

    expect(vmWithInit.form.wfInstId).toBe('')
    expect(vmWithInit.form.wfId).toBe('999')
    expect(vmWithInit.form.ownerName).toBe('')
    expect(vmWithInit.licenceRecords).toEqual([])
    expect(vmWithInit.attaches).toEqual([])
  })
})
