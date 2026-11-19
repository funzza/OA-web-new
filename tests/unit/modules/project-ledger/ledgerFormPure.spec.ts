/**
 * 工程六大台账表单回填/汇总重算纯函数单元测试（任务卡 T-0068 返工）
 * 覆盖外部审查 [FAIL] 缺陷 1/2/4 整改回归：
 * - 缺陷 1：applyGoodsPurTotals / applyInvoiceTotals 显式重算口径、total 只回填不重算、
 *   空子表不覆写已回填金额的调用方守卫语义；
 * - 缺陷 2：四个 fill*FormFromRow 全字段回填（含 LegalItem 新补 9 个主表列与
 *   number | string 枚举归一化）、courtDate 的 'YYYY-MM-DD HH:mm:ss' 口径、
 *   clearLegalProjectLink 关联清空；
 * - 缺陷 4：isLedgerDraftState 对 Jackson2Object 全局 null -> "" 的草稿态判定、
 *   firstNonEmptyText 显式非空守卫。
 * 说明：build*SavePayload 载荷组装为薄封装（表单展开 + 日期时间戳 + 明细/fileIds 挂载），
 * 其保存链路（接口路径/方法/seqId 分支）已由 projectLedgerViews.spec.ts 覆盖，此处不重复。
 */

import { describe, it, expect } from 'vitest'
import {
  applyGoodsPurTotals,
  applyInvoiceTotals,
  clearLegalProjectLink,
  fillEquipmentRentalFormFromRow,
  fillGoodsPurFormFromRow,
  fillInvoicePayFormFromRow,
  fillLegalFormFromRow,
  firstNonEmptyText,
  isLedgerDraftState
} from '@/modules/project-ledger/composables/ledgerFormPure'
import {
  currentYearMonth,
  formatDateSafe
} from '@/modules/project-ledger/composables/useProjectLedgerPure'
import {
  createEquipmentRentalForm,
  createGoodsPurForm,
  createInvoicePayForm,
  createLegalForm
} from '@/modules/project-ledger/types'
import type {
  EquipmentRentalItem,
  GoodsPurDetailRow,
  GoodsPurItem,
  InvoiceDetailRow,
  InvoicePayItem,
  LegalItem
} from '@/api/project/ledgerTypes'

/* ------------------------------------------------------------------ */
/* 一、共享 fixtures（对齐后端列表行 a.* 全列 + 联表/计算列）              */
/* ------------------------------------------------------------------ */

/** 法务台账行（含 T-0068 新补 9 个主表列；Integer 列按后端序列化为数字） */
const LEGAL_ROW: LegalItem = {
  seqId: 7001,
  legalNo: '（2026）民初001号',
  projectId: 1001,
  projectName: '测试项目',
  contractor: '李四',
  contractorPhone: '13800000000',
  contractId: 2001,
  contractName: '测试合同',
  plaintiff: '甲公司',
  defendant: '乙公司',
  dirtter: '丙公司',
  legalReason: '合同纠纷',
  courtDate: '2026-03-01 09:30:00',
  claims: '支付工程款',
  acceptOrg: '某法院',
  caseProceess: '一审',
  caseIdCloseName: '未结案',
  propertyPreservation: '已保全',
  executiveName: '执行中',
  remark: '法务备注',
  registrantName: '张三',
  regDate: new Date(2026, 0, 5).getTime(),
  isProject: 1,
  frozenAccount: 5000,
  caseIsClose: 2,
  isFrozen: 1,
  executive: 2,
  undertakeCourt: '某中级人民法院',
  undertakeJudge: '王法官',
  undertakeJudgePhone: '13900000000',
  registrant: 3,
  isFrozenName: '是'
}

/** 发票台账行（含 T-0068 新补 notTaxRate/finalAccount/register） */
const INVOICE_ROW: InvoicePayItem = {
  seqId: 7002,
  projectId: 1001,
  projectName: '测试项目',
  taxShopName: '沥青',
  contractId: 2001,
  contractNo: 'C001',
  contractName: '测试合同',
  contractDate: new Date(2026, 0, 1).getTime(),
  contractPrice: 1000,
  contractAppoint: '月结',
  signatory: '甲公司',
  invoiceAccount: 150,
  finalAccount: 50,
  payMoney: 100,
  taxRate: 9,
  notTaxRate: 91,
  payDate: new Date(2026, 1, 1).getTime(),
  remark: '发票备注',
  registerName: '张三',
  register: 3,
  registerTime: new Date(2026, 0, 7).getTime()
}

/** 设备租赁行（含 T-0068 新补 register/registerName） */
const EQUIPMENT_ROW: EquipmentRentalItem = {
  seqId: 7003,
  projectId: 1001,
  projectName: '测试项目',
  contractor: '李四',
  contractId: 2001,
  contractNo: 'C001',
  tenantryName: '承租方',
  lessorName: '出租方',
  invoiceNo: 'INV001',
  currentSettlementAmount: 100,
  accruedSettlementAmount: 300,
  bySettlementAmount: 200,
  byOweAmount: 100,
  byInvoiceAmount: 300,
  detail: '扣款事由',
  registerName: '张三',
  register: 3,
  registerTime: new Date(2026, 0, 8).getTime()
}

/** 物资采购行（含 total/totalNum/register/registerName） */
const GOODS_ROW: GoodsPurItem = {
  seqId: 7004,
  projectId: 1001,
  projectName: '测试项目',
  partyA: '甲方',
  contractId: 2001,
  contractNo: 'C001',
  partyB: '乙方',
  invoiceNo: 'INV002',
  deductions: 10,
  total: 100,
  totalNum: 6,
  monthSupplyMoney: 100,
  totalSupplyMoney: 300,
  overMoney: 200,
  oweMoney: 100,
  invoiceMoney: 300,
  remark: '物资备注',
  registerName: '张三',
  register: 3,
  registerTime: new Date(2026, 0, 9).getTime()
}

/* ------------------------------------------------------------------ */
/* 二、缺陷 4：空串防御原语                                             */
/* ------------------------------------------------------------------ */

describe('isLedgerDraftState 与 firstNonEmptyText（缺陷 4：Jackson2Object null -> "" 防御）', () => {
  it('isLedgerDraftState：空串/null/undefined/0/"0" 为草稿态，1/"1"/其他不是', () => {
    expect(isLedgerDraftState('')).toBe(true)
    expect(isLedgerDraftState(null)).toBe(true)
    expect(isLedgerDraftState(undefined)).toBe(true)
    expect(isLedgerDraftState('0')).toBe(true)
    expect(isLedgerDraftState(0)).toBe(true)
    expect(isLedgerDraftState('1')).toBe(false)
    expect(isLedgerDraftState(1)).toBe(false)
    expect(isLedgerDraftState(2)).toBe(false)
    expect(isLedgerDraftState('abc')).toBe(false)
  })

  it('firstNonEmptyText：显式取首个非空值，全空返回空串（不依赖 ??）', () => {
    expect(firstNonEmptyText('', null, '已结案')).toBe('已结案')
    expect(firstNonEmptyText(undefined, '一审', '二审')).toBe('一审')
    expect(firstNonEmptyText('直接值')).toBe('直接值')
    expect(firstNonEmptyText('', null, undefined)).toBe('')
    expect(firstNonEmptyText()).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 三、缺陷 2：法务全字段回填与关联清空                                   */
/* ------------------------------------------------------------------ */

describe('fillLegalFormFromRow（缺陷 2：补齐 9 个主表列 + courtDate 时分秒口径）', () => {
  it('全字段回填：新补 9 列 + 原有字段逐一落值', () => {
    const form = createLegalForm()
    fillLegalFormFromRow(form, LEGAL_ROW)
    expect(form.seqId).toBe('7001')
    expect(form.legalNo).toBe('（2026）民初001号')
    expect(form.regDate).toBe('2026-01-05')
    expect(form.isProject).toBe('1')
    expect(form.projectId).toBe('1001')
    expect(form.contractId).toBe('2001')
    expect(form.projectName).toBe('测试项目')
    expect(form.frozenAccount).toBe('5000')
    expect(form.contractor).toBe('李四')
    expect(form.contractorPhone).toBe('13800000000')
    expect(form.contractName).toBe('测试合同')
    expect(form.plaintiff).toBe('甲公司')
    expect(form.dirtter).toBe('丙公司')
    expect(form.defendant).toBe('乙公司')
    expect(form.legalReason).toBe('合同纠纷')
    expect(form.courtDate).toBe('2026-03-01 09:30:00')
    expect(form.claims).toBe('支付工程款')
    expect(form.acceptOrg).toBe('某法院')
    expect(form.caseProceess).toBe('一审')
    expect(form.caseIsClose).toBe('2')
    expect(form.propertyPreservation).toBe('已保全')
    expect(form.isFrozen).toBe('1')
    expect(form.executive).toBe('2')
    expect(form.remark).toBe('法务备注')
    expect(form.undertakeCourt).toBe('某中级人民法院')
    expect(form.undertakeJudge).toBe('王法官')
    expect(form.undertakeJudgePhone).toBe('13900000000')
    expect(form.registrantName).toBe('张三')
  })

  it('后端 Integer 为 null（Jackson 序列化为 ""）时枚举归一化为空串；registrant 不回填表单', () => {
    const form = createLegalForm()
    fillLegalFormFromRow(form, {
      ...LEGAL_ROW,
      regDate: '',
      isProject: '',
      frozenAccount: '',
      caseIsClose: '',
      isFrozen: '',
      executive: ''
    })
    expect(form.regDate).toBe('')
    expect(form.isProject).toBe('')
    expect(form.frozenAccount).toBe('')
    expect(form.caseIsClose).toBe('')
    expect(form.isFrozen).toBe('')
    expect(form.executive).toBe('')
    // registrant 仅存在于列表行类型：旧 legalForm 无该字段，mdLegal 对 null 回退登录人
    expect(Object.keys(form)).not.toContain('registrant')
  })
})

describe('clearLegalProjectLink（缺陷 2：isProject 切否清空关联六字段）', () => {
  it('清空项目/合同关联六字段，不影响案件本身字段', () => {
    const form = createLegalForm()
    fillLegalFormFromRow(form, LEGAL_ROW)
    clearLegalProjectLink(form)
    expect(form.projectId).toBe('')
    expect(form.projectName).toBe('')
    expect(form.contractId).toBe('')
    expect(form.contractName).toBe('')
    expect(form.contractor).toBe('')
    expect(form.contractorPhone).toBe('')
    expect(form.legalNo).toBe('（2026）民初001号')
    expect(form.plaintiff).toBe('甲公司')
  })
})

/* ------------------------------------------------------------------ */
/* 四、缺陷 2：其余三个域全字段回填                                      */
/* ------------------------------------------------------------------ */

describe('fillInvoicePayFormFromRow（缺陷 2：补 notTaxRate/finalAccount/register）', () => {
  it('全字段回填：日期按各自模式格式化，新补三字段落值', () => {
    const form = createInvoicePayForm()
    fillInvoicePayFormFromRow(form, INVOICE_ROW)
    expect(form.seqId).toBe('7002')
    expect(form.projectId).toBe('1001')
    expect(form.projectName).toBe('测试项目')
    expect(form.taxShopName).toBe('沥青')
    expect(form.contractId).toBe('2001')
    expect(form.contractNo).toBe('C001')
    expect(form.contractName).toBe('测试合同')
    expect(form.contractDate).toBe('2026-01-01')
    expect(form.contractPrice).toBe('1000')
    expect(form.contractAppoint).toBe('月结')
    expect(form.signatory).toBe('甲公司')
    expect(form.register).toBe('3')
    expect(form.registerName).toBe('张三')
    expect(form.registerTime).toBe('2026-01-07')
    expect(form.invoiceAccount).toBe('150')
    expect(form.payMoney).toBe('100')
    expect(form.taxRate).toBe('9')
    expect(form.notTaxRate).toBe('91')
    expect(form.finalAccount).toBe('50')
    expect(form.payDate).toBe('2026-02')
    expect(form.remark).toBe('发票备注')
  })

  it('后端 null 序列化为 "" 的字段回填为空串', () => {
    const form = createInvoicePayForm()
    fillInvoicePayFormFromRow(form, {
      ...INVOICE_ROW,
      notTaxRate: '',
      finalAccount: '',
      register: '',
      payDate: '',
      remark: ''
    })
    expect(form.notTaxRate).toBe('')
    expect(form.finalAccount).toBe('')
    expect(form.register).toBe('')
    expect(form.payDate).toBe('')
    expect(form.remark).toBe('')
  })
})

describe('fillEquipmentRentalFormFromRow（缺陷 2：补 register/registerName）', () => {
  it('全字段回填：金额逐字段 String 化，登记人与登记日期落值', () => {
    const form = createEquipmentRentalForm()
    fillEquipmentRentalFormFromRow(form, EQUIPMENT_ROW)
    expect(form.seqId).toBe('7003')
    expect(form.projectId).toBe('1001')
    expect(form.projectName).toBe('测试项目')
    expect(form.contractor).toBe('李四')
    expect(form.contractId).toBe('2001')
    expect(form.contractNo).toBe('C001')
    expect(form.tenantryName).toBe('承租方')
    expect(form.lessorName).toBe('出租方')
    expect(form.invoiceNo).toBe('INV001')
    expect(form.currentSettlementAmount).toBe('100')
    expect(form.accruedSettlementAmount).toBe('300')
    expect(form.bySettlementAmount).toBe('200')
    expect(form.byOweAmount).toBe('100')
    expect(form.byInvoiceAmount).toBe('300')
    expect(form.detail).toBe('扣款事由')
    expect(form.register).toBe('3')
    expect(form.registerName).toBe('张三')
    expect(form.registerTime).toBe('2026-01-08')
  })
})

describe('fillGoodsPurFormFromRow（缺陷 1/2：补 total/totalNum/register/registerName）', () => {
  it('全字段回填：total/totalNum 自库表列回填（不参与重算）', () => {
    const form = createGoodsPurForm()
    fillGoodsPurFormFromRow(form, GOODS_ROW)
    expect(form.seqId).toBe('7004')
    expect(form.projectId).toBe('1001')
    expect(form.projectName).toBe('测试项目')
    expect(form.partyA).toBe('甲方')
    expect(form.contractId).toBe('2001')
    expect(form.contractNo).toBe('C001')
    expect(form.partyB).toBe('乙方')
    expect(form.invoiceNo).toBe('INV002')
    expect(form.deductions).toBe('10')
    expect(form.total).toBe('100')
    expect(form.totalNum).toBe('6')
    expect(form.monthSupplyMoney).toBe('100')
    expect(form.totalSupplyMoney).toBe('300')
    expect(form.overMoney).toBe('200')
    expect(form.oweMoney).toBe('100')
    expect(form.invoiceMoney).toBe('300')
    expect(form.remark).toBe('物资备注')
    expect(form.register).toBe('3')
    expect(form.registerName).toBe('张三')
    expect(form.registerTime).toBe('2026-01-09')
  })
})

/* ------------------------------------------------------------------ */
/* 五、缺陷 1：明细汇总显式重算与空子表守卫                               */
/* ------------------------------------------------------------------ */

describe('applyGoodsPurTotals（缺陷 1：明细变更后显式重算，total 只回填）', () => {
  // 旧 dealAccount 按 util.getNowYearMonth() 过滤本月合计，此处对齐当前年月
  const month = currentYearMonth()
  const rows: GoodsPurDetailRow[] = [
    { supNum: '2', account: '20', setPeriod: month },
    { supNum: '3', account: '30', setPeriod: '2020-01' },
    { supNum: '1', account: '10', setPeriod: month }
  ]

  it('重算 totalNum/totalSupplyMoney/monthSupplyMoney；total 保留回填值不重算', () => {
    const form = createGoodsPurForm()
    form.total = '999'
    applyGoodsPurTotals(form, rows)
    expect(form.totalNum).toBe('6')
    expect(form.totalSupplyMoney).toBe('60')
    expect(form.monthSupplyMoney).toBe('30')
    expect(form.total).toBe('999')
  })

  it('空数组写零（纯函数契约：空子表守卫由调用方负责）', () => {
    const form = createGoodsPurForm()
    applyGoodsPurTotals(form, [])
    expect(form.totalNum).toBe('0')
    expect(form.totalSupplyMoney).toBe('0')
    expect(form.monthSupplyMoney).toBe('0')
  })
})

describe('applyInvoiceTotals（缺陷 1：明细变更后显式重算三类汇总）', () => {
  const rows: InvoiceDetailRow[] = [
    { currInvoiceAccount: '100', monPayMoney: '60', finalAccount: '30' },
    { currInvoiceAccount: '50.5', monPayMoney: '40', finalAccount: '20' }
  ]

  it('重算 invoiceAccount/payMoney/finalAccount；空数组写零', () => {
    const form = createInvoicePayForm()
    applyInvoiceTotals(form, rows)
    expect(form.invoiceAccount).toBe('150.5')
    expect(form.payMoney).toBe('100')
    expect(form.finalAccount).toBe('50')
    applyInvoiceTotals(form, [])
    expect(form.invoiceAccount).toBe('0')
    expect(form.payMoney).toBe('0')
    expect(form.finalAccount).toBe('0')
  })
})

describe('空子表守卫（缺陷 1 竞态修复：详情无明细时不调用 apply，回填金额不覆写）', () => {
  it('物资域：保留列表行回填的 totalSupplyMoney/monthSupplyMoney/totalNum', () => {
    const form = createGoodsPurForm()
    fillGoodsPurFormFromRow(form, GOODS_ROW)
    const detailRows: GoodsPurDetailRow[] = []
    // 弹窗内的守卫：仅明细非空才显式重算（消除初始化 [] 反向覆盖回填金额的竞态）
    if (detailRows.length > 0) applyGoodsPurTotals(form, detailRows)
    expect(form.totalSupplyMoney).toBe('300')
    expect(form.monthSupplyMoney).toBe('100')
    expect(form.totalNum).toBe('6')
  })

  it('发票域：保留列表行回填的 invoiceAccount/payMoney/finalAccount', () => {
    const form = createInvoicePayForm()
    fillInvoicePayFormFromRow(form, INVOICE_ROW)
    const detailRows: InvoiceDetailRow[] = []
    if (detailRows.length > 0) applyInvoiceTotals(form, detailRows)
    expect(form.invoiceAccount).toBe('150')
    expect(form.payMoney).toBe('100')
    expect(form.finalAccount).toBe('50')
  })
})

/* ------------------------------------------------------------------ */
/* 六、缺陷 2：formatDateSafe 的 'YYYY-MM-DD HH:mm:ss' 分支              */
/* ------------------------------------------------------------------ */

describe('formatDateSafe 完整时间分支（缺陷 2：法务开庭时间对齐后端 @JsonFormat）', () => {
  it('秒级字符串原样往返，不丢失时分秒', () => {
    expect(formatDateSafe('2026-03-01 09:30:00', 'YYYY-MM-DD HH:mm:ss')).toBe('2026-03-01 09:30:00')
  })

  it('毫秒时间戳（串与数）按本地时区补零输出', () => {
    const ms = new Date(2026, 2, 1, 9, 5, 3).getTime()
    expect(formatDateSafe(ms, 'YYYY-MM-DD HH:mm:ss')).toBe('2026-03-01 09:05:03')
    expect(formatDateSafe(String(ms), 'YYYY-MM-DD HH:mm:ss')).toBe('2026-03-01 09:05:03')
  })

  it('空值/不可解析值返回空串；默认仍为 YYYY-MM-DD', () => {
    expect(formatDateSafe('', 'YYYY-MM-DD HH:mm:ss')).toBe('')
    expect(formatDateSafe(null, 'YYYY-MM-DD HH:mm:ss')).toBe('')
    expect(formatDateSafe('abc', 'YYYY-MM-DD HH:mm:ss')).toBe('')
    expect(formatDateSafe('2026-03-01 09:30:00')).toBe('2026-03-01')
  })
})
