/**
 * 租客信息管理与园区经营台账模块纯函数单元测试（任务卡 T-0031）
 * 覆盖：状态格式化、空值展示、遗留响应归一化、查询参数克隆与清洗（LI-110④）、
 * 跳页边界、行回填与载荷组装、电费/水费联动计算、停车费月数与合计、
 * 租金差额、退租汇总、项目弹窗校验。全部为无副作用纯函数，不依赖后端（D19）。
 */

import { describe, it, expect } from 'vitest'
import {
  buildLedgerPayload,
  buildProjectPageQuery,
  buildProjectSearchQuery,
  buildSurrenderUpdatePayload,
  buildTenantUpdatePayload,
  calcElectricityBaseFee,
  calcElectricityFeeTotals,
  calcElectricityUsage,
  calcParkingFeeAmounts,
  calcRentBalance,
  calcRentUnreceived,
  calcSurrenderRefund,
  calcSurrenderRefundAmount,
  calcTotalMonths,
  cleanKeyword,
  clonePageQuery,
  fillFormFromRow,
  fillProjectDialogForm,
  fillSurrenderFormFromRow,
  fillTenantFormFromRow,
  formatCellText,
  formatDateText,
  formatProjectTypeText,
  isEditRow,
  isGoOk,
  normalizeLegacyList,
  readSerialNumber,
  roundMoney,
  toNumber,
  validateProjectDialogForm
} from '@/modules/management/composables/useManagementPure'
import {
  createCarportForm,
  createElectricityFeeForm,
  createParkingFeeStatForm,
  createProjectDialogForm,
  createRentRegisterForm,
  createSurrenderInfoForm,
  createTenantInfoForm,
  createWaterFeeForm,
  DEFAULT_PROJECT_PAGE_QUERY
} from '@/modules/management/types'

/* ------------------------------------------------------------------ */
/* 一、基础格式化与数值工具                                             */
/* ------------------------------------------------------------------ */

describe('基础格式化与数值工具', () => {
  it('formatCellText：空值展示 /，其余原样转字符串', () => {
    expect(formatCellText('')).toBe('/')
    expect(formatCellText(null)).toBe('/')
    expect(formatCellText(undefined)).toBe('/')
    expect(formatCellText(0)).toBe('0')
    expect(formatCellText('甲公司')).toBe('甲公司')
  })

  it('formatProjectTypeText：LI-110③ 状态列 0→在建中、1→已完结', () => {
    expect(formatProjectTypeText('0')).toBe('在建中')
    expect(formatProjectTypeText(0)).toBe('在建中')
    expect(formatProjectTypeText('1')).toBe('已完结')
    expect(formatProjectTypeText(1)).toBe('已完结')
    expect(formatProjectTypeText('')).toBe('/')
    expect(formatProjectTypeText(2)).toBe('2')
  })

  it('formatDateText：兼容日期字符串、日期时间串、时间戳与非法值', () => {
    expect(formatDateText('2026-03-05')).toBe('2026-03-05')
    expect(formatDateText('2026-03-05 08:30:00')).toBe('2026-03-05')
    expect(formatDateText('2026-03-05T08:30:00')).toBe('2026-03-05')
    expect(formatDateText(new Date('2026-03-05T00:00:00'))).toBe('2026-03-05')
    expect(formatDateText('')).toBe('')
    expect(formatDateText(null)).toBe('')
    expect(formatDateText('not-a-date')).toBe('')
  })

  it('toNumber 与 roundMoney：空值/非法值按 0，金额保留两位小数', () => {
    expect(toNumber('')).toBe(0)
    expect(toNumber(null)).toBe(0)
    expect(toNumber('abc')).toBe(0)
    expect(toNumber('12.5')).toBe(12.5)
    expect(roundMoney(0.1 + 0.2)).toBe(0.3)
    expect(roundMoney(12.345)).toBe(12.35)
    expect(roundMoney(12.344)).toBe(12.34)
  })
})

/* ------------------------------------------------------------------ */
/* 二、遗留响应归一化与查询参数（LI-110④）                              */
/* ------------------------------------------------------------------ */

describe('遗留响应归一化', () => {
  it('data 数组响应：读取 list/total/pages', () => {
    const result = normalizeLegacyList({ data: [{ a: 1 }, { a: 2 }], total: 25, pages: 3 })
    expect(result.list).toHaveLength(2)
    expect(result.total).toBe(25)
    expect(result.pages).toBe(3)
  })

  it('数组直返响应：total 取长度，pages 按 pageSize 计算', () => {
    const result = normalizeLegacyList([1, 2, 3, 4, 5], 10)
    expect(result.list).toHaveLength(5)
    expect(result.total).toBe(5)
    expect(result.pages).toBe(1)
  })

  it('单对象 data 与空响应兜底', () => {
    expect(normalizeLegacyList({ data: { a: 1 } }).list).toEqual([{ a: 1 }])
    expect(normalizeLegacyList(null)).toEqual({ list: [], total: 0, pages: 0 })
    expect(normalizeLegacyList(undefined)).toEqual({ list: [], total: 0, pages: 0 })
    expect(normalizeLegacyList({})).toEqual({ list: [], total: 0, pages: 0 })
  })

  it('缺省 total/pages 时回退计算', () => {
    const result = normalizeLegacyList({ data: [1, 2, 3] }, 2)
    expect(result.total).toBe(3)
    expect(result.pages).toBe(2)
  })
})

describe('查询参数克隆与清洗（LI-110④）', () => {
  it('clonePageQuery 返回新对象，改写不影响原查询状态', () => {
    const query = { ...DEFAULT_PROJECT_PAGE_QUERY }
    const copied = clonePageQuery(query)
    copied.projectName = '甲公司'
    copied.pageNo = 5
    expect(query.projectName).toBe('')
    expect(query.pageNo).toBe(1)
    expect(copied).not.toBe(query)
  })

  it('cleanKeyword：undefined/null 按空串并去首尾空格', () => {
    expect(cleanKeyword(undefined)).toBe('')
    expect(cleanKeyword(null)).toBe('')
    expect(cleanKeyword('  甲公司  ')).toBe('甲公司')
  })

  it('buildProjectPageQuery：仅携带 projectName/pageNo/pageSize', () => {
    expect(buildProjectPageQuery({ projectName: ' 甲公司 ', pageNo: 2, pageSize: 10 })).toEqual({
      projectName: '甲公司',
      pageNo: 2,
      pageSize: 10
    })
  })

  it('buildProjectSearchQuery：查询时重置 pageNo=1 且不污染原状态', () => {
    const query = { projectName: '', pageNo: 4, pageSize: 10 }
    const next = buildProjectSearchQuery(query, '  乙公司 ')
    expect(next).toEqual({ projectName: '乙公司', pageNo: 1, pageSize: 10 })
    expect(query.pageNo).toBe(4)
    expect(query.projectName).toBe('')
  })

  it('isGoOk：页码跳转边界（对齐旧 isGoOk 语义）', () => {
    expect(isGoOk(1, 3)).toBe(true)
    expect(isGoOk(3, 3)).toBe(true)
    expect(isGoOk(4, 3)).toBe(false)
    expect(isGoOk(0, 3)).toBe(false)
    expect(isGoOk('', 3)).toBe(false)
    expect(isGoOk('abc', 3)).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 三、行回填与载荷组装                                                 */
/* ------------------------------------------------------------------ */

describe('行回填与载荷组装', () => {
  it('isEditRow：serialNumber 非空为编辑态；readSerialNumber 原值读取缺失按空串', () => {
    expect(isEditRow({ serialNumber: '12' })).toBe(true)
    expect(isEditRow({ serialNumber: 12 })).toBe(true)
    expect(isEditRow({ serialNumber: '' })).toBe(false)
    expect(isEditRow({ serialNumber: '  ' })).toBe(false)
    expect(isEditRow({})).toBe(false)
    expect(isEditRow(null)).toBe(false)
    expect(isEditRow('serialNumber')).toBe(false)
    expect(readSerialNumber({ serialNumber: 7 })).toBe(7)
    expect(readSerialNumber({ serialNumber: '7' })).toBe('7')
    expect(readSerialNumber({ serialNumber: '' })).toBe('')
    expect(readSerialNumber({ serialNumber: null })).toBe('')
    expect(readSerialNumber({})).toBe('')
    expect(readSerialNumber(null)).toBe('')
  })

  it('fillFormFromRow：仅回填表单声明键，日期键截取为 yyyy-MM-dd，行数值原值保留', () => {
    const row = {
      serialNumber: '7',
      UnitName: '甲公司',
      extraKey: '忽略',
      year: '2026-01-05 00:00:00',
      CarNumber: '闽A12345'
    }
    const filled = fillFormFromRow(row, createRentRegisterForm(), ['year'])
    expect(filled.serialNumber).toBe('7')
    expect(filled.year).toBe('2026-01-05')
    // 表单未声明的键不被带入
    expect(Object.keys(filled)).not.toContain('extraKey')
    const carportFilled = fillFormFromRow(row, createCarportForm())
    expect(carportFilled.CarNumber).toBe('闽A12345')
    expect(carportFilled.UnitName).toBe('甲公司')
    // 行原值为数字时按数字透传，不改写序列化类型（AGENTS.md §6 接口契约零擅改）
    expect(fillFormFromRow({ serialNumber: 7 }, createCarportForm()).serialNumber).toBe(7)
    // 空行返回初始表单
    expect(fillFormFromRow(null, createCarportForm())).toEqual(createCarportForm())
  })

  it('buildLedgerPayload：嵌套 { value, state } 载荷，code 同构（旧 Index.vue:1665-1709 直接 post this.form）', () => {
    const payload = buildLedgerPayload(createCarportForm(), 'P-1001')
    expect(payload).toEqual({
      serialNumber: { value: '', state: true },
      UnitName: { value: '', state: true },
      CarNumber: { value: '', state: true },
      ContactsPhone: { value: '', state: true },
      notes: { value: '', state: true },
      code: { value: 'P-1001', state: true }
    })
    // 键顺序与旧表单一致：code 为保存前原位赋值（旧 this.form.code.value = projectId），非追加到末尾
    expect(Object.keys(payload)).toEqual([
      'serialNumber',
      'UnitName',
      'CarNumber',
      'ContactsPhone',
      'notes',
      'code'
    ])
  })

  it('buildLedgerPayload：表单值透传 value、state 恒 true、projectId 可为数字', () => {
    const payload = buildLedgerPayload(
      { ...createElectricityFeeForm(), UnitName: '甲公司', PowerStart: '100' },
      42
    )
    expect(payload.UnitName).toEqual({ value: '甲公司', state: true })
    expect(payload.PowerStart).toEqual({ value: '100', state: true })
    expect(payload.code).toEqual({ value: 42, state: true })
    // 全部字段均为 { value, state } 包装，无扁平直取值
    for (const field of Object.values(payload)) {
      expect(Object.keys(field)).toEqual(['value', 'state'])
    }
  })

  it('fillTenantFormFromRow：租户行回填且日期键截断', () => {
    const filled = fillTenantFormFromRow({
      UnitName: '甲公司',
      Contacts: '张三',
      ContractSigningTime: '2026-02-01 10:00:00',
      RentingTermination: '是'
    })
    expect(filled.UnitName).toBe('甲公司')
    expect(filled.ContractSigningTime).toBe('2026-02-01')
    expect(filled.RentingTermination).toBe('是')
    expect(filled.Notes).toBe('')
  })

  it('fillSurrenderFormFromRow：退租行回填且日期键截断', () => {
    const filled = fillSurrenderFormFromRow({
      SurrenderDate: '2026-05-06 00:00:00',
      DepositRefundable: '5000',
      SurrenderStatus: '办理中'
    })
    expect(filled.SurrenderDate).toBe('2026-05-06')
    expect(filled.DepositRefundable).toBe('5000')
    expect(filled.SurrenderStatus).toBe('办理中')
    expect(filled.SurrenderReason).toBe('')
  })

  it('buildTenantUpdatePayload：原始行 + 表单值合并（整行回传语义）', () => {
    const row = { serialNumber: '9', UnitName: '甲公司', TenantArea: '120' }
    const payload = buildTenantUpdatePayload(row, { ...createTenantInfoForm(), Contacts: '李四' })
    expect(payload.serialNumber).toBe('9')
    expect(payload.TenantArea).toBe('120')
    expect(payload.Contacts).toBe('李四')
  })

  it('buildSurrenderUpdatePayload：仅合并退租字段，不动租户其余字段', () => {
    const row = { serialNumber: '9', UnitName: '甲公司', Contacts: '张三' }
    const payload = buildSurrenderUpdatePayload(row, {
      ...createSurrenderInfoForm(),
      SurrenderStatus: '已办结'
    })
    expect(payload.UnitName).toBe('甲公司')
    expect(payload.Contacts).toBe('张三')
    expect(payload.SurrenderStatus).toBe('已办结')
  })

  it('fillProjectDialogForm：项目行回填，types 缺省按 0', () => {
    expect(
      fillProjectDialogForm({
        projectId: 5,
        projectNo: 'XM-001',
        projectName: '园区一期',
        types: '1',
        remarks: '重点'
      })
    ).toEqual({
      projectId: 5,
      projectNo: 'XM-001',
      projectName: '园区一期',
      types: '1',
      remarks: '重点'
    })
    expect(fillProjectDialogForm({ projectNo: 'XM-002', projectName: '园区二期' }).types).toBe('0')
  })

  it('fillProjectDialogForm：types 空串/null/undefined 均回落 0（铁律④ 空串防御）', () => {
    // 后端 Jackson2Object 全局把 null 序列化为 ""：空串不得显示为空下拉，须回落在建中；
    // 数字 0/'0'/'1' 等有效状态值的透传见上一用例（types: '1' 原样回填）
    expect(fillProjectDialogForm({ projectNo: 'XM-003', types: '' }).types).toBe('0')
    expect(fillProjectDialogForm({ projectNo: 'XM-004', types: null }).types).toBe('0')
    expect(fillProjectDialogForm({ projectNo: 'XM-005', types: undefined }).types).toBe('0')
  })
})

/* ------------------------------------------------------------------ */
/* 四、电费联动计算（任务卡 §6.2.2）                                     */
/* ------------------------------------------------------------------ */

describe('电费联动计算', () => {
  it('calcElectricityUsage：用量 = 本月表底 - 上月表底，倒挂按 0', () => {
    expect(calcElectricityUsage('100', '350')).toBe(250)
    expect(calcElectricityUsage('350', '100')).toBe(0)
    expect(calcElectricityUsage('100.5', '200.25')).toBe(99.75)
  })

  it('calcElectricityUsage：表底数空串/非法值不按 0 参与差值（铁律④ 空串防御）', () => {
    // 后端 Jackson2Object 全局把 null 序列化为 ""：空串表示未抄表，按 0 差值会虚增用量
    expect(calcElectricityUsage('', '100')).toBe(0)
    expect(calcElectricityUsage('100', '')).toBe(0)
    expect(calcElectricityUsage(null, '100')).toBe(0)
    expect(calcElectricityUsage(undefined, '100')).toBe(0)
    expect(calcElectricityUsage('abc', '100')).toBe(0)
  })

  it('calcElectricityBaseFee：基本电费 = 用量 × 单价，单价空串不计费', () => {
    expect(calcElectricityBaseFee(250, '0.8')).toBe(200)
    expect(calcElectricityBaseFee(100, '')).toBe(0)
    expect(calcElectricityBaseFee(100, null)).toBe(0)
  })

  it('calcElectricityFeeTotals：三项联动（用量/总余额/总结余）', () => {
    const form = {
      ...createElectricityFeeForm(),
      PowerStart: '100',
      PowerEnd: '350',
      PowerConsumptionCost: '0.8'
    }
    expect(calcElectricityFeeTotals(form)).toEqual({
      electricityConsumption: '250',
      Balance: '200',
      MonthBalance: '200'
    })
  })

  it('calcElectricityFeeTotals：表底数为空串时三项均按 0，不虚增（铁律④）', () => {
    const form = { ...createElectricityFeeForm(), PowerEnd: '350', PowerConsumptionCost: '0.8' }
    expect(calcElectricityFeeTotals(form)).toEqual({
      electricityConsumption: '0',
      Balance: '0',
      MonthBalance: '0'
    })
  })
})

/* ------------------------------------------------------------------ */
/* 五、停车费统计月数与合计（任务卡 §3）                                 */
/* ------------------------------------------------------------------ */

describe('停车费统计月数与合计', () => {
  it('calcTotalMonths：整月与跨年计算，不足整月按 1 个月计', () => {
    expect(calcTotalMonths('2026-01-01', '2026-04-01')).toBe(3)
    expect(calcTotalMonths('2026-01-15', '2026-03-10')).toBe(1)
    expect(calcTotalMonths('2025-11-01', '2026-02-01')).toBe(3)
    expect(calcTotalMonths('2026-01-01', '2026-01-01')).toBe(1)
    expect(calcTotalMonths('2026-01-01', '2025-01-01')).toBe(0)
    expect(calcTotalMonths('', '2026-01-01')).toBe(0)
    expect(calcTotalMonths('2026-01-01', '')).toBe(0)
  })

  it('calcParkingFeeAmounts：应缴金额 =（机动车 + 非机动车月租费）× 总月数', () => {
    const form = {
      ...createParkingFeeStatForm(),
      ParkingTimeNow: '2026-01-01',
      ParkingTime: '2026-04-01',
      MonthlyRentalFeeForMotorVehicles: '300',
      MonthlyRentalFeeForNonMotorVehicles: '100'
    }
    expect(calcParkingFeeAmounts(form)).toEqual({
      TotalMonths: '3',
      AmountPayable: '1200',
      TotalPayable: '1200'
    })
  })

  it('calcParkingFeeAmounts：无停放时间时月数为 0', () => {
    const form = { ...createParkingFeeStatForm(), MonthlyRentalFeeForMotorVehicles: '300' }
    expect(calcParkingFeeAmounts(form).TotalMonths).toBe('0')
    expect(calcParkingFeeAmounts(form).AmountPayable).toBe('0')
  })
})

/* ------------------------------------------------------------------ */
/* 六、租金差额与退租汇总（任务卡 §3）                                   */
/* ------------------------------------------------------------------ */

describe('租金差额与退租汇总', () => {
  it('calcRentUnreceived：未收金额 = max(租金 - 已收金额, 0)', () => {
    expect(calcRentUnreceived('10000', '3000')).toBe(7000)
    expect(calcRentUnreceived('10000', '12000')).toBe(0)
    expect(calcRentUnreceived('', '1000')).toBe(0)
  })

  it('calcRentBalance：联动带出未收金额', () => {
    const form = { ...createRentRegisterForm(), ContractRent: '10000', RentDeposit: '3000' }
    expect(calcRentBalance(form).NoRentDeposit).toBe('7000')
  })

  it('calcSurrenderRefundAmount：实际应退 = 押金应退 - 结清扣款 - 违约扣款，最低 0', () => {
    expect(calcSurrenderRefundAmount('5000', '800', '200')).toBe(4000)
    expect(calcSurrenderRefundAmount('5000', '6000', '200')).toBe(0)
    expect(calcSurrenderRefundAmount('', '', '')).toBe(0)
  })

  it('calcSurrenderRefund：联动带出实际应退金额', () => {
    const form = {
      ...createSurrenderInfoForm(),
      DepositRefundable: '5000',
      UtilitySettlementDeduction: '800',
      BreachDeduction: '200'
    }
    expect(calcSurrenderRefund(form).ActualRefundAmount).toBe('4000')
  })
})

/* ------------------------------------------------------------------ */
/* 七、表单校验                                                         */
/* ------------------------------------------------------------------ */

describe('项目弹窗校验', () => {
  it('编号/名称必填', () => {
    expect(validateProjectDialogForm(createProjectDialogForm()).valid).toBe(false)
    expect(validateProjectDialogForm(createProjectDialogForm()).message).toBe('项目编号不能为空')
    expect(
      validateProjectDialogForm({ ...createProjectDialogForm(), projectNo: 'XM-001' }).message
    ).toBe('项目名称不能为空')
    expect(
      validateProjectDialogForm({
        ...createProjectDialogForm(),
        projectNo: 'XM-001',
        projectName: '园区一期'
      }).valid
    ).toBe(true)
  })

  it('空白字符按空值处理', () => {
    const form = { ...createProjectDialogForm(), projectNo: '   ', projectName: '  ' }
    expect(validateProjectDialogForm(form).valid).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 八、水费表单工厂（水费无表底数，保持手工输入）                        */
/* ------------------------------------------------------------------ */

describe('表单工厂', () => {
  it('各台账表单初始值字段完备且为空串', () => {
    expect(Object.values(createWaterFeeForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createElectricityFeeForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createCarportForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createRentRegisterForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createParkingFeeStatForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createTenantInfoForm()).every((v) => v === '')).toBe(true)
    expect(Object.values(createSurrenderInfoForm()).every((v) => v === '')).toBe(true)
    expect(createProjectDialogForm().types).toBe('0')
  })
})
