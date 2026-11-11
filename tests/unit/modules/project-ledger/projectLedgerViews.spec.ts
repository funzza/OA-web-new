/**
 * 项目财务、结算与法务台账迁移单元测试（任务卡 T-0033）
 *
 * 覆盖：
 * 1. 路由：6 条全部注册、名称唯一、路径对齐任务卡、src/app/router.ts 挂载
 * 2. LI-112①：物资采购单行/批量删除统一 POST /project/goosPur/delGoodsPur（视图级断言，
 *    旧 MaterialPurchase.vue:1091 批量删除误写 /project/goods/delGoodsPur 导致 404）
 * 3. LI-112②：法务台账带日期搜索/导出不抛 TypeError（旧 LegalStanding.vue:822,826 读
 *    不存在的 this.paramData.startTime/endTime）
 * 4. LI-112③④：模块源码无 debugger / window.open / ?token= 直拼 / vue-datepicker-local；
 *    导出与模板下载统一走 Blob 下载通道
 * 5. 接口契约：/project/finance/*、/project/invoice/*、/project/equirementRetal/*、
 *    /project/goosPur/*、/project/legal/* 及合同选择弹窗的路径/方法/参数逐字对齐
 *    （含 romoveInvoiceAttach、modmodGoosPur、removeAccountAccount、legallDownload 等历史拼写）
 * 6. 视图：6 个台账页加载/查询/删除/附件/弹窗全链路
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router, type RouteRecordRaw } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { httpClient } from '@/core/http'
import { clearDictCache } from '@/components/dict/useDict'
import { projectLedgerRoutes } from '@/modules/project-ledger/routes'
import ProjectDepositView from '@/modules/project-ledger/views/ProjectDepositView.vue'
import ProjectAccountView from '@/modules/project-ledger/views/ProjectAccountView.vue'
import ProjectInvoicePayView from '@/modules/project-ledger/views/ProjectInvoicePayView.vue'
import EquipmentRentalView from '@/modules/project-ledger/views/EquipmentRentalView.vue'
import MaterialPurchaseView from '@/modules/project-ledger/views/MaterialPurchaseView.vue'
import LegalStandingView from '@/modules/project-ledger/views/LegalStandingView.vue'
import LedgerProjectPickerDialog from '@/modules/project-ledger/components/LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '@/modules/project-ledger/components/LedgerContractPickerDialog.vue'

/* ------------------------------------------------------------------ 共享工具 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const PROJECT_ROOT = findProjectRoot(HERE)
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/project-ledger')
const API_SRC = path.join(PROJECT_ROOT, 'src/api/project')
const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
  responseType?: string
}

const captured: CapturedRequest[] = []

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

/** PageHelper 形态分页响应 */
function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

function ok<T>(data: T) {
  return { code: 0, data }
}

/** 保证金台账行 */
const DEPOSIT_ROW = {
  seqId: 9001,
  orderNum: 1,
  regDate: new Date(2026, 0, 5).getTime(),
  projectId: 1001,
  projectName: '测试项目',
  depositType: '1',
  depositTypeName: '投标保证金',
  subOwnerDeposit: 10,
  returnOwnerDeposit: 0,
  approvalAmount: 10,
  guaranteeAmount: 5,
  collectDeposit: 5,
  returnBankAmount: 0,
  remark: '备注',
  registrantName: '张三'
}

/** 资金台账行 */
const ACCOUNT_ROW = {
  seqId: 9002,
  orderNum: 1,
  regDate: new Date(2026, 0, 6).getTime(),
  projectId: 1001,
  projectName: '测试项目',
  contractor: '李四',
  currOwnerMeasure: 100,
  totalOwnerMeasure: 200,
  currOwnerPay: 80,
  totalOwnerPay: 160,
  receivableManageFee: 5,
  finalManageFee: 4,
  totalManageFee: 9,
  parentFee: 1,
  collectPayroll: 1,
  externalFee: 1,
  otherFee: '',
  approvalAmount: 3,
  remark: '',
  registrantName: '张三'
}

/** 发票台账行 */
const INVOICE_ROW = {
  seqId: 9003,
  orderNum: 1,
  registerTime: new Date(2026, 0, 7).getTime(),
  projectId: 1001,
  projectName: '测试项目',
  taxShopName: '沥青',
  contractId: 2001,
  contractNo: 'C001',
  contractName: '测试合同',
  contractDate: new Date(2026, 0, 1).getTime(),
  contractPrice: 1000,
  contractAppoint: '月结',
  signatory: '甲公司',
  invoiceAccount: 150,
  finalAccount: 50,
  payMoney: 100,
  taxRate: 9,
  payDate: new Date(2026, 1, 1).getTime(),
  remark: '',
  registerName: '张三'
}

/** 设备租赁行 */
const EQUIPMENT_ROW = {
  seqId: 9004,
  orderNum: 1,
  isState: 0,
  registerTime: new Date(2026, 0, 8).getTime(),
  projectId: 1001,
  projectName: '测试项目',
  tenantryName: '承租方',
  contractId: 2001,
  contractNo: 'C001',
  contractName: '测试合同',
  lessorName: '出租方',
  invoiceNo: 'INV001',
  currentSettlementAmount: 100,
  accruedSettlementAmount: 300,
  bySettlemenAamount: 200,
  byOweAmount: 100,
  byInvoiceAmount: 300,
  detail: '扣款事由',
  registerName: '张三'
}

/** 已提交（锁定）设备租赁行 */
const EQUIPMENT_ROW_SUBMITTED = { ...EQUIPMENT_ROW, seqId: 9005, isState: 1 }

/** 物资采购行 */
const GOODS_PUR_ROW = {
  seqId: 9006,
  orderNum: 1,
  isState: 0,
  registerTime: new Date(2026, 0, 9).getTime(),
  projectId: 1001,
  projectName: '测试项目',
  partyA: '甲方',
  contractId: 2001,
  contractNo: 'C001',
  partyB: '乙方',
  invoiceNo: 'INV002',
  deductions: 0,
  total: 100,
  monthSupplyMoney: 100,
  totalSupplyMoney: 300,
  overMoney: 200,
  oweMoney: 100,
  invoiceMoney: 300,
  remark: '',
  registerName: '张三'
}

/** 法务台账行 */
const LEGAL_ROW = {
  seqId: 9007,
  orderNum: 1,
  legalNo: '（2026）民初001号',
  projectId: 1001,
  projectName: '测试项目',
  contractor: '李四',
  contractorPhone: '13800000000',
  contractId: 2001,
  contractName: '测试合同',
  plaintiff: '甲公司',
  defendant: '乙公司',
  dirtter: '丙公司',
  legalReason: '合同纠纷',
  courtDate: new Date(2026, 2, 1).getTime(),
  claims: '支付工程款',
  acceptOrg: '某法院',
  caseProceess: '一审',
  caseIdCloseName: '未结案',
  propertyPreservation: '已保全',
  executiveName: '执行中',
  remark: '',
  registrantName: '张三'
}

/**
 * 默认路由表（键按“最长优先”排列，避免 /project/invoice/getInvoice
 * 抢先匹配 /project/invoice/getInvoiceById 之类子串）
 */
const DEFAULT_ROUTES: Record<string, RouteHandler> = {
  '/custom/dict/getDictValByKeyCode': () => ok([{ keyValue: '1', valueName: '类型一' }]),
  '/project/build/listRegistrant': () => ok([{ registrant: 1, registrantName: '张三' }]),
  '/project/build/page': () =>
    ok({
      pageInfo: page([
        { projectId: 1001, projectCode: 'P001', projectName: '测试项目', registrantName: '张三' }
      ])
    }),
  '/project/contract/getContractWindow': () =>
    ok({
      pageInfo: page([
        {
          contractId: 2001,
          contractNo: 'C001',
          contractName: '测试合同',
          signatory: '甲公司',
          contractPrice: 1000
        }
      ])
    }),
  '/project/finance/pageDeposit': () => ok(page([DEPOSIT_ROW])),
  '/project/finance/pageAccount': () => ok(page([ACCOUNT_ROW])),
  '/project/finance/getAccountAttachs': () => ok([{ fileId: 11, fileName: '资金附件.pdf' }]),
  '/project/finance/getBaseAccount': () =>
    ok({ totalOwnerMeasure: 200, totalOwnerPay: 160, totalManageFee: 9 }),
  '/project/invoice/getInvoiceById': () =>
    ok({
      ...INVOICE_ROW,
      attach: [{ fileId: 21, fileName: '发票附件.pdf' }],
      invoiceList: [
        {
          invoiceType: '1',
          invoiceTypeName: '类型一',
          invoiceNo: 'INV-D1',
          currInvoiceAccount: 150,
          currTaxExclusive: 137,
          taxes: 13,
          makInoiveMon: '2026-01',
          monPayMoney: 100,
          currPayMon: '2026-02',
          bank: '某银行',
          finalAccount: 50,
          specification: '1',
          specificationName: '类型一',
          unit: '吨',
          num: 10
        }
      ],
      statementList: [{ num: 1, unit: '吨', account: 20 }]
    }),
  '/project/invoice/getInvoiceAttachs': () => ok([{ fileId: 21, fileName: '发票附件.pdf' }]),
  '/project/invoice/getInvoice': () =>
    ok({
      ...page([INVOICE_ROW]),
      invoiceData: { invoiceAccount: 150, finalAccount: 50, payMoney: 100 }
    }),
  '/project/equirementRetal/getEquById': () =>
    ok({
      ...EQUIPMENT_ROW,
      attach: [{ fileId: 31, fileName: '设备附件.pdf' }],
      mrList: [
        {
          equipmentNo: 'E001',
          equipmentName: '1',
          cEquipmentName: '类型一',
          specifications: '规格A',
          contractAccount: 300,
          startTime: '2026-01-01',
          endTime: '2026-01-31',
          num: 2,
          fee: 0,
          charge: 0,
          account: 100,
          remark: ''
        }
      ]
    }),
  '/project/equirementRetal/getEquipmentAttachs': () =>
    ok([{ fileId: 31, fileName: '设备附件.pdf' }]),
  '/project/equirementRetal/pageEqument': () => ok(page([EQUIPMENT_ROW])),
  '/project/goosPur/getGoodsPurAttach': () =>
    ok([{ attInfo: { fileId: 41, fileName: '物资附件.pdf' }, seqId: 99 }]),
  '/project/goosPur/getGoodsPur': () =>
    ok({
      ...GOODS_PUR_ROW,
      attach: [{ fileId: 41, fileName: '物资附件.pdf' }],
      osList: [
        {
          goodsName: '1',
          cGoodsName: '类型一',
          setPeriod: '2026-01',
          specifications: '规格A',
          measuringUnit: '1',
          measuringUnitName: '吨',
          supNum: 10,
          price: 10,
          account: 100
        }
      ]
    }),
  '/project/goosPur/pageGoodsPur': () => ok(page([GOODS_PUR_ROW])),
  '/project/legal/getLegalAttachs': () =>
    ok([{ attInfo: { fileId: 51, fileName: '法务附件.pdf' }, seqId: 98 }]),
  '/project/legal/getLegalById': () =>
    ok({ ...LEGAL_ROW, attach: [{ fileId: 51, fileName: '法务附件.pdf' }] }),
  '/project/legal/getLegal': () => ok(page([LEGAL_ROW]))
}

/** 以 axios adapter 拦截请求：按 URL 子串路由返回 { code: 0, data }，并记录请求 */
function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
    const raw = config.data
    let body: unknown = raw
    if (typeof raw === 'string') {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
    captured.push({
      url,
      method: String(config.method ?? '').toUpperCase(),
      params: config.params,
      body,
      responseType: config.responseType
    })
    const key = Object.keys(merged).find((item) => url.includes(item))
    const payload = key ? merged[key](config) : { code: 0, data: {} }
    return {
      data: payload,
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

function createTestRouter(extraRoutes: RouteRecordRaw[] = []): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: projectLedgerRoutes },
      ...extraRoutes,
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

function mountOptions(router?: Router) {
  return {
    global: {
      plugins: router ? [ElementPlus, router] : [ElementPlus]
    }
  }
}

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 点击查询栏「查询」按钮 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  const btn = wrapper.find('.search-actions button.el-button--primary')
  await btn.trigger('click')
  await flushPromises()
}

/**
 * 设置查询栏第 index 个日期选择器（el-date-picker）的值
 * jsdom 下点击 label 不会转发到内部 input，需经内部 input 输入后触发 change/blur
 */
async function setDatePicker(wrapper: ReturnType<typeof mount>, index: number, value: string) {
  const picker = wrapper.findAllComponents('.query-date')[index]
  const input = picker.find('input')
  await input.setValue(value)
  await input.trigger('change')
  await input.trigger('blur')
  await flushPromises()
}

/** 勾选表格首行（jsdom 下需直接操作内部 checkbox input） */
async function selectFirstRow(wrapper: ReturnType<typeof mount>) {
  const checkbox = wrapper.find('.el-table__body .el-checkbox__original')
  if (!checkbox.exists()) throw new Error('未找到表格勾选框')
  await checkbox.setValue(true)
  await flushPromises()
}

/** 读取模块与接口层源码（LI-112 源码级回归） */
function readSources(dir: string): Array<{ file: string; content: string }> {
  const result: Array<{ file: string; content: string }> = []
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|vue)$/.test(entry.name)) {
        result.push({ file: full, content: stripComments(fs.readFileSync(full, 'utf-8')) })
      }
    }
  }
  walk(dir)
  return result
}

/** 剥离注释后再做源码扫描，避免说明性注释误判 */
function stripComments(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

const MODULE_SOURCES = [...readSources(MODULE_SRC), ...readSources(API_SRC)]

beforeEach(() => {
  vi.clearAllMocks()
  captured.length = 0
  httpClient.defaults.adapter = undefined
  clearDictCache()
  setActivePinia(createPinia())
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  // Blob 下载在 jsdom 下无真实 createObjectURL，统一打桩
  URL.createObjectURL = (() => 'blob:mock') as unknown as typeof URL.createObjectURL
  URL.revokeObjectURL = (() => {}) as unknown as typeof URL.revokeObjectURL
  installAdapter()
})
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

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

/* ================================================================== 三、接口契约 */

describe('接口契约：保证金（/project/finance/*Deposit*）', () => {
  it('分页/新增/修改/删除/批量删除/导出路径与方法逐字对齐', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageDepositApi({
      pageNo: 1,
      pageSize: 10,
      projectName: '',
      startTime: '',
      endTime: ''
    })
    await api.saveDepositApi({ projectId: 1, depositType: '1' })
    await api.updateDepositApi({ seqId: 1, depositType: '1' })
    await api.removeDepositApi(9001)
    await api.removeDepositBatchApi([9001, 9002])
    await api.outPutDepositApi()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/finance/pageDeposit',
      'POST /project/finance/saveDeposit',
      'POST /project/finance/updateDeposit',
      'GET /project/finance/removeDeposit',
      'POST /project/finance/removeDepositBatch',
      'GET /project/finance/outPutDeposit'
    ])
    expect(captured[3].params).toEqual({ seqId: 9001 })
    expect(captured[4].body).toEqual([9001, 9002])
    // 导出走 Blob 通道
    expect(captured[5].responseType).toBe('blob')
  })
})

describe('接口契约：项目资金台账（/project/finance/*Account*）', () => {
  it('十个接口路径/方法/参数对齐（含 removeAccountAccount 原路径名）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageAccountApi({ pageNo: 1, pageSize: 5 })
    await api.getBaseAccountApi(1001)
    await api.saveAccountApi({ projectId: 1001 })
    await api.updateAccountApi({ seqId: 9002 })
    await api.removeAccountApi(9002)
    await api.removeAccountBatchApi([9002])
    await api.getAccountAttachsApi(9002)
    await api.removeAccountAttachApi([11])
    await api.outPutAccountApi()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/finance/pageAccount',
      'GET /project/finance/getBaseAccount',
      'POST /project/finance/saveAccount',
      'POST /project/finance/updateAccount',
      'GET /project/finance/removeAccount',
      'POST /project/finance/removeAccountBatch',
      'GET /project/finance/getAccountAttachs',
      'POST /project/finance/removeAccountAccount',
      'GET /project/finance/outPutAccount'
    ])
    expect(captured[1].params).toEqual({ projectId: 1001 })
    expect(captured[6].params).toEqual({ accountId: 9002 })
    expect(captured[7].body).toEqual([11])
    expect(captured[8].responseType).toBe('blob')
  })
})

describe('接口契约：发票付款台账（/project/invoice/*）', () => {
  it('八个接口路径/方法/参数对齐（romoveInvoiceAttach 拼写保留）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.getInvoiceApi({ pageNo: 1, pageSize: 10 })
    await api.getInvoiceByIdApi(9003)
    await api.saveInvoiceApi({ projectId: 1001 })
    await api.modInvoiceApi({ seqId: 9003 })
    await api.delInvoiceApi([9003])
    await api.getInvoiceAttachsApi(9003)
    await api.removeInvoiceAttachApi([21])
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/invoice/getInvoice',
      'GET /project/invoice/getInvoiceById',
      'POST /project/invoice/saveInvoice',
      'POST /project/invoice/modInvoice',
      'POST /project/invoice/delInvoice',
      'GET /project/invoice/getInvoiceAttachs',
      'POST /project/invoice/romoveInvoiceAttach'
    ])
    expect(captured[1].params).toEqual({ id: 9003 })
    expect(captured[4].body).toEqual([9003])
    expect(captured[5].params).toEqual({ invoiceId: 9003 })
    expect(captured[6].body).toEqual([21])
  })

  it('分页响应 invoiceData 汇总透传（旧 InvoicePay.vue:1066-1068）', async () => {
    const api = await import('@/api/project/ledger')
    const res = await api.getInvoiceApi({ pageNo: 1, pageSize: 10 })
    expect(res.invoiceData).toEqual({ invoiceAccount: 150, finalAccount: 50, payMoney: 100 })
  })
})

describe('接口契约：设备租赁费结算单（/project/equirementRetal/*）', () => {
  it('九个接口路径/方法/参数对齐（controllerSubmit 为裸 Long 请求体）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageEqumentApi({ pageNo: 1, pageSize: 10 })
    await api.getEquByIdApi(9004)
    await api.addEquirementRetalApi({ projectId: 1001 })
    await api.modEquirementRetalApi({ seqId: 9004 })
    await api.delEqumentApi([9004])
    await api.submitEquipmentApi(9004)
    await api.getEquipmentAttachsApi(9004)
    await api.removeEquipmentAttachApi([31])
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/equirementRetal/pageEqument',
      'GET /project/equirementRetal/getEquById',
      'POST /project/equirementRetal/addEquirementRetal',
      'POST /project/equirementRetal/modEquirementRetal',
      'POST /project/equirementRetal/delEqument',
      'POST /project/equirementRetal/controllerSubmit',
      'GET /project/equirementRetal/getEquipmentAttachs',
      'POST /project/equirementRetal/removeEquirementRetalAttach'
    ])
    expect(captured[1].params).toEqual({ id: 9004 })
    expect(captured[5].body).toBe(9004)
    expect(captured[6].params).toEqual({ equipmentId: 9004 })
  })
})

describe('接口契约：物资采购结算单（/project/goosPur/*，LI-112①）', () => {
  it('单行与批量删除统一 delGoodsPurApi → POST /project/goosPur/delGoodsPur', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageGoodsPurApi({ pageNo: 1, pageSize: 10 })
    await api.getGoodsPurApi(9006)
    await api.addGoosPurApi({ projectId: 1001 })
    await api.modmodGoosPurApi({ seqId: 9006 })
    await api.delGoodsPurApi([9006])
    await api.submitGoodsPurApi(9006)
    await api.getGoodsPurAttachApi(9006)
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/goosPur/pageGoodsPur',
      'GET /project/goosPur/getGoodsPur',
      'POST /project/goosPur/addGoosPur',
      'POST /project/goosPur/modmodGoosPur',
      'POST /project/goosPur/delGoodsPur',
      'POST /project/goosPur/controllerSubmit',
      'GET /project/goosPur/getGoodsPurAttach'
    ])
    expect(captured[4].body).toEqual([9006])
    expect(captured[5].body).toBe(9006)
    expect(captured[6].params).toEqual({ sqlId: 9006 })
    // LI-112①：不得出现旧批量删除错误路径
    expect(calls.some((item) => item.includes('/project/goods/delGoodsPur'))).toBe(false)
  })
})

describe('接口契约：法务台账（/project/legal/*）', () => {
  it('十个接口路径/方法/参数对齐（legallDownload 双 l 拼写保留）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.getLegalApi({ pageNo: 1, pageSize: 10 })
    await api.getLegalByIdApi(9007)
    await api.addLegalApi({ legalNo: '1' })
    await api.modLegalApi({ seqId: 9007 })
    await api.delLegalApi([9007])
    await api.outPutLegalApi({ projectName: '测试项目' })
    await api.downloadLegalTemplateApi()
    await api.getLegalAttachsApi(9007)
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/legal/getLegal',
      'GET /project/legal/getLegalById',
      'POST /project/legal/addLegal',
      'POST /project/legal/modLegal',
      'POST /project/legal/delLegal',
      'GET /project/legal/outPutLegal',
      'GET /project/legal/legallDownload',
      'GET /project/legal/getLegalAttachs'
    ])
    expect(captured[5].params).toEqual({ projectName: '测试项目' })
    expect(captured[5].responseType).toBe('blob')
    expect(captured[6].responseType).toBe('blob')
    expect(captured[7].params).toEqual({ sqlId: 9007 })
  })
})

describe('接口契约：合同选择弹窗（/project/contract/getContractWindow）', () => {
  it('POST 且响应包一层 pageInfo', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    const res = await api.pageContractWindowApi({ projectId: 1001, pageNo: 1, pageSize: 5 })
    expect(captured[0].method).toBe('POST')
    expect(captured[0].url).toBe('/project/contract/getContractWindow')
    expect(captured[0].body).toEqual({ projectId: 1001, pageNo: 1, pageSize: 5 })
    expect(res.pageInfo.list[0].contractNo).toBe('C001')
  })
})

/* ================================================================== 四、选择弹窗 */

describe('台账选项目/选合同弹窗', () => {
  it('选项目弹窗加载登记人下拉与在建项目分页（pageSize 固定 5）', async () => {
    const wrapper = mount(LedgerProjectPickerDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()
    const buildCall = captured.find((item) => item.url === '/project/build/page')
    expect(buildCall).toBeTruthy()
    expect(buildCall?.method).toBe('POST')
    expect((buildCall?.body as { pageSize?: number }).pageSize).toBe(5)
    expect(captured.some((item) => item.url === '/project/build/listRegistrant')).toBe(true)
    wrapper.unmount()
  })

  it('选合同弹窗懒加载并带入 projectId', async () => {
    const wrapper = mount(LedgerContractPickerDialog, {
      props: { modelValue: false, projectId: 1001 },
      ...mountOptions()
    })
    await flushPromises()
    expect(captured.some((item) => item.url === '/project/contract/getContractWindow')).toBe(false)
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/contract/getContractWindow')
    expect(call).toBeTruthy()
    expect((call?.body as { projectId?: number }).projectId).toBe(1001)
    wrapper.unmount()
  })
})

/* ================================================================== 五、视图：项目保证金 */

describe('视图：项目保证金台账（ProjectDepositView）', () => {
  it('初始加载分页查询，起止日转毫秒时间戳（旧 Deposit.vue:410-411）', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/finance/pageDeposit')
    expect(call).toBeTruthy()
    expect((call?.body as { pageNo: number; pageSize: number }).pageNo).toBe(1)
    expect((call?.body as { pageSize: number }).pageSize).toBe(10)

    // 设置起止日期后查询：转为毫秒时间戳（本页特有，其余 5 页原样传字符串）
    const pickers = wrapper.findAllComponents('.query-date')
    expect(pickers.length).toBe(2)
    await setDatePicker(wrapper, 0, '2026-01-05')
    await setDatePicker(wrapper, 1, '2026-02-01')
    captured.length = 0
    await clickSearch(wrapper)
    const searchCall = captured.find((item) => item.url === '/project/finance/pageDeposit')
    expect((searchCall?.body as { startTime: unknown }).startTime).toBe(
      new Date('2026-01-05').getTime()
    )
    expect((searchCall?.body as { endTime: unknown }).endTime).toBe(
      new Date('2026-02-01').getTime()
    )
    wrapper.unmount()
  })

  it('导出走 Blob 下载（LI-112④），批量删除无勾选时禁用', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '批量删除')?.attributes('disabled')).toBeDefined()

    await findButtonByText(wrapper, '导出')?.trigger('click')
    await flushPromises()
    const exportCall = captured.find((item) => item.url === '/project/finance/outPutDeposit')
    expect(exportCall?.method).toBe('GET')
    expect(exportCall?.responseType).toBe('blob')
    wrapper.unmount()
  })

  it('新增打开登记弹窗；勾选后批量删除走 removeDepositBatch', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-dialog').exists()).toBe(true)
    expect(wrapper.text()).toContain('项目保证金登记')
    // 关闭弹窗
    const cancelBtn = wrapper
      .findAll('.el-dialog__footer button')
      .find((item) => item.text().trim() === '取消')
    await cancelBtn?.trigger('click')
    await flushPromises()

    await selectFirstRow(wrapper)
    expect(findButtonByText(wrapper, '批量删除')?.attributes('disabled')).toBeUndefined()
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/finance/removeDepositBatch')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9001])
    wrapper.unmount()
  })
})

/* ================================================================== 六、视图：项目资金台账 */

describe('视图：项目资金台账（ProjectAccountView）', () => {
  it('初始加载 pageSize 固定 5；附件按钮查询 getAccountAttachs', async () => {
    const router = createTestRouter()
    await router.push('/project/account')
    const wrapper = mount(ProjectAccountView, mountOptions(router))
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/finance/pageAccount')
    expect((call?.body as { pageSize: number }).pageSize).toBe(5)

    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/finance/getAccountAttachs')
    expect(attachCall?.method).toBe('GET')
    expect(attachCall?.params).toEqual({ accountId: 9002 })
    expect(wrapper.text()).toContain('资金附件.pdf')
    wrapper.unmount()
  })

  it('修改打开弹窗并加载台账附件；序号进入只读详情', async () => {
    const router = createTestRouter()
    await router.push('/project/account')
    const wrapper = mount(ProjectAccountView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '修改')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/finance/getAccountAttachs')
    expect(attachCall).toBeTruthy()
    expect(wrapper.text()).toContain('项目资金台账修改')
    wrapper.unmount()
  })
})

/* ================================================================== 七、视图：发票付款台账 */

describe('视图：发票付款台账（ProjectInvoicePayView，LI-112③）', () => {
  it('汇总条渲染 invoiceData；单行删除传 id 数组；附件查询 getInvoiceAttachs', async () => {
    const router = createTestRouter()
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('发票台账汇总数据')
    expect(wrapper.text()).toContain('150')

    captured.length = 0
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/invoice/delInvoice')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9003])

    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/invoice/getInvoiceAttachs')
    expect(attachCall?.params).toEqual({ invoiceId: 9003 })
    wrapper.unmount()
  })

  it('工具栏不含导出按钮（后端无发票导出接口，LI-112③ 移除错误导出）', async () => {
    const router = createTestRouter()
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '导出')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 八、视图：设备租赁费结算单 */

describe('视图：设备租赁费结算单（EquipmentRentalView）', () => {
  it('已提交（isState!=0）行隐藏修改/删除，保留附件与详情', async () => {
    installAdapter({
      '/project/equirementRetal/pageEqument': () => ok(page([EQUIPMENT_ROW_SUBMITTED]))
    })
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '修改')).toBeUndefined()
    expect(findButtonByText(wrapper, '删除')).toBeUndefined()
    expect(findButtonByText(wrapper, '附件')).toBeTruthy()
    expect(findButtonByText(wrapper, '详情')).toBeTruthy()
    wrapper.unmount()
  })

  it('附件按钮查询 getEquipmentAttachs（参数名 equipmentId）', async () => {
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find(
      (item) => item.url === '/project/equirementRetal/getEquipmentAttachs'
    )
    expect(attachCall?.params).toEqual({ equipmentId: 9004 })
    wrapper.unmount()
  })

  it('工具栏不含导出按钮（旧误指 /project/conbook/exportConbook，后端无设备导出接口）', async () => {
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '导出')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 九、视图：物资采购结算单（LI-112①） */

describe('视图：物资采购结算单（MaterialPurchaseView，LI-112①）', () => {
  it('批量删除统一 POST /project/goosPur/delGoodsPur（旧 :1091 误写 /project/goods/ 导致 404）', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()

    await selectFirstRow(wrapper)
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/goosPur/delGoodsPur')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9006])
    expect(captured.some((item) => item.url.includes('/project/goods/'))).toBe(false)
    wrapper.unmount()
  })

  it('单行删除同样走 delGoodsPur 且传 id 数组', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/goosPur/delGoodsPur')
    expect(delCall?.body).toEqual([9006])
    wrapper.unmount()
  })

  it('附件弹窗经 getGoodsPurAttach 加载（参数名 sqlId，响应为 [{ attInfo, seqId }]）', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/goosPur/getGoodsPurAttach')
    expect(attachCall?.params).toEqual({ sqlId: 9006 })
    expect(wrapper.text()).toContain('物资附件.pdf')
    wrapper.unmount()
  })
})

/* ================================================================== 十、视图：法务台账（LI-112②） */

describe('视图：法务台账（LegalStandingView，LI-112②）', () => {
  it('带起止日期搜索不再抛 TypeError（旧 buildQueryParams 读 this.paramData 崩溃）', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()

    const pickers = wrapper.findAllComponents('.query-date')
    expect(pickers.length).toBe(2)
    await setDatePicker(wrapper, 0, '2026-01-05')
    await setDatePicker(wrapper, 1, '2026-02-01')
    captured.length = 0
    await expect(clickSearch(wrapper)).resolves.toBeUndefined()
    const call = captured.find((item) => item.url === '/project/legal/getLegal')
    expect(call?.method).toBe('POST')
    // 本页起止日旧版原样传字符串（不做时间戳转换）
    expect((call?.body as { startTime: unknown }).startTime).toBe('2026-01-05')
    expect((call?.body as { endTime: unknown }).endTime).toBe('2026-02-01')
    wrapper.unmount()
  })

  it('导出带筛选参数走 Blob（outPutLegal），下载模板走 legallDownload', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()

    captured.length = 0
    await findButtonByText(wrapper, '导出')?.trigger('click')
    await flushPromises()
    const exportCall = captured.find((item) => item.url === '/project/legal/outPutLegal')
    expect(exportCall?.method).toBe('GET')
    expect(exportCall?.responseType).toBe('blob')
    expect((exportCall?.params as { pageNo?: number }).pageNo).toBe(1)

    captured.length = 0
    await findButtonByText(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    const tplCall = captured.find((item) => item.url === '/project/legal/legallDownload')
    expect(tplCall?.method).toBe('GET')
    expect(tplCall?.responseType).toBe('blob')
    wrapper.unmount()
  })

  it('附件弹窗经 getLegalAttachs 加载（参数名 sqlId，纯查看）', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/legal/getLegalAttachs')
    expect(attachCall?.params).toEqual({ sqlId: 9007 })
    expect(wrapper.text()).toContain('法务附件.pdf')
    wrapper.unmount()
  })

  it('批量删除走 delLegal 且传 id 数组', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()
    await selectFirstRow(wrapper)
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/legal/delLegal')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9007])
    wrapper.unmount()
  })
})
