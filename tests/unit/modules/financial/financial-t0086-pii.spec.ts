/**
 * T-0086 Slice B 专项单测（financial · SEC-035）：
 * - BankAccountsView：列表银行账号默认脱敏，搜索栏 B 栏原值输入不受影响；
 * - ReimbursementPaymentView：待付款详情弹窗收款账户默认脱敏且可点击显隐。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import * as financialApi from '@/api/financial'
import BankAccountsView from '@/modules/financial/views/BankAccountsView.vue'
import ReimbursementPaymentView from '@/modules/financial/views/ReimbursementPaymentView.vue'

describe('T-0086 financial 只读银行账号脱敏与 B 栏隔离', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll('.el-overlay, .el-dialog').forEach((node) => node.remove())
  })

  it('BankAccountsView：列表银行账号脱敏，搜索栏输入框保持原值直绑', async () => {
    vi.spyOn(financialApi, 'pageBankAccountsApi').mockResolvedValue({
      list: [
        {
          accountId: 1,
          isCorporateAccount: 0,
          accountOwner: '张三',
          accountNumber: '6222021234567890',
          depositBank: '中国工商银行'
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 8,
      pages: 1
    })

    const wrapper = mount(BankAccountsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('6222********7890')
    expect(wrapper.text()).not.toContain('6222021234567890')

    const searchInput = wrapper.find('input[placeholder*="银行账号"]')
    await searchInput.setValue('6222021234567890')
    expect((searchInput.element as HTMLInputElement).value).toBe('6222021234567890')
    wrapper.unmount()
  })

  it('ReimbursementPaymentView：待付款信息弹窗账户字段默认脱敏并可切换显隐', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 7, staffId: 7, userName: '出纳', loginCode: 'cashier' }
    const router = createRouter({ history: createMemoryHistory(), routes: [] })

    vi.spyOn(financialApi, 'getReimbursementPaymentApi').mockResolvedValue({
      list: [
        {
          wfInstId: 100,
          taskId: 200,
          applyManName: '李四',
          wfTitle: '差旅费报销',
          totalAmount: 880,
          finishState: 0,
          invalid: 0,
          cashier: 7,
          accountOwner: '李四',
          accountNumber: '6222021234567890',
          depositBank: '建设银行'
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })

    const wrapper = mount(ReimbursementPaymentView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    const payBtn = wrapper
      .findAll('.el-table__row button')
      .find((btn) => btn.text().trim() === '付款')
    expect(payBtn).toBeTruthy()
    await payBtn?.trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('6222********7890')
    expect(document.body.textContent).not.toContain('6222021234567890')
    const toggle = document.body.querySelector<HTMLButtonElement>('.oa-sensitive-toggle')
    expect(toggle).toBeTruthy()
    toggle?.click()
    await flushPromises()
    expect(document.body.textContent).toContain('6222021234567890')
    wrapper.unmount()
  })
})
