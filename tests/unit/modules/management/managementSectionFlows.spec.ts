/**
 * 租客信息管理与园区经营台账模块 · 业务分区全链路单元测试（任务卡 T-0031，T-0069 加固）
 * 覆盖 7 个业务分区组件的 CRUD 与联动计算，以及 T-0069 三大铁律专项：
 * - 铁律②：6 处弹窗移除 append-to-body=false 后 teleport 挂载 document.body，
 *   全部弹窗断言面向 document.body / 组件实例（wrapper 内查不到弹窗 DOM）；
 * - 铁律④：水电费表底数/单价空串不按 0 参与差值（Jackson2Object null -> ""）；
 * - 铁律⑤：各分区弹窗重开经 createXxxForm() 全量重置，不残留上一条 serialNumber。
 * 另有测试路由根路径占位专项（消除初始 location 空路径 [Vue Router warn] 噪音）。
 *
 * 视图与模块契约（路由/源码回归/端点契约/列表页/详情页外壳）见 managementViews.spec.ts；
 * 纯函数层见 useManagementPure.spec.ts；共享工具见 managementSpecUtils.ts。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ElMessage } from 'element-plus'
import * as managementApi from '@/api/management'
import {
  bodyDialog,
  bodyInputs,
  clickDialogButton,
  clearTeleportNodes,
  emitBodyModelUpdate,
  findButton,
  findRowButton,
  flushPromises,
  installManagementApiMocks,
  installSilentMessages,
  mount,
  mountListPage,
  mountOptions,
  mountSection,
  createTestRouter,
  setBodyInput,
  SurrenderSectionOverrides,
  tenantRow,
  TenantSectionOverrides
} from './managementSpecUtils'
import { SECTION_COMPONENTS } from './managementSpecUtils'
import TenantInfoSection from '@/modules/management/components/TenantInfoSection.vue'
import UtilityFeeSection from '@/modules/management/components/UtilityFeeSection.vue'
import CarportSection from '@/modules/management/components/CarportSection.vue'
import RentRegisterSection from '@/modules/management/components/RentRegisterSection.vue'
import ParkingFeeStatSection from '@/modules/management/components/ParkingFeeStatSection.vue'
import ParkingCardSection from '@/modules/management/components/ParkingCardSection.vue'
import LeaseSurrenderSection from '@/modules/management/components/LeaseSurrenderSection.vue'

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  installManagementApiMocks()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

/* ================================================================== 一、租户分区 */

describe('T-0031 视图：租户信息登记分区（TenantInfoSection）', () => {
  const mountTenant = (overrides: TenantSectionOverrides = {}) =>
    mountSection(TenantInfoSection, { tenantRows: [tenantRow()], loading: false, ...overrides })

  it('表单按查询行回填且日期截取为 yyyy-MM-dd；保存提交整行（旧 onSubmit 语义）', async () => {
    const wrapper = mountTenant()
    await flushPromises()
    const values = wrapper
      .findAll('.tenant-form input')
      .map((item) => (item.element as HTMLInputElement).value)
    expect(values).toContain('甲公司')
    expect(values).toContain('张三')
    expect(values).toContain('2026-02-01')
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        serialNumber: '9',
        UnitName: '甲公司',
        Contacts: '张三',
        TenantArea: '120',
        TenantDeposit: '5000',
        SurrenderStatus: '办理中'
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
    wrapper.unmount()
  })

  it('批量导入拦截非 Excel；isScan 时无按钮且输入禁用；历史表渲染查询响应全部行', async () => {
    const wrapper = mountTenant()
    await flushPromises()
    const upload = wrapper.findComponent({ name: 'ElUpload' })
    const beforeUpload = upload.vm.beforeUpload
    expect(await beforeUpload(new File(['x'], 'demo.txt', { type: 'text/plain' }))).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('仅支持 .xls / .xlsx 文件')
    expect(managementApi.importManagementTenantApi).not.toHaveBeenCalled()
    expect(await beforeUpload(new File(['x'], 'demo.xlsx'))).toBe(false)
    await flushPromises()
    expect(managementApi.importManagementTenantApi).toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('导入成功！')
    wrapper.unmount()
    const scan = mountTenant({ isScan: true })
    await flushPromises()
    expect(findButton(scan, '保存')).toBeUndefined()
    expect(findButton(scan, '批量导入')).toBeUndefined()
    const disabled = scan.findAll('.tenant-form input').filter((item) => {
      const element = item.element as HTMLInputElement
      return element.disabled || element.readOnly
    })
    expect(disabled.length).toBeGreaterThan(0)
    scan.unmount()
    const history = mountTenant({
      tenantRows: [tenantRow(), tenantRow({ serialNumber: '10', UnitName: '乙公司' })]
    })
    await flushPromises()
    expect(history.text()).toContain('合同历史记录')
    expect(history.text()).toContain('乙公司')
    expect(history.text()).toContain('统一社会信用代码')
    history.unmount()
  })
})

/* ================================================================== 二、水电分区 */

describe('T-0031 视图：电费/水费分区（UtilityFeeSection）', () => {
  const mountUtility = (feeKind: 'power' | 'water') => mountSection(UtilityFeeSection, { feeKind })

  it('电费：挂载查询列表，弹窗含两个 el-date-picker，表底数单价联动带出三项', async () => {
    const wrapper = mountUtility('power')
    await flushPromises()
    expect(managementApi.selectElectricityFeeApi).toHaveBeenCalledWith('P-1001')
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyDialog().querySelectorAll('.el-date-editor').length).toBe(2)
    expect(bodyDialog().textContent).toContain('电表第一次抄表时间')
    // 弹窗输入顺序：单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    await setBodyInput(3, '100')
    await setBodyInput(4, '350')
    await setBodyInput(8, '0.8')
    const values = bodyInputs().map((item) => item.value)
    expect(values).toContain('250')
    expect(values).toContain('200')
    wrapper.unmount()
  })

  it('电费新增走 insert 且 code=projectId；编辑回填后走 update', async () => {
    const wrapper = mountUtility('power')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    await setBodyInput(0, '甲公司')
    await clickDialogButton('确定')
    expect(managementApi.insertElectricityFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    expect(managementApi.updateElectricityFeeApi).not.toHaveBeenCalled()
    wrapper.unmount()
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [
        {
          serialNumber: '7',
          UnitName: '甲公司',
          contacts: '张三',
          ContactsPhone: '360001',
          PowerStart: '100',
          PowerEnd: '350',
          PowerConsumptionCost: '0.8',
          Balance: '200',
          MonthBalance: '200',
          PowerStarttime: '2026-01-01 00:00:00',
          PowerEndtime: '2026-06-30 00:00:00'
        }
      ],
      total: 1,
      pages: 1
    })
    const edit = mountUtility('power')
    await flushPromises()
    await findRowButton(edit, '编辑')?.trigger('click')
    await flushPromises()
    expect(bodyInputs()[0].value).toBe('7')
    expect(bodyInputs()[1].value).toBe('甲公司')
    await clickDialogButton('确定')
    expect(managementApi.updateElectricityFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        serialNumber: { value: '7', state: true },
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    edit.unmount()
  })

  it('电费删除传裸 serialNumber；水费查询水表接口、弹窗为水表字段且新增走 water_insert', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [{ serialNumber: '7', UnitName: '甲公司' }],
      total: 1,
      pages: 1
    })
    const power = mountUtility('power')
    await flushPromises()
    await findRowButton(power, '删除')?.trigger('click')
    await flushPromises()
    expect(managementApi.deleteElectricityFeeApi).toHaveBeenCalledWith('7')
    power.unmount()
    const water = mountUtility('water')
    await flushPromises()
    expect(managementApi.selectWaterFeeApi).toHaveBeenCalledWith('P-1001')
    await findButton(water, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyDialog().textContent).toContain('水实用量（吨）')
    expect(bodyDialog().textContent).toContain('水表第一次抄表时间')
    expect(bodyDialog().querySelectorAll('.el-date-editor').length).toBe(2)
    // 水费弹窗输入顺序：单位名称/联系人/抄表时间×2/实用量/总余额/总结余
    await setBodyInput(0, '甲公司')
    await clickDialogButton('确定')
    expect(managementApi.insertWaterFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    water.unmount()
  })
})

/* ================================================================== 三、四台账分区 */

describe('T-0031 视图：车位/租金/停车费统计/停车卡分区', () => {
  it('车位登记新增走 insert；租金登记未收金额联动且日期控件为 el-date-picker', async () => {
    const carport = mountSection(CarportSection)
    await flushPromises()
    expect(managementApi.selectCarportApi).toHaveBeenCalledWith('P-1001')
    await findButton(carport, '新增')?.trigger('click')
    await flushPromises()
    await setBodyInput(0, '甲公司')
    await setBodyInput(1, '闽A12345')
    await clickDialogButton('确定')
    expect(managementApi.insertCarportApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        CarNumber: { value: '闽A12345', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    carport.unmount()

    const rent = mountSection(RentRegisterSection)
    await flushPromises()
    await findButton(rent, '新增')?.trigger('click')
    await flushPromises()
    await setBodyInput(2, '10000')
    await setBodyInput(3, '3000')
    expect(bodyInputs().map((item) => item.value)).toContain('7000')
    const pickers = bodyDialog().querySelectorAll('.el-date-editor')
    expect(pickers.length).toBe(2)
    emitBodyModelUpdate(pickers[0], 'ElDatePicker', '2026-01-01')
    await flushPromises()
    rent.unmount()
  })

  it('停车费统计月数与应缴金额联动；停车卡费用新增走 parking_insert', async () => {
    const stat = mountSection(ParkingFeeStatSection)
    await flushPromises()
    await findButton(stat, '新增')?.trigger('click')
    await flushPromises()
    const pickers = bodyDialog().querySelectorAll('.el-date-editor')
    expect(pickers.length).toBe(4)
    emitBodyModelUpdate(pickers[1], 'ElDatePicker', '2026-01-01')
    emitBodyModelUpdate(pickers[2], 'ElDatePicker', '2026-04-01')
    await flushPromises()
    expect(bodyInputs().map((item) => item.value)).toContain('3')
    stat.unmount()

    const card = mountSection(ParkingCardSection)
    await flushPromises()
    expect(managementApi.selectParkingCardApi).toHaveBeenCalledWith('P-1001')
    await findButton(card, '新增')?.trigger('click')
    await flushPromises()
    await setBodyInput(1, '甲公司')
    await clickDialogButton('确定')
    expect(managementApi.insertParkingCardApi).toHaveBeenCalledWith(
      expect.objectContaining({
        Payer: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    card.unmount()
  })
})

/* ================================================================== 四、退租分区 */

describe('T-0031 视图：退租信息登记分区（LeaseSurrenderSection）', () => {
  const mountSurrender = (overrides: SurrenderSectionOverrides = {}) =>
    mountSection(LeaseSurrenderSection, {
      tenantRows: [tenantRow()],
      loading: false,
      editMode: false,
      ...overrides
    })

  it('查看态只读与事件上传；编辑态保存仅合并退租字段；isScan=true 无编辑/保存按钮', async () => {
    const view = mountSurrender()
    await flushPromises()
    expect(findButton(view, '保存')).toBeUndefined()
    const actual = view.findAll('.surrender-form input')[6]
    expect((actual.element as HTMLInputElement).disabled).toBe(true)
    await findButton(view, '编辑')?.trigger('click')
    expect(view.emitted('request-edit')).toBeTruthy()
    view.unmount()

    const edit = mountSurrender({ editMode: true })
    await flushPromises()
    await findButton(edit, '取消')?.trigger('click')
    expect(edit.emitted('cancel-edit')).toBeTruthy()
    // 表单输入顺序：退租日期/办理状态/退款账户/押金应退/结清扣款/违约扣款/实际应退
    const inputs = edit.findAll('.surrender-form input')
    await inputs[4].setValue('800')
    await inputs[5].setValue('200')
    await flushPromises()
    await findButton(edit, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: '甲公司',
        Contacts: '张三',
        UtilitySettlementDeduction: '800',
        BreachDeduction: '200',
        ActualRefundAmount: '4000'
      })
    )
    expect(edit.emitted('saved')).toBeTruthy()
    edit.unmount()

    const scan = mountSurrender({ isScan: true, editMode: true })
    await flushPromises()
    expect(findButton(scan, '编辑')).toBeUndefined()
    expect(findButton(scan, '保存')).toBeUndefined()
    scan.unmount()
  })
})

/* ================================================================== 五、铁律专项 */

describe('T-0069 铁律②④⑤：弹窗挂载/空串防御/重开重置', () => {
  /** 6 处弹窗宿主（新增按钮打开弹窗），逐一验证挂载点 */
  const DIALOG_HOSTS: Array<[string, () => ReturnType<typeof mount>]> = [
    [
      'ManagementInfoListView',
      () => mount(SECTION_COMPONENTS.listView, mountOptions(createTestRouter()))
    ],
    ['UtilityFeeSection', () => mountSection(SECTION_COMPONENTS.utility, { feeKind: 'power' })],
    ['CarportSection', () => mountSection(SECTION_COMPONENTS.carport)],
    ['RentRegisterSection', () => mountSection(SECTION_COMPONENTS.rent)],
    ['ParkingFeeStatSection', () => mountSection(SECTION_COMPONENTS.parkingFeeStat)],
    ['ParkingCardSection', () => mountSection(SECTION_COMPONENTS.parkingCard)]
  ]

  it.each(DIALOG_HOSTS)(
    '%s 的新增弹窗挂载 document.body 而非组件实例内（铁律②）',
    async (_name, host) => {
      const wrapper = host()
      await flushPromises()
      await findButton(wrapper, '新增')?.trigger('click')
      await flushPromises()
      expect(bodyDialog(), '弹窗应挂载于 document.body').toBeTruthy()
      expect(wrapper.find('.el-dialog').exists(), 'wrapper 内不应残留弹窗 DOM').toBe(false)
      wrapper.unmount()
    }
  )

  it('弹窗重开全字段重置：编辑后改新增不残留上一条 serialNumber（铁律⑤）', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [{ serialNumber: '7', UnitName: '甲公司', contacts: '张三' }],
      total: 1,
      pages: 1
    })
    const power = mountSection(UtilityFeeSection, { feeKind: 'power' })
    await flushPromises()
    await findRowButton(power, '编辑')?.trigger('click')
    await flushPromises()
    expect(bodyInputs().map((item) => item.value)).toContain('7')
    await clickDialogButton('取消')
    await flushPromises()
    await findButton(power, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyInputs().map((item) => item.value)).not.toContain('7')
    await clickDialogButton('确定')
    expect(managementApi.insertElectricityFeeApi).toHaveBeenCalled()
    expect(managementApi.updateElectricityFeeApi).not.toHaveBeenCalled()
    power.unmount()

    // 列表页：修改项目后取消，再新增时 projectId 回落空串
    const { wrapper } = await mountListPage()
    await findRowButton(wrapper, '修改')?.trigger('click')
    await flushPromises()
    await clickDialogButton('取消')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    await setBodyInput(0, 'XM-009')
    await setBodyInput(1, '园区九期')
    await clickDialogButton('确定')
    expect(managementApi.saveManagementProjectApi).toHaveBeenLastCalledWith({
      projectId: '',
      projectNo: 'XM-009',
      projectName: '园区九期',
      types: '0',
      remarks: ''
    })
    wrapper.unmount()
  })

  it('水电费弹窗表底数空串不按 0 参与差值：仅填本期表底时三项联动均为 0（铁律④）', async () => {
    const wrapper = mountSection(UtilityFeeSection, { feeKind: 'power' })
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    // 电费弹窗输入顺序：单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    // 仅填 6 月表底 350 与电费价格 0.8，1 月表底保持空串（后端 Jackson2Object null -> "" 场景）
    await setBodyInput(4, '350')
    await setBodyInput(8, '0.8')
    const values = bodyInputs().map((item) => item.value)
    expect(values[3], '1 月表底仍为空串').toBe('')
    expect(values[7], '电实用量不得按 350 - 0 虚增').toBe('0')
    expect(values[9], '总余额不得虚增').toBe('0')
    expect(values[10], '总结余不得虚增').toBe('0')
    wrapper.unmount()
  })

  it('测试路由补齐根路径占位：初始 location 不再触发 Vue Router 无匹配告警', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const router = createTestRouter()
    const wrapper = mount(TenantInfoSection, {
      ...mountOptions(router),
      props: { projectId: 'P-1001', isScan: false, tenantRows: [tenantRow()], loading: false }
    })
    await flushPromises()
    wrapper.unmount()
    const messages = warn.mock.calls.map((args) => String(args[0]))
    expect(messages.filter((item) => item.includes('No match found'))).toEqual([])
    warn.mockRestore()
  })
})
