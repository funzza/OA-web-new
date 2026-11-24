import { describe, it, expect } from 'vitest'
import {
  addAmount,
  subtractAmount,
  isAmountNaN,
  isAmountNegative,
  validateAmountForSave,
  validateAmountForSubmit,
  formatExpenseDateForSubmission,
  formatItemsForSubmission,
  normalizeDateDisplay,
  mapInvoiceVerificationStatus,
  isInvoiceUsable,
  getInvoiceRemainingAmount,
  isInvoiceDisabledInSelection,
  aggregateManualVerification,
  computeInvoiceUploadStats,
  formatFileSize,
  buildReimburseWfTitle,
  validateReimburseForSave,
  validateReimburseForSubmit,
  validateAccountForUpdate,
  normalizeReimburseDetailItems,
  compressInvoiceImage
} from '@/modules/flow/reimburse/utils/reimbursePure'
import type { ReimbursementItemModel, ReimburseFormModel } from '@/modules/flow/reimburse/types'

function createTestItem(overrides?: Partial<ReimbursementItemModel>): ReimbursementItemModel {
  return {
    id: 'test-item-1',
    expenseType: null,
    haveInvoice: 0,
    amount: null,
    expenseDate: null,
    description: null,
    voucherFiles: [],
    allocatedAmount: 0,
    fullAllocated: false,
    invoiceBindings: [],
    ...overrides
  }
}

function createTestForm(overrides?: Partial<ReimburseFormModel>): ReimburseFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '',
    isHide: 0,
    nextStaffId: null,
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: '',
    taxpayer: '',
    isProject: '',
    isCorporateAccount: '',
    accountOwner: '',
    depositBank: '',
    accountNumber: '',
    invalid: 0,
    totalAmount: 0,
    remark: '',
    projectName: '',
    projectId: '',
    ...overrides
  }
}

describe('费用报销纯函数与计算逻辑 (reimbursePure)', () => {
  describe('两位小数精度加减法', () => {
    it('精确加减浮点数避免精度丢失', () => {
      expect(addAmount(0.1, 0.2)).toBe(0.3)
      expect(addAmount('10.55', '20.45')).toBe(31)
      expect(subtractAmount(0.3, 0.1)).toBe(0.2)
      expect(subtractAmount('100.5', '50.25')).toBe(50.25)
    })
  })

  describe('金额校验', () => {
    it('isAmountNaN 判定空与非数字', () => {
      expect(isAmountNaN(null)).toBe(true)
      expect(isAmountNaN('')).toBe(true)
      expect(isAmountNaN('abc')).toBe(true)
      expect(isAmountNaN(100)).toBe(false)
      expect(isAmountNaN('50.5')).toBe(false)
    })

    it('isAmountNegative 判定负数', () => {
      expect(isAmountNegative(-1)).toBe(true)
      expect(isAmountNegative(0)).toBe(false)
      expect(isAmountNegative(10)).toBe(false)
    })

    it('validateAmountForSave 与 validateAmountForSubmit', () => {
      expect(validateAmountForSave('abc').valid).toBe(false)
      expect(validateAmountForSave(-5).valid).toBe(false)
      expect(validateAmountForSave(100).valid).toBe(true)

      expect(validateAmountForSubmit('').valid).toBe(false)
      expect(validateAmountForSubmit('   ').valid).toBe(false)
      expect(validateAmountForSubmit(100).valid).toBe(true)
    })
  })

  describe('日期转换与显示', () => {
    it('formatExpenseDateForSubmission 转换有效日期为毫秒时间戳', () => {
      expect(formatExpenseDateForSubmission(null)).toBe(0)
      expect(formatExpenseDateForSubmission('')).toBe(0)
      const ts = 1680000000000
      expect(formatExpenseDateForSubmission(ts)).toBe(ts)
      expect(formatExpenseDateForSubmission('2026-05-12')).toBeGreaterThan(0)
    })

    it('formatItemsForSubmission 不原地修改数组', () => {
      const items: ReimbursementItemModel[] = [
        createTestItem({ expenseDate: '2026-05-12', amount: 100 })
      ]
      const formatted = formatItemsForSubmission(items)
      expect(typeof formatted[0].expenseDate).toBe('number')
      expect(typeof items[0].expenseDate).toBe('string')
    })

    it('normalizeDateDisplay 格式化并过滤 0 与 1970-01-01 纪元零值 (P1-3)', () => {
      expect(normalizeDateDisplay(null)).toBe('')
      expect(normalizeDateDisplay(0)).toBe('')
      expect(normalizeDateDisplay('1970-01-01')).toBe('')
      expect(normalizeDateDisplay('1970-01-01 08:00:00')).toBe('')
      expect(normalizeDateDisplay(1715472000000)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })

  describe('发票状态与额度计算', () => {
    it('mapInvoiceVerificationStatus 状态映射', () => {
      expect(mapInvoiceVerificationStatus({ manualVerificationRequired: true }).type).toBe(
        'warning'
      )
      expect(mapInvoiceVerificationStatus({ requiredVerification: false }).type).toBe('danger')
      expect(mapInvoiceVerificationStatus({ requiredVerification: true }).type).toBe('success')
      expect(mapInvoiceVerificationStatus({ verificationResult: '核验正确' }).type).toBe('success')
      expect(mapInvoiceVerificationStatus({ verificationResult: '未查到发票' }).type).toBe('danger')
    })

    it('isInvoiceUsable 可用性判定', () => {
      expect(isInvoiceUsable({ verificationStatus: true })).toBe(true)
      expect(isInvoiceUsable({ manualVerificationRequired: true })).toBe(true)
      expect(
        isInvoiceUsable({ verificationStatus: false, manualVerificationRequired: false })
      ).toBe(false)
    })

    it('getInvoiceRemainingAmount 已选与未选计算', () => {
      const inv = { amountTotal: 100, allocatedAmount: 60 }
      // 未选态：剩余 100 - 60 = 40
      expect(getInvoiceRemainingAmount(inv, 0, false)).toBe(40)
      // 已选态：当前行占用 30，其他行占用 60 - 30 = 30，本行可用 100 - 30 = 70
      expect(getInvoiceRemainingAmount(inv, 30, true)).toBe(70)
    })

    it('isInvoiceDisabledInSelection 禁用判定', () => {
      const inv = { fileId: 'f1', amountTotal: 100, allocatedAmount: 100, verificationStatus: true }
      // 已被全部占用且当前行未选，应 disabled
      expect(isInvoiceDisabledInSelection(inv, [], 0, 50)).toBe(true)
      // 若当前弹窗已勾选，不应 disabled（允许取消勾选）
      expect(isInvoiceDisabledInSelection(inv, ['f1'], 100, 0)).toBe(false)
      // 当前行额度已满 (rowResidue <= 0)，未选发票应 disabled
      const inv2 = { fileId: 'f2', amountTotal: 100, allocatedAmount: 0, verificationStatus: true }
      expect(isInvoiceDisabledInSelection(inv2, [], 0, 0)).toBe(true)
    })

    it('aggregateManualVerification 与 computeInvoiceUploadStats', () => {
      const invoices = [
        { amountTotal: 100, verificationStatus: true, manualVerificationRequired: false },
        { amountTotal: 200, verificationStatus: false, manualVerificationRequired: true },
        { amountTotal: 50, verificationStatus: false, manualVerificationRequired: false }
      ]
      const agg = aggregateManualVerification(invoices)
      expect(agg.manualVerificationRequired).toBe(true)
      expect(agg.manualVerificationInvoiceCount).toBe(1)

      const stats = computeInvoiceUploadStats(invoices)
      expect(stats.total).toBe(3)
      expect(stats.totalAmount).toBe(350)
      expect(stats.usableCount).toBe(2)
      expect(stats.usableAmount).toBe(300)
      expect(stats.manualCount).toBe(1)
      expect(stats.unusableCount).toBe(1)
      expect(stats.unusableAmount).toBe(50)
    })

    it('formatFileSize 格式化', () => {
      expect(formatFileSize(0)).toBe('0.0 B')
      expect(formatFileSize(1024)).toBe('1.0 KB')
      expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB')
    })
  })

  describe('流程标题与表单校验', () => {
    it('buildReimburseWfTitle 动态生成标题', () => {
      const items: ReimbursementItemModel[] = [createTestItem({ expenseType: '1', amount: 100 })]
      const cats = [{ id: '1', name: '办公费' }]
      expect(buildReimburseWfTitle('张三', items, cats, 100)).toBe(
        '张三_费用报销_(办公费￥100元)_总￥100元'
      )
      expect(buildReimburseWfTitle('李四', [], [], 0)).toBe('李四_费用报销流程')
      expect(buildReimburseWfTitle('', items, cats, 100)).toBe('')
    })

    it('validateReimburseForSave 保存校验', () => {
      const items: ReimbursementItemModel[] = [createTestItem({ amount: -10 })]
      expect(validateReimburseForSave(items).valid).toBe(false)
      items[0].amount = 100
      expect(validateReimburseForSave(items).valid).toBe(true)
    })

    it('validateReimburseForSubmit 8步严格校验', () => {
      const form: ReimburseFormModel = createTestForm()
      const items: ReimbursementItemModel[] = [
        createTestItem({
          expenseType: '1',
          amount: 100,
          description: '买文具',
          haveInvoice: 1,
          allocatedAmount: 50
        })
      ]

      expect(validateReimburseForSubmit(form, items).message).toBe('请选择费用归属单位')
      form.taxpayer = '91350000'
      expect(validateReimburseForSubmit(form, items).message).toBe('请选择是否为对公付款')
      form.isCorporateAccount = 1
      expect(validateReimburseForSubmit(form, items).message).toBe('请选择是否与项目相关')
      form.isProject = 0
      expect(validateReimburseForSubmit(form, items).message).toBe('请填写账号所有人')
      form.accountOwner = '宏发科技'
      expect(validateReimburseForSubmit(form, items).message).toBe('请填写收款账号')
      form.accountNumber = '62220000'
      expect(validateReimburseForSubmit(form, items).message).toBe('请填写开户行')
      form.depositBank = '招商银行'
      // 明细行发票金额未覆盖报销金额
      expect(validateReimburseForSubmit(form, items).message).toBe(
        '发票金额未覆盖报销金额，请补充关联发票或调整金额'
      )
      items[0].allocatedAmount = 100
      expect(validateReimburseForSubmit(form, items).valid).toBe(true)
    })

    it('validateAccountForUpdate 更正账户校验', () => {
      expect(validateAccountForUpdate({ isCorporateAccount: 1, accountOwner: '' }).message).toBe(
        '请填写账号所有人'
      )
      expect(validateAccountForUpdate({ isCorporateAccount: 0, accountNumber: '' }).message).toBe(
        '请填写收款账号'
      )
      expect(
        validateAccountForUpdate({ isCorporateAccount: 0, accountNumber: '123', depositBank: '' })
          .message
      ).toBe('请填写开户行')
      expect(
        validateAccountForUpdate({
          isCorporateAccount: 0,
          accountNumber: '123',
          depositBank: '工行'
        }).valid
      ).toBe(true)
    })
  })

  describe('详情回填转换 (LI-061) 与图片压缩', () => {
    it('normalizeReimburseDetailItems 精确累加与跨行发票去重合并', () => {
      const rawItems = [
        {
          id: '1',
          expenseType: 'cat1',
          expenseDate: 1700000000000,
          description: '测试1',
          amount: 200,
          haveInvoice: 1,
          relevanceTripDays: 3,
          reimbursementInvoices: [
            {
              fileId: 'f1',
              invoiceNumber: '001',
              amountTotal: 300,
              amountUsed: 150,
              verificationStatus: true
            },
            {
              fileId: 'f2',
              invoiceNumber: '002',
              amountTotal: 50,
              amountUsed: 50,
              verificationStatus: true
            }
          ]
        },
        {
          id: '2',
          expenseType: 'cat2',
          expenseDate: 1700000000000,
          description: '测试2',
          amount: 150,
          haveInvoice: 1,
          reimbursementInvoices: [
            // 同一张发票 f1 跨行绑定 150 元
            {
              fileId: 'f1',
              invoiceNumber: '001',
              amountTotal: 300,
              amountUsed: 150,
              verificationStatus: true
            }
          ]
        }
      ]

      const res = normalizeReimburseDetailItems(rawItems)
      expect(res.items.length).toBe(2)
      // 行 1 allocatedAmount = 150 + 50 = 200，刚好等于 amount
      expect(res.items[0].allocatedAmount).toBe(200)
      expect(res.items[0].fullAllocated).toBe(true)
      expect(res.items[0].relevanceTripDays).toBe(3)
      expect(res.items[0].expenseDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      // 行 2 allocatedAmount = 150
      expect(res.items[1].allocatedAmount).toBe(150)
      expect(res.items[1].fullAllocated).toBe(true)

      // 顶层 invoices 应去重合并为 2 张（f1 与 f2）
      expect(res.invoices.length).toBe(2)
      const invF1 = res.invoices.find((i) => i.fileId === 'f1')
      expect(invF1).toBeDefined()
      // 跨行累加 150 + 150 = 300，达到总金额 300
      expect(invF1?.allocatedAmount).toBe(300)
      expect(invF1?.fullAllocated).toBe(true)
    })

    it('normalizeReimburseDetailItems 将差旅空日期（0 / 1970-01-01）归一为 null，避免错显 1970-01-01 (P1-3)', () => {
      const res = normalizeReimburseDetailItems([
        {
          id: 'trip-1',
          itemId: 901,
          wfInstId: 888,
          expenseType: 2,
          expenseDate: 0,
          description: '差旅报销',
          amount: 500,
          haveInvoice: 1,
          relevanceTripFlow: 999,
          relevanceTripDays: 3,
          reimbursementInvoices: []
        },
        {
          id: 'trip-2',
          expenseType: 2,
          expenseDate: '1970-01-01 08:00:00',
          description: '差旅报销2',
          amount: 300,
          haveInvoice: 0,
          relevanceTripFlow: 998,
          relevanceTripDays: 2,
          reimbursementInvoices: []
        }
      ])
      expect(res.items[0].expenseDate).toBeNull()
      expect(res.items[0].itemId).toBe(901)
      expect(res.items[0].wfInstId).toBe(888)
      expect(res.items[1].expenseDate).toBeNull()
    })

    it('compressInvoiceImage 小于阈值文件直接返回', async () => {
      const file = new File(['test content'], 'invoice.jpg', { type: 'image/jpeg' })
      const res = await compressInvoiceImage(file, 1024 * 1024)
      expect(res).toBe(file)
    })
  })
})
