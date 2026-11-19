/**
 * 项目财务、结算与法务台账域纯函数单元测试（任务卡 T-0033）
 * 覆盖：日期/时间戳（旧 util.js 语义）、金额合计（旧带副作用 computed 改纯函数）、
 * 明细金额公式、表单必填校验（旧 validator rules 复刻）、LI-112② 导出参数构建回归、
 * 五位数提示、法务标签映射、附件响应结构归一化。
 */

import { describe, it, expect } from 'vitest'
import {
  buildLegalExportParams,
  calcGoodsDetailAmount,
  calcGoodsPurTotals,
  calcInvoiceTotals,
  calcStatementNumTotal,
  currentYearMonth,
  formatDateSafe,
  isPositiveNumber,
  isEmptyValue,
  legalCaseCloseLabel,
  legalIsProjectLabel,
  normalizeLedgerAttachRows,
  pickLegalCaseCloseName,
  shouldWarnAmountDigits,
  toDateInputValue,
  toLegacyTimestamp,
  toLedgerAmount,
  todayDateInput,
  validateAccountForm,
  validateDepositForm,
  validateEquipmentForm,
  validateGoodsItemForm,
  validateGoodsPurForm,
  validateInvoicePayForm
} from '@/modules/project-ledger/composables/useProjectLedgerPure'
import type { LegalQueryParams } from '@/api/project/ledgerTypes'
import {
  createAccountForm,
  createDepositForm,
  createEquipmentRentalForm,
  createGoodsItemForm,
  createGoodsPurForm,
  createInvoiceItemForm,
  createInvoicePayForm
} from '@/modules/project-ledger/types'

/* ------------------------------------------------------------------ */
/* 一、日期与时间戳（旧 util.js:143-175 语义）                           */
/* ------------------------------------------------------------------ */

describe('日期与时间戳（契约零改动：旧 util.js 原样语义）', () => {
  it('toLegacyTimestamp 空值返回空串（旧 formatTimeStamp）', () => {
    expect(toLegacyTimestamp('')).toBe('')
    expect(toLegacyTimestamp(null)).toBe('')
    expect(toLegacyTimestamp(undefined)).toBe('')
  })

  it('toLegacyTimestamp 按 new Date(value).getTime() 计算（旧版 UTC 解析原样保留）', () => {
    expect(toLegacyTimestamp('2026-01-05')).toBe(new Date('2026-01-05').getTime())
    expect(toLegacyTimestamp('2026-01-05 10:30:00')).toBe(new Date('2026-01-05 10:30:00').getTime())
    const date = new Date(2026, 0, 5, 10, 30)
    expect(toLegacyTimestamp(date)).toBe(date.getTime())
  })

  it('toLegacyTimestamp 无法解析时返回空串', () => {
    expect(toLegacyTimestamp('not-a-date')).toBe('')
  })

  it('formatDateSafe 兼容毫秒串/毫秒数/日期字符串并输出 yyyy-MM-dd', () => {
    const ms = new Date(2026, 0, 5, 10, 30).getTime()
    expect(formatDateSafe(ms)).toBe('2026-01-05')
    expect(formatDateSafe(String(ms))).toBe('2026-01-05')
    expect(formatDateSafe('2026-01-05')).toBe('2026-01-05')
    expect(formatDateSafe('2026-01-05 10:30:00')).toBe('2026-01-05')
    expect(formatDateSafe('')).toBe('')
    expect(formatDateSafe(null)).toBe('')
    expect(formatDateSafe('abc')).toBe('')
  })

  it('formatDateSafe 支持 YYYY-MM 模式（旧 util.formatTime(x, "yyyy-MM")）', () => {
    expect(formatDateSafe('2026-03-08', 'YYYY-MM')).toBe('2026-03')
    expect(formatDateSafe(new Date(2026, 10, 8).getTime(), 'YYYY-MM')).toBe('2026-11')
  })

  it('toDateInputValue 输出 el-date-picker（YYYY-MM-DD）可识别值', () => {
    const ms = new Date(2026, 0, 5).getTime()
    expect(toDateInputValue(ms)).toBe('2026-01-05')
    expect(toDateInputValue('')).toBe('')
  })

  it('todayDateInput 与 currentYearMonth 输出本地时区格式', () => {
    expect(todayDateInput()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(currentYearMonth()).toMatch(/^\d{4}-\d{2}$/)
  })
})

/* ------------------------------------------------------------------ */
/* 二、校验原语（旧 validator.js:54,84-95,474-476）                      */
/* ------------------------------------------------------------------ */

describe('校验原语（旧 validator 语义复刻）', () => {
  it('isEmptyValue：0 与非空字符串为非空，空串/null/undefined 为空', () => {
    expect(isEmptyValue('')).toBe(true)
    expect(isEmptyValue(null)).toBe(true)
    expect(isEmptyValue(undefined)).toBe(true)
    expect(isEmptyValue(0)).toBe(false)
    expect(isEmptyValue('0')).toBe(false)
    expect(isEmptyValue('abc')).toBe(false)
  })

  it('isPositiveNumber：正数与 0 通过，负数/非数字拒绝', () => {
    expect(isPositiveNumber(0)).toBe(true)
    expect(isPositiveNumber('0')).toBe(true)
    expect(isPositiveNumber('0.0')).toBe(true)
    expect(isPositiveNumber(100)).toBe(true)
    expect(isPositiveNumber('12.5')).toBe(true)
    expect(isPositiveNumber('-1')).toBe(false)
    expect(isPositiveNumber('abc')).toBe(false)
  })

  it('shouldWarnAmountDigits：整数部分满 5 位触发（旧 Account.vue:725-774）', () => {
    expect(shouldWarnAmountDigits('12345')).toBe(true)
    expect(shouldWarnAmountDigits('12345.6')).toBe(true)
    expect(shouldWarnAmountDigits('1234')).toBe(false)
    expect(shouldWarnAmountDigits('123456')).toBe(false)
    expect(shouldWarnAmountDigits('abc')).toBe(false)
    expect(shouldWarnAmountDigits('')).toBe(false)
    expect(shouldWarnAmountDigits(null)).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 三、金额合计（旧带副作用 computed 改纯函数）                           */
/* ------------------------------------------------------------------ */

describe('物资采购明细金额与三类合计（旧 MaterialPurchase.vue:726-741）', () => {
  it('calcGoodsDetailAmount = 供货数量 × 结算单价（空值/非数字按 0 计）', () => {
    expect(calcGoodsDetailAmount('2', '3')).toBe(6)
    expect(calcGoodsDetailAmount('2.5', '4')).toBe(10)
    expect(calcGoodsDetailAmount('', '5')).toBe(0)
    expect(calcGoodsDetailAmount('', '')).toBe(0)
    // 旧版遇非数字产出 NaN 透传（JSON 转 null），新实现按 0 兜底（核对表 B 类候选问题）
    expect(calcGoodsDetailAmount('abc', '5')).toBe(0)
  })

  it('calcGoodsPurTotals 汇总数量/累计金额/当月金额（按当前年月过滤）', () => {
    const month = currentYearMonth()
    const rows = [
      { supNum: '2', account: '10', setPeriod: month },
      { supNum: '3', account: '20', setPeriod: '2020-01' },
      { supNum: '1', account: '5', setPeriod: month }
    ]
    expect(calcGoodsPurTotals(rows)).toEqual({
      totalNum: 6,
      totalSupplyMoney: 35,
      monthSupplyMoney: 15
    })
  })

  it('calcGoodsPurTotals 指定月份过滤且空数组安全', () => {
    const rows = [
      { supNum: '2', account: '10', setPeriod: '2026-03' },
      { supNum: '3', account: '20', setPeriod: '2026-04' }
    ]
    expect(calcGoodsPurTotals(rows, '2026-03')).toEqual({
      totalNum: 5,
      totalSupplyMoney: 30,
      monthSupplyMoney: 10
    })
    expect(calcGoodsPurTotals([])).toEqual({
      totalNum: 0,
      totalSupplyMoney: 0,
      monthSupplyMoney: 0
    })
  })
})

describe('发票台账汇总（旧 InvoicePay.vue:971-1001 四个带副作用 computed）', () => {
  it('calcInvoiceTotals 汇总本次发票金额/本次付款金额/结算单金额', () => {
    const rows = [
      { currInvoiceAccount: '100', monPayMoney: '60', finalAccount: '30' },
      { currInvoiceAccount: '50.5', monPayMoney: '40', finalAccount: '20' }
    ]
    expect(calcInvoiceTotals(rows)).toEqual({
      invoiceAccount: 150.5,
      payMoney: 100,
      finalAccount: 50
    })
    expect(calcInvoiceTotals([])).toEqual({ invoiceAccount: 0, payMoney: 0, finalAccount: 0 })
  })

  it('calcStatementNumTotal 汇总结算单数量', () => {
    expect(calcStatementNumTotal([{ num: '2' }, { num: '3' }])).toBe(5)
    expect(calcStatementNumTotal([])).toBe(0)
  })
})

/* ------------------------------------------------------------------ */
/* 四、表单必填校验（旧各页 rules/ruleTexts 逐字段复刻）                  */
/* ------------------------------------------------------------------ */

describe('表单必填校验（旧 validator rules 与文案复刻）', () => {
  it('保证金：项目未选/类型未选/金额非正数分别返回旧文案', () => {
    const form = createDepositForm()
    expect(validateDepositForm(form)).toBe('请选择项目')
    form.projectName = '某项目'
    expect(validateDepositForm(form)).toBe('信息有误，请检查。')
    form.depositType = '1'
    expect(validateDepositForm(form)).toBe('提交业主保证金必须为有效的数字')
    form.subOwnerDeposit = '-1'
    expect(validateDepositForm(form)).toBe('提交业主保证金必须为有效的数字')
    form.subOwnerDeposit = '0'
    form.returnOwnerDeposit = '10'
    form.approvalAmount = '10'
    form.guaranteeAmount = '10'
    form.collectDeposit = '10'
    form.returnBankAmount = '10'
    expect(validateDepositForm(form)).toBe('')
  })

  it('资金台账：项目必填；九个金额字段非正数报错；currOwnerPay/otherFee 无 rules 跳过', () => {
    const form = createAccountForm()
    expect(validateAccountForm(form)).toBe('请选择项目')
    form.projectName = '某项目'
    // currOwnerPay/otherFee 无 rules，任意值均通过
    form.currOwnerPay = 'abc'
    form.otherFee = 'abc'
    expect(validateAccountForm(form)).toBe('')
    form.receivableManageFee = '-5'
    expect(validateAccountForm(form)).toBe('应收管理费必须为有效的数字')
    form.receivableManageFee = '5'
    form.totalOwnerPay = '-5'
    expect(validateAccountForm(form)).toBe('业主累计支付必须为有效的数字')
  })

  it('发票主单：项目与应税服务名称必填（旧 ruleTexts 文案）', () => {
    const form = createInvoicePayForm()
    expect(validateInvoicePayForm(form)).toBe('请选择项目')
    form.projectName = '某项目'
    expect(validateInvoicePayForm(form)).toBe('请填写应税服务（商品）名称')
    form.taxShopName = '沥青'
    expect(validateInvoicePayForm(form)).toBe('')
  })

  it('设备租赁/物资采购主单：仅项目必填', () => {
    const equipmentForm = createEquipmentRentalForm()
    expect(validateEquipmentForm(equipmentForm)).toBe('请选择项目')
    equipmentForm.projectName = '某项目'
    expect(validateEquipmentForm(equipmentForm)).toBe('')

    const goodsForm = createGoodsPurForm()
    expect(validateGoodsPurForm(goodsForm)).toBe('请选择项目')
    goodsForm.projectName = '某项目'
    expect(validateGoodsPurForm(goodsForm)).toBe('')
  })

  it('物资明细行：物品名称必填且限 30 字、结算周期必填', () => {
    const form = createGoodsItemForm()
    expect(validateGoodsItemForm(form)).toBe('物品名称不能为空')
    form.goodsName = 'a'.repeat(31)
    expect(validateGoodsItemForm(form)).toBe('物品名称不能为空')
    form.goodsName = '沥青'
    expect(validateGoodsItemForm(form)).toBe('结算周期不能为空')
    form.setPeriod = '2026-03'
    expect(validateGoodsItemForm(form)).toBe('')
  })

  it('发票明细行与设备明细行旧版无 rules，不做保存校验（行为兼容）', () => {
    // 旧 addInvoiceForm / equirementForm 各字段均无 rules，validateForm 恒通过
    expect(createInvoiceItemForm().invoiceType).toBe('')
    expect(createGoodsItemForm().account).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 五、LI-112② 法务导出参数构建回归                                      */
/* ------------------------------------------------------------------ */

describe('LI-112② 法务台账导出参数构建（旧 LegalStanding.vue:818-830 崩溃修复）', () => {
  it('带起止日期查询不抛 TypeError 且日期格式化为 yyyy-MM-dd', () => {
    const param = {
      pageNo: 1,
      pageSize: 10,
      plaintiff: '甲公司',
      projectName: '某项目',
      startTime: '2026-01-05',
      endTime: '2026-02-01'
    }
    let result: LegalQueryParams = {}
    expect(() => {
      result = buildLegalExportParams(param)
    }).not.toThrow()
    expect(result.startTime).toBe('2026-01-05')
    expect(result.endTime).toBe('2026-02-01')
    expect(result.projectName).toBe('某项目')
    expect(result.pageNo).toBe(1)
  })

  it('起止日为毫秒时间戳时同样安全格式化', () => {
    const startMs = new Date(2026, 0, 5).getTime()
    const result = buildLegalExportParams({ startTime: startMs, endTime: '' })
    expect(result.startTime).toBe('2026-01-05')
    expect(result.endTime).toBe('')
  })

  it('原对象不被修改（纯函数）', () => {
    const param = { startTime: '2026-01-05' }
    buildLegalExportParams(param)
    expect(param.startTime).toBe('2026-01-05')
  })
})

/* ------------------------------------------------------------------ */
/* 五-B、空串防御数值转换（Jackson2Object 全局 null -> "" 陷阱，铁律四）   */
/* ------------------------------------------------------------------ */

describe('空串防御数值转换 toLedgerAmount（铁律四：严禁裸 Number("") === 0）', () => {
  it('空串 / null / undefined 显式按 0 计（不依赖 Number("") 隐式转换）', () => {
    expect(toLedgerAmount('')).toBe(0)
    expect(toLedgerAmount(null)).toBe(0)
    expect(toLedgerAmount(undefined)).toBe(0)
  })

  it('合法数字串与数字正常转换', () => {
    expect(toLedgerAmount('0')).toBe(0)
    expect(toLedgerAmount('12.5')).toBe(12.5)
    expect(toLedgerAmount(100)).toBe(100)
    expect(toLedgerAmount('3')).toBe(3)
  })

  it('非数字 / NaN / Infinity 按 0 兜底，防止 NaN 透传保存体', () => {
    expect(toLedgerAmount('abc')).toBe(0)
    expect(toLedgerAmount(NaN)).toBe(0)
    expect(toLedgerAmount(Infinity)).toBe(0)
  })

  it('单价 × 数量小计防空串：空单价/空数量均产出 0 而非 NaN', () => {
    expect(calcGoodsDetailAmount('', '5')).toBe(0)
    expect(calcGoodsDetailAmount('3', '')).toBe(0)
    expect(calcGoodsDetailAmount('', '')).toBe(0)
    expect(calcGoodsDetailAmount('2.5', '4')).toBe(10)
  })

  it('合计函数遇空串字段安全累加（不产生 NaN）', () => {
    const goods = calcGoodsPurTotals([{ supNum: '', account: '', setPeriod: '2026-01' }], '2026-01')
    expect(goods).toEqual({ totalNum: 0, totalSupplyMoney: 0, monthSupplyMoney: 0 })
    const invoice = calcInvoiceTotals([
      { currInvoiceAccount: '', monPayMoney: '', finalAccount: '' }
    ])
    expect(invoice).toEqual({ invoiceAccount: 0, payMoney: 0, finalAccount: 0 })
  })
})

/* ------------------------------------------------------------------ */
/* 五-C、法务结案列双键名兼容（LI-116：caseIsCloseName ?? caseIdCloseName）*/
/* ------------------------------------------------------------------ */

describe('法务结案列双键名兼容 pickLegalCaseCloseName（LI-116）', () => {
  it('仅有 caseIdCloseName（后端列表键名）时读取该键', () => {
    expect(pickLegalCaseCloseName({ caseIdCloseName: '未结案' })).toBe('未结案')
  })

  it('仅有 caseIsCloseName（旧前端表单键名）时读取该键', () => {
    expect(pickLegalCaseCloseName({ caseIsCloseName: '已结案' })).toBe('已结案')
  })

  it('双键并存时优先 caseIsCloseName', () => {
    expect(pickLegalCaseCloseName({ caseIsCloseName: '一审', caseIdCloseName: '未结案' })).toBe(
      '一审'
    )
  })

  it('双键均缺省时返回空串', () => {
    expect(pickLegalCaseCloseName({})).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 六、法务标签映射与附件归一化                                          */
/* ------------------------------------------------------------------ */

describe('法务标签映射（旧 LegalStanding.vue:1047-1059）', () => {
  it('legalCaseCloseLabel：1 已结案 / 2 未结案 / 其他请选择', () => {
    expect(legalCaseCloseLabel('1')).toBe('已结案')
    expect(legalCaseCloseLabel('2')).toBe('未结案')
    expect(legalCaseCloseLabel('')).toBe('请选择')
    expect(legalCaseCloseLabel(null)).toBe('请选择')
  })

  it('legalIsProjectLabel：1 是 / 其他否', () => {
    expect(legalIsProjectLabel('1')).toBe('是')
    expect(legalIsProjectLabel('0')).toBe('否')
    expect(legalIsProjectLabel('')).toBe('否')
  })
})

describe('附件响应结构归一化（FileInfo[] 与 [{ attInfo, seqId }] 两种结构）', () => {
  it('扁平结构原样归一化', () => {
    const rows = normalizeLedgerAttachRows([{ fileId: 1, fileName: '合同.pdf' }])
    expect(rows).toEqual([{ fileId: 1, fileName: '合同.pdf' }])
  })

  it('attInfo 结构展平并保留 seqId', () => {
    const rows = normalizeLedgerAttachRows([
      { attInfo: { fileId: 7, fileName: '结算单.xlsx' }, seqId: 99 }
    ])
    expect(rows).toEqual([{ fileId: 7, fileName: '结算单.xlsx', seqId: 99 }])
  })

  it('非数组输入安全返回空数组', () => {
    expect(normalizeLedgerAttachRows(null)).toEqual([])
    expect(normalizeLedgerAttachRows(undefined)).toEqual([])
  })
})
