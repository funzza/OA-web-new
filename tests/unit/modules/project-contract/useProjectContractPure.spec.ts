/**
 * T-0034 项目合同台账 —— 纯函数单元测试
 * 覆盖 useProjectContractPure.ts / contractQueryPure.ts / contractPayloadPure.ts：
 * 合同分类树、结算比例/未开票/未收款计算、四套表单校验、大类汇总、返回路径解析、
 * 查询参数组装与清洗、行装饰、时间戳转换。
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
  cleanQueryParams,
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
  toTimestamp,
  validateConbookForm,
  validateContractForm,
  validateInvoiceForm,
  validateTakeForm
} from '@/modules/project-contract/composables/useProjectContractPure'
import {
  buildArchiveQueryParams,
  buildConbookQueryParams,
  buildContractExportParams,
  buildContractQueryParams,
  buildInvoiceQueryParams,
  buildProjectExportParams,
  buildProjectQueryParams,
  buildTakeQueryParams,
  createConbookEditForm,
  createContractEditForm,
  createInvoiceEditForm,
  createProjectIndexForm,
  createTakeEditForm
} from '@/modules/project-contract/composables/contractQueryPure'
import {
  buildConbookSavePayload,
  buildContractSavePayload,
  buildInvoiceSavePayload,
  buildRegisterAttachPayload,
  buildRegisterContractPayload,
  buildTakeSavePayload,
  decorateConbookRows,
  decorateContractRows,
  getFileIdsFromAttachs,
  resolveArchiveFlowPath
} from '@/modules/project-contract/composables/contractPayloadPure'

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

describe('查询参数组装与清洗', () => {
  it('项目查询：类别逗号拼接、去年字、日期格式化', () => {
    const form = {
      ...createProjectIndexForm(),
      projectCates: '1,2',
      bidDate: '2026年',
      startTime: '2026-01-01',
      endTime: '2026-02-01',
      projectState: '1'
    }
    const params = buildProjectQueryParams(form, 2, 20)
    expect(params).toMatchObject({
      projectCates: '1,2',
      bidDate: '2026',
      startTime: '2026-01-01',
      endTime: '2026-02-01',
      projectState: '1',
      pageNo: 2,
      pageSize: 20
    })
    const exportParams = buildProjectExportParams(form)
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams).not.toHaveProperty('pageSize')
  })

  it('V1 查询沿用路由 projectId/projectName', () => {
    const params = buildConbookQueryParams(
      { conbookId: '1', contractName: 'A', contractor: 'B' },
      1,
      10,
      { projectId: '9', projectName: '项目' }
    )
    expect(params).toMatchObject({ conbookId: '1', projectId: '9', projectName: '项目' })
  })

  it('V2 查询与导出参数', () => {
    const form = {
      projectName: '项目',
      contractNo: 'HT-1',
      contractName: '合同',
      signatory: '甲',
      contractState: '1',
      contractBigCategory: '2',
      contractCategory: '21'
    }
    expect(buildContractQueryParams(form, 1, 10)).toMatchObject({
      projectName: '项目',
      contractBigCategory: '2',
      contractCategory: '21'
    })
    const exportParams = buildContractExportParams(form)
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams.signatory).toBe('甲')
  })

  it('付款/开票查询日期转时间戳', () => {
    const take = buildTakeQueryParams(
      { payAccount: '', payPeople: '', payee: '', payDateFrom: '2026-01-01', payDateTo: '' },
      '5'
    )
    expect(take.conbookId).toBe('5')
    expect(take.payDateFrom).toBe(new Date('2026-01-01').getTime())
    expect(take.payDateTo).toBeUndefined()
    const invoice = buildInvoiceQueryParams(
      { goodsDesc: 'A', invoiceUnit: '', invoiceCate: '', invoiceDateFrom: '', invoiceDateTo: '' },
      '6'
    )
    expect(invoice.conbookId).toBe('6')
    expect(invoice.goodsDesc).toBe('A')
  })

  it('归档 state=0 必须保留', () => {
    expect(buildArchiveQueryParams(0, 1, 10)).toEqual({ state: 0, pageNo: 1, pageSize: 10 })
    expect(cleanQueryParams({ state: 0, pageNo: 1, empty: '' })).toEqual({
      state: 0,
      pageNo: 1
    })
  })
})

describe('保存载荷与行装饰', () => {
  it('V1 保存载荷组装 fileIds 与品种', () => {
    const form = { ...createConbookEditForm(), contractName: ' 合同A ', contractNo: ' HT-1 ' }
    const payload = buildConbookSavePayload(
      form,
      [{ fileId: 1, fileName: 'a.pdf' }],
      [{ species: '螺纹钢', unitPrice: '10', num: '2' }]
    )
    expect(payload.contractName).toBe('合同A')
    expect(payload.contractNo).toBe('HT-1')
    expect(payload.fileIds).toEqual([1])
    expect(payload.species).toHaveLength(1)
  })

  it('V2 保存载荷日期转时间戳', () => {
    const form = {
      ...createContractEditForm(),
      contractName: '合同',
      contractNo: 'HT',
      contractSingnDate: '2026-01-01',
      contractOperantDate: '2026-02-01'
    }
    const payload = buildContractSavePayload(form, [{ fileId: 2, fileName: 'b.pdf' }])
    expect(payload.contractSingnDate).toBe(new Date('2026-01-01').getTime())
    expect(payload.contractOperantDate).toBe(new Date('2026-02-01').getTime())
    expect(payload.fileIds).toEqual([2])
  })

  it('付款/开票保存载荷', () => {
    const take = buildTakeSavePayload(
      { ...createTakeEditForm(), payDate: '2026-01-01', payAccount: 'A' },
      [],
      '8'
    )
    expect(take.conbookId).toBe('8')
    expect(take.payDate).toBe(new Date('2026-01-01').getTime())
    const invoice = buildInvoiceSavePayload(
      { ...createInvoiceEditForm(), invoiceDate: '2026-01-02', goodsDesc: '货' },
      '9'
    )
    expect(invoice.conbookId).toBe('9')
    expect(invoice.invoiceDate).toBe(new Date('2026-01-02').getTime())
  })

  it('合同登记载荷与附件 ID 提取', () => {
    expect(buildRegisterContractPayload('1', '2', '合同', [])).toEqual({
      projectId: '1',
      type: '2',
      contractName: '合同',
      fileInfos: []
    })
    expect(buildRegisterAttachPayload('10', '20')).toEqual({ contractId: '10', attachId: '20' })
    expect(
      getFileIdsFromAttachs([
        { fileId: 3, fileName: 'x' },
        { fileId: '', fileName: 'y' }
      ])
    ).toEqual([3])
  })

  it('V2 行装饰生成名称/√/序号', () => {
    const [row] = decorateContractRows(
      [
        {
          contractId: 1,
          contractBigCategory: 1,
          contractEnd: 1,
          contractRelieve: 2,
          contractState: 3,
          numTentative: 1
        }
      ],
      2,
      10
    )
    expect(row).toMatchObject({
      orderNum: 11,
      contractBigCategoryName: '工费',
      contractEndName: '√',
      contractRelieveName: '',
      contractStateName: '已终止',
      numTentativeName: '是'
    })
  })

  it('V1 行装饰拼接品种并生成序号', () => {
    const [row] = decorateConbookRows(
      [{ conbookId: 1, species: [{ species: 'A', unitPrice: '1', num: '2' }] }],
      1,
      10
    )
    expect(row.orderNum).toBe(1)
    expect(row.speciesText).toBe('A')
    expect(row.unitPriceText).toBe('1')
    expect(row.numText).toBe('2')
  })

  it('归档流程路径', () => {
    expect(resolveArchiveFlowPath(123)).toBe('/flow/contractCachetApplyNew?wfInstId=123')
  })
})
