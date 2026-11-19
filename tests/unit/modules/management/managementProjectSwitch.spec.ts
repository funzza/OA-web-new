/**
 * 租客信息管理与园区经营台账模块 · T-0069 外部审查 [FAIL] 返工防回归单测
 * 覆盖 P1-1（同路由 ?projectId= 切换未全量重置并重载）与 P1-2（4 个分区联动 watch
 * 缺回填/重置水合守卫）两项阻塞缺陷，以及建议⑥（normalizeLegacyList 分页值缺省判定）：
 * - 详情页外壳：切换瞬间清空旧项目租户行、按新项目重查、页签复位（铁律⑤）；
 * - 组合式分区（useLedgerSection）与独立挂载分区（UtilityFeeSection）切换 projectId prop
 *   后：弹窗即关、列表清空、按新项目重查；
 * - 水合守卫：openCreate/openEdit/tenantRows 回填/projectId 切换期间联动 watch 不覆写，
 *   派生字段保持初始空串 '' 或行上持久化值，仅在用户实际编辑源字段后重算；
 * - 退租分区 tenantRows 切空不折算 '0'，回填后按公式带出；
 * - normalizeLegacyList 对 ''/null 缺省值回退 list.length 与按 pageSize 计算的页数。
 *
 * 视图与模块契约见 managementViews.spec.ts；分区全链路见 managementSectionFlows.spec.ts；
 * 纯函数层见 useManagementPure.spec.ts；共享挂载/mock 助手一律引自 ./managementSpecUtils。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as managementApi from '@/api/management'
import type {
  ManagementElectricityFeeItem,
  ManagementLegacyListResponse,
  ManagementTenantInfo,
  ManagementWaterFeeItem
} from '@/api/management'
import { normalizeLegacyList } from '@/modules/management/composables/useManagementPure'
import { MANAGEMENT_TYPE } from '@/modules/management/types'
import {
  bodyDialog,
  bodyInputs,
  clickDialogButton,
  clearTeleportNodes,
  findButton,
  findRowButton,
  flushPromises,
  installManagementApiMocks,
  installSilentMessages,
  mountDetail,
  mountSection,
  SECTION_COMPONENTS,
  setBodyInput,
  switchTypeTab,
  tenantRow
} from './managementSpecUtils'

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  installManagementApiMocks()
})

/* ================================================================== 一、P1-1 外壳切换 */

describe('T-0069 返工 P1-1：详情页外壳同路由 ?projectId= 切换', () => {
  it('切换即清空旧项目租户行、按新项目重查并把页签复位到租户信息登记', async () => {
    const { wrapper, router } = await mountDetail()
    expect(managementApi.selectManagementTenantApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('甲公司')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(wrapper.text()).toContain('车牌号')

    // 第二次查询返回手动 resolve 的 pending promise：resolve 前断言切换瞬间的中间态
    let resolveSecond: (page: ManagementLegacyListResponse<ManagementTenantInfo>) => void = () =>
      undefined
    vi.spyOn(managementApi, 'selectManagementTenantApi').mockImplementationOnce(
      () =>
        new Promise<ManagementLegacyListResponse<ManagementTenantInfo>>((resolve) => {
          resolveSecond = resolve
        })
    )
    await router.push({ path: '/management/index', query: { projectId: 'P-2002' } })
    await flushPromises()
    expect(managementApi.selectManagementTenantApi).toHaveBeenLastCalledWith('P-2002')
    expect(wrapper.text(), '切换瞬间不得残留上一条项目的租户行').not.toContain('甲公司')
    expect(wrapper.text(), '页签复位到租户信息登记').toContain('合同历史记录')
    expect(wrapper.text(), '页签复位后不再渲染车位页签的车牌号列').not.toContain('车牌号')

    resolveSecond({
      data: [tenantRow({ serialNumber: '11', UnitName: '乙公司' })],
      total: 1,
      pages: 1
    })
    await flushPromises()
    expect(wrapper.text()).toContain('乙公司')
    expect(wrapper.text()).not.toContain('甲公司')
    wrapper.unmount()
  })

  it('切换后重新进入台账页签：按新 projectId 查询且渲染新项目数据', async () => {
    const { wrapper, router } = await mountDetail()
    vi.spyOn(managementApi, 'selectCarportApi')
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'C-1', CarNumber: '闽A1001' }],
        total: 1,
        pages: 1
      })
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'C-2', CarNumber: '闽B2002' }],
        total: 1,
        pages: 1
      })
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(managementApi.selectCarportApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('闽A1001')

    await router.push({ path: '/management/index', query: { projectId: 'P-2002' } })
    await flushPromises()
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(managementApi.selectCarportApi).toHaveBeenLastCalledWith('P-2002')
    expect(wrapper.text()).toContain('闽B2002')
    expect(wrapper.text()).not.toContain('闽A1001')
    wrapper.unmount()
  })
})

/* ================================================================== 二、P1-1 分区切换 */

describe('T-0069 返工 P1-1：独立挂载分区切换 projectId prop', () => {
  it('租金分区：新增弹窗打开时切换 projectId，弹窗即关、列表清空并按新项目重查', async () => {
    vi.spyOn(managementApi, 'selectRentRegisterApi')
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'R-1', ContractRent: '10000' }],
        total: 1,
        pages: 1
      })
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'R-2', ContractRent: '20000' }],
        total: 1,
        pages: 1
      })
    const wrapper = mountSection(SECTION_COMPONENTS.rent)
    await flushPromises()
    expect(managementApi.selectRentRegisterApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('10000')

    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyDialog()).toBeTruthy()

    await wrapper.setProps({ projectId: 'P-2002' })
    await flushPromises()
    // 弹窗断言：jsdom 不触发 transitionend，el-dialog DOM 会残留，故按组件 modelValue 断言关闭态
    const dialog = wrapper.findComponent({ name: 'ElDialog' })
    expect(dialog.props('modelValue'), '切换项目后弹窗必须关闭').toBe(false)
    // 弹窗输入顺序：开始时间/结束时间/租金/已收金额/未收金额/发票/收据/签收状态
    expect(bodyInputs()[2].value, '切换项目后弹窗表单按工厂函数全量重置').toBe('')
    expect(managementApi.selectRentRegisterApi).toHaveBeenLastCalledWith('P-2002')
    expect(wrapper.text()).toContain('20000')
    expect(wrapper.text()).not.toContain('10000')
    wrapper.unmount()
  })

  it('水电分区：切换 projectId 后电费/水费列表先清空再按新项目重查', async () => {
    let resolvePower: (
      page: ManagementLegacyListResponse<ManagementElectricityFeeItem>
    ) => void = () => undefined
    vi.spyOn(managementApi, 'selectElectricityFeeApi')
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'E-1', UnitName: '甲公司' }],
        total: 1,
        pages: 1
      })
      .mockImplementationOnce(
        () =>
          new Promise<ManagementLegacyListResponse<ManagementElectricityFeeItem>>((resolve) => {
            resolvePower = resolve
          })
      )
    let resolveWater: (page: ManagementLegacyListResponse<ManagementWaterFeeItem>) => void = () =>
      undefined
    vi.spyOn(managementApi, 'selectWaterFeeApi')
      .mockResolvedValueOnce({
        data: [{ serialNumber: 'W-1', UnitName: '甲公司' }],
        total: 1,
        pages: 1
      })
      .mockImplementationOnce(
        () =>
          new Promise<ManagementLegacyListResponse<ManagementWaterFeeItem>>((resolve) => {
            resolveWater = resolve
          })
      )

    const power = mountSection(SECTION_COMPONENTS.utility, { feeKind: 'power' })
    await flushPromises()
    expect(power.text()).toContain('甲公司')
    await power.setProps({ projectId: 'P-2002' })
    await flushPromises()
    expect(managementApi.selectElectricityFeeApi).toHaveBeenLastCalledWith('P-2002')
    expect(power.text(), '重查未返回前 powerList 必须已清空').not.toContain('甲公司')
    expect(power.findAll('.el-table__row').length).toBe(0)
    resolvePower({ data: [{ serialNumber: 'E-2', UnitName: '乙公司' }], total: 1, pages: 1 })
    await flushPromises()
    expect(power.text()).toContain('乙公司')
    power.unmount()

    const water = mountSection(SECTION_COMPONENTS.utility, { feeKind: 'water' })
    await flushPromises()
    expect(water.text()).toContain('甲公司')
    await water.setProps({ projectId: 'P-2002' })
    await flushPromises()
    expect(managementApi.selectWaterFeeApi).toHaveBeenLastCalledWith('P-2002')
    expect(water.text(), '重查未返回前 waterList 必须已清空').not.toContain('甲公司')
    expect(water.findAll('.el-table__row').length).toBe(0)
    resolveWater({ data: [{ serialNumber: 'W-2', UnitName: '乙公司' }], total: 1, pages: 1 })
    await flushPromises()
    expect(water.text()).toContain('乙公司')
    water.unmount()
  })
})

/* ================================================================== 三、P1-2 水合守卫 */

describe('T-0069 返工 P1-2：联动 watch 回填/重置水合守卫', () => {
  it('电费：编辑带表底单价的行后取消再新增，派生字段保持初始空串而非 0', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [
        {
          serialNumber: '7',
          UnitName: '甲公司',
          PowerStart: '100',
          PowerEnd: '350',
          PowerConsumptionCost: '0.8',
          electricityConsumption: '250',
          Balance: '200',
          MonthBalance: '150'
        }
      ],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection(SECTION_COMPONENTS.utility, { feeKind: 'power' })
    await flushPromises()
    await findRowButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    // 编辑态弹窗输入顺序（首位为序号）：序号/单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    const edited = bodyInputs().map((item) => item.value)
    expect(edited[0]).toBe('7')
    expect(edited[8], '回填的电实用量保持行上持久化值').toBe('250')
    expect(edited[11], '手工微调过的总结余不被联动覆写').toBe('150')
    await clickDialogButton('取消')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    // 新增态无序号输入框，顺序：单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    const created = bodyInputs().map((item) => item.value)
    expect(created[7], '电实用量保持初始空串').toBe('')
    expect(created[9], '总余额保持初始空串').toBe('')
    expect(created[10], '总结余保持初始空串').toBe('')
    wrapper.unmount()
  })

  it('租金：编辑后取消再新增，未收金额保持初始空串而非 0', async () => {
    vi.spyOn(managementApi, 'selectRentRegisterApi').mockResolvedValue({
      data: [
        { serialNumber: 'R-1', ContractRent: '10000', RentDeposit: '3000', NoRentDeposit: '5000' }
      ],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection(SECTION_COMPONENTS.rent)
    await flushPromises()
    await findRowButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    // 弹窗输入顺序：开始时间/结束时间/租金/已收金额/未收金额/发票/收据/签收状态
    expect(bodyInputs()[4].value, '手工微调过的未收金额不被联动覆写').toBe('5000')
    await clickDialogButton('取消')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyInputs()[4].value, '新增态未收金额保持初始空串').toBe('')
    wrapper.unmount()
  })

  it('停车费统计：编辑后取消再新增，总月数/应缴金额/应缴合计保持初始空串而非 0', async () => {
    vi.spyOn(managementApi, 'selectParkingFeeStatApi').mockResolvedValue({
      data: [
        {
          serialNumber: 'P-1',
          ParkingTimeNow: '2026-01-01',
          ParkingTime: '2026-04-01',
          MonthlyRentalFeeForMotorVehicles: '300',
          TotalMonths: '2',
          AmountPayable: '999',
          TotalPayable: '999'
        }
      ],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection(SECTION_COMPONENTS.parkingFeeStat)
    await flushPromises()
    await findRowButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    // 弹窗输入顺序：单位名称/车辆录入时间/车主电话/机动车月租费/停放暂定/非机动车月租费/停放时间/总月数/应缴金额/应缴合计/缴费日期/已缴金额/备注
    expect(bodyInputs()[7].value, '手工调整过的总月数不被联动覆写').toBe('2')
    expect(bodyInputs()[8].value, '手工调整过的应缴金额不被联动覆写').toBe('999')
    expect(bodyInputs()[9].value, '手工调整过的应缴合计不被联动覆写').toBe('999')
    await clickDialogButton('取消')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(bodyInputs()[7].value, '新增态总月数保持初始空串').toBe('')
    expect(bodyInputs()[8].value, '新增态应缴金额保持初始空串').toBe('')
    expect(bodyInputs()[9].value, '新增态应缴合计保持初始空串').toBe('')
    wrapper.unmount()
  })

  it('电费历史行缺表底：未改动前持久化派生值不被覆写，改表底后才联动重算', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [
        {
          serialNumber: '7',
          UnitName: '甲公司',
          PowerStart: '',
          PowerEnd: '',
          electricityConsumption: '250',
          Balance: '200',
          MonthBalance: '150'
        }
      ],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection(SECTION_COMPONENTS.utility, { feeKind: 'power' })
    await flushPromises()
    await findRowButton(wrapper, '编辑')?.trigger('click')
    // 连跑两个宏任务窗口：默认 pre flush 的联动 watch 若缺守卫，会在此窗口内覆写
    await flushPromises()
    await flushPromises()
    // 编辑态弹窗输入顺序：序号/单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    const before = bodyInputs().map((item) => item.value)
    expect(before[4], '1月表底保持空串').toBe('')
    expect(before[5], '6月表底保持空串').toBe('')
    expect(before[8], '未改动前持久化电实用量不被覆写为 0').toBe('250')
    expect(before[10], '未改动前持久化总余额不被覆写为 0').toBe('200')
    expect(before[11], '未改动前持久化总结余不被覆写为 0').toBe('150')
    // 用户实际修改表底与单价后才触发联动重算
    await setBodyInput(4, '100')
    await setBodyInput(5, '350')
    await setBodyInput(9, '0.8')
    await flushPromises()
    const after = bodyInputs().map((item) => item.value)
    expect(after[8], '电实用量 = 350 - 100').toBe('250')
    expect(after[10], '总余额 = 250 × 0.8').toBe('200')
    expect(after[11], '总结余随总余额').toBe('200')
    wrapper.unmount()
  })

  it('退租分区：tenantRows 切空时实际应退金额保持空串，回填后按公式带出', async () => {
    const wrapper = mountSection(SECTION_COMPONENTS.surrender, {
      tenantRows: [tenantRow({ DepositRefundable: '5000' })],
      loading: false,
      editMode: true
    })
    await flushPromises()
    // 表单输入顺序：退租日期/办理状态/退款账户/押金应退/结清扣款/违约扣款/实际应退
    const refundAmount = () =>
      wrapper.findAll('.surrender-form input')[6].element as HTMLInputElement
    expect(refundAmount().value, '押金应退 5000 且无扣款时按公式带出 5000').toBe('5000')
    await wrapper.setProps({ tenantRows: [] })
    await flushPromises()
    expect(refundAmount().value, '切空时不得折算为 0 脏状态').toBe('')
    await wrapper.setProps({ tenantRows: [tenantRow({ DepositRefundable: '5000' })] })
    await flushPromises()
    expect(refundAmount().value, '重新回填租户行后按公式带出').toBe('5000')
    wrapper.unmount()
  })
})

/* ================================================================== 四、建议⑥ 分页缺省 */

describe('T-0069 返工建议⑥：normalizeLegacyList 分页值缺省判定', () => {
  it('total/pages 为 "" 或 null 且 list 非空时回退 list.length 与按 pageSize 计算的页数', () => {
    const rows = [{ serialNumber: '1' }, { serialNumber: '2' }, { serialNumber: '3' }]
    // Jackson2Object 全局 null -> ""：两种缺省形态都不得折算为 0
    expect(normalizeLegacyList({ data: rows, total: '', pages: '' })).toEqual({
      list: rows,
      total: 3,
      pages: 1
    })
    expect(normalizeLegacyList({ data: rows, total: null, pages: null })).toEqual({
      list: rows,
      total: 3,
      pages: 1
    })
    // 数字与数字字符串值仍按原样尊重
    expect(normalizeLegacyList({ data: rows, total: 25, pages: 3 })).toEqual({
      list: rows,
      total: 25,
      pages: 3
    })
    expect(normalizeLegacyList({ data: rows, total: '25', pages: '3' })).toEqual({
      list: rows,
      total: 25,
      pages: 3
    })
    // 缺省且 list 为空时 pages 记 0（跳页按钮不可用）
    expect(normalizeLegacyList({ data: [], total: '', pages: '' })).toEqual({
      list: [],
      total: 0,
      pages: 0
    })
  })
})
