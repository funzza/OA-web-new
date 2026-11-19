/**
 * 工程六大台账单元测试 · 分片一：路由注册挂载与 LI-112 源码级回归
 * （任务卡 T-0033 迁移 / T-0068 返工由 projectLedgerViews.spec.ts 拆出）
 *
 * 覆盖：
 * 1. 路由：6 条全部注册、名称唯一、路径与标题逐条对齐任务卡 §1；
 * 2. src/app/router.ts 仅新增 import 与展开注册各一处（并行零冲突）；
 * 3. 内存路由解析 /project/deposit 落到 ProjectDeposit；
 * 4. LI-112 源码级回归（模块 + 接口层）：无残留 debugger、无 ?token= 明文拼接与
 *    apiBaseUrl 直拼、无 vue-datepicker-local、无 /project/goods/ 错误删除路径、
 *    发票台账页不含错误导出地址 outPutDepositApi。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { projectLedgerRoutes } from '@/modules/project-ledger/routes'
import {
  MODULE_SOURCES,
  ROUTER_FILE,
  createTestRouter,
  registerLedgerTestHooks
} from './ledgerTestSupport'

registerLedgerTestHooks()

/* ================================================================== 一、路由 */

describe('T-0033 路由注册与挂载', () => {
  it('6 条路由全部注册且名称唯一', () => {
    const names = projectLedgerRoutes.map((route) => route.name)
    expect(names).toEqual([
      'ProjectDeposit',
      'ProjectAccount',
      'ProjectInvoicePay',
      'ProjectEquipmentRental',
      'ProjectMaterialPurchase',
      'ProjectLegal'
    ])
    expect(new Set(names).size).toBe(6)
  })

  it('路由路径与标题逐条对齐任务卡 §1', () => {
    const paths = projectLedgerRoutes.map((route) => route.path)
    expect(paths).toEqual([
      'project/deposit',
      'project/account',
      'project/invoicepay',
      'project/equipmentRental',
      'project/materialPurchase',
      'project/legal'
    ])
    const titles = projectLedgerRoutes.map((route) => route.meta?.title)
    expect(titles).toEqual([
      '项目保证金',
      '项目资金台账',
      '发票付款台账',
      '设备租赁费结算单',
      '物资采购结算单',
      '法务台账'
    ])
  })

  it('src/app/router.ts 仅新增 import 与展开注册各一处（并行零冲突）', () => {
    const content = fs.readFileSync(ROUTER_FILE, 'utf-8')
    expect(content).toContain(
      "import { projectLedgerRoutes } from '@/modules/project-ledger/routes'"
    )
    expect(content).toContain('...projectLedgerRoutes')
    const spreadCount = (content.match(/\.\.\.projectLedgerRoutes/g) ?? []).length
    expect(spreadCount).toBe(1)
  })

  it('内存路由解析 /project/deposit 落到 ProjectDeposit', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/project/deposit')
    expect(router.currentRoute.value.name).toBe('ProjectDeposit')
  })
})

/* ================================================================== 二、LI-112 源码级回归 */

describe('LI-112 源码级回归（模块 + 接口层）', () => {
  it('源码不含残留 debugger（旧 InvoicePay:1062 / LegalStanding:802,820 / MaterialPurchase:761,1012）', () => {
    const offenders = MODULE_SOURCES.filter((item) => /(^|[^.\w])debugger\s*;?/.test(item.content))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('源码不含 ?token= 明文拼接与 apiBaseUrl 直拼（LI-112④：导出/模板下载统一 Blob 鉴权下载）', () => {
    // 说明：附件预览/下载的 window.open 复刻 licence/useLicenceFileActions.ts（T-0028）先例，
    // URL 由 @/api/file 的 buildOnlinePreviewUrl/buildNotLoginFilePreviewHashUrl 构造，
    // 与 LI-112④ 禁止的「window.open(apiBaseUrl + 导出路径 + ?token=)」模式不同
    const offenders = MODULE_SOURCES.filter(
      (item) => item.content.includes('?token=') || item.content.includes('apiBaseUrl')
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('源码不含 vue-datepicker-local（日期控件统一 el-date-picker）', () => {
    const offenders = MODULE_SOURCES.filter((item) => item.content.includes('vue-datepicker-local'))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('物资采购批量删除不存在 /project/goods/ 错误路径（LI-112①）', () => {
    const offenders = MODULE_SOURCES.filter((item) => item.content.includes('/project/goods/'))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('发票台账页不包含错误导出地址 /project/finance/outPutDeposit 调用（LI-112③）', () => {
    const invoiceView = MODULE_SOURCES.find((item) =>
      item.file.endsWith(path.join('views', 'ProjectInvoicePayView.vue'))
    )
    expect(invoiceView).toBeTruthy()
    expect(invoiceView?.content).not.toContain('outPutDepositApi')
  })
})
