/**
 * T-0058 DEFECT-02 专项单测：财务管理 4 个台账视图 loadData 异常降级
 *
 * 背景（T-0056 真机验收报告 DEFECT-02）：`/financialManagement/BankAccounts` 的
 * loadData 仅有 try/finally 无 catch，隔离栈 AES 密钥长度配置异常（LI-171）致
 * `/bankAccount/pageAccounts` 返回业务错误、被 http 拦截器转成 BusinessError，
 * `void loadData()` 遂成为未捕获 Promise 拒绝（pageerror「未知错误」）。
 * 本卡按任务卡 §3.2.1 顺手排查 `src/modules/financial/views/` 下其余视图，
 * 4 个视图的 loadData 一并补齐 catch：数据接口业务错误时安全置空，
 * 错误提示仍由 http 统一拦截器弹出。
 *
 * 断言口径：接口 reject 后（1）列表/树与总数安全置空；（2）进程零 unhandledRejection
 * （修复前 `void loadData()` 必然触发）；（3）页面仍正常渲染。另补正常回填回归。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import ElementPlus from 'element-plus'
import * as financialApi from '@/api/financial'
import { useAuthStore } from '@/stores/auth'
import BankAccountsView from '@/modules/financial/views/BankAccountsView.vue'
import EnterpriseTaxNumberView from '@/modules/financial/views/EnterpriseTaxNumberView.vue'
import ExpenseCategoriesView from '@/modules/financial/views/ExpenseCategoriesView.vue'
import ReimbursementPaymentView from '@/modules/financial/views/ReimbursementPaymentView.vue'
import {
  createMockUserInfo,
  createOaEmptyResultMock,
  mockElMessage,
  mockElMessageBoxConfirm
} from '../../../helpers'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNo/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 业务异常（模拟 http 拦截器把非 0 code 转成的 BusinessError） */
function businessError(message: string): Error {
  return new Error(message)
}

/** 标准挂载插件（ElementPlus + 一个可用的 hash router，供 useRouter 的视图使用） */
function mountPlugins() {
  return [
    ElementPlus,
    createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/', name: 'Root', component: { template: '<div />' } }]
    })
  ]
}

/** 读取 <script setup> 暴露的状态（VTU vm 即 setup 作用域代理） */
function readState(wrapper: VueWrapper, key: string): unknown {
  return Reflect.get(wrapper.vm, key)
}

/**
 * 在监听 unhandledRejection 的前提下执行挂载与刷新。
 * 返回收集到的未捕获拒绝原因——修复前 `void loadData()` 会在此产生 1 条。
 */
async function mountWithRejectionWatch(
  component: Component
): Promise<{ wrapper: VueWrapper; rejections: unknown[] }> {
  const rejections: unknown[] = []
  const onUnhandled = (reason: unknown): void => {
    rejections.push(reason)
  }
  process.on('unhandledRejection', onUnhandled)
  try {
    const wrapper = mount(component, { global: { plugins: mountPlugins() } })
    await flushPromises()
    // unhandledRejection 在宏任务阶段派发，留出一个宏任务窗口
    await new Promise<void>((resolve) => setTimeout(resolve, 20))
    return { wrapper, rejections }
  } finally {
    process.off('unhandledRejection', onUnhandled)
  }
}

describe('T-0058 DEFECT-02：财务管理视图 loadData 异常降级（T-0056 真机消缺）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mockElMessage()
    mockElMessageBoxConfirm()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  /* ---------------- BankAccountsView：/financialManagement/BankAccounts ---------------- */

  describe('BankAccountsView（/financialManagement/BankAccounts，LI-171 触发点）', () => {
    const rows = [
      { accountId: 21, isCorporateAccount: 0, accountByUserId: 7, accountOwner: '张三' },
      { accountId: 22, isCorporateAccount: 1, accountByUserId: 8, accountOwner: '李四' }
    ]

    it('正常回填回归：列表与总数照旧渲染', async () => {
      vi.spyOn(financialApi, 'pageBankAccountsApi').mockResolvedValue(page(rows))
      vi.spyOn(financialApi, 'deleteBankAccountApi').mockResolvedValue(createOaEmptyResultMock())

      const { wrapper, rejections } = await mountWithRejectionWatch(BankAccountsView)
      expect(financialApi.pageBankAccountsApi).toHaveBeenCalled()
      expect(readState(wrapper, 'bankAccountList')).toEqual(rows)
      expect(readState(wrapper, 'total')).toBe(2)
      expect(wrapper.text()).toContain('张三')
      expect(rejections).toEqual([])
      wrapper.unmount()
    })

    it('数据接口业务异常：列表与总数安全置空且零未捕获拒绝', async () => {
      vi.spyOn(financialApi, 'pageBankAccountsApi').mockRejectedValue(
        businessError('未知错误（接口业务异常）')
      )
      vi.spyOn(financialApi, 'deleteBankAccountApi').mockResolvedValue(createOaEmptyResultMock())

      const { wrapper, rejections } = await mountWithRejectionWatch(BankAccountsView)
      expect(readState(wrapper, 'bankAccountList')).toEqual([])
      expect(readState(wrapper, 'total')).toBe(0)
      // 页面骨架照常渲染（查询栏 + 新增按钮），loading 已复位
      expect(wrapper.find('.bank-accounts-view').exists()).toBe(true)
      expect(wrapper.text()).toContain('新增')
      expect(readState(wrapper, 'loading')).toBe(false)
      // 关键：不得再产生未捕获 pageerror
      expect(rejections, 'loadData 不得留下未捕获的 Promise 拒绝').toEqual([])
      wrapper.unmount()
    })

    it('翻页再次触发异常同样降级：不产生新的未捕获拒绝', async () => {
      const spy = vi
        .spyOn(financialApi, 'pageBankAccountsApi')
        .mockRejectedValue(businessError('未知错误（接口业务异常）'))
      vi.spyOn(financialApi, 'deleteBankAccountApi').mockResolvedValue(createOaEmptyResultMock())

      const { wrapper, rejections } = await mountWithRejectionWatch(BankAccountsView)
      wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', {
        pageNo: 2,
        pageSize: 8
      })
      await flushPromises()
      await new Promise<void>((resolve) => setTimeout(resolve, 20))

      expect(spy).toHaveBeenCalledTimes(2)
      expect(readState(wrapper, 'bankAccountList')).toEqual([])
      expect(readState(wrapper, 'total')).toBe(0)
      expect(rejections).toEqual([])
      wrapper.unmount()
    })
  })

  /* ---------------- EnterpriseTaxNumberView：/financialManagement/EnterpriseTaxNumber ---------------- */

  describe('EnterpriseTaxNumberView（/financialManagement/EnterpriseTaxNumber）', () => {
    it('数据接口业务异常：列表与总数安全置空且零未捕获拒绝', async () => {
      vi.spyOn(financialApi, 'pageTaxpayerApi').mockRejectedValue(
        businessError('未知错误（接口业务异常）')
      )
      vi.spyOn(financialApi, 'addTaxpayerApi').mockResolvedValue(createOaEmptyResultMock())
      vi.spyOn(financialApi, 'updateTaxpayerApi').mockResolvedValue(createOaEmptyResultMock())
      vi.spyOn(financialApi, 'deleteTaxpayerApi').mockResolvedValue(createOaEmptyResultMock())

      const { wrapper, rejections } = await mountWithRejectionWatch(EnterpriseTaxNumberView)
      expect(readState(wrapper, 'taxpayerList')).toEqual([])
      expect(readState(wrapper, 'total')).toBe(0)
      expect(wrapper.find('.enterprise-tax-number-view').exists()).toBe(true)
      expect(readState(wrapper, 'loading')).toBe(false)
      expect(rejections, 'loadData 不得留下未捕获的 Promise 拒绝').toEqual([])
      wrapper.unmount()
    })
  })

  /* ---------------- ExpenseCategoriesView：/financialManagement/ExpenseCategories ---------------- */

  describe('ExpenseCategoriesView（/financialManagement/ExpenseCategories）', () => {
    it('数据接口业务异常：平铺数据与树同时置空且零未捕获拒绝', async () => {
      vi.spyOn(financialApi, 'fetchAllExpenseCategoriesApi').mockRejectedValue(
        businessError('未知错误（接口业务异常）')
      )
      vi.spyOn(financialApi, 'addExpenseCategoryApi').mockResolvedValue(createOaEmptyResultMock())
      vi.spyOn(financialApi, 'updateExpenseCategoryApi').mockResolvedValue(
        createOaEmptyResultMock()
      )
      vi.spyOn(financialApi, 'deleteExpenseCategoryApi').mockResolvedValue(
        createOaEmptyResultMock()
      )

      const { wrapper, rejections } = await mountWithRejectionWatch(ExpenseCategoriesView)
      expect(readState(wrapper, 'allCategories')).toEqual([])
      expect(readState(wrapper, 'categoryTree')).toEqual([])
      // 树表空态：el-table 渲染零数据行
      expect(wrapper.findAll('.el-table__row')).toHaveLength(0)
      expect(readState(wrapper, 'loading')).toBe(false)
      expect(rejections, 'loadData 不得留下未捕获的 Promise 拒绝').toEqual([])
      wrapper.unmount()
    })
  })

  /* ---------------- ReimbursementPaymentView：/financialManagement/ReimbursementPayment ---------------- */

  describe('ReimbursementPaymentView（/financialManagement/ReimbursementPayment）', () => {
    const payableRow = {
      wfInstId: 100,
      procInstId: 900,
      tacheCode: 'T01',
      wfTitle: '报销流程-张三',
      applyManName: '张三',
      applyTime: '2026-01-01 09:00:00',
      submitTime: '2026-01-02 10:00:00',
      finishTime: '',
      totalAmount: 230,
      accountOwner: '张三',
      accountNumber: '4111111111111111',
      depositBank: '某银行',
      taskId: 'T100',
      finishState: 0,
      invalid: 0,
      cashier: 42,
      accountId: 7
    }

    beforeEach(() => {
      const authStore = useAuthStore()
      authStore.userInfo = createMockUserInfo({
        userId: 42,
        userName: '出纳',
        loginCode: 'cashier'
      })
      vi.spyOn(financialApi, 'finishPaymentTaskApi').mockResolvedValue(createOaEmptyResultMock())
      vi.spyOn(financialApi, 'finishPaymentTaskBatchApi').mockResolvedValue(
        createOaEmptyResultMock()
      )
      vi.spyOn(financialApi, 'setBankAccountInvalidApi').mockResolvedValue(
        createOaEmptyResultMock()
      )
    })

    it('数据接口业务异常：列表与总数安全置空且零未捕获拒绝', async () => {
      vi.spyOn(financialApi, 'getReimbursementPaymentApi').mockRejectedValue(
        businessError('未知错误（接口业务异常）')
      )

      const { wrapper, rejections } = await mountWithRejectionWatch(ReimbursementPaymentView)
      expect(readState(wrapper, 'paymentList')).toEqual([])
      expect(readState(wrapper, 'total')).toBe(0)
      expect(wrapper.findAll('.el-table__row')).toHaveLength(0)
      expect(readState(wrapper, 'loading')).toBe(false)
      expect(rejections, 'loadData 不得留下未捕获的 Promise 拒绝').toEqual([])
      wrapper.unmount()
    })

    it('正常回填回归：可付款行照旧入列', async () => {
      vi.spyOn(financialApi, 'getReimbursementPaymentApi').mockResolvedValue(page([payableRow]))

      const { wrapper, rejections } = await mountWithRejectionWatch(ReimbursementPaymentView)
      expect(readState(wrapper, 'paymentList')).toEqual([payableRow])
      expect(readState(wrapper, 'total')).toBe(1)
      expect(rejections).toEqual([])
      wrapper.unmount()
    })
  })
})
