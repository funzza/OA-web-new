/**
 * 工程六大台账单元测试共享辅助（任务卡 T-0068 返工 · Slice C 拆分产物）
 *
 * 由 projectLedgerViews.spec.ts 整体拆出（原共享层 + 弹窗断言助手），供
 * projectLedgerRoutes / projectLedgerContracts / projectLedgerViews /
 * projectLedgerDialogs 四个分片单测共同引用，语义与拆分前逐字一致：
 * - installAdapter 合并语义零丢失（{ ...DEFAULT_ROUTES, ...routes } 展开顺序不变，
 *   严禁 Object.assign(DEFAULT_ROUTES, routes) 或颠倒展开顺序）；
 * - 6 个行 fixture / 默认路由表原样保留；源码扫描工具与 MODULE_SOURCES 拆至
 *   ledgerSourceScan.ts 并由本文件重导出，既有 import 路径不变；
 * - 全局钩子收敛至 registerLedgerTestHooks()，各 spec 文件顶层调用一次即可。
 *
 * T-0068 返工 C4：移除 page() 死参数 overrides；伪类型清零——Blob 打桩改
 * vi.fn() 干净写法（先例 tests/unit/core/transfer.spec.ts:188-190），ElMessage /
 * ElMessageBox 打桩改用具名 MessageHandler / MessageBoxData（先例
 * tests/unit/modules/info/info-views.spec.ts:297-307）。
 *
 * 本文件非用例文件（vitest 仅收集 *.spec.ts），不含 describe/it。
 */

import { beforeEach, afterEach, vi } from 'vitest'
import { flushPromises, type mount } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import type { MessageBoxData, MessageHandler } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { clearDictCache } from '@/components/dict/useDict'
import { projectLedgerRoutes } from '@/modules/project-ledger/routes'

export {
  HERE,
  PROJECT_ROOT,
  MODULE_SRC,
  API_SRC,
  ROUTER_FILE,
  findProjectRoot,
  readSources,
  stripComments,
  MODULE_SOURCES
} from './ledgerSourceScan'

/* ------------------------------------------------------------------ 共享工具 */

export interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
  responseType?: string
}

export const captured: CapturedRequest[] = []

export type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

/** 台账视图挂载返回值（与 @vue/test-utils 的 mount 返回值一致） */
type LedgerWrapper = ReturnType<typeof mount>

/** PageHelper 形态分页响应 */
export function page<T>(list: T[]) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1 }
}

export const ok = <T>(data: T) => ({ code: 0, data })

/** 保证金台账行 */
export const DEPOSIT_ROW = {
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
export const ACCOUNT_ROW = {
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

/** 发票台账行（T-0068 缺陷 2 补 notTaxRate/register） */
export const INVOICE_ROW = {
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
  notTaxRate: 137,
  payDate: new Date(2026, 1, 1).getTime(),
  remark: '',
  registerName: '张三',
  register: 77
}

/** 设备租赁行（T-0068 缺陷 2 补 register） */
export const EQUIPMENT_ROW = {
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
  bySettlementAmount: 200,
  byOweAmount: 100,
  byInvoiceAmount: 300,
  detail: '扣款事由',
  registerName: '张三',
  register: 77
}

/** 已提交（锁定）设备租赁行 */
export const EQUIPMENT_ROW_SUBMITTED = { ...EQUIPMENT_ROW, seqId: 9005, isState: 1 }

/** 物资采购行（T-0068 缺陷 1/2 补 totalNum/register） */
export const GOODS_PUR_ROW = {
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
  totalNum: 10,
  monthSupplyMoney: 100,
  totalSupplyMoney: 300,
  overMoney: 200,
  oweMoney: 100,
  invoiceMoney: 300,
  remark: '',
  registerName: '张三',
  register: 77
}

/** 法务台账行（T-0068 缺陷 2 补 regDate/isProject/frozenAccount/caseIsClose/isFrozen/executive/undertake* 共 9 列） */
export const LEGAL_ROW = {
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
  registrantName: '张三',
  regDate: new Date(2026, 0, 10).getTime(),
  isProject: 1,
  frozenAccount: 88,
  caseIsClose: 2,
  isFrozen: 1,
  executive: 2,
  undertakeCourt: '某中级人民法院',
  undertakeJudge: '王法官',
  undertakeJudgePhone: '13900000000'
}

/**
 * 默认路由表（键按“最长优先”排列，避免 /project/invoice/getInvoice
 * 抢先匹配 /project/invoice/getInvoiceById 之类子串）
 */
export const DEFAULT_ROUTES: Record<string, RouteHandler> = {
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
export function installAdapter(routes: Record<string, RouteHandler> = {}) {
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
    return { data: payload, status: 200, statusText: 'OK', headers: {}, config } as AxiosResponse
  }
}

export function createTestRouter(extraRoutes: RouteRecordRaw[] = []): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: projectLedgerRoutes },
      ...extraRoutes,
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

export function mountOptions(router?: Router) {
  return { global: { plugins: router ? [ElementPlus, router] : [ElementPlus] } }
}

export function findButtonByText(wrapper: LedgerWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 点击查询栏「查询」按钮 */
export async function clickSearch(wrapper: LedgerWrapper) {
  const btn = wrapper.find('.search-actions button.el-button--primary')
  await btn.trigger('click')
  await flushPromises()
}

/**
 * 设置查询栏第 index 个日期选择器（el-date-picker）的值
 * jsdom 下点击 label 不会转发到内部 input，需经内部 input 输入后触发 change/blur
 */
export async function setDatePicker(wrapper: LedgerWrapper, index: number, value: string) {
  const picker = wrapper.findAllComponents('.query-date')[index]
  const input = picker.find('input')
  await input.setValue(value)
  await input.trigger('change')
  await input.trigger('blur')
  await flushPromises()
}

/** 勾选表格首行（jsdom 下需直接操作内部 checkbox input） */
export async function selectFirstRow(wrapper: LedgerWrapper) {
  const checkbox = wrapper.find('.el-table__body .el-checkbox__original')
  if (!checkbox.exists()) throw new Error('未找到表格勾选框')
  await checkbox.setValue(true)
  await flushPromises()
}

/* ------------------------------------------------------------------ 弹窗断言助手 */

/** 读取 teleport 至 document.body 的弹窗 footer 中指定文本按钮 */
export function findBodyButton(text: string): HTMLButtonElement | undefined {
  const buttons = document.body.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button')
  return Array.from(buttons).find((item) => item.textContent?.trim() === text)
}

/** 读取 teleport 至 document.body 的弹窗内全部输入框（用于校验残留值） */
export function bodyDialogInputs(): HTMLInputElement[] {
  return Array.from(document.body.querySelectorAll('.el-dialog input')) as HTMLInputElement[]
}

/* ------------------------------------------------------------------ 全局钩子 */

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

/** ElMessageBox.confirm 桩：模拟用户点击「确认」（element-plus 真实 resolve 形态） */
const confirmedBoxData = { value: '', action: 'confirm' } as MessageBoxData

/**
 * 注册台账单测全局钩子（各 spec 顶层调用一次）
 * 内容与原 projectLedgerViews.spec.ts 顶层 beforeEach/afterEach 逐字等价
 */
export function registerLedgerTestHooks() {
  beforeEach(() => {
    vi.clearAllMocks()
    captured.length = 0
    httpClient.defaults.adapter = undefined
    clearDictCache()
    setActivePinia(createPinia())
    vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
    vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessageHandler)
    vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessageHandler)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(confirmedBoxData)
    // Blob 下载在 jsdom 下无真实 createObjectURL，统一打桩
    URL.createObjectURL = vi.fn().mockReturnValue('blob:mock')
    URL.revokeObjectURL = vi.fn()
    installAdapter()
  })
  afterEach(() => {
    document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
    vi.restoreAllMocks()
  })
}
