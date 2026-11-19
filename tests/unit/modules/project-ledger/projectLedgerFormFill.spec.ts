/**
 * 工程六大台账单元测试 · 分片五：明细汇总重算与编辑弹窗全字段回填
 * （任务卡 T-0068 返工 · 外部审查 [FAIL] 缺陷 1/2 回归）
 *
 * 覆盖：
 * 1. 缺陷 1：物资采购/发票付款弹窗级明细增删改后主表汇总显式重算
 *    （applyGoodsPurTotals / applyInvoiceTotals），并断言保存 POST body 汇总值；
 * 2. 缺陷 1 空子表竞态：详情 osList/invoiceList 为空时不得用 '0' 覆盖列表行回填金额；
 * 3. 缺陷 2：LegalEditDialog / InvoicePayEditDialog / EquipmentRentalEditDialog /
 *    MaterialPurchaseEditDialog 全字段回填（含 courtDate 时分秒、register 抹空回归）。
 *
 * 原 projectLedgerViews.spec.ts 第十一、十二节 5 个既有用例统一归属
 * projectLedgerDialogs.spec.ts（弹窗重置/提交语义），本文件不重复。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { ElDatePicker } from 'element-plus'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import MaterialPurchaseEditDialog from '@/modules/project-ledger/components/material-purchase/MaterialPurchaseEditDialog.vue'
import MaterialItemDialog from '@/modules/project-ledger/components/material-purchase/MaterialItemDialog.vue'
import InvoicePayEditDialog from '@/modules/project-ledger/components/invoicepay/InvoicePayEditDialog.vue'
import LegalEditDialog from '@/modules/project-ledger/components/legal/LegalEditDialog.vue'
import EquipmentRentalEditDialog from '@/modules/project-ledger/components/equipment-rental/EquipmentRentalEditDialog.vue'
import {
  calcGoodsPurTotals,
  currentYearMonth
} from '@/modules/project-ledger/composables/useProjectLedgerPure'
import type { GoodsPurDetailRow } from '@/api/project/ledgerTypes'
import {
  EQUIPMENT_ROW,
  GOODS_PUR_ROW,
  INVOICE_ROW,
  LEGAL_ROW,
  bodyDialogInputs,
  captured,
  findBodyButton,
  installAdapter,
  mountOptions,
  ok,
  registerLedgerTestHooks
} from './ledgerTestSupport'

registerLedgerTestHooks()

/* ------------------------------------------------------------------ 本地工具 */

interface GoodsPurSaveBody {
  totalSupplyMoney?: string
  monthSupplyMoney?: string
  totalNum?: string
  register?: string
}

interface InvoiceSaveBody {
  invoiceAccount?: string
  payMoney?: string
  finalAccount?: string
  register?: string
}

/** 发票付款保存体：10 个遗留列（旧 invoiceFrom 全量提交，mdInvoice 全列覆盖） */
interface InvoiceLegacySaveBody extends InvoiceSaveBody {
  invoiceNo?: string
  invoiceType?: string
  specifications?: string
  unit?: string
  num?: string
  taxes?: string
  openInvoiceDate?: string
  payBank?: string
  finalNum?: string
  finalUnit?: string
}

interface RegisterSaveBody {
  register?: string
}

type MountedDialog = ReturnType<typeof mount>

/** 按表单分区 + 标签文本定位输入框（teleport 至 document.body） */
/** 按表单分区 + 标签文本定位表单项（teleport 至 document.body） */
function findFormItem(scopeSelector: string, label: string): Element | undefined {
  return Array.from(document.body.querySelectorAll(`${scopeSelector} .el-form-item`)).find((node) =>
    node.querySelector('.el-form-item__label')?.textContent?.trim().startsWith(label)
  )
}

/** 按表单分区 + 标签文本定位输入框 */
function formItemInput(scopeSelector: string, label: string): HTMLInputElement {
  const input = findFormItem(scopeSelector, label)?.querySelector('input')
  if (!input) throw new Error(`未找到输入框：${label}`)
  return input
}

/** 按表单分区 + 标签文本读取 el-select 当前选中项文本 */
function formItemSelectText(scopeSelector: string, label: string): string {
  return (
    findFormItem(scopeSelector, label)
      ?.querySelector('.el-select__placeholder')
      ?.textContent?.trim() ?? ''
  )
}

async function setFormInput(scopeSelector: string, label: string, value: string) {
  await new DOMWrapper(formItemInput(scopeSelector, label)).setValue(value)
  await flushPromises()
}

function findBodyButtonByText(text: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent?.trim() === text
  )
}

/** 在指定表单所在的弹窗 footer 内点按钮（同屏多弹窗时避免误点） */
function clickDialogButton(formSelector: string, text: string) {
  const dialog = Array.from(document.body.querySelectorAll('.el-dialog')).find((node) =>
    node.querySelector(formSelector)
  )
  Array.from(dialog?.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button') ?? [])
    .find((item) => item.textContent?.trim() === text)
    ?.click()
}

/** 打开物资采购明细弹窗并填写一行（名称/结算周期为当前年月/数量 10/单价 10） */
async function fillGoodsItem(wrapper: MountedDialog, goodsName: string) {
  const itemDialog = wrapper.findComponent(MaterialItemDialog)
  itemDialog.findAllComponents(OaDictSelect)[0].vm.$emit('update:modelValue', goodsName)
  await flushPromises()
  itemDialog.findAllComponents(ElDatePicker)[0].vm.$emit('update:modelValue', currentYearMonth())
  await flushPromises()
  await setFormInput('.goods-item-form', '供货数量', '10')
  await setFormInput('.goods-item-form', '结算价', '10')
}

/* ================================================================== 一、缺陷 1：物资采购明细汇总 */

describe('缺陷 1：物资采购明细增删改后主表汇总重算', () => {
  it('新增明细后主表汇总重算，保存 POST body 汇总值一致', async () => {
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: GOODS_PUR_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    findBodyButtonByText('添加')?.click()
    await flushPromises()
    await fillGoodsItem(wrapper, '新增物资')
    clickDialogButton('.goods-item-form', '确定')
    await flushPromises()

    const rows: GoodsPurDetailRow[] = [
      { supNum: 10, account: 100, setPeriod: '2026-01' },
      { supNum: 10, account: 100, setPeriod: currentYearMonth() }
    ]
    const totals = calcGoodsPurTotals(rows)
    expect(formItemInput('.goods-pur-form', '累计供应合计金额').value).toBe(
      String(totals.totalSupplyMoney)
    )
    expect(formItemInput('.goods-pur-form', '本月供应合计金额').value).toBe(
      String(totals.monthSupplyMoney)
    )

    // 明细「修改」：第 2 行供货数量改 20 → 行金额 200，三类汇总同步重算
    Array.from(document.body.querySelectorAll<HTMLButtonElement>('.goods-item-table button'))
      .filter((item) => item.textContent?.trim() === '修改')[1]
      ?.click()
    await flushPromises()
    await setFormInput('.goods-item-form', '供货数量', '20')
    clickDialogButton('.goods-item-form', '确定')
    await flushPromises()
    rows[1] = { supNum: 20, account: 200, setPeriod: currentYearMonth() }
    const editedTotals = calcGoodsPurTotals(rows)
    expect(formItemInput('.goods-pur-form', '累计供应合计金额').value).toBe(
      String(editedTotals.totalSupplyMoney)
    )
    expect(formItemInput('.goods-pur-form', '本月供应合计金额').value).toBe(
      String(editedTotals.monthSupplyMoney)
    )

    captured.length = 0
    findBodyButton('保存')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/goosPur/modmodGoosPur')?.body as
      GoodsPurSaveBody | undefined
    expect(body?.totalSupplyMoney).toBe(String(editedTotals.totalSupplyMoney))
    expect(body?.monthSupplyMoney).toBe(String(editedTotals.monthSupplyMoney))
    // totalNum 无独立主表输入框（旧前端同样仅随提交体保存），经保存体断言回写值
    expect(body?.totalNum).toBe(String(editedTotals.totalNum))
    wrapper.unmount()
  })

  it('删除明细后主表汇总回落为 0', async () => {
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: GOODS_PUR_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const table = document.body.querySelector('.goods-item-table')
    Array.from(table?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      .find((item) => item.textContent?.trim() === '删除')
      ?.click()
    await flushPromises()
    expect(formItemInput('.goods-pur-form', '累计供应合计金额').value).toBe('0')
    expect(formItemInput('.goods-pur-form', '本月供应合计金额').value).toBe('0')
    wrapper.unmount()
  })
})

/* ================================================================== 二、缺陷 1：发票付款明细汇总 */

describe('缺陷 1：发票付款明细增删改后主表汇总重算', () => {
  const invoiceRow = { ...INVOICE_ROW, notTaxRate: 137.5, finalAccount: 50, register: 77 }

  it('新增明细后主表三项汇总重算，保存 POST body 一致', async () => {
    const wrapper = mount(InvoicePayEditDialog, {
      props: { modelValue: false, invoice: invoiceRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    findBodyButtonByText('新增')?.click()
    await flushPromises()
    await setFormInput('.invoice-item-form', '本次发票金额', '30')
    await setFormInput('.invoice-item-form', '本次付款金额', '20')
    await setFormInput('.invoice-item-form', '结算单金额', '10')
    clickDialogButton('.invoice-item-form', '确定')
    await flushPromises()

    // 原明细行：150/100/50；新增行：30/20/10
    expect(formItemInput('.invoice-pay-form', '发票金额').value).toBe('180')
    expect(formItemInput('.invoice-pay-form', '付款金额').value).toBe('120')
    expect(formItemInput('.invoice-pay-form', '结算单金额').value).toBe('60')

    captured.length = 0
    findBodyButton('确定')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/invoice/modInvoice')?.body as
      InvoiceSaveBody | undefined
    expect(body?.invoiceAccount).toBe('180')
    expect(body?.payMoney).toBe('120')
    expect(body?.finalAccount).toBe('60')
    wrapper.unmount()
  })

  it('删除明细后主表三项汇总回落为 0', async () => {
    const wrapper = mount(InvoicePayEditDialog, {
      props: { modelValue: false, invoice: invoiceRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const table = document.body.querySelector('.invoice-item-table')
    Array.from(table?.querySelectorAll<HTMLButtonElement>('button') ?? [])
      .find((item) => item.textContent?.trim() === '删除')
      ?.click()
    await flushPromises()
    expect(formItemInput('.invoice-pay-form', '发票金额').value).toBe('0')
    expect(formItemInput('.invoice-pay-form', '付款金额').value).toBe('0')
    expect(formItemInput('.invoice-pay-form', '结算单金额').value).toBe('0')
    wrapper.unmount()
  })
})

/* ================================================================== 三、缺陷 1 空子表竞态 */

describe('缺陷 1 空子表竞态：详情无明细时保留列表行回填金额', () => {
  it('物资采购：osList 为空时 monthSupplyMoney/totalSupplyMoney 不被清零', async () => {
    installAdapter({
      '/project/goosPur/getGoodsPur': () => ok({ ...GOODS_PUR_ROW, osList: [] })
    })
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: GOODS_PUR_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(formItemInput('.goods-pur-form', '本月供应合计金额').value).toBe(
      String(GOODS_PUR_ROW.monthSupplyMoney)
    )
    expect(formItemInput('.goods-pur-form', '累计供应合计金额').value).toBe(
      String(GOODS_PUR_ROW.totalSupplyMoney)
    )
    wrapper.unmount()
  })

  it('发票付款：invoiceList 为空时 invoiceAccount/payMoney/finalAccount 不被清零', async () => {
    installAdapter({
      '/project/invoice/getInvoiceById': () =>
        ok({ ...INVOICE_ROW, finalAccount: 50, register: 77, invoiceList: [] })
    })
    const wrapper = mount(InvoicePayEditDialog, {
      props: { modelValue: false, invoice: INVOICE_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(formItemInput('.invoice-pay-form', '发票金额').value).toBe(
      String(INVOICE_ROW.invoiceAccount)
    )
    expect(formItemInput('.invoice-pay-form', '付款金额').value).toBe(String(INVOICE_ROW.payMoney))
    expect(formItemInput('.invoice-pay-form', '结算单金额').value).toBe(
      String(INVOICE_ROW.finalAccount)
    )
    wrapper.unmount()
  })
})

/* ================================================================== 四、缺陷 2：全字段回填 */

describe('缺陷 2：LegalEditDialog 全字段回填（含开庭时间时分秒）', () => {
  it('9 个新补主表列与 courtDate 完整时间全部回显', async () => {
    const legalRow = {
      ...LEGAL_ROW,
      regDate: new Date(2026, 0, 10).getTime(),
      isProject: 1,
      frozenAccount: 5000,
      caseIsClose: 1,
      isFrozen: 2,
      executive: 1,
      undertakeCourt: '某法院',
      undertakeJudge: '某法官',
      undertakeJudgePhone: '13912345678',
      courtDate: new Date(2026, 2, 15, 14, 30, 45).getTime()
    }
    const wrapper = mount(LegalEditDialog, {
      props: { modelValue: false, legal: legalRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const values = bodyDialogInputs().map((input) => input.value)
    expect(values).toContain('2026-01-10')
    expect(values).toContain('5000')
    expect(values).toContain('某法院')
    expect(values).toContain('某法官')
    expect(values).toContain('13912345678')
    // 旧实现截断为 YYYY-MM-DD；此处必须完整回显时分秒
    expect(values).toContain('2026-03-15 14:30:45')
    expect(formItemSelectText('.legal-form', '是否与项目关联')).toBe('是')
    expect(formItemSelectText('.legal-form', '案件结案情况')).toBe('已结案')
    expect(formItemSelectText('.legal-form', '是否冻结账户')).toBe('否')
    expect(formItemSelectText('.legal-form', '执行情况')).toBe('是')
    wrapper.unmount()
  })
})

describe('缺陷 2：InvoicePayEditDialog 全字段回填（register 抹空回归）', () => {
  it('notTaxRate/finalAccount 回显且保存 body register 透传', async () => {
    const invoiceRow = { ...INVOICE_ROW, notTaxRate: 137.5, finalAccount: 50, register: 77 }
    const wrapper = mount(InvoicePayEditDialog, {
      props: { modelValue: false, invoice: invoiceRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(formItemInput('.invoice-pay-form', '不含税金额').value).toBe('137.5')
    expect(formItemInput('.invoice-pay-form', '结算单金额').value).toBe('50')

    captured.length = 0
    findBodyButton('确定')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/invoice/modInvoice')?.body as
      InvoiceSaveBody | undefined
    expect(body?.register).toBe('77')
    wrapper.unmount()
  })

  it('发票付款：10 个遗留列编辑回填并随保存体透传（mdInvoice 全列覆盖防抹空）', async () => {
    const legacyRow = {
      ...INVOICE_ROW,
      invoiceNo: 'INV-LEGACY',
      invoiceType: 2,
      specifications: '规格X',
      unit: '吨',
      num: '5',
      taxes: '13',
      openInvoiceDate: '2026-01',
      payBank: '某银行',
      finalNum: 3,
      finalUnit: '件'
    }
    installAdapter({
      '/project/invoice/getInvoiceById': () => ok({ ...legacyRow, invoiceList: [] })
    })
    const wrapper = mount(InvoicePayEditDialog, {
      props: { modelValue: false, invoice: legacyRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    captured.length = 0
    findBodyButton('确定')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/invoice/modInvoice')?.body as
      InvoiceLegacySaveBody | undefined
    expect(body?.invoiceNo).toBe('INV-LEGACY')
    expect(body?.invoiceType).toBe('2')
    expect(body?.specifications).toBe('规格X')
    expect(body?.unit).toBe('吨')
    expect(body?.num).toBe('5')
    expect(body?.taxes).toBe('13')
    expect(body?.openInvoiceDate).toBe('2026-01')
    expect(body?.payBank).toBe('某银行')
    expect(body?.finalNum).toBe('3')
    expect(body?.finalUnit).toBe('件')
    wrapper.unmount()
  })
})

describe('缺陷 2：EquipmentRentalEditDialog 全字段回填', () => {
  it('设备租赁：台账登记人回显且保存 body register 透传', async () => {
    const equipmentRow = { ...EQUIPMENT_ROW, register: 88, registerName: '张三' }
    const wrapper = mount(EquipmentRentalEditDialog, {
      props: { modelValue: false, equipment: equipmentRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(formItemInput('.equipment-rental-form', '台账登记人').value).toBe('张三')

    captured.length = 0
    findBodyButton('保存')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/equirementRetal/modEquirementRetal')
      ?.body as RegisterSaveBody | undefined
    expect(body?.register).toBe('88')
    wrapper.unmount()
  })
})

describe('缺陷 2：MaterialPurchaseEditDialog 全字段回填', () => {
  it('物资采购：台账登记人回显且保存 body register 透传', async () => {
    const goodsPurRow = { ...GOODS_PUR_ROW, register: 88, registerName: '张三' }
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: goodsPurRow },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(formItemInput('.goods-pur-form', '台账登记人').value).toBe('张三')

    captured.length = 0
    findBodyButton('保存')?.click()
    await flushPromises()
    const body = captured.find((item) => item.url === '/project/goosPur/modmodGoosPur')?.body as
      GoodsPurSaveBody | undefined
    expect(body?.register).toBe('88')
    wrapper.unmount()
  })
})
