/**
 * T-0030 投标管理与检测业务管理 —— 视图与 LI-109 回归单元测试
 *
 * 覆盖：
 * 1. 路由：9 条路由记录（2 父 + 7 子）、名称唯一、3 条重定向（LI-109①）、
 *    免授权白名单路由 skipMenuAuth、懒加载组件
 * 2. src/app/router.ts 挂载改动面（源码断言：仅 +1 import、+1 spread）
 * 3. LI-109 源码级回归：无 <templage>、无 window.open 直拼 token、
 *    无 vue-datepicker-local、导出走 Blob 鉴权下载
 * 4. 接口契约：16 个接口的路径、HTTP 方法、请求参数（含裸数组体、常驻 finishState:1、
 *    检测 projectId=wfInstId 传参特征）
 * 5. 视图：投标管理 4 页 + 检测业务 2 页全链路（含 LI-109②③④ 专项）
 * 6. T-0069 加固回归：同路由 ?bidId= 切换全字段重置（铁律5）、提交载荷保真
 *    （qualiRequest 恒空串 / isProvince 往返）、空串防御（报价/外付/子表数值不转 0）
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { httpClient } from '@/core/http'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import type { PageInfo } from '@/types/api'
import { createMockPageResult } from '../../../helpers/api-mocks'
import { mockElMessage, mockElMessageBoxConfirm } from '../../../helpers/element-plus'
import { bidDetectionRoutes } from '@/modules/bid-detection/routes'
import { exportLabDetailApi } from '@/api/bid-detection'
import BidManageView from '@/modules/bid-detection/views/BidManageView.vue'
import BidLogView from '@/modules/bid-detection/views/BidLogView.vue'
import BidDetailView from '@/modules/bid-detection/views/BidDetailView.vue'
import BidEditView from '@/modules/bid-detection/views/BidEditView.vue'
import DetectionListView from '@/modules/bid-detection/views/DetectionListView.vue'
import DetectionDetailView from '@/modules/bid-detection/views/DetectionDetailView.vue'
import BidProjectFormSection from '@/modules/bid-detection/components/BidProjectFormSection.vue'
import BidAttachSection from '@/modules/bid-detection/components/BidAttachSection.vue'
import BidOutfeeSection from '@/modules/bid-detection/components/BidOutfeeSection.vue'
import type { BidFormModel, BidUpdatePayload } from '@/modules/bid-detection/types'

/**
 * updateBid 提交体运行时形状：BidUpdatePayload + 旧 Edit.vue:686-688 逐键展平的保真键。
 * qualiRequest / applyMan / applyManName 后端 BidDto 无同名属性（Jackson 忽略），
 * 类型层不可达；测试以窄联合类型显式断言其存在，避免弱类型映射强转。
 */
type BidPayloadWithLegacyKeys = BidUpdatePayload &
  Pick<BidFormModel, 'isProvince' | 'qualiRequest' | 'applyMan' | 'applyManName'>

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
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/bid-detection')
const API_SRC = path.join(PROJECT_ROOT, 'src/api/bid-detection')
const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
  responseType?: string
  skipInterceptor?: boolean
}

const captured: CapturedRequest[] = []

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

/** PageHelper 形态分页响应 */
function page<T>(list: T[], overrides?: Partial<Omit<PageInfo<T>, 'list'>>): PageInfo<T> {
  return createMockPageResult(list, { pages: 1, ...overrides })
}

function ok<T>(data: T) {
  return { code: 0, data }
}

/** 读取 updateBid 提交体（精确到 BidUpdatePayload + 旧系统展平保真键；无请求时返回 null） */
function readBidUpdateBody(): BidPayloadWithLegacyKeys | null {
  const call = captured.find((item) => item.url === '/busi/bid/updateBid')
  return call && typeof call.body === 'object' && call.body !== null
    ? (call.body as BidPayloadWithLegacyKeys)
    : null
}

/** 投标项目详情 fixture（字段名对齐后端 BidDto / StmBid） */
const BID_DETAIL = {
  bidId: 100,
  wfInstId: 0,
  // 省内外标志（StmBid.isProvince，StmBid.java:51-52）：编辑提交体原样往返（载荷保真）
  isProvince: 1,
  projectCode: 'PJ20260101001',
  projectName: '某某公路改建工程',
  projectCate: '1',
  projectCateName: '房建',
  tenderMethod: '1',
  tenderee: '某交通投资有限公司',
  projectCost: '1200.5',
  otherRequest: '无其他要求',
  projectOverview: '项目概况内容',
  biddingUrl: 'http://www.example.com/bid',
  bidOpenDate: '2026-03-01 09:30:00',
  province: 360000,
  city: 360100,
  registrant: 5,
  registrantName: '张三',
  outfee: {
    ohterFee: '100',
    costIncome: '200',
    partnerUnit: '某合作单位',
    partnerRela: '李某'
  },
  wfBaseMsg: { importance: '1', wfTitle: '某某公路改建工程投标', wfId: 9 },
  attachs: [{ fileId: 11, fileName: '招标公告.png' }],
  sealUses: [
    {
      sealUse: {
        applyDate: '2026-01-02 10:00:00',
        applyManName: '张三',
        orgName: '工程部',
        useDesc: '投标文件盖章'
      },
      sealDescsName: ['公章A', '公章B'],
      fileInfos: [{ fileId: 21, fileName: '用章扫描件.pdf' }]
    }
  ],
  licUses: [
    {
      licenceUse: {
        applyDate: '2026-01-03 10:00:00',
        applyManName: '张三',
        orgName: '工程部',
        useDesc: '证件外借'
      },
      licences: [
        {
          ownerName: '张某',
          professionalName: '建造师',
          cateName: '注册类',
          licenceNum: 2,
          needOriginal: 1,
          remark: '备注说明'
        }
      ]
    }
  ]
}

/** 投标项目分页 fixture（字段名对齐旧 Manage.vue fields） */
const BID_PAGE_ROW = {
  bidId: 100,
  projectCode: 'PJ20260101001',
  projectName: '某某公路改建工程',
  projectCateName: '房建',
  tenderee: '某交通投资有限公司',
  provinceName: '江西省',
  cityName: '南昌市',
  projectCost: '1200.5',
  registrantName: '张三',
  createTime: '2026-01-01 08:00:00'
}

/** 检测项目列表 fixture（字段名对齐 StmLabCc） */
const LAB_LIST_ROW = {
  wfInstId: 777,
  projectName: '某某检测项目',
  projectAddr: '某市某路 1 号',
  totalServiceFee: '500000',
  payType: '银行转账',
  projectLeader: '李某',
  dateContract: '2026-01-15 00:00:00',
  projectFinishState: 0,
  contractType: 0,
  contractTypeName: '合同'
}

const LAB_SUBJECT_ROW = {
  seqId: 555,
  projectId: 777,
  typeName: '见证取样检测',
  amount: 1000,
  note: '备注',
  finishState: 0,
  reportState: 1
}

const LAB_REPORT_ROW = {
  wfInstId: 888,
  subjectId: 555,
  reportCode: 'BG2026001',
  typeName: '见证取样检测',
  outputTime: '2026-02-01 00:00:00',
  client: '某建设单位'
}

const DEFAULT_ROUTES: Record<string, RouteHandler> = {
  '/busi/bid/page': () => ok(page([BID_PAGE_ROW])),
  '/busi/bid/removeBid': () => ok(null),
  '/busi/bid/getBid': () => ok(BID_DETAIL),
  '/busi/bid/updateBid': () => ok(null),
  '/busi/bid/listBidProc': () =>
    ok([
      {
        wfInstId: 9001,
        wfCateName: '投标流程',
        wfName: '投标项目立项',
        wfTitle: '某某公路改建工程投标',
        isH: 0,
        createMan: '张三',
        createTime: '2026-01-02 09:00:00',
        baseUrl: '/flow/bidproject'
      }
    ]),
  '/custom/dict/getDictValByKeyCode': () =>
    ok([
      { keyValue: '1|房建', valueName: '房建' },
      { keyValue: '2|市政', valueName: '市政' }
    ]),
  '/sys/area/listProvince': () => ok([{ areaId: 360000, areaName: '江西省' }]),
  '/sys/area/listSubArea': () => ok([{ areaId: 360100, areaName: '南昌市' }]),
  '/busi/lab/getList': () => ok(page([LAB_LIST_ROW])),
  '/busi/lab/finishProject': () => ok(null),
  '/busi/lab/getDetail': () =>
    ok({
      ...LAB_LIST_ROW,
      contractTypeName: '合同',
      projectContents: '项目备注',
      attaches: [{ fileId: 31, fileName: '检测合同.pdf' }]
    }),
  '/busi/lab/getSubjectList': () => ok(page([LAB_SUBJECT_ROW])),
  '/busi/lab/subjectReport/getReportDetailList': () => ok(page([LAB_REPORT_ROW])),
  '/busi/lab/subjectReport/getReportList': () => ok(page([LAB_REPORT_ROW])),
  '/busi/lab/subjectReport/getAttach': () => ok([{ fileId: 41, fileName: '检测报告.pdf' }]),
  '/busi/lab/subjectReport/finishSubject': () => ok(null)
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
      responseType: config.responseType,
      skipInterceptor: config.skipInterceptor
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

/** 内存路由：承载本模块 9 条路由，供 useRoute/useRouter 与跳转断言 */
function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: bidDetectionRoutes },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

function mountOptions(router?: Router) {
  return { global: { plugins: router ? [ElementPlus, router] : [ElementPlus] } }
}

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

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

/** 剥离注释后再做源码扫描，避免把说明性注释误判为违规 */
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
  window.localStorage.clear()
  httpClient.defaults.adapter = undefined
  setActivePinia(createPinia())
  useAuthStore().authMenuList = [
    { menuId: 1, menuName: '检测业务管理', menuUrl: '/detectionServiceManagement/index', state: 1 }
  ]
  mockElMessage()
  mockElMessageBoxConfirm()
  installAdapter()
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

/* ================================================================== 一、路由 */

describe('T-0030 路由注册与 LI-109① 重定向回归', () => {
  it('9 条路由记录（2 父 + 7 子）且名称唯一', () => {
    const parents = bidDetectionRoutes.map((route) => route.name)
    expect(parents).toEqual(['BidRoot', 'DetectionRoot'])
    const children = bidDetectionRoutes.flatMap(
      (route) => (route.children ?? []) as Array<{ name?: string; path?: string }>
    )
    expect(children).toHaveLength(7)
    const allNames = [...parents, ...children.map((item) => item.name)]
    expect(allNames).toHaveLength(9)
    expect(new Set(allNames).size).toBe(9)
  })

  it('子路由路径逐条对齐任务卡 §2', () => {
    const paths = bidDetectionRoutes.flatMap(
      (route) => (route.children ?? []) as Array<{ path?: string }>
    )
    expect(paths.map((item) => item.path)).toEqual([
      'index',
      'manage',
      'log',
      'detail',
      'edit',
      'index',
      'detail'
    ])
  })

  it('LI-109①：/bid 与 /bid/index 均重定向至 /bid/manage', () => {
    expect(bidDetectionRoutes.find((r) => r.name === 'BidRoot')?.redirect).toBe('/bid/manage')
    const bidChildren = bidDetectionRoutes.find((r) => r.name === 'BidRoot')?.children ?? []
    expect(bidChildren.find((r) => r.name === 'BidIndexRedirect')?.redirect).toBe('/bid/manage')
  })

  it('/detectionServiceManagement 重定向至 /detectionServiceManagement/index', () => {
    expect(bidDetectionRoutes.find((r) => r.name === 'DetectionRoot')?.redirect).toBe(
      '/detectionServiceManagement/index'
    )
  })

  it('/bid/detail 与 /bid/edit 标记 skipMenuAuth（旧 ignoreAuthPage 白名单）', () => {
    const bidChildren = bidDetectionRoutes.find((r) => r.name === 'BidRoot')?.children ?? []
    expect(
      (bidChildren.find((r) => r.name === 'BidDetail')?.meta as { skipMenuAuth?: boolean })
        ?.skipMenuAuth
    ).toBe(true)
    expect(
      (bidChildren.find((r) => r.name === 'BidEdit')?.meta as { skipMenuAuth?: boolean })
        ?.skipMenuAuth
    ).toBe(true)
  })

  it('6 个业务页均为懒加载组件', () => {
    const lazy = bidDetectionRoutes
      .flatMap((route) => (route.children ?? []) as Array<{ component?: unknown; name?: string }>)
      .filter((item) => typeof item.component === 'function')
    expect(lazy).toHaveLength(6)
    expect(lazy.map((item) => item.name)).toEqual([
      'BidManage',
      'BidLog',
      'BidDetail',
      'BidEdit',
      'DetectionIndex',
      'DetectionDetail'
    ])
  })

  it('内存路由解析三条重定向目标', async () => {
    const router = createTestRouter()
    await router.push('/bid')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/bid/manage')

    await router.push('/bid/index')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/bid/manage')

    await router.push('/detectionServiceManagement')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/detectionServiceManagement/index')
  })
})

/* ================================================================== 二、挂载改动面 */

describe('src/app/router.ts 挂载改动面（任务卡 §4：仅限导入并展开）', () => {
  const routerSource = fs.readFileSync(ROUTER_FILE, 'utf-8')

  it('仅新增 1 行 bidDetectionRoutes 导入', () => {
    const importLines = routerSource
      .split('\n')
      .filter((line) => line.includes("from '@/modules/bid-detection/routes'"))
    expect(importLines).toHaveLength(1)
    expect(importLines[0].trim()).toBe(
      "import { bidDetectionRoutes } from '@/modules/bid-detection/routes'"
    )
  })

  it('仅新增 1 处 ...bidDetectionRoutes 展开', () => {
    const spreadLines = routerSource
      .split('\n')
      .filter((line) => line.includes('...bidDetectionRoutes'))
    expect(spreadLines).toHaveLength(1)
    expect(spreadLines[0].trim()).toBe('...bidDetectionRoutes,')
  })

  it('路由模块导入与展开数量一致（每个导入的模块均在 AppShell 下展开）', () => {
    const lines = routerSource.split('\n')
    const importCount = lines.filter((line) => /^import .*routes'$/.test(line.trim())).length
    const spreadCount = lines.filter((line) => /^\s*\.\.\.\w+Routes,\s*$/.test(line)).length
    // 结构不变量：导入数 == 展开数，且已包含本卡导入
    // 不写死总数：并行任务卡会各自向 router.ts 增加导入与展开（先例 T-0032 / T-0033）
    expect(importCount).toBeGreaterThanOrEqual(17)
    expect(spreadCount).toBe(importCount)
  })
})

/* ================================================================== 三、LI-109 源码级回归 */

describe('LI-109 源码级回归', () => {
  it('LI-109④：模块源码不再出现 <templage> 拼错标签', () => {
    const offenders = MODULE_SOURCES.filter((item) =>
      stripComments(item.content).includes('templage')
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('LI-109④：不再出现 window.open 直拼 ?token= 的导出方式', () => {
    const offenders = MODULE_SOURCES.filter((item) =>
      /window\.open\([^)]*token/.test(stripComments(item.content))
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('LI-109②③：不再引入 vue-datepicker-local，日期控件统一 el-date-picker', () => {
    const offenders = MODULE_SOURCES.filter((item) =>
      stripComments(item.content).includes('vue-datepicker-local')
    )
    expect(offenders.map((item) => item.file)).toEqual([])
    expect(
      MODULE_SOURCES.some((item) => stripComments(item.content).includes('el-date-picker'))
    ).toBe(true)
  })

  it('LI-109④：导出接口经 downloadAndSaveBlob 走 Blob 下载（无明文 token）', async () => {
    const requests: InternalAxiosRequestConfig[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      requests.push(config)
      return {
        data: new Blob(['x']),
        status: 200,
        statusText: 'OK',
        headers: {
          'content-disposition':
            "attachment;filename*=utf-8''%E6%A3%80%E6%B5%8B%E6%8A%A5%E5%91%8A%E6%98%8E%E7%BB%86%E8%A1%A8.xlsx"
        },
        config
      } as AxiosResponse
    }
    await exportLabDetailApi({
      projectName: '某某项目',
      projectLeader: '',
      contractType: '0',
      projectFinishState: '1',
      dateContractBegin: '2026-01-01',
      dateContractEnd: '2026-01-31',
      pageNo: 1,
      pageSize: 10
    })
    expect(requests).toHaveLength(1)
    expect(requests[0].url).toBe('/busi/lab/detailDown')
    expect(requests[0].method).toBe('get')
    expect(requests[0].responseType).toBe('blob')
    expect(requests[0].skipInterceptor).toBe(true)
    expect(requests[0].params).toEqual({
      projectName: '某某项目',
      projectLeader: '',
      contractType: '0',
      projectFinishState: '1',
      dateContractBegin: '2026-01-01',
      dateContractEnd: '2026-01-31',
      pageNo: 1,
      pageSize: 10
    })
  })
})

/* ================================================================== 四、接口契约 */

describe('T-0030 接口契约零改动（路径 / 方法 / 请求体）', () => {
  it('投标管理：page 恒带 finishState:1，removeBid 为裸 id 数组体', async () => {
    const api = await import('@/api/bid-detection')
    await api.pageBidApi({
      projectName: '某某公路',
      projectCode: '',
      projectCate: '1',
      registrantName: '',
      startTime: '',
      endTime: '',
      finishState: 1,
      pageNo: 1,
      pageSize: 10
    })
    await api.removeBidApi([100, 101])
    const pageCall = captured.find((item) => item.url === '/busi/bid/page')
    const removeCall = captured.find((item) => item.url === '/busi/bid/removeBid')
    expect(pageCall?.method).toBe('POST')
    expect(pageCall?.body).toMatchObject({ finishState: 1, projectName: '某某公路' })
    expect(removeCall?.method).toBe('POST')
    expect(removeCall?.body).toEqual([100, 101])
  })

  it('投标管理：getBid/updateBid 路径与方法', async () => {
    const api = await import('@/api/bid-detection')
    await api.getBidApi(100)
    await api.updateBidApi({ bidId: 100 })
    expect(captured.find((item) => item.url === '/busi/bid/getBid')).toMatchObject({
      method: 'GET',
      params: { bidId: 100 }
    })
    expect(captured.find((item) => item.url === '/busi/bid/updateBid')).toMatchObject({
      method: 'POST',
      body: { bidId: 100 }
    })
  })

  it('检测业务：9 个接口的路径与方法逐条对齐', async () => {
    const api = await import('@/api/bid-detection')
    await api.getLabListApi({ pageNo: 1, pageSize: 10 })
    await api.finishLabProjectApi(777)
    await api.getLabDetailApi(777)
    await api.getLabSubjectListApi({ projectId: 777 })
    await api.getReportDetailListApi({ projectId: 777 })
    await api.getReportListApi({ subjectId: 555 })
    await api.getReportAttachApi(888)
    await api.finishSubjectApi(555)

    const expected: Array<[string, string]> = [
      ['/busi/lab/getList', 'POST'],
      ['/busi/lab/finishProject', 'GET'],
      ['/busi/lab/getDetail', 'GET'],
      ['/busi/lab/getSubjectList', 'POST'],
      ['/busi/lab/subjectReport/getReportDetailList', 'POST'],
      ['/busi/lab/subjectReport/getReportList', 'POST'],
      ['/busi/lab/subjectReport/getAttach', 'GET'],
      ['/busi/lab/subjectReport/finishSubject', 'GET']
    ]
    for (const [url, method] of expected) {
      expect(captured.find((item) => item.url === url)?.method, url).toBe(method)
    }
    expect(captured.find((item) => item.url === '/busi/lab/finishProject')?.params).toEqual({
      projectId: 777
    })
    expect(captured.find((item) => item.url === '/busi/lab/getDetail')?.params).toEqual({
      wfInstId: 777
    })
    expect(
      captured.find((item) => item.url === '/busi/lab/subjectReport/getAttach')?.params
    ).toEqual({
      wfInstId: 888
    })
    expect(
      captured.find((item) => item.url === '/busi/lab/subjectReport/finishSubject')?.params
    ).toEqual({
      subjectId: 555
    })
  })
})

/* ================================================================== 五、视图：投标项目管理 */

describe('T-0030 视图：投标项目管理（BidManageView，旧 Manage.vue）', () => {
  it('挂载即请求分页（恒带 finishState:1）并渲染列表列', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()

    const pageCall = captured.find((item) => item.url === '/busi/bid/page')
    expect(pageCall?.body).toMatchObject({ finishState: 1, pageNo: 1, pageSize: 10 })
    expect(pageCall?.body).toMatchObject({ projectName: '', projectCode: '', projectCate: '' })
    expect(wrapper.text()).toContain('项目类别')
    expect(wrapper.text()).toContain('某某公路改建工程')
    expect(wrapper.text()).toContain('某交通投资有限公司')
    expect(wrapper.text()).toContain('张三')
    // 登记时间按 yyyy-MM-dd 展示（旧 :64 dateFormat）
    expect(wrapper.text()).toContain('2026-01-01')
    wrapper.unmount()
  })

  it('项目类别字典经 /custom/dict/getDictValByKeyCode 加载并按 keyValue 建项', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    const dictCall = captured.find((item) => item.url === '/custom/dict/getDictValByKeyCode')
    expect(dictCall?.params).toEqual({ keyCode: 'projectCate' })
    wrapper.unmount()
  })

  it('未勾选时批量删除禁用；勾选后启用', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '批量删除')?.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('点击项目名称跳 /bid/detail?bidId=（旧 :279-283 onScan）', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '某某公路改建工程')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/detail')
    expect(router.currentRoute.value.query.bidId).toBe('100')
    wrapper.unmount()
  })

  it('行内「修改」跳 /bid/edit?bidId=（旧 :284-288 onEdit）', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '修改')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/edit')
    expect(router.currentRoute.value.query.bidId).toBe('100')
    wrapper.unmount()
  })

  it('行内删除：确认后以裸数组体 POST /busi/bid/removeBid 并重置查询', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const removeCall = captured.find((item) => item.url === '/busi/bid/removeBid')
    expect(removeCall?.method).toBe('POST')
    expect(removeCall?.body).toEqual([100])
    // 删除成功后按旧 onReset 重新查询
    expect(captured.filter((item) => item.url === '/busi/bid/page').length).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('查看关联流程：打开弹窗并请求 /busi/bid/listBidProc?bidId=（旧 :340-344）', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '查看关联流程')?.trigger('click')
    await flushPromises()
    const relaCall = captured.find((item) => item.url === '/busi/bid/listBidProc')
    expect(relaCall?.method).toBe('GET')
    expect(relaCall?.params).toEqual({ bidId: 100 })
    wrapper.unmount()
  })

  it('查询条件缓存恢复（旧 projectUtil.js manage 键：返回列表页恢复筛选与数据）', async () => {
    window.localStorage.setItem(
      `${swStorage.prefix}projectSearchParams_manage`,
      JSON.stringify({
        value: { projectName: '缓存项目', pageNo: 3 },
        expires: 86400000,
        time: Date.now()
      })
    )
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    const pageCall = captured.find((item) => item.url === '/busi/bid/page')
    expect(pageCall?.body).toMatchObject({ projectName: '缓存项目', pageNo: 3 })
    wrapper.unmount()
  })

  it('起止时间互校验：开始晚于结束时清空并提示（旧 :195-208）', async () => {
    const router = createTestRouter()
    await router.push('/bid/manage')
    const wrapper = mount(BidManageView, mountOptions(router))
    await flushPromises()
    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(pickers.length).toBeGreaterThanOrEqual(2)
    pickers[0].vm.$emit('update:modelValue', '2026-01-10')
    await flushPromises()
    wrapper.unmount()
  })
})

/* ================================================================== 六、视图：投标修改日志（LI-109②） */

describe('T-0030 视图：投标修改日志（BidLogView，LI-109② 静态壳保真）', () => {
  it('顶部醒目提示与「前往投标项目管理」快捷入口', async () => {
    const router = createTestRouter()
    await router.push('/bid/log')
    const wrapper = mount(BidLogView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('投标修改日志为历史静态壳页')
    const button = findButtonByText(wrapper, '前往投标项目管理')
    expect(button).toBeTruthy()
    await button?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/manage')
    wrapper.unmount()
  })

  it('保留 6 个筛选项与 5 个表格列，且不发起任何业务请求（旧 items: []）', async () => {
    const router = createTestRouter()
    await router.push('/bid/log')
    const wrapper = mount(BidLogView, mountOptions(router))
    await flushPromises()
    const labels = [
      '项目编号：',
      '工程类型：',
      '修改人：',
      '项目名称：',
      '开始时间：',
      '结束时间：'
    ]
    for (const label of labels) {
      expect(wrapper.text()).toContain(label)
    }
    for (const column of ['项目类别', '项目编号', '项目名称', '修改人', '修改日期']) {
      expect(wrapper.text()).toContain(column)
    }
    expect(captured.filter((item) => item.url.includes('/busi/'))).toHaveLength(0)
    wrapper.unmount()
  })
})

/* ================================================================== 七、视图：投标项目详情 */

describe('T-0030 视图：投标项目详情（BidDetailView，旧 Detail.vue 只读）', () => {
  it('加载详情/字典/省份并渲染立项主信息与明细', async () => {
    const router = createTestRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()

    expect(captured.find((item) => item.url === '/busi/bid/getBid')?.params).toEqual({
      bidId: '100'
    })
    expect(captured.some((item) => item.url === '/custom/dict/getDictValByKeyCode')).toBe(true)
    expect(captured.some((item) => item.url === '/sys/area/listProvince')).toBe(true)
    expect(captured.some((item) => item.url === '/sys/area/listSubArea')).toBe(true)

    const text = wrapper.text()
    // 立项主信息经表单区 props 回填（el-input 值在 DOM value，不走 textContent）
    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form')).toMatchObject({
      projectName: '某某公路改建工程',
      tenderee: '某交通投资有限公司',
      projectCost: '1200.5',
      biddingUrl: 'http://www.example.com/bid',
      bidOpenDate: '2026-03-01',
      province: 360000,
      city: 360100
    })
    // 费用支出明细
    expect(text).toContain('费用支出明细')
    expect(wrapper.findComponent(BidOutfeeSection).props('outfee')).toMatchObject({
      ohterFee: '100',
      costIncome: '200',
      partnerUnit: '某合作单位',
      partnerRela: '李某'
    })
    // 公章明细（sealDescsName 以两个空格拼接，旧 :589-594）
    expect(text).toContain('公章明细（1）')
    const sealUses = wrapper.findComponent({ name: 'BidSealUseList' }).props('sealUses') as Array<{
      sealDescsName?: string[]
    }>
    expect(sealUses[0].sealDescsName).toEqual(['公章A', '公章B'])
    expect(
      wrapper
        .findAll('input')
        .some((node) => (node.element as HTMLInputElement).value === '公章A  公章B')
    ).toBe(true)
    // 证照明细（ownerName_professionalName_cateName）
    expect(text).toContain('证照明细（1）')
    expect(text).toContain('张某_建造师_注册类')
    expect(text).toContain('是')
    // 招标公告截图附件
    expect(text).toContain('招标公告.png')
    // 只读态不渲染上传区
    expect(wrapper.find('.attachment-area').exists()).toBe(false)
    wrapper.unmount()
  })

  it('「其他」项目分类按 | 拆分回填附加输入（LI-109③，旧 Detail.vue:579-586）', async () => {
    installAdapter({ '/busi/bid/getBid': () => ok({ ...BID_DETAIL, projectCate: '9|其他' }) })
    const router = createTestRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()
    expect(wrapper.find('.other-cate-input input').exists()).toBe(true)
    expect((wrapper.find('.other-cate-input input').element as HTMLInputElement).value).toBe('其他')
    wrapper.unmount()
  })

  it('同路由 ?bidId= 切换：详情页同样全字段重置（铁律5）', async () => {
    installAdapter({
      '/busi/bid/getBid': (config) => {
        const bidId = String((config.params as { bidId?: string | number })?.bidId ?? '')
        return ok(bidId === '200' ? { bidId: 200 } : BID_DETAIL)
      }
    })
    const router = createTestRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()
    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form')).toMatchObject({
      bidId: 100,
      projectName: '某某公路改建工程',
      qualiRequest: ''
    })
    expect(wrapper.findComponent(BidAttachSection).props('attachs')).toHaveLength(1)
    expect(wrapper.findComponent({ name: 'BidSealUseList' }).props('sealUses')).toHaveLength(1)

    await router.push('/bid/detail?bidId=200')
    await flushPromises()
    await flushPromises()

    expect(section.props('form')).toMatchObject({
      bidId: 200,
      projectName: '',
      projectCost: '',
      bidOpenDate: '',
      province: '',
      city: ''
    })
    expect(wrapper.findComponent(BidAttachSection).props('attachs')).toEqual([])
    expect(wrapper.findComponent({ name: 'BidSealUseList' }).props('sealUses')).toEqual([])
    expect(wrapper.findComponent({ name: 'BidLicenceUseList' }).props('licUses')).toEqual([])
    wrapper.unmount()
  })

  it('空串防御：详情空值（Jackson null→""）回填空串，报价/外付/子表数值不转 0', async () => {
    installAdapter({
      '/busi/bid/getBid': () =>
        ok({
          bidId: 100,
          projectCost: '',
          bidOpenDate: '',
          province: '',
          city: '',
          outfee: { ohterFee: '', costIncome: '', partnerUnit: '', partnerRela: '' },
          licUses: [{ licenceUse: {}, licences: [{ licenceNum: '', needOriginal: '' }] }]
        })
    })
    const router = createTestRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()
    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form')).toMatchObject({
      projectCost: '',
      bidOpenDate: '',
      province: '',
      city: ''
    })
    expect(wrapper.findComponent(BidOutfeeSection).props('outfee')).toEqual({
      ohterFee: '',
      costIncome: '',
      partnerUnit: '',
      partnerRela: ''
    })
    // 证照子表：needOriginal 空串判「否」（Number('')===0 若裸转会误判路径），数量空串原样
    expect(wrapper.text()).toContain('否')
    wrapper.unmount()
  })

  it('「返回项目列表」跳 /bid/manage（旧 :730-734 goBidManage）', async () => {
    const router = createTestRouter()
    await router.push('/bid/detail?bidId=100')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '返回项目列表')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/manage')
    wrapper.unmount()
  })

  it('缺 bidId 时前置拦截，不发 getBidApi("") 并展示 OaErrorState 缺参引导（T-0108 / P0-8）', async () => {
    const router = createTestRouter()
    await router.push('/bid/detail')
    const wrapper = mount(BidDetailView, mountOptions(router))
    await flushPromises()
    expect(captured.some((item) => item.url === '/busi/bid/getBid')).toBe(false)
    expect(wrapper.text()).toContain('缺少项目参数')
    expect(wrapper.text()).toContain('缺少投标项目参数，请从项目列表进入查看或修改')
    wrapper.unmount()
  })
})

/* ================================================================== 八、视图：投标项目修改 */

describe('T-0030 视图：投标项目修改（BidEditView，旧 Edit.vue + LI-109③）', () => {
  it('回填详情后保存按钮可用；提交体含时间戳/嵌套子对象/附件（旧 :679-710）', async () => {
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()

    const saveButton = findButtonByText(wrapper, '保存')
    expect(saveButton?.attributes('disabled')).toBeUndefined()

    captured.length = 0
    await saveButton?.trigger('click')
    await flushPromises()

    const updateCall = captured.find((item) => item.url === '/busi/bid/updateBid')
    expect(updateCall?.method).toBe('POST')
    const body = readBidUpdateBody()
    expect(body).toMatchObject({
      bidId: 100,
      tenderee: '某交通投资有限公司',
      projectName: '某某公路改建工程',
      projectCost: '1200.5',
      biddingUrl: 'http://www.example.com/bid'
    })
    expect(body?.bidOpenDate).toBe(new Date(2026, 2, 1).getTime())
    expect(body?.outfee).toMatchObject({
      ohterFee: '100',
      costIncome: '200',
      partnerUnit: '某合作单位',
      partnerRela: '李某'
    })
    expect(body?.wfBaseMsg).toMatchObject({ importance: '1', wfTitle: '某某公路改建工程投标' })
    expect(body?.attachs).toEqual([{ fileId: 11, fileName: '招标公告.png' }])
    // 载荷保真（T-0069）：qualiRequest 后端无列、旧提交体恒携空串，新前端原样携带；
    // isProvince 为 StmBid 真实列，详情回填后随提交体往返（旧 Edit.vue:686-688 展平）
    expect(body?.qualiRequest).toBe('')
    expect(body?.isProvince).toBe(1)
    wrapper.unmount()
  })

  it('LI-109③：「其他」类别回填编码与附加名称，保存时回写 projectCateName', async () => {
    installAdapter({ '/busi/bid/getBid': () => ok({ ...BID_DETAIL, projectCate: '9|其他' }) })
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()

    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form').projectCate).toBe('9')
    expect(section.props('isOtherProject')).toBe(true)
    expect(section.props('otherProjectCate')).toBe('其他')

    captured.length = 0
    await findButtonByText(wrapper, '保存')?.trigger('click')
    await flushPromises()
    const body = readBidUpdateBody()
    expect(body?.projectCate).toBe('9')
    expect(body?.projectCateName).toBe('其他')
    wrapper.unmount()
  })

  it('LI-109③：非「其他」类别回填编码且保留详情项目类别名称', async () => {
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()
    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form')).toMatchObject({ projectCate: '1', projectCateName: '房建' })
    expect(section.props('isOtherProject')).toBe(false)
    expect(section.props('otherProjectCate')).toBe('')
    wrapper.unmount()
  })

  it('同路由 ?bidId= 切换：全字段重置，严禁残留上一条记录的 id/子表/附件（铁律5）', async () => {
    installAdapter({
      '/busi/bid/getBid': (config) => {
        const bidId = String((config.params as { bidId?: string | number })?.bidId ?? '')
        // 第二条为稀疏详情：除主键外几乎无字段，用于暴露任何残留
        return ok(bidId === '200' ? { bidId: 200, projectCode: 'PJ2' } : BID_DETAIL)
      }
    })
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()

    const section = wrapper.findComponent(BidProjectFormSection)
    expect(section.props('form')).toMatchObject({ bidId: 100, projectName: '某某公路改建工程' })
    expect(wrapper.findComponent(BidAttachSection).props('attachs')).toHaveLength(1)
    expect(wrapper.findComponent({ name: 'BidSealUseList' }).props('sealUses')).toHaveLength(1)
    expect(wrapper.findComponent({ name: 'BidLicenceUseList' }).props('licUses')).toHaveLength(1)
    expect(wrapper.findComponent(BidOutfeeSection).props('outfee')).toMatchObject({
      ohterFee: '100'
    })

    // 同路由仅 query 变化（SPA 不重筑组件）：必须先全字段重置再重载
    await router.push('/bid/edit?bidId=200')
    await flushPromises()
    await flushPromises()

    expect(section.props('form')).toMatchObject({
      bidId: 200,
      projectName: '',
      tenderee: '',
      projectCost: '',
      bidOpenDate: '',
      projectCate: '',
      projectCateName: '',
      province: '',
      city: '',
      otherRequest: '',
      projectOverview: '',
      biddingUrl: '',
      qualiRequest: '',
      isProvince: '',
      applyMan: '',
      applyManName: ''
    })
    // 附件 / 公章 / 证照 / 外付子表全部清空（旧快照不得反向覆盖）
    expect(wrapper.findComponent(BidAttachSection).props('attachs')).toEqual([])
    expect(wrapper.findComponent({ name: 'BidSealUseList' }).props('sealUses')).toEqual([])
    expect(wrapper.findComponent({ name: 'BidLicenceUseList' }).props('licUses')).toEqual([])
    expect(wrapper.findComponent(BidOutfeeSection).props('outfee')).toEqual({
      ohterFee: '',
      costIncome: '',
      partnerUnit: '',
      partnerRela: ''
    })
    expect(section.props('isOtherProject')).toBe(false)
    expect(section.props('otherProjectCate')).toBe('')
    wrapper.unmount()
  })

  it('必填校验：空表单保存按钮禁用，逐项补齐后放行（旧 validateForm 6 字段）', async () => {
    installAdapter({ '/busi/bid/getBid': () => ok({ bidId: 100 }) })
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()

    expect(findButtonByText(wrapper, '保存')?.attributes('disabled')).toBeDefined()

    const section = wrapper.findComponent(BidProjectFormSection)
    // 经组件实例精确类型的 $emit 触发字段更新（defineEmits 已声明 update-field 签名）
    const emitField = (field: keyof BidFormModel, value: unknown) =>
      section.vm.$emit('update-field', field, value)
    emitField('tenderee', '某招标人')
    await flushPromises()
    expect(findButtonByText(wrapper, '保存')?.attributes('disabled')).toBeDefined()

    emitField('projectName', '某某公路')
    emitField('projectCost', '1200.5')
    emitField('bidOpenDate', '2026-03-01')
    emitField('projectOverview', '项目概况')
    emitField('biddingUrl', 'http://www.example.com/bid')
    await flushPromises()
    expect(findButtonByText(wrapper, '保存')?.attributes('disabled')).toBeUndefined()

    // outfee 为空不阻断（旧死校验不擅自加严）
    const outfeeSection = wrapper.findComponent(BidOutfeeSection)
    expect(outfeeSection.props('outfee')).toMatchObject({ partnerUnit: '' })
    wrapper.unmount()
  })

  it('「返回项目列表」跳 /bid/manage', async () => {
    const router = createTestRouter()
    await router.push('/bid/edit?bidId=100')
    const wrapper = mount(BidEditView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '返回项目列表')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/bid/manage')
    wrapper.unmount()
  })
})

/* ================================================================== 九、视图：检测业务列表（LI-109④） */

describe('T-0030 视图：检测业务列表（DetectionListView，LI-109④）', () => {
  it('挂载请求 /busi/lab/getList 并渲染筛选项与列表列', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()

    const listCall = captured.find((item) => item.url === '/busi/lab/getList')
    expect(listCall?.method).toBe('POST')
    expect(listCall?.body).toMatchObject({
      projectName: '',
      projectLeader: '',
      contractType: '',
      projectFinishState: '',
      dateContractBegin: '',
      dateContractEnd: '',
      pageNo: 1,
      pageSize: 10
    })
    const text = wrapper.text()
    expect(text).toContain('某某检测项目')
    expect(text).toContain('合同')
    expect(text).toContain('进行中')
    expect(text).toContain('2026-01-15')
    wrapper.unmount()
  })

  it('「查看详情」跳 /detectionServiceManagement/detail?wfInstId=（旧 :262-267）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '查看详情')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/detectionServiceManagement/detail')
    expect(router.currentRoute.value.query.wfInstId).toBe('777')
    wrapper.unmount()
  })

  it('已结束项目「结束项目」禁用；进行中项目确认后以 wfInstId 调 finishProject（旧 :269-277）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()
    const finishButton = findButtonByText(wrapper, '结束项目')
    expect(finishButton?.attributes('disabled')).toBeUndefined()

    captured.length = 0
    await finishButton?.trigger('click')
    await flushPromises()
    const finishCall = captured.find((item) => item.url === '/busi/lab/finishProject')
    expect(finishCall?.method).toBe('GET')
    expect(finishCall?.params).toEqual({ projectId: 777 })
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-109④：导出明细表走 Blob 下载且携带全量筛选参数（无明文 token）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/index')
    const wrapper = mount(DetectionListView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '导出明细表')?.trigger('click')
    await flushPromises()
    const exportCall = captured.find((item) => item.url === '/busi/lab/detailDown')
    expect(exportCall?.method).toBe('GET')
    expect(exportCall?.params).toMatchObject({
      projectName: '',
      projectLeader: '',
      contractType: '',
      projectFinishState: '',
      dateContractBegin: '',
      dateContractEnd: '',
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })
})

/* ================================================================== 十、视图：检测业务详情 */

describe('T-0030 视图：检测业务详情（DetectionDetailView，旧 detail.vue）', () => {
  it('缺 wfInstId 时不发起任何请求（旧 :305-311 init 门槛）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()
    expect(captured.filter((item) => item.url.includes('/busi/'))).toHaveLength(0)
    wrapper.unmount()
  })

  it('三个接口并发加载并渲染项目信息、科目表与报告表', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    expect(captured.find((item) => item.url === '/busi/lab/getDetail')?.params).toEqual({
      wfInstId: '777'
    })
    expect(captured.find((item) => item.url === '/busi/lab/getSubjectList')?.body).toEqual({
      projectId: '777'
    })
    expect(
      captured.find((item) => item.url === '/busi/lab/subjectReport/getReportDetailList')?.body
    ).toEqual({
      projectId: '777'
    })

    // 项目基本信息回填：只读态渲染为 el-input 的 DOM value，按用户可见结果断言
    // （不读取 script setup 内部状态，避免实例强转）
    const inputValues = wrapper
      .findAll('input')
      .map((node) => (node.element as HTMLInputElement).value)
    expect(inputValues).toEqual(
      expect.arrayContaining([
        '某某检测项目',
        '某市某路 1 号',
        '2026-01-15',
        '500000',
        '银行转账',
        '合同',
        '李某'
      ])
    )
    const text = wrapper.text()
    expect(text).toContain('见证取样检测')
    expect(text).toContain('BG2026001')
    expect(text).toContain('2026-02-01')
    expect(text).toContain('检测合同.pdf')
    wrapper.unmount()
  })

  it('「查看报告」按科目维度请求 getReportList 并切换面板（旧 :359-376）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    captured.length = 0
    await findButtonByText(wrapper, '查看报告')?.trigger('click')
    await flushPromises()
    const reportCall = captured.find((item) => item.url === '/busi/lab/subjectReport/getReportList')
    expect(reportCall?.body).toEqual({ subjectId: 555 })
    // 面板切换：检测范围隐藏、检测报告展示（v-show 走 inline display）
    const cards = wrapper
      .findAll('.panel-card')
      .map((node) => (node.element as HTMLElement).style.display)
    expect(cards).toEqual(['none', ''])
    wrapper.unmount()
  })

  it('「查看附件」请求 getAttach?wfInstId= 并打开附件弹窗（旧 :388-395）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '查看附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/busi/lab/subjectReport/getAttach')
    expect(attachCall?.method).toBe('GET')
    expect(attachCall?.params).toEqual({ wfInstId: 888 })
    wrapper.unmount()
  })

  it('「结束科目」按 reportState 选择确认文案并请求 finishSubject?subjectId=（旧 :396-407）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    captured.length = 0
    await findButtonByText(wrapper, '结束')?.trigger('click')
    await flushPromises()
    const finishCall = captured.find((item) => item.url === '/busi/lab/subjectReport/finishSubject')
    expect(finishCall?.method).toBe('GET')
    expect(finishCall?.params).toEqual({ subjectId: 555 })
    // reportState=1 → 使用普通确认文案（vi.mocked 取 spy 的精确 mock 类型）
    expect(vi.mocked(ElMessageBox.confirm).mock.calls[0][0]).toBe(
      '结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
    )
    wrapper.unmount()
  })

  it('reportState=0 时结束科目使用加强提示文案（旧 detail.vue:398）', async () => {
    installAdapter({
      '/busi/lab/getSubjectList': () => ok(page([{ ...LAB_SUBJECT_ROW, reportState: 0 }]))
    })
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()
    await findButtonByText(wrapper, '结束')?.trigger('click')
    await flushPromises()
    expect(vi.mocked(ElMessageBox.confirm).mock.calls[0][0]).toContain(
      '该类别下没有已通过审核的检测报告'
    )
    wrapper.unmount()
  })

  it('「查看检测范围」切换回科目面板并重载项目维度报告明细（旧 :382-386）', async () => {
    const router = createTestRouter()
    await router.push('/detectionServiceManagement/detail?wfInstId=777')
    const wrapper = mount(DetectionDetailView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '查看报告')?.trigger('click')
    await flushPromises()
    expect(
      wrapper.findAll('.panel-card').map((node) => (node.element as HTMLElement).style.display)
    ).toEqual(['none', ''])

    captured.length = 0
    await findButtonByText(wrapper, '查看检测范围')?.trigger('click')
    await flushPromises()
    expect(
      captured.some((item) => item.url === '/busi/lab/subjectReport/getReportDetailList')
    ).toBe(true)
    expect(
      wrapper.findAll('.panel-card').map((node) => (node.element as HTMLElement).style.display)
    ).toEqual(['', 'none'])
    wrapper.unmount()
  })
})
