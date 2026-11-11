/**
 * 租客信息管理与园区经营台账模块视图单元测试（任务卡 T-0031）
 * 覆盖：
 * 1. 路由：4 条全部注册、两条根重定向、/managementinfo/index 的 skipMenuAuth 白名单标记、
 *    src/app/router.ts 仅 +1 import/+1 spread；
 * 2. LI-110①：模块与接口层源码零硬编码 192.168.3.247、零直调 axios/@/core/http，
 *    30 个端点全部经 resolveManagementUrl 环境变量化拼接（含未配置时空串回落）；
 * 3. LI-024/LI-110②：源码不含 vue-datepicker-local，日期控件统一 el-date-picker
 *    （value-format=YYYY-MM-DD）；
 * 4. LI-110③：列表页状态列 prop="types" 且 0→在建中 / 1→已完结；
 * 5. LI-110④：查询/重置/分页切换/页码跳转完整实现，查询参数浅拷贝不污染表单状态；
 * 6. 列表页全链路（查询/重置/跳页/新增/修改/删除/isScan 跳转）；
 * 7. 详情页外壳（页签切换、返回、isScan 只读）与 7 个子组件 CRUD 及联动计算全链路。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import type { DefineComponent } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { http } from '@/core/http'
import * as managementApi from '@/api/management'
import { managementRoutes } from '@/modules/management/routes'
import ManagementInfoListView from '@/modules/management/views/ManagementInfoListView.vue'
import ManagementDetailView from '@/modules/management/views/ManagementDetailView.vue'
import TenantInfoSection from '@/modules/management/components/TenantInfoSection.vue'
import UtilityFeeSection from '@/modules/management/components/UtilityFeeSection.vue'
import CarportSection from '@/modules/management/components/CarportSection.vue'
import RentRegisterSection from '@/modules/management/components/RentRegisterSection.vue'
import ParkingFeeStatSection from '@/modules/management/components/ParkingFeeStatSection.vue'
import ParkingCardSection from '@/modules/management/components/ParkingCardSection.vue'
import LeaseSurrenderSection from '@/modules/management/components/LeaseSurrenderSection.vue'
import { MANAGEMENT_TYPE } from '@/modules/management/types'

/* ------------------------------------------------------------------ 共享工具 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
/** 向上查找包含 package.json 的工程根目录 */
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const PROJECT_ROOT = findProjectRoot(HERE)
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/management')
const API_SRC = path.join(PROJECT_ROOT, 'src/api/management')
const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

/** 读取模块源码（源码级回归用） */
function readModuleSources(dir: string): Array<{ file: string; content: string }> {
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

/** 剥离单行/块/HTML 注释后再扫描，避免说明性注释误判 */
function stripComments(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

/** 非空非注释行数（对齐 ESLint max-lines skipBlankLines/skipComments 口径） */
function countEffectiveLines(source: string): number {
  const withoutBlock = source.replace(/\/\*[\s\S]*?\*\//g, '')
  return withoutBlock
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '' && !line.trim().startsWith('//')).length
}

const MODULE_SOURCES = [...readModuleSources(MODULE_SRC), ...readModuleSources(API_SRC)]

/** 按文案查找按钮 */
function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/**
 * 按文案查找表格行内按钮
 * Element Plus 对 fixed 列会在 .hidden-columns 隐藏容器渲染一份空 row 副本
 * （仅用于列宽测算，生产环境不可见），故行内按钮一律限定在 .el-table__row 内查找
 */
function findRowButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('.el-table__row button').find((item) => item.text().trim() === text)
}

/** 点击查询栏「查询」 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 点击查询栏「重置」 */
async function clickReset(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button:not(.el-button--primary)').trigger('click')
  await flushPromises()
}

/** 点击弹窗 footer 按钮 */
async function clickDialogButton(wrapper: ReturnType<typeof mount>, text: string) {
  const btn = wrapper
    .findAll('.el-dialog__footer button')
    .find((item) => item.text().trim() === text)
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await btn.trigger('click')
  await flushPromises()
}

/** 切换信息类型页签（jsdom 下 radio 点击不触发 change，按组件 change 事件断言） */
async function switchTypeTab(wrapper: ReturnType<typeof mount>, value: number) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  expect(group.exists(), '未找到信息类型页签组').toBe(true)
  ;(group.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'change',
    value
  )
  await flushPromises()
}

/** 经 v-model 入口设置弹窗内下拉值 */
async function setSelectValue(wrapper: ReturnType<typeof mount>, index: number, value: unknown) {
  const dialog = wrapper.find('.el-dialog')
  expect(dialog.exists(), '未找到弹窗').toBe(true)
  const select = dialog.findAllComponents({ name: 'ElSelect' })[index]
  expect(select, `未找到弹窗内下标 ${index} 的下拉框`).toBeTruthy()
  ;(select.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  await flushPromises()
}

/** 租客项目 mock 行 */
function projectRow(overrides: Record<string, unknown> = {}) {
  return {
    projectId: 'P-1001',
    projectNo: 'XM-001',
    projectName: '园区一期',
    types: '0',
    remarks: '重点项目',
    ...overrides
  }
}

/** 租户信息 mock 行（含合同历史字段与退租字段） */
function tenantRow(overrides: Record<string, unknown> = {}) {
  return {
    serialNumber: '9',
    UnitName: '甲公司',
    Contacts: '张三',
    ContactsPhone: '13800138000',
    ContractSigningTime: '2026-02-01 10:00:00',
    ContractExpirationDate: '2027-01-31',
    TenantArea: '120',
    TenantDeposit: '5000',
    DepositRefundable: '5000',
    SurrenderStatus: '办理中',
    ...overrides
  }
}

/** 创建含本模块路由的内存路由 */
function createTestRouter(): Router {
  return createRouter({ history: createMemoryHistory(), routes: managementRoutes })
}

/** 标准挂载选项 */
function mountOptions(router: Router) {
  return { global: { plugins: [ElementPlus, router] } }
}

/** 进入详情页（携带 projectId 与 isScan） */
async function gotoDetail(router: Router, query: Record<string, string> = {}) {
  await router.push({ path: '/management/index', query: { projectId: 'P-1001', ...query } })
  await router.isReady()
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
    data: [projectRow()],
    total: 1,
    pages: 1
  })
  vi.spyOn(managementApi, 'saveManagementProjectApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteManagementProjectApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectManagementTenantApi').mockResolvedValue({
    data: [tenantRow()],
    total: 1,
    pages: 1
  })
  vi.spyOn(managementApi, 'updateManagementTenantApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'importManagementTenantApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectWaterFeeApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectCarportApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectRentRegisterApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectParkingFeeStatApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectParkingCardApi').mockResolvedValue({ data: [], total: 0 })
  vi.spyOn(managementApi, 'insertParkingCardApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateParkingCardApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteParkingCardApi').mockResolvedValue({})
})

/* ================================================================== 一、路由 */

describe('T-0031 路由注册与白名单标记', () => {
  it('导出 4 条路由，路径/名称与任务卡 §2 逐条一致', () => {
    expect(managementRoutes).toHaveLength(4)
    expect(managementRoutes.map((route) => [route.path, route.name])).toEqual([
      ['/management', 'ManagementRoot'],
      ['/management/index', 'ManagementIndex'],
      ['/managementinfo', 'ManagementinfoRoot'],
      ['/managementinfo/index', 'Managementinfos']
    ])
  })

  it('/management 重定向至 /management/index（旧 router/management/index.js:6）', async () => {
    const router = createTestRouter()
    await router.push('/management')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/management/index')
    expect(router.currentRoute.value.name).toBe('ManagementIndex')
  })

  it('/managementinfo 重定向至 /managementinfo/index（旧 router/managementinfo/index.js:6）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/managementinfo/index')
    expect(router.currentRoute.value.name).toBe('Managementinfos')
  })

  it('/managementinfo/index 标记 skipMenuAuth（旧 ignoreAuthPage 白名单，任务卡 §2）', () => {
    const route = managementRoutes.find((item) => item.name === 'Managementinfos')
    expect(route?.meta).toMatchObject({ title: '租客信息管理', skipMenuAuth: true })
  })

  it('src/app/router.ts 仅新增 1 行 import 与 1 行展开注册', () => {
    const content = fs.readFileSync(ROUTER_FILE, 'utf-8')
    expect(content).toContain("import { managementRoutes } from '@/modules/management/routes'")
    expect(content).toContain('...managementRoutes')
    expect((content.match(/\.\.\.managementRoutes/g) ?? []).length).toBe(1)
  })
})

/* ================================================================== 二、源码级回归 */

describe('LI-110①/LI-024 源码级回归', () => {
  it('模块与接口层源码零硬编码 192.168.3.247（旧 26 处外部地址）', () => {
    const offenders = MODULE_SOURCES.filter((item) => item.content.includes('192.168.3.247'))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('模块与接口层源码零 vue-datepicker-local（旧 17 处未注册日期控件）', () => {
    const offenders = MODULE_SOURCES.filter((item) => item.content.includes('vue-datepicker-local'))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('页面与组件零直调 axios / @/core/http（D18 no-restricted-imports）', () => {
    const offenders = MODULE_SOURCES.filter((item) => {
      if (item.file.includes(`${path.sep}api${path.sep}management${path.sep}`)) return false
      return /from\s+'axios'/.test(item.content) || /@\/core\/http/.test(item.content)
    })
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('本卡新增/修改的所有源文件有效行数 ≤ 400（D18 max-lines）', () => {
    const files = fs.readdirSync(MODULE_SRC, { withFileTypes: true })
    expect(files.length).toBeGreaterThan(0)
    for (const item of MODULE_SOURCES) {
      const effective = countEffectiveLines(
        stripComments(fs.readFileSync(item.file, 'utf-8').replace(/<!--[\s\S]*?-->/g, ''))
      )
      expect(effective, `${item.file} 有效行数 ${effective}`).toBeLessThanOrEqual(400)
    }
  })
})

/* ================================================================== 三、接口契约 */

describe('接口契约：30 个端点环境变量化拼接（LI-110①）', () => {
  beforeEach(() => {
    // 还原真实接口实现（外层 beforeEach 已 mock 掉模块函数，此处需走真实实现以断言 http.post）
    vi.restoreAllMocks()
  })

  const cases: Array<[string, () => Promise<unknown>, string]> = [
    [
      'selectManagementProjectApi',
      () => managementApi.selectManagementProjectApi({ projectName: 'x', pageNo: 1, pageSize: 10 }),
      'management_select.php'
    ],
    [
      'saveManagementProjectApi',
      () =>
        managementApi.saveManagementProjectApi({
          projectId: '',
          projectNo: 'a',
          projectName: 'b',
          types: '0',
          remarks: ''
        }),
      'management_up.php'
    ],
    [
      'deleteManagementProjectApi',
      () => managementApi.deleteManagementProjectApi('P-1'),
      'management_delete.php'
    ],
    [
      'selectManagementTenantApi',
      () => managementApi.selectManagementTenantApi('P-1001'),
      'management_select1.php'
    ],
    [
      'updateManagementTenantApi',
      () => managementApi.updateManagementTenantApi({ UnitName: '甲公司' }),
      'management_update.php'
    ],
    [
      'selectElectricityFeeApi',
      () => managementApi.selectElectricityFeeApi('P-1001'),
      'management_consumption_select.php'
    ],
    [
      'insertElectricityFeeApi',
      () => managementApi.insertElectricityFeeApi({}),
      'management_consumption_insert.php'
    ],
    [
      'updateElectricityFeeApi',
      () => managementApi.updateElectricityFeeApi({}),
      'management_consumption_update.php'
    ],
    [
      'deleteElectricityFeeApi',
      () => managementApi.deleteElectricityFeeApi('7'),
      'management_consumption_delete.php'
    ],
    [
      'selectWaterFeeApi',
      () => managementApi.selectWaterFeeApi('P-1001'),
      'management_water_select.php'
    ],
    ['insertWaterFeeApi', () => managementApi.insertWaterFeeApi({}), 'management_water_insert.php'],
    ['updateWaterFeeApi', () => managementApi.updateWaterFeeApi({}), 'management_water_update.php'],
    [
      'deleteWaterFeeApi',
      () => managementApi.deleteWaterFeeApi('7'),
      'management_water_delete.php'
    ],
    [
      'selectCarportApi',
      () => managementApi.selectCarportApi('P-1001'),
      'management_car_select.php'
    ],
    ['insertCarportApi', () => managementApi.insertCarportApi({}), 'management_car_insert.php'],
    ['updateCarportApi', () => managementApi.updateCarportApi({}), 'management_car_update.php'],
    ['deleteCarportApi', () => managementApi.deleteCarportApi('7'), 'management_car_delete.php'],
    [
      'selectRentRegisterApi',
      () => managementApi.selectRentRegisterApi('P-1001'),
      'management_zjdj_select.php'
    ],
    [
      'insertRentRegisterApi',
      () => managementApi.insertRentRegisterApi({}),
      'management_zjdj_insert.php'
    ],
    [
      'updateRentRegisterApi',
      () => managementApi.updateRentRegisterApi({}),
      'management_zjdj_update.php'
    ],
    [
      'deleteRentRegisterApi',
      () => managementApi.deleteRentRegisterApi('7'),
      'management_zjdj_delete.php'
    ],
    [
      'selectParkingFeeStatApi',
      () => managementApi.selectParkingFeeStatApi('P-1001'),
      'management_parkingfees_select.php'
    ],
    [
      'insertParkingFeeStatApi',
      () => managementApi.insertParkingFeeStatApi({}),
      'management_parkingfees_insert.php'
    ],
    [
      'updateParkingFeeStatApi',
      () => managementApi.updateParkingFeeStatApi({}),
      'management_parkingfees_update.php'
    ],
    [
      'deleteParkingFeeStatApi',
      () => managementApi.deleteParkingFeeStatApi('7'),
      'management_parkingfees_delete.php'
    ],
    [
      'selectParkingCardApi',
      () => managementApi.selectParkingCardApi('P-1001'),
      'management_parking_select.php'
    ],
    [
      'insertParkingCardApi',
      () => managementApi.insertParkingCardApi({}),
      'management_parking_insert.php'
    ],
    [
      'updateParkingCardApi',
      () => managementApi.updateParkingCardApi({}),
      'management_parking_update.php'
    ],
    [
      'deleteParkingCardApi',
      () => managementApi.deleteParkingCardApi('7'),
      'management_parking_delete.php'
    ]
  ]

  it.each(cases)(
    '%s 走 POST /%s 且未配置环境变量时回落同源相对路径',
    async (_name, call, endpoint) => {
      vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')
      const spy = vi.spyOn(http, 'post').mockResolvedValue({ data: [] } as never)
      await call()
      expect(spy).toHaveBeenCalledWith(`/${endpoint}`, expect.anything())
      spy.mockRestore()
      vi.unstubAllEnvs()
    }
  )

  it('resolveManagementUrl：环境变量配置绝对地址时直连（含尾部斜杠归一）', async () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', 'https://legacy.example:443/')
    const spy = vi.spyOn(http, 'post').mockResolvedValue({ data: [] } as never)
    await managementApi.selectCarportApi('P-1001')
    expect(spy).toHaveBeenCalledWith(
      'https://legacy.example:443/management_car_select.php',
      'P-1001'
    )
    spy.mockRestore()
    vi.unstubAllEnvs()
  })

  it('resolveManagementUrl：未配置时返回同源相对路径（LI-110：默认空串走同源代理）', () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')
    expect(managementApi.resolveManagementUrl('management_up.php')).toBe('/management_up.php')
    vi.unstubAllEnvs()
  })

  it('select 类端点传裸 projectId、delete 类端点传裸主键（旧载荷形状零改动）', async () => {
    vi.stubEnv('VITE_MANAGEMENT_API_BASE_URL', '')
    const spy = vi.spyOn(http, 'post').mockResolvedValue({ data: [] } as never)
    await managementApi.selectWaterFeeApi('P-1001')
    expect(spy).toHaveBeenCalledWith('/management_water_select.php', 'P-1001')
    await managementApi.deleteWaterFeeApi('42')
    expect(spy).toHaveBeenCalledWith('/management_water_delete.php', '42')
    spy.mockRestore()
    vi.unstubAllEnvs()
  })
})

/* ================================================================== 四、列表页 */

describe('T-0031 视图：租客项目列表页（ManagementInfoListView，LI-110③④）', () => {
  it('首载按 projectName/pageNo/pageSize 查询并渲染状态列中文', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()

    expect(managementApi.selectManagementProjectApi).toHaveBeenCalledWith({
      projectName: '',
      pageNo: 1,
      pageSize: 10
    })
    const text = wrapper.text()
    expect(text).toContain('XM-001')
    expect(text).toContain('园区一期')
    expect(text).toContain('在建中')
    expect(text).toContain('重点项目')
    expect(text).not.toContain('已完结')
    wrapper.unmount()
  })

  it('types=1 时状态列展示「已完结」（LI-110③）', async () => {
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
      data: [projectRow({ types: '1' })],
      total: 1,
      pages: 1
    })
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('已完结')
    wrapper.unmount()
  })

  it('查询：携带关键字并重置 pageNo=1（LI-110④）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    await wrapper.find('.query-input input').setValue('园区二期')
    await clickSearch(wrapper)
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '园区二期',
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('重置：恢复初始条件并回第 1 页（LI-110④）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    await wrapper.find('.query-input input').setValue('园区二期')
    await clickReset(wrapper)
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('分页切换携带新 pageNo（LI-110④：旧 changeCurrPage 未定义）', async () => {
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
      data: [
        projectRow(),
        projectRow({ projectId: 'P-1002', projectNo: 'XM-002', projectName: '园区二期' })
      ],
      total: 25,
      pages: 3
    })
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    const pagination = wrapper.findComponent({ name: 'ElPagination' })
    expect(pagination.exists()).toBe(true)
    ;(pagination.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
      'current-change',
      2
    )
    await flushPromises()
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 2,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('页码跳转：跳转按钮携带目标页码（LI-110④：旧 goToCurrPage 未定义）', async () => {
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
      data: [projectRow()],
      total: 25,
      pages: 3
    })
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    const jumpInput = wrapper.findAll('.table-pagination input')[0]
    await jumpInput.setValue('3')
    await flushPromises()
    const jumpButton = findButton(wrapper, '跳转')
    expect(jumpButton?.attributes('disabled')).toBeUndefined()
    await jumpButton?.trigger('click')
    await flushPromises()
    expect(managementApi.selectManagementProjectApi).toHaveBeenLastCalledWith({
      projectName: '',
      pageNo: 3,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('页码跳转越界时按钮禁用', async () => {
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue({
      data: [projectRow()],
      total: 5,
      pages: 1
    })
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    await wrapper.findAll('.table-pagination input')[0].setValue('9')
    await flushPromises()
    expect(findButton(wrapper, '跳转')?.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('新增项目弹窗：空编号被拦截，保存提交四字段（任务卡 §6.1）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('项目编号不能为空')
    expect(managementApi.saveManagementProjectApi).not.toHaveBeenCalled()

    await wrapper.find('.el-dialog input').setValue('XM-009')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[1].setValue('园区九期')
    await flushPromises()
    await setSelectValue(wrapper, 0, '1')
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.saveManagementProjectApi).toHaveBeenCalledWith({
      projectId: '',
      projectNo: 'XM-009',
      projectName: '园区九期',
      types: '1',
      remarks: ''
    })
    wrapper.unmount()
  })

  it('修改项目弹窗回填行数据并携带 projectId', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    const modifyButton = findRowButton(wrapper, '修改')
    await modifyButton?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('XM-001')
    expect((inputs[1].element as HTMLInputElement).value).toBe('园区一期')
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.saveManagementProjectApi).toHaveBeenCalledWith({
      projectId: 'P-1001',
      projectNo: 'XM-001',
      projectName: '园区一期',
      types: '0',
      remarks: '重点项目'
    })
    wrapper.unmount()
  })

  it('删除：确认后传 { projectId } 并刷新（任务卡 §6.1）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    const deleteButton = findRowButton(wrapper, '删除')
    await deleteButton?.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(managementApi.deleteManagementProjectApi).toHaveBeenCalledWith('P-1001')
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('点项目名称跳详情页 isScan=true；点编辑跳 isScan=false（任务卡 §6.1）', async () => {
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    const nameButton = findRowButton(wrapper, '园区一期')
    await nameButton?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/management/index?projectId=P-1001&isScan=true'
    )
    await router.push('/managementinfo/index')
    await flushPromises()
    const editButton = findRowButton(wrapper, '编辑')
    await editButton?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/management/index?projectId=P-1001&isScan=false'
    )
    wrapper.unmount()
  })

  it('响应为数组直返时兼容渲染（任务卡 §6.1：兼容 data.data 或数组直接返回）', async () => {
    vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue([
      projectRow(),
      projectRow({ projectId: 'P-1002', projectNo: 'XM-002', projectName: '园区二期', types: '1' })
    ] as never)
    const router = createTestRouter()
    await router.push('/managementinfo/index')
    await router.isReady()
    const wrapper = mount(ManagementInfoListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('XM-002')
    expect(wrapper.text()).toContain('已完结')
    wrapper.unmount()
  })
})

/* ================================================================== 五、详情页外壳 */

describe('T-0031 视图：详情页外壳（ManagementDetailView）', () => {
  it('挂载按 projectId 查询租户信息并默认展示租户信息登记', async () => {
    const router = createTestRouter()
    await gotoDetail(router)
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    expect(managementApi.selectManagementTenantApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('合同历史记录')
    expect(wrapper.text()).toContain('甲公司')
    expect(findButton(wrapper, '保存')).toBeDefined()
    wrapper.unmount()
  })

  it('八个信息类型页签顺序对齐旧 Index.vue:6-13', async () => {
    const router = createTestRouter()
    await gotoDetail(router)
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    const labels = wrapper.findAll('.el-radio-button').map((item) => item.text().trim())
    expect(labels).toEqual([
      '租户信息登记',
      '电费登记',
      '水费登记',
      '车位登记',
      '租金登记',
      '停车费统计',
      '停车卡费用',
      '退租信息登记'
    ])
    wrapper.unmount()
  })

  it('页签切换渲染对应台账分区并懒加载列表', async () => {
    const router = createTestRouter()
    await gotoDetail(router)
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(managementApi.selectCarportApi).toHaveBeenCalledWith('P-1001')
    expect(wrapper.text()).toContain('车牌号')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.RENT)
    expect(managementApi.selectRentRegisterApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.PARKING_FEE_STAT)
    expect(managementApi.selectParkingFeeStatApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.PARKING_CARD)
    expect(managementApi.selectParkingCardApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.ELECTRICITY)
    expect(managementApi.selectElectricityFeeApi).toHaveBeenCalledWith('P-1001')
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.WATER)
    expect(managementApi.selectWaterFeeApi).toHaveBeenCalledWith('P-1001')
    wrapper.unmount()
  })

  it('返回列表跳 /managementinfo/index（旧 reback，Index.vue:2000-2005）', async () => {
    const router = createTestRouter()
    await gotoDetail(router)
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    await findButton(wrapper, '返回列表')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/managementinfo/index')
    wrapper.unmount()
  })

  it('isScan=true 时隐藏新增/保存类操作（任务卡 §6.2 只读模式）', async () => {
    const router = createTestRouter()
    await gotoDetail(router, { isScan: 'true' })
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    expect(findButton(wrapper, '保存')).toBeUndefined()
    expect(findButton(wrapper, '批量导入')).toBeUndefined()
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.CARPORT)
    expect(findButton(wrapper, '新增')).toBeUndefined()
    wrapper.unmount()
  })

  it('退租信息登记：查看态只读，编辑后可保存整行（type=6 查看 / type=10 编辑）', async () => {
    const router = createTestRouter()
    await gotoDetail(router)
    const wrapper = mount(ManagementDetailView, mountOptions(router))
    await flushPromises()
    await switchTypeTab(wrapper, MANAGEMENT_TYPE.SURRENDER_VIEW)
    expect(wrapper.text()).toContain('退租原因')
    expect(findButton(wrapper, '保存')).toBeUndefined()
    expect(findButton(wrapper, '编辑')).toBeDefined()

    await findButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    expect(findButton(wrapper, '保存')).toBeDefined()

    // 表单输入顺序：退租日期/办理状态/退款账户/押金应退/结清扣款/违约扣款/实际应退
    const inputs = wrapper.findAll('.surrender-form input')
    await inputs[4].setValue('800')
    await flushPromises()
    await inputs[5].setValue('200')
    await flushPromises()
    // 押金应退来自查询行（5000），实际应退金额 = 5000 - 800 - 200
    expect((inputs[6].element as HTMLInputElement).value).toBe('4000')

    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: '甲公司',
        SurrenderStatus: '办理中',
        UtilitySettlementDeduction: '800',
        BreachDeduction: '200',
        ActualRefundAmount: '4000'
      })
    )
    wrapper.unmount()
  })
})

/* ================================================================== 六、分区组件 */

describe('T-0031 视图：租户信息登记分区（TenantInfoSection）', () => {
  const mountSection = (overrides: Record<string, unknown> = {}) => {
    const router = createTestRouter()
    return mount(TenantInfoSection, {
      ...mountOptions(router),
      props: {
        projectId: 'P-1001',
        isScan: false,
        tenantRows: [tenantRow()],
        loading: false,
        ...overrides
      }
    })
  }

  it('表单按查询行回填且日期截取为 yyyy-MM-dd', async () => {
    const wrapper = mountSection()
    await flushPromises()
    const inputs = wrapper.findAll('.tenant-form input')
    const values = inputs.map((item) => (item.element as HTMLInputElement).value)
    expect(values).toContain('甲公司')
    expect(values).toContain('张三')
    expect(values).toContain('2026-02-01')
    wrapper.unmount()
  })

  it('保存提交整行（原始键 + 表单值）至 management_update.php（旧 onSubmit 语义）', async () => {
    const wrapper = mountSection()
    await flushPromises()
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        serialNumber: '9',
        UnitName: '甲公司',
        Contacts: '张三',
        TenantArea: '120',
        TenantDeposit: '5000',
        SurrenderStatus: '办理中'
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
    wrapper.unmount()
  })

  it('批量导入：非 Excel 文件被拦截，Excel 文件走 management_import.php', async () => {
    const wrapper = mountSection()
    await flushPromises()
    const upload = wrapper.findComponent({ name: 'ElUpload' })
    expect(upload.exists()).toBe(true)
    const rejected = await (
      upload.vm as unknown as {
        beforeUpload: (file: File) => Promise<boolean | void>
      }
    ).beforeUpload(new File(['x'], 'demo.txt', { type: 'text/plain' }))
    expect(rejected).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('仅支持 .xls / .xlsx 文件')
    expect(managementApi.importManagementTenantApi).not.toHaveBeenCalled()

    const accepted = await (
      upload.vm as unknown as {
        beforeUpload: (file: File) => Promise<boolean | void>
      }
    ).beforeUpload(new File(['x'], 'demo.xlsx', { type: 'application/vnd.ms-excel' }))
    await flushPromises()
    expect(accepted).toBe(false)
    expect(managementApi.importManagementTenantApi).toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('导入成功！')
    wrapper.unmount()
  })

  it('isScan=true 时无保存/导入按钮且输入禁用', async () => {
    const wrapper = mountSection({ isScan: true })
    await flushPromises()
    expect(findButton(wrapper, '保存')).toBeUndefined()
    expect(findButton(wrapper, '批量导入')).toBeUndefined()
    const disabled = wrapper.findAll('.tenant-form input').filter((item) => {
      const element = item.element as HTMLInputElement
      return element.disabled || element.readOnly
    })
    expect(disabled.length).toBeGreaterThan(0)
    wrapper.unmount()
  })

  it('合同历史记录表渲染查询响应全部行（旧 type=10 死表格的列定义复用）', async () => {
    const rows = [tenantRow(), tenantRow({ serialNumber: '10', UnitName: '乙公司' })]
    const wrapper = mountSection({ tenantRows: rows })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('合同历史记录')
    expect(text).toContain('乙公司')
    expect(text).toContain('统一社会信用代码')
    wrapper.unmount()
  })
})

describe('T-0031 视图：电费/水费分区（UtilityFeeSection）', () => {
  const mountSection = (feeKind: 'power' | 'water') => {
    const router = createTestRouter()
    return mount(UtilityFeeSection, {
      ...mountOptions(router),
      props: { projectId: 'P-1001', isScan: false, feeKind }
    })
  }

  it('电费：挂载查询列表，弹窗含 el-date-picker 与自动计算三项', async () => {
    const wrapper = mountSection('power')
    await flushPromises()
    expect(managementApi.selectElectricityFeeApi).toHaveBeenCalledWith('P-1001')
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.find('.el-dialog')
    expect(dialog.exists()).toBe(true)
    expect(dialog.findAllComponents({ name: 'ElDatePicker' }).length).toBe(2)
    expect(dialog.text()).toContain('电表第一次抄表时间')
    wrapper.unmount()
  })

  it('电费联动：表底数与单价变化自动带出用量/总余额/总结余（任务卡 §6.2.2）', async () => {
    const wrapper = mountSection('power')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    // 弹窗输入顺序：单位名称/联系人/户号/1月表底/6月表底/抄表时间×2/实用量/电费价格/总余额/总结余
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[3].setValue('100')
    await inputs[4].setValue('350')
    await flushPromises()
    await inputs[8].setValue('0.8')
    await flushPromises()
    const values = inputs.map((item) => (item.element as HTMLInputElement).value)
    expect(values).toContain('250')
    expect(values).toContain('200')
    wrapper.unmount()
  })

  it('电费新增：serialNumber 为空走 insert 且 code=projectId', async () => {
    const wrapper = mountSection('power')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[0].setValue('甲公司')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.insertElectricityFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    expect(managementApi.updateElectricityFeeApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('电费编辑：行回填后 serialNumber 非空走 update', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [
        {
          serialNumber: '7',
          UnitName: '甲公司',
          contacts: '张三',
          ContactsPhone: '360001',
          PowerStart: '100',
          PowerEnd: '350',
          PowerConsumptionCost: '0.8',
          Balance: '200',
          MonthBalance: '200',
          PowerStarttime: '2026-01-01 00:00:00',
          PowerEndtime: '2026-06-30 00:00:00'
        }
      ],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection('power')
    await flushPromises()
    const editButton = findRowButton(wrapper, '编辑')
    await editButton?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('7')
    expect((inputs[1].element as HTMLInputElement).value).toBe('甲公司')
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.updateElectricityFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        serialNumber: { value: '7', state: true },
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    wrapper.unmount()
  })

  it('电费删除：确认后传裸 serialNumber', async () => {
    vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue({
      data: [{ serialNumber: '7', UnitName: '甲公司' }],
      total: 1,
      pages: 1
    })
    const wrapper = mountSection('power')
    await flushPromises()
    const deleteButton = findRowButton(wrapper, '删除')
    await deleteButton?.trigger('click')
    await flushPromises()
    expect(managementApi.deleteElectricityFeeApi).toHaveBeenCalledWith('7')
    wrapper.unmount()
  })

  it('水费：查询水表接口且弹窗为水表字段（无表底数计算）', async () => {
    const wrapper = mountSection('water')
    await flushPromises()
    expect(managementApi.selectWaterFeeApi).toHaveBeenCalledWith('P-1001')
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.find('.el-dialog')
    expect(dialog.text()).toContain('水实用量（吨）')
    expect(dialog.text()).toContain('水表第一次抄表时间')
    expect(dialog.findAllComponents({ name: 'ElDatePicker' }).length).toBe(2)
    wrapper.unmount()
  })

  it('水费新增走 management_water_insert.php', async () => {
    const wrapper = mountSection('water')
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    // 水费弹窗输入顺序：单位名称/联系人/抄表时间×2/实用量/总余额/总结余
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[0].setValue('甲公司')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.insertWaterFeeApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    wrapper.unmount()
  })
})

describe('T-0031 视图：车位/租金/停车费统计/停车卡分区', () => {
  const mountSection = (component: unknown, props: Record<string, unknown>) => {
    const router = createTestRouter()
    return mount(component as DefineComponent, {
      ...mountOptions(router),
      props: { projectId: 'P-1001', isScan: false, ...props }
    })
  }

  it('车位登记：新增/编辑/删除全链路（serialNumber 判定端点）', async () => {
    const wrapper = mountSection(CarportSection, {})
    await flushPromises()
    expect(managementApi.selectCarportApi).toHaveBeenCalledWith('P-1001')
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[0].setValue('甲公司')
    await inputs[1].setValue('闽A12345')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.insertCarportApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: { value: '甲公司', state: true },
        CarNumber: { value: '闽A12345', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    wrapper.unmount()
  })

  it('租金登记：未收金额联动带出（任务卡 §3）', async () => {
    const wrapper = mountSection(RentRegisterSection, {})
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[2].setValue('10000')
    await inputs[3].setValue('3000')
    await flushPromises()
    const values = inputs.map((item) => (item.element as HTMLInputElement).value)
    expect(values).toContain('7000')
    wrapper.unmount()
  })

  it('租金登记：日期控件为 el-date-picker 且 value-format 为 YYYY-MM-DD（LI-024）', async () => {
    const wrapper = mountSection(RentRegisterSection, {})
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const pickers = wrapper.findAll('.el-dialog input')
    expect(pickers.length).toBeGreaterThanOrEqual(2)
    const dialog = wrapper.find('.el-dialog')
    const datePickers = dialog.findAllComponents({ name: 'ElDatePicker' })
    expect(datePickers.length).toBe(2)
    expect(datePickers[0].props('valueFormat')).toBe('YYYY-MM-DD')
    expect(datePickers[0].props('type')).toBe('date')
    wrapper.unmount()
  })

  it('停车费统计：月数与应缴金额联动（任务卡 §3）', async () => {
    const wrapper = mountSection(ParkingFeeStatSection, {})
    await flushPromises()
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const datePickers =
      wrapper.findAll('.el-dialog').at(0)?.findAllComponents({ name: 'ElDatePicker' }) ?? []
    expect(datePickers.length).toBe(4)
    ;(datePickers[1].vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
      'update:modelValue',
      '2026-01-01'
    )
    ;(datePickers[2].vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
      'update:modelValue',
      '2026-04-01'
    )
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    const values = inputs.map((item) => (item.element as HTMLInputElement).value)
    expect(values).toContain('3')
    wrapper.unmount()
  })

  it('停车卡费用：新增走 management_parking_insert.php', async () => {
    const wrapper = mountSection(ParkingCardSection, {})
    await flushPromises()
    expect(managementApi.selectParkingCardApi).toHaveBeenCalledWith('P-1001')
    await findButton(wrapper, '新增')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-dialog input')
    await inputs[1].setValue('甲公司')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(managementApi.insertParkingCardApi).toHaveBeenCalledWith(
      expect.objectContaining({
        Payer: { value: '甲公司', state: true },
        code: { value: 'P-1001', state: true }
      })
    )
    wrapper.unmount()
  })
})

describe('T-0031 视图：退租信息登记分区（LeaseSurrenderSection）', () => {
  const mountSection = (overrides: Record<string, unknown> = {}) => {
    const router = createTestRouter()
    return mount(LeaseSurrenderSection, {
      ...mountOptions(router),
      props: {
        projectId: 'P-1001',
        isScan: false,
        tenantRows: [tenantRow()],
        loading: false,
        editMode: false,
        ...overrides
      }
    })
  }

  it('查看态：无保存按钮，实际应退金额只读', async () => {
    const wrapper = mountSection()
    await flushPromises()
    expect(findButton(wrapper, '保存')).toBeUndefined()
    const actual = wrapper.findAll('.surrender-form input')[6]
    expect((actual.element as HTMLInputElement).disabled).toBe(true)
    wrapper.unmount()
  })

  it('编辑态：请求编辑/取消事件向上传递', async () => {
    const wrapper = mountSection()
    await flushPromises()
    await findButton(wrapper, '编辑')?.trigger('click')
    expect(wrapper.emitted('request-edit')).toBeTruthy()
    const editWrapper = mountSection({ editMode: true })
    await flushPromises()
    await findButton(editWrapper, '取消')?.trigger('click')
    expect(editWrapper.emitted('cancel-edit')).toBeTruthy()
    editWrapper.unmount()
    wrapper.unmount()
  })

  it('编辑态保存：仅合并退租字段，租户其余字段原样回传', async () => {
    const wrapper = mountSection({ editMode: true })
    await flushPromises()
    // 表单输入顺序：退租日期/办理状态/退款账户/押金应退/结清扣款/违约扣款/实际应退
    const inputs = wrapper.findAll('.surrender-form input')
    await inputs[4].setValue('800')
    await inputs[5].setValue('200')
    await flushPromises()
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(managementApi.updateManagementTenantApi).toHaveBeenCalledWith(
      expect.objectContaining({
        UnitName: '甲公司',
        Contacts: '张三',
        UtilitySettlementDeduction: '800',
        BreachDeduction: '200',
        ActualRefundAmount: '4000'
      })
    )
    expect(wrapper.emitted('saved')).toBeTruthy()
    wrapper.unmount()
  })

  it('isScan=true 时无编辑/保存按钮', async () => {
    const wrapper = mountSection({ isScan: true, editMode: true })
    await flushPromises()
    expect(findButton(wrapper, '编辑')).toBeUndefined()
    expect(findButton(wrapper, '保存')).toBeUndefined()
    wrapper.unmount()
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})
