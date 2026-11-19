/**
 * T-0034 项目合同台账 —— 纯函数单元测试（上篇：合同基础纯函数）
 * 覆盖 useProjectContractPure.ts：合同分类树与大类/状态/数量暂定文案、结算比例与
 * 未开票/未收款计算、大类汇总（兼容后端 bigInvocie 拼写）、日期与金额工具、
 * 四套表单必填校验、返回路径解析（LI-113②）。
 * 查询参数组装与表单工厂全字段重置见同目录 contractQueryPure.spec.ts；
 * 保存载荷与行装饰见同目录 contractPayloadPure.spec.ts。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - Contract.vue:563-616,965-1015
 * - ContractTest.vue:1146-1342,1415-1430,1880-1965,2159-2203
 * - TicketDetail.vue:396-444,732-759
 * - InvoiceDetail.vue:417-466,737-762
 * - InvoiceDetail.vue:532-536、TicketDetail.vue:541-545
 */

import { describe, it, expect } from 'vitest'
import {
  buildContractCategoryTree,
  calcSettlementRatio,
  calcUninvoicedAmount,
  calcUnpaidAmount,
  formatDateYmd,
  getContractBigCategoryName,
  getContractStateName,
  getNumTentativeName,
  isPageJumpOk,
  isPositiveAmount,
  resolveBackToContractRoute,
  resolveContractCategoryOptions,
  summarizeContractByBigCategory,
  sumAmounts,
  toNumber,
  toPageCount,
  toTimestamp,
  validateConbookForm,
  validateContractForm,
  validateInvoiceForm,
  validateTakeForm
} from '@/modules/project-contract/composables/useProjectContractPure'
import type { ConbookItem } from '@/api/project/contract'

describe('合同分类树与大类/状态文案', () => {
  const dicts = {
    humanContract: [{ keyValue: '11', valueName: '人工费合同' }],
    materialContract: [{ keyValue: '21', valueName: '材料采购合同' }],
    mechanicalContract: [{ keyValue: '31', valueName: '机械租赁合同' }],
    otherContract: [{ keyValue: '41', valueName: '其他合同' }]
  }

  it('按成本费用归集返回对应子类别选项', () => {
    expect(resolveContractCategoryOptions('1', dicts)).toEqual([
      { label: '人工费合同', value: '11' }
    ])
    expect(resolveContractCategoryOptions('4', dicts)).toEqual([{ label: '其他合同', value: '41' }])
    expect(resolveContractCategoryOptions('', dicts)).toEqual([])
  })

  it('构建大类→子类别分类树', () => {
    const tree = buildContractCategoryTree(dicts)
    expect(tree).toHaveLength(4)
    expect(tree[0]).toMatchObject({ key: '1', label: '工费' })
    expect(tree[1].children[0]).toEqual({ label: '材料采购合同', value: '21' })
  })

  it('大类/执行状态/数量暂定文案映射', () => {
    expect(getContractBigCategoryName(1)).toBe('工费')
    expect(getContractBigCategoryName(4)).toBe('其他费')
    expect(getContractBigCategoryName('')).toBe('')
    expect(getContractStateName(1)).toBe('履行中')
    expect(getContractStateName(4)).toBe('履行完毕')
    expect(getNumTentativeName(1)).toBe('是')
    expect(getNumTentativeName(2)).toBe('否')
  })
})

describe('金额计算', () => {
  it('结算比例按结算价/合同价计算两位小数', () => {
    expect(calcSettlementRatio(1000, 800)).toBe('80.00%')
    expect(calcSettlementRatio('200', '50')).toBe('25.00%')
  })

  it('合同价为 0 或缺失时返回 —', () => {
    expect(calcSettlementRatio(0, 100)).toBe('—')
    expect(calcSettlementRatio('', '')).toBe('—')
  })

  it('未开票金额与未收款余额', () => {
    expect(calcUninvoicedAmount(1000, 300)).toBe(700)
    expect(calcUninvoicedAmount('1000.55', '0.55')).toBe(1000)
    expect(calcUnpaidAmount(1000, 1200)).toBe(-200)
    expect(calcUnpaidAmount('', '')).toBe(0)
  })

  it('金额求和与数值转换', () => {
    expect(sumAmounts([{ price: 1.1 }, { price: 2.2 }], 'price')).toBe(3.3)
    expect(toNumber('abc')).toBe(0)
    expect(toNumber(0)).toBe(0)
  })

  it('sumAmounts 兼容无索引签名的具名 interface（T-0068 泛型升级）', () => {
    const conbookRows: ConbookItem[] = [
      { conbookId: 1, contractPrice: '100.005' },
      { conbookId: 2, contractPrice: '200.004' }
    ]
    expect(sumAmounts(conbookRows, 'contractPrice')).toBe(300.01)
    expect(sumAmounts(conbookRows, 'conbookId')).toBe(3)
    // 空串（Jackson null -> ""）按 0 计入，不会把空值变成脏数据
    const withEmptyPrice: ConbookItem[] = [
      { conbookId: 3, contractPrice: '' },
      { conbookId: 4, contractPrice: '5' }
    ]
    expect(sumAmounts(withEmptyPrice, 'contractPrice')).toBe(5)
  })

  it('toPageCount 空串/0 页按 1 页兜底', () => {
    expect(toPageCount(3)).toBe(3)
    expect(toPageCount('')).toBe(1)
    expect(toPageCount(null)).toBe(1)
    expect(toPageCount(0)).toBe(1)
  })
})

describe('合同大类汇总（兼容后端 bigInvocie 拼写）', () => {
  it('按 bigType 汇总份数/金额/开票/付款', () => {
    const result = summarizeContractByBigCategory([
      { bigType: 1, bigCount: 2, bigPrice: 100, bigInvocie: 10, bigAccount: 20 },
      { bigType: 2, bigCount: 1, bigPrice: 50, bigInvoice: 5, bigAccount: 6 }
    ])
    expect(result['1']).toMatchObject({ count: 2, price: 100, invoice: 10, account: 20 })
    expect(result['2']).toMatchObject({ count: 1, price: 50, invoice: 5, account: 6 })
    expect(result['3']).toMatchObject({ count: 0, price: 0 })
  })

  it('双键并存时优先取后端 bigInvocie 拼写（LI-117）', () => {
    const result = summarizeContractByBigCategory([
      { bigType: 1, bigCount: 1, bigPrice: 1, bigInvocie: 11, bigInvoice: 99 }
    ])
    expect(result['1'].invoice).toBe(11)
  })

  it('仅有 bigInvoice 时兜底取数（LI-117）', () => {
    const result = summarizeContractByBigCategory([
      { bigType: 3, bigCount: 1, bigPrice: 1, bigInvoice: 7 }
    ])
    expect(result['3'].invoice).toBe(7)
  })

  it('bigInvocie 为空串（Jackson null -> ""）时显式回退 bigInvoice（T-0068 缺陷 4）', () => {
    // SumContractData.bigInvocie 为 BigDecimal，后端 null -> "" 序列化后裸 ?? 不会触发回退
    const result = summarizeContractByBigCategory([
      { bigType: 1, bigCount: 1, bigPrice: 1, bigInvocie: '', bigInvoice: 42 }
    ])
    expect(result['1'].invoice).toBe(42)
    // 主选键为合法值时仍优先取 bigInvocie，不受空串守卫影响
    const preferred = summarizeContractByBigCategory([
      { bigType: 2, bigCount: 1, bigPrice: 1, bigInvocie: 5, bigInvoice: 99 }
    ])
    expect(preferred['2'].invoice).toBe(5)
  })

  it('空数据返回四类全 0', () => {
    const result = summarizeContractByBigCategory(null)
    expect(Object.keys(result)).toEqual(['1', '2', '3', '4'])
    expect(result['4'].count).toBe(0)
  })
})

describe('日期与金额工具', () => {
  it('formatDateYmd 输出 yyyy-MM-dd', () => {
    expect(formatDateYmd('2026-01-02 03:04:05')).toBe('2026-01-02')
    expect(formatDateYmd(new Date(2026, 0, 2))).toBe('2026-01-02')
    expect(formatDateYmd('')).toBe('')
    expect(formatDateYmd('invalid')).toBe('')
  })

  it('toTimestamp 空值返回空串，合法日期返回毫秒', () => {
    expect(toTimestamp('')).toBe('')
    expect(toTimestamp('2026-01-02')).toBe(new Date('2026-01-02').getTime())
  })

  it('isPositiveAmount 与 isPageJumpOk', () => {
    expect(isPositiveAmount('')).toBe(true)
    expect(isPositiveAmount('0')).toBe(true)
    expect(isPositiveAmount('0.5')).toBe(true)
    expect(isPositiveAmount('1.50')).toBe(true)
    expect(isPositiveAmount('abc')).toBe(false)
    expect(isPositiveAmount('-1')).toBe(false)
    expect(isPageJumpOk('2', 3)).toBe(true)
    expect(isPageJumpOk('0', 3)).toBe(false)
    expect(isPageJumpOk('4', 3)).toBe(false)
  })
})

describe('表单必填校验', () => {
  it('V1 合同台账：合同名称/编号/签约人/结算方式', () => {
    expect(validateConbookForm({}).message).toBe('请输入合同名称')
    expect(validateConbookForm({ contractName: 'A' }).message).toBe('请输入合同编号')
    expect(validateConbookForm({ contractName: 'A', contractNo: 'B' }).message).toBe(
      '请输入签约人及联系方式'
    )
    expect(
      validateConbookForm({ contractName: 'A', contractNo: 'B', contractor: 'C' }).message
    ).toBe('请输入结算方式')
    expect(
      validateConbookForm({ contractName: 'A', contractNo: 'B', contractor: 'C', payment: 'D' })
    ).toEqual({ valid: true, message: '' })
  })

  it('V2 合同台账：项目/合同名称/编号', () => {
    expect(validateContractForm({}).message).toBe('请选择项目')
    expect(validateContractForm({ projectName: '项目' }).message).toBe('请输入合同名称')
    expect(validateContractForm({ projectName: '项目', contractName: 'A' }).message).toBe(
      '请输入合同编号'
    )
    expect(
      validateContractForm({ projectName: '项目', contractName: 'A', contractNo: 'B' }).valid
    ).toBe(true)
  })

  it('付款信息：付款账号/转款人/收款单位/金额', () => {
    expect(validateTakeForm({}).message).toBe('请输入付款账号')
    expect(
      validateTakeForm({ payAccount: 'A', payPeople: 'B', payee: 'C', payAmount: 'x' }).message
    ).toBe('请输入付款金额')
    expect(
      validateTakeForm({ payAccount: 'A', payPeople: 'B', payee: 'C', payAmount: '1' }).valid
    ).toBe(true)
  })

  it('开票信息：货物/代码/种类/金额/单位', () => {
    expect(validateInvoiceForm({}).message).toBe('请输入货物名称')
    expect(
      validateInvoiceForm({
        goodsDesc: 'A',
        invoiceCode: 'B',
        invoiceCate: 'C',
        invoiceAmount: '1'
      }).message
    ).toBe('请输入开票单位')
    expect(
      validateInvoiceForm({
        goodsDesc: 'A',
        invoiceCode: 'B',
        invoiceCate: 'C',
        invoiceAmount: '1',
        invoiceUnit: 'D'
      }).valid
    ).toBe(true)
  })
})

describe('返回路径解析（LI-113 ②）', () => {
  it('优先使用合法 from', () => {
    expect(
      resolveBackToContractRoute('/project/contractTest', {
        conbookId: '5',
        projectId: '6',
        projectName: '项目'
      })
    ).toEqual({
      path: '/project/contractTest',
      query: { conbookId: '5', projectId: '6', projectName: '项目' }
    })
  })

  it('from 带查询串也可识别', () => {
    expect(resolveBackToContractRoute('/project/contract?projectId=9', {}).path).toBe(
      '/project/contract'
    )
  })

  it('无 from 时使用合法历史 back', () => {
    expect(resolveBackToContractRoute('', {}, '/project/contractTest?projectId=1').path).toBe(
      '/project/contractTest'
    )
  })

  it('非法 from 与非法历史兜底 /project/contract', () => {
    expect(resolveBackToContractRoute('/project/detail', {}, '/system/user').path).toBe(
      '/project/contract'
    )
    expect(resolveBackToContractRoute(undefined, {}).path).toBe('/project/contract')
  })
})
