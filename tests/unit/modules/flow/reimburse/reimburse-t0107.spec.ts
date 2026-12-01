import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('T-0107 报销表单右星号统一与中文眉标回归', () => {
  it('payment-info-section.scss 使用 &.required::after 统一右星号，严禁左星号 ::before', () => {
    const scssPath = resolve(
      process.cwd(),
      'src/modules/flow/reimburse/components/payment-info-section.scss'
    )
    const content = readFileSync(scssPath, 'utf-8')
    expect(content).toContain('&.required::after')
    expect(content).not.toContain('&.required::before')
  })

  it('ReimburseApplyView 使用中文眉标「财务报销 · 费用报销审批」', () => {
    const viewPath = resolve(
      process.cwd(),
      'src/modules/flow/reimburse/views/ReimburseApplyView.vue'
    )
    const content = readFileSync(viewPath, 'utf-8')
    expect(content).toContain('eyebrow="财务报销 · 费用报销审批"')
    expect(content).not.toContain('FINANCE & REIMBURSEMENT')
  })
})
