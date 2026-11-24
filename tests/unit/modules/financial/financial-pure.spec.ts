/**
 * 财务管理模块纯函数单元测试（任务卡 T-0024）
 * 覆盖：发票文件校验与日期/金额格式化（LI-091）、税号正则校验、
 * 费用类别树构建与新增子级/编辑校验（LI-092）、报销可付款行判定与 submitTime 排序（LI-092）、
 * 对公/对私银行账号校验（LI-092）等纯函数
 */

import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  buildBankAccountsQuery,
  buildEnterpriseTaxQuery,
  buildExpenseCategoryDeletePayload,
  buildExpenseCategoryTree,
  buildPaymentQuery,
  buildReimburseFlowUrl,
  canEditBankAccount,
  collectPayablePaymentRows,
  formatAccountType,
  formatInvoiceAmount,
  formatInvoiceDate,
  formatPaymentState,
  getParentCode,
  invoiceBuyerTaxIdText,
  isInvoiceVerified,
  isPayablePaymentRow,
  luhnCheck,
  paymentStateTagType,
  sanitizeFileName,
  sortPaymentRows,
  validateBankAccountNumber,
  validateExpenseCategoryCode,
  validateInvoiceFile,
  validateTaxNumber,
  validateTaxpayerForm,
  validateBankAccountForm,
  validateExpenseCategorySubmit
} from '@/modules/financial/composables/financialPure'
import type { ExpenseCategoryItem, ReimbursementPaymentItem } from '@/api/financial'
import { INVOICE_MAX_FILE_SIZE } from '@/modules/financial/types'

describe('发票文件净化与校验（LI-091：替代 dompurify 的纯函数）', () => {
  it('sanitizeFileName 剥离 HTML 标签与尖括号并 trim', () => {
    expect(sanitizeFileName('<script>alert(1)</script>发票.pdf')).toBe('alert(1)发票.pdf')
    expect(sanitizeFileName('a<b>c')).toBe('ac') // <b> 视为标签整体剥离（与 DOMPurify 语义一致）
    expect(sanitizeFileName('a<>b')).toBe('ab')
    expect(sanitizeFileName('  发票.pdf  ')).toBe('发票.pdf')
    expect(sanitizeFileName(null)).toBe('')
    expect(sanitizeFileName(undefined)).toBe('')
  })

  it('validateInvoiceFile 按 防重名 → 格式 → 大小 顺序判定', () => {
    // 防重名（大小写不敏感，对照旧 InvoiceVerification.vue:295-328）
    expect(validateInvoiceFile({ name: 'Invoice.PDF', size: 100 }, ['invoice.pdf'])).toEqual({
      valid: false,
      reason: 'duplicate'
    })
    // 格式不支持
    expect(validateInvoiceFile({ name: 'a.doc', size: 100 }, [])).toEqual({
      valid: false,
      reason: 'invalidType'
    })
    // 大小超限（4MB 边界：等于上限通过，超出 1 字节失败）
    expect(validateInvoiceFile({ name: 'a.pdf', size: INVOICE_MAX_FILE_SIZE + 1 }, [])).toEqual({
      valid: false,
      reason: 'sizeExceed'
    })
    expect(validateInvoiceFile({ name: 'a.pdf', size: INVOICE_MAX_FILE_SIZE }, [])).toEqual({
      valid: true
    })
    // 全部合法格式
    for (const ext of ['pdf', 'ofd', 'jpg', 'jpeg', 'png', 'bmp']) {
      expect(validateInvoiceFile({ name: `a.${ext}`, size: 10 }, [])).toEqual({ valid: true })
    }
  })
})

describe('发票日期与金额格式化（LI-091：修复旧过滤器多传参失灵）', () => {
  it('formatInvoiceDate 输出 yyyy年MM月dd日', () => {
    expect(formatInvoiceDate('2026-01-05 08:30:00')).toBe('2026年01月05日')
    expect(formatInvoiceDate('2026-01-05')).toBe('2026年01月05日')
    expect(formatInvoiceDate(1767561600000)).toMatch(/^\d{4}年\d{2}月\d{2}日$/)
  })

  it('formatInvoiceDate 空值返回空串、无效日期原样返回', () => {
    expect(formatInvoiceDate(null)).toBe('')
    expect(formatInvoiceDate(undefined)).toBe('')
    expect(formatInvoiceDate('')).toBe('')
    expect(formatInvoiceDate('非日期')).toBe('非日期')
  })

  it('formatInvoiceAmount 仅 number 格式化为 ¥xx.xx', () => {
    expect(formatInvoiceAmount(1234.5)).toBe('¥1234.50')
    expect(formatInvoiceAmount(1234.567)).toBe('¥1234.57')
    expect(formatInvoiceAmount(0)).toBe('¥0.00')
    expect(formatInvoiceAmount('1234.50')).toBe('1234.50')
    expect(formatInvoiceAmount(null)).toBe('')
    expect(formatInvoiceAmount(undefined)).toBe('')
  })

  it('isInvoiceVerified 与购方识别号三级回退', () => {
    expect(isInvoiceVerified({ verificationResult: '核验正确' })).toBe(true)
    expect(isInvoiceVerified({ verificationResult: '查无此票' })).toBe(false)
    expect(isInvoiceVerified(null)).toBe(false)
    // LI-091：buyerTaxId || buyerName || '-'
    expect(invoiceBuyerTaxIdText({ buyerTaxId: '91310000MA1K', buyerName: '甲公司' })).toBe(
      '91310000MA1K'
    )
    expect(invoiceBuyerTaxIdText({ buyerName: '甲公司' })).toBe('甲公司')
    expect(invoiceBuyerTaxIdText({})).toBe('-')
  })
})

describe('公司税号校验与查询构造', () => {
  it('validateTaxNumber 仅允许 15~18 位数字或字母', () => {
    expect(validateTaxNumber('91310000MA1K2ABCDE')).toBe(true) // 18 位
    expect(validateTaxNumber('123456789012345')).toBe(true) // 15 位
    expect(validateTaxNumber('12345678901234')).toBe(false) // 14 位
    expect(validateTaxNumber('1234567890123456789')).toBe(false) // 19 位
    expect(validateTaxNumber('123456789012345')).toBe(true)
    expect(validateTaxNumber('1234567890123-5')).toBe(false)
    expect(validateTaxNumber('')).toBe(false)
    expect(validateTaxNumber(null)).toBe(false)
  })

  it('buildEnterpriseTaxQuery 为 query 兜底空串', () => {
    expect(buildEnterpriseTaxQuery({ pageNo: 2, pageSize: 8 })).toEqual({
      pageNo: 2,
      pageSize: 8,
      query: ''
    })
    expect(buildEnterpriseTaxQuery({ query: '甲公司' }).query).toBe('甲公司')
  })

  it('validateTaxpayerForm 按旧 rules 顺序校验（公司名称 → 税号必填 → 税号格式）', () => {
    expect(validateTaxpayerForm({ companyName: '', taxNumber: '' })).toEqual({
      valid: false,
      message: '公司名称不能为空'
    })
    expect(validateTaxpayerForm({ companyName: '甲公司', taxNumber: '' })).toEqual({
      valid: false,
      message: '纳税人识别号不能为空'
    })
    expect(validateTaxpayerForm({ companyName: '甲公司', taxNumber: '123' })).toEqual({
      valid: false,
      message: '纳税人识别号格式不正确'
    })
    expect(
      validateTaxpayerForm({ companyName: '甲公司', taxNumber: '123456789012345' }).valid
    ).toBe(true)
  })
})

describe('费用类别树构建与编码校验（LI-092）', () => {
  const flatList: ExpenseCategoryItem[] = [
    { id: 1, code: '6602', parentCode: '', name: '办公费' },
    { id: 2, code: '6602.01', parentCode: '6602', name: '办公费-甲' },
    { id: 3, code: '6602.01.02', parentCode: '6602.01', name: '办公费-甲-子' },
    { id: 4, code: '6603', parentCode: '', name: '差旅费' }
  ]

  it('getParentCode 取点分前缀', () => {
    expect(getParentCode('6602.01')).toBe('6602')
    expect(getParentCode('6602.01.02')).toBe('6602.01')
    expect(getParentCode('6602')).toBe('')
    expect(getParentCode('')).toBe('')
    expect(getParentCode(null)).toBe('')
  })

  it('buildExpenseCategoryTree 按点分编码组装多级树', () => {
    const tree = buildExpenseCategoryTree(flatList)
    expect(tree).toHaveLength(2)
    expect(tree[0].code).toBe('6602')
    expect(tree[0].children).toHaveLength(1)
    expect(tree[0].children[0].code).toBe('6602.01')
    expect(tree[0].children[0].children[0].code).toBe('6602.01.02')
    expect(tree[1].code).toBe('6603')
    expect(tree[1].children).toHaveLength(0)
  })

  it('buildExpenseCategoryTree 孤儿节点按旧行为不入树', () => {
    const orphans: ExpenseCategoryItem[] = [
      { id: 9, code: '9999.01', parentCode: '9999', name: '孤儿' }
    ]
    expect(buildExpenseCategoryTree(orphans)).toEqual([])
    expect(buildExpenseCategoryTree(null)).toEqual([])
    expect(buildExpenseCategoryTree(undefined)).toEqual([])
  })

  it('validateExpenseCategoryCode 格式错误优先', () => {
    const result = validateExpenseCategoryCode({
      code: '66',
      id: null,
      parentCode: '',
      allCategories: flatList
    })
    expect(result).toEqual({
      valid: false,
      message: '编码格式不正确。4位/以及每层两位数字，用点分隔'
    })
    expect(
      validateExpenseCategoryCode({
        code: '6602.1',
        id: null,
        parentCode: '',
        allCategories: flatList
      }).valid
    ).toBe(false)
  })

  it('LI-092 核心回归：新增子级（无 id）重码必须报“编码已存在”', () => {
    // 旧代码新增子级时预设 code=parentCode+'.，凭 Boolean(code) 误判编辑态并跳过唯一性校验
    const result = validateExpenseCategoryCode({
      code: '6602.01',
      id: null,
      parentCode: '6602',
      allCategories: flatList
    })
    expect(result).toEqual({ valid: false, message: '编码已存在' })
  })

  it('编辑自身编码不报重码，编辑为他人编码报重码', () => {
    expect(
      validateExpenseCategoryCode({
        code: '6602.01',
        id: 2,
        parentCode: '',
        allCategories: flatList
      }).valid
    ).toBe(true)
    expect(
      validateExpenseCategoryCode({
        code: '6602.01',
        id: 3,
        parentCode: '',
        allCategories: flatList
      })
    ).toEqual({ valid: false, message: '编码已存在' })
  })

  it('子级编码必须匹配父级前缀', () => {
    expect(
      validateExpenseCategoryCode({
        code: '6603.01',
        id: null,
        parentCode: '6602',
        allCategories: flatList
      })
    ).toEqual({ valid: false, message: '子编码必须以前缀“6602.xx”填写xx为两位' })
    expect(
      validateExpenseCategoryCode({
        code: '6602.99',
        id: null,
        parentCode: '6602',
        allCategories: flatList
      }).valid
    ).toBe(true)
  })

  it('buildExpenseCategoryDeletePayload 仅携带 id/code/parentCode', () => {
    expect(
      buildExpenseCategoryDeletePayload({ id: 2, code: '6602.01', parentCode: '6602', name: 'x' })
    ).toEqual({ id: 2, code: '6602.01', parentCode: '6602' })
  })

  it('validateExpenseCategorySubmit 按旧 rules 顺序校验（编码必填 → 名称必填 → 编码规则）', () => {
    const allCategories: ExpenseCategoryItem[] = [
      { id: 1, code: '6602', parentCode: '', name: '办公费' },
      { id: 2, code: '6602.01', parentCode: '6602', name: '办公费-甲' }
    ]
    expect(validateExpenseCategorySubmit({ code: '', name: '', allCategories }).message).toBe(
      '科目编码不能为空'
    )
    expect(
      validateExpenseCategorySubmit({ code: '6602.99', name: '', allCategories }).message
    ).toBe('科目名称不能为空')
    // LI-092：新增子级（无 id）重码被拦截
    expect(
      validateExpenseCategorySubmit({
        code: '6602.01',
        name: 'x',
        parentCode: '6602',
        allCategories
      })
    ).toEqual({ valid: false, message: '编码已存在' })
    expect(
      validateExpenseCategorySubmit({
        code: '6602.99',
        name: 'x',
        parentCode: '6602',
        allCategories
      }).valid
    ).toBe(true)
  })
})

describe('报销付款可付款行判定与批量收集（LI-092）', () => {
  const payableRow: ReimbursementPaymentItem = {
    wfInstId: 100,
    taskId: 'T100',
    finishState: 0,
    invalid: 0,
    cashier: 42
  }

  it('isPayablePaymentRow 三条件同时满足', () => {
    expect(isPayablePaymentRow(payableRow, 42)).toBe(true)
    expect(isPayablePaymentRow(payableRow, '42')).toBe(true) // 字符串数字宽松比较
    expect(isPayablePaymentRow(payableRow, 43)).toBe(false) // 非当前出纳
    expect(isPayablePaymentRow({ ...payableRow, finishState: 1 }, 42)).toBe(false) // 已付款
    expect(isPayablePaymentRow({ ...payableRow, finishState: '1' }, 42)).toBe(false)
    expect(isPayablePaymentRow({ ...payableRow, invalid: 1 }, 42)).toBe(false) // 收款信息有误
    expect(isPayablePaymentRow(null, 42)).toBe(false)
  })

  it('collectPayablePaymentRows 过滤不可付款行并按 wfInstId 去重', () => {
    const rows: ReimbursementPaymentItem[] = [
      { wfInstId: 100, taskId: 'T100', finishState: 0, invalid: 0, cashier: 42 },
      { wfInstId: 101, taskId: 'T101', finishState: 1, invalid: 0, cashier: 42 }, // 已付款
      { wfInstId: 102, taskId: 'T102', finishState: 0, invalid: 0, cashier: 43 }, // 非本人
      { wfInstId: 103, taskId: 'T103', finishState: 0, invalid: 1, cashier: 42 }, // 收款信息有误
      { wfInstId: 100, taskId: 'T100', finishState: 0, invalid: 0, cashier: 42 } // 重复入队
    ]
    expect(collectPayablePaymentRows(rows, 42)).toEqual([
      { note: '已完成付款', taskId: 'T100', wfInstId: 100 }
    ])
    // 表头全选场景：整页行（含不可付款行）只产出可付款行载荷
    expect(collectPayablePaymentRows(rows, 999)).toEqual([])
  })
})

describe('报销付款排序（LI-092：补齐 submitTime 分支）', () => {
  const rows: ReimbursementPaymentItem[] = [
    {
      wfInstId: 1,
      applyManName: '张三',
      submitTime: '2026-01-02 10:00:00',
      totalAmount: 200,
      finishState: 1
    },
    {
      wfInstId: 2,
      applyManName: '李四',
      submitTime: '2026-01-01 09:00:00',
      totalAmount: 100,
      finishState: 0
    },
    {
      wfInstId: 3,
      applyManName: '王五',
      submitTime: '2026-01-03 08:00:00',
      totalAmount: 300,
      finishState: 0
    }
  ]

  it('submitTime 升序/降序（旧代码漏该列，点击无效果）', () => {
    const asc = sortPaymentRows(rows, { prop: 'submitTime', order: 'ascending' })
    expect(asc.map((item) => item.wfInstId)).toEqual([2, 1, 3])
    const desc = sortPaymentRows(rows, { prop: 'submitTime', order: 'descending' })
    expect(desc.map((item) => item.wfInstId)).toEqual([3, 1, 2])
  })

  it('文本列 localeCompare、数值列减法、状态列 Number 转换', () => {
    // localeCompare 按中文拼音排序：李(li) < 王(wang) < 张(zhang)
    expect(
      sortPaymentRows(rows, { prop: 'applyManName', order: 'ascending' }).map(
        (item) => item.applyManName
      )
    ).toEqual(['李四', '王五', '张三'])
    expect(
      sortPaymentRows(rows, { prop: 'totalAmount', order: 'ascending' }).map(
        (item) => item.totalAmount
      )
    ).toEqual([100, 200, 300])
    expect(
      sortPaymentRows(rows, { prop: 'finishState', order: 'ascending' }).map(
        (item) => item.finishState
      )
    ).toEqual([0, 0, 1])
  })

  it('空 prop/order 原样返回且不修改入参', () => {
    const input = [...rows]
    const result = sortPaymentRows(input, { prop: '', order: '' })
    expect(result.map((item) => item.wfInstId)).toEqual([1, 2, 3])
    sortPaymentRows(input, { prop: 'submitTime', order: 'ascending' })
    expect(input.map((item) => item.wfInstId)).toEqual([1, 2, 3])
  })

  it('finishState 空串/ null / undefined 不参与数值比较（防 Number("")→0 误判）', () => {
    // 若裸 Number('') 会被当作 0，升序时 '空串行' 会排到 finishState=1 之前；
    // 正确实现下空串归一为 undefined，与数值比较返回 0（相等），保持原相对顺序。
    const withEmpty = [
      { wfInstId: 1, finishState: 1 },
      { wfInstId: 2, finishState: '' }
    ] as ReimbursementPaymentItem[]
    expect(
      sortPaymentRows(withEmpty, { prop: 'finishState', order: 'ascending' }).map((i) => i.wfInstId)
    ).toEqual([1, 2])
    expect(
      sortPaymentRows(withEmpty, { prop: 'finishState', order: 'descending' }).map(
        (i) => i.wfInstId
      )
    ).toEqual([1, 2])

    const withNull = asDirtyBackendPayload<ReimbursementPaymentItem[]>([
      { wfInstId: 1, finishState: 1 },
      { wfInstId: 2, finishState: null }
    ])
    expect(
      sortPaymentRows(withNull, { prop: 'finishState', order: 'ascending' }).map((i) => i.wfInstId)
    ).toEqual([1, 2])

    const withUndefined = [
      { wfInstId: 1, finishState: 1 },
      { wfInstId: 2 }
    ] as ReimbursementPaymentItem[]
    expect(
      sortPaymentRows(withUndefined, { prop: 'finishState', order: 'ascending' }).map(
        (i) => i.wfInstId
      )
    ).toEqual([1, 2])
  })

  it('finishState 合法 0 仍按数值参与排序（不被空串防御误伤）', () => {
    const list: ReimbursementPaymentItem[] = [
      { wfInstId: 1, finishState: 1 },
      { wfInstId: 2, finishState: 0 },
      { wfInstId: 3, finishState: 1 }
    ]
    expect(
      sortPaymentRows(list, { prop: 'finishState', order: 'ascending' }).map((i) => i.finishState)
    ).toEqual([0, 1, 1])
    expect(
      sortPaymentRows(list, { prop: 'finishState', order: 'ascending' }).map((i) => i.wfInstId)
    ).toEqual([2, 1, 3])
  })
})

describe('报销付款状态映射、查询构造与流程跳转', () => {
  it('formatPaymentState 与标签类型', () => {
    expect(formatPaymentState({ finishState: 0, invalid: 0 })).toBe('待付款')
    expect(formatPaymentState({ finishState: '0', invalid: '1' })).toBe('待更正收款信息')
    expect(formatPaymentState({ finishState: 1, invalid: 0 })).toBe('已付款')
    expect(paymentStateTagType({ finishState: 0 })).toBe('danger')
    expect(paymentStateTagType({ finishState: 1 })).toBe('success')
  })

  it('buildPaymentQuery 为 query 兜底空串', () => {
    expect(buildPaymentQuery({ pageNo: 1, pageSize: 10, finishState: '0' })).toEqual({
      pageNo: 1,
      pageSize: 10,
      finishState: '0',
      query: ''
    })
  })

  it('buildReimburseFlowUrl 与旧版拼接一致', () => {
    expect(buildReimburseFlowUrl({ wfInstId: 555, procInstId: 666, tacheCode: 'T01' })).toBe(
      '/flow/ReimburseApply?wfInstId=555&procInstId=666&tacheCode=T01&isH=1'
    )
  })
})

describe('银行账户校验（LI-092：对公/对私区分）', () => {
  it('luhnCheck 模 10 校验', () => {
    expect(luhnCheck('4111111111111111')).toBe(true)
    expect(luhnCheck('400000000002')).toBe(true) // 12 位合法
    expect(luhnCheck('4000000000000000006')).toBe(true) // 19 位合法
    expect(luhnCheck('4111111111111112')).toBe(false)
    expect(luhnCheck('')).toBe(false)
    expect(luhnCheck(null)).toBe(false)
  })

  it('对私账户：12~19 位数字 + Luhn', () => {
    expect(validateBankAccountNumber('4111111111111111', 0)).toEqual({ valid: true, message: '' })
    expect(validateBankAccountNumber('400000000002', 0)).toEqual({ valid: true, message: '' })
    expect(validateBankAccountNumber('4000000000000000006', 0)).toEqual({
      valid: true,
      message: ''
    })
    // 11 位：长度不足
    expect(validateBankAccountNumber('41111111111', 0).valid).toBe(false)
    expect(validateBankAccountNumber('41111111111', 0).message).toBe(
      '银行账号格式不正确（12-19位数字）'
    )
    // 20 位：长度超限
    expect(validateBankAccountNumber('41111111111111111111', 0).valid).toBe(false)
    // 16 位但 Luhn 不通过
    expect(validateBankAccountNumber('4111111111111112', 0)).toEqual({
      valid: false,
      message: '银行账号格式不正确'
    })
    // 含非数字
    expect(validateBankAccountNumber('41111111111111a1', 0).message).toBe(
      '银行账号格式不正确（仅支持数字）'
    )
  })

  it('对公账户：8~32 位数字、无 Luhn', () => {
    expect(validateBankAccountNumber('12345678', 1)).toEqual({ valid: true, message: '' })
    expect(validateBankAccountNumber('12345678901234567890123456789012', 1)).toEqual({
      valid: true,
      message: ''
    }) // 32 位
    expect(validateBankAccountNumber('123456789012345678901234567890123', 1).message).toBe(
      '银行账号格式不正确（对公账户8-32位数字）'
    ) // 33 位
    expect(validateBankAccountNumber('1234567', 1).valid).toBe(false) // 7 位
    expect(validateBankAccountNumber('1234567a', 1).message).toBe(
      '银行账号格式不正确（仅支持数字）'
    )
    // 旧冲突场景：16 位但 Luhn 不通过，对公放行（旧代码对公也强制 Luhn 导致无法保存）
    expect(validateBankAccountNumber('4111111111111112', 1).valid).toBe(true)
  })

  it('formatAccountType 与 canEditBankAccount', () => {
    expect(formatAccountType(1)).toBe('是')
    expect(formatAccountType('1')).toBe('是')
    expect(formatAccountType(0)).toBe('否')
    expect(canEditBankAccount({ isRecordManually: 1, valid: 0 })).toBe(true)
    expect(canEditBankAccount({ isRecordManually: 1, valid: 1 })).toBe(false)
    expect(canEditBankAccount({ isRecordManually: 0, valid: 0 })).toBe(false)
    expect(canEditBankAccount(null)).toBe(false)
  })

  it('validateBankAccountForm 按旧 rules 顺序校验（持有人 → 账号必填 → 开户行 → 账号规则）', () => {
    expect(
      validateBankAccountForm({ accountOwner: '', accountNumber: '', depositBank: '' })
    ).toEqual({
      valid: false,
      message: '账号持有人不能为空'
    })
    expect(
      validateBankAccountForm({ accountOwner: '张三', accountNumber: '', depositBank: '' }).message
    ).toBe('银行账号不能为空')
    expect(
      validateBankAccountForm({
        accountOwner: '张三',
        accountNumber: '4111111111111111',
        depositBank: ''
      }).message
    ).toBe('开户行不能为空')
    // 对私 Luhn 不通过
    expect(
      validateBankAccountForm({
        accountOwner: '张三',
        accountNumber: '4111111111111112',
        depositBank: '某银行',
        isCorporateAccount: 0
      })
    ).toEqual({ valid: false, message: '银行账号格式不正确' })
    // 对私合法
    expect(
      validateBankAccountForm({
        accountOwner: '张三',
        accountNumber: '4111111111111111',
        depositBank: '某银行',
        isCorporateAccount: 0
      }).valid
    ).toBe(true)
  })
})

describe('银行账户查询构造（pageNo 与 pageNum 双参）', () => {
  it('isCorporateAccount 三态映射与分页双参', () => {
    expect(
      buildBankAccountsQuery({ isCorporateAccount: null, accountOwner: '', accountNumber: '' }, {})
    ).toEqual({
      pageNo: 1,
      pageNum: 1,
      pageSize: 8,
      isCorporateAccount: null,
      accountOwner: '',
      accountNumber: ''
    })
    expect(
      buildBankAccountsQuery(
        { isCorporateAccount: true, accountOwner: '甲公司', accountNumber: '123' },
        { pageNo: 3, pageSize: 8 }
      )
    ).toEqual({
      pageNo: 3,
      pageNum: 3,
      pageSize: 8,
      isCorporateAccount: '1',
      accountOwner: '甲公司',
      accountNumber: '123'
    })
    expect(buildBankAccountsQuery({ isCorporateAccount: false }, {}).isCorporateAccount).toBe('0')
    expect(buildBankAccountsQuery({ isCorporateAccount: undefined }, {}).isCorporateAccount).toBe(
      null
    )
  })
})
