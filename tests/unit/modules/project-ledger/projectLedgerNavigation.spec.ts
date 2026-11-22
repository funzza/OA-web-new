/**
 * 工程六大台账单元测试 · 分片五：P0 路由跳转传参、发票汇总条空态降级与按钮澄空统一
 * （Wave 3 W3-06 分片 B）
 *
 * 覆盖：
 * 1. P0-1：6 张台账视图点击项目名称经真实 Vue Router 4 跳转 `/project/detail`，
 *    锁定 `query.projectId`（物资采购与法务台账同步携带 `query.isScan === '1'`）不丢失；
 * 2. P1-3：`ProjectInvoicePayView` 汇总条防御后端缺失 `invoiceData` 与 Jackson `null -> ""`：
 *    全空时隐藏整条汇总栏，存在有效值（含 0）时正常渲染且空字段兜底 `'—'` 不拼孤立「元」；
 * 3. P1-4：`src/modules/project-ledger/**` 源码级回归，清零 `<el-button>` 上的
 *    `type="success"` / `type="warning"`。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ProjectDepositView from '@/modules/project-ledger/views/ProjectDepositView.vue'
import ProjectAccountView from '@/modules/project-ledger/views/ProjectAccountView.vue'
import ProjectInvoicePayView from '@/modules/project-ledger/views/ProjectInvoicePayView.vue'
import EquipmentRentalView from '@/modules/project-ledger/views/EquipmentRentalView.vue'
import MaterialPurchaseView from '@/modules/project-ledger/views/MaterialPurchaseView.vue'
import LegalStandingView from '@/modules/project-ledger/views/LegalStandingView.vue'
import {
  INVOICE_ROW,
  MODULE_SOURCES,
  createTestRouter,
  findButtonByText,
  installAdapter,
  mountOptions,
  ok,
  page,
  registerLedgerTestHooks
} from './ledgerTestSupport'

registerLedgerTestHooks()

const DETAIL_ROUTE = [
  { path: '/project/detail', name: 'ProjectDetail', component: { render: () => null } }
]

/* ================================================================== P0-1：六视图真实路由跳转 */

describe('P0-1：六大台账视图点击项目名称跳 /project/detail 不丢 query', () => {
  const cases = [
    {
      label: '项目保证金台账（ProjectDepositView）',
      route: '/project/deposit',
      component: ProjectDepositView,
      expectedQuery: { projectId: '1001' }
    },
    {
      label: '项目资金台账（ProjectAccountView）',
      route: '/project/account',
      component: ProjectAccountView,
      expectedQuery: { projectId: '1001' }
    },
    {
      label: '发票付款台账（ProjectInvoicePayView）',
      route: '/project/invoicepay',
      component: ProjectInvoicePayView,
      expectedQuery: { projectId: '1001' }
    },
    {
      label: '设备租赁费结算单（EquipmentRentalView）',
      route: '/project/equipmentRental',
      component: EquipmentRentalView,
      expectedQuery: { projectId: '1001' }
    },
    {
      label: '物资采购结算单（MaterialPurchaseView，带 isScan=1）',
      route: '/project/materialPurchase',
      component: MaterialPurchaseView,
      expectedQuery: { projectId: '1001', isScan: '1' }
    },
    {
      label: '法务台账（LegalStandingView，带 isScan=1）',
      route: '/project/legal',
      component: LegalStandingView,
      expectedQuery: { projectId: '1001', isScan: '1' }
    }
  ]

  for (const item of cases) {
    it(`${item.label} 点击项目名携带完整 query 跳转`, async () => {
      const router = createTestRouter(DETAIL_ROUTE)
      await router.push(item.route)
      await router.isReady()

      const wrapper = mount(item.component, mountOptions(router))
      await flushPromises()

      const projectBtn = findButtonByText(wrapper, '测试项目')
      expect(projectBtn).toBeTruthy()
      await projectBtn?.trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/project/detail')
      expect(router.currentRoute.value.query).toEqual(item.expectedQuery)
      wrapper.unmount()
    })
  }

  it('源码级防回归：禁止 router.push({ path: "...?..." }) 拼接 query 写法', () => {
    const offenders = MODULE_SOURCES.filter((item) =>
      /router\.push\(\s*\{\s*path:\s*['"`][^'"`]*\?/.test(item.content)
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })
})

/* ================================================================== P1-3：发票汇总条降级 */

describe('P1-3：ProjectInvoicePayView 汇总条空态隐藏与单字段兜底', () => {
  it('后端仅返回 PageInfo（缺失 invoiceData）时隐藏整条汇总栏', async () => {
    installAdapter({
      '/project/invoice/getInvoice': () => ok(page([INVOICE_ROW]))
    })
    const router = createTestRouter(DETAIL_ROUTE)
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()

    expect(wrapper.find('.summary-bar').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('发票台账汇总数据')
    wrapper.unmount()
  })

  it('后端 invoiceData 三项全为空串（Jackson null -> ""）时隐藏整条汇总栏', async () => {
    installAdapter({
      '/project/invoice/getInvoice': () =>
        ok({
          ...page([INVOICE_ROW]),
          invoiceData: { invoiceAccount: '', finalAccount: '', payMoney: '' }
        })
    })
    const router = createTestRouter(DETAIL_ROUTE)
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()

    expect(wrapper.find('.summary-bar').exists()).toBe(false)
    wrapper.unmount()
  })

  it('部分字段有值（含 0）时展示汇总栏，空字段兜底 "—" 且不拼孤立「元」', async () => {
    installAdapter({
      '/project/invoice/getInvoice': () =>
        ok({
          ...page([INVOICE_ROW]),
          invoiceData: { invoiceAccount: 0, finalAccount: '', payMoney: '' }
        })
    })
    const router = createTestRouter(DETAIL_ROUTE)
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()

    const bar = wrapper.find('.summary-bar')
    expect(bar.exists()).toBe(true)
    const normalized = bar.text().replace(/\s+/g, ' ')
    expect(normalized).toContain('发票总额：0 元；')
    expect(normalized).toContain('结算总额：—；')
    expect(normalized).toContain('付款总额：—；')
    expect(normalized).not.toContain('— 元')
    wrapper.unmount()
  })
})

/* ================================================================== P1-4：澄空按钮统一 */

describe('P1-4：project-ledger 模块清零实心绿/橙按钮', () => {
  it('模块源码中所有 el-button 不含 type="success" 或 type="warning"', () => {
    const offenders = MODULE_SOURCES.filter((item) =>
      /<el-button\b[^>]*\btype="(success|warning)"/.test(item.content)
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })
})
