/**
 * 租客信息管理与园区经营台账模块视图单测共享工具（任务卡 T-0031，T-0069 加固）
 * 供 managementViews.spec.ts 与 managementSectionFlows.spec.ts 复用。
 *
 * 命名铁律：本文件严禁改成 spec 或 test 后缀——vitest 的 include 仅匹配
 * tests/unit 下的 test 与 spec 两类 TS 文件，故 .ts 后缀不会被当作测试文件收集；
 * 若改成 spec 后缀，import 方会把本文件的 describe 用例重复收集一遍
 * （已实测：A.spec 被 B.spec import 后，B 文件用例数 +1、beforeEach 双注册）。
 *
 * 覆盖内容：
 * - 工程根目录定位与模块源码读取（源码级回归：零硬编码地址/零未注册日期控件/零直调 axios）
 * - 含根路径占位的内存路由（消除初始 location 空路径 [Vue Router warn]）
 * - 面向 document.body 的弹窗断言工具（T-0069 铁律②：OaDialog 默认 teleport 至 body）
 * - 各分区挂载助手与离线 mock 数据（D19：不依赖真实后端）
 */

import { vi } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { http } from '@/core/http'
import { useAuthStore } from '@/stores/auth'
import * as managementApi from '@/api/management'
import type {
  ManagementLegacyFormPayload,
  ManagementProjectItem,
  ManagementProjectPayload,
  ManagementProjectQuery,
  ManagementTenantInfo
} from '@/api/management'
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

/** 供引用方复用 VTU 的 mount/flushPromises（避免各 spec 重复导入同一符号） */
export { mount, flushPromises }

/* ------------------------------------------------------------------ 工程根目录与源码 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const PROJECT_ROOT = (() => {
  let current = HERE
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return HERE
})()
export const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/management')
export const API_SRC = path.join(PROJECT_ROOT, 'src/api/management')
export const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

/** 剥离单行/块/HTML 注释（源码级回归扫描前先剥离，避免说明性文字误判） */
export function stripComments(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

/** 非空非注释行数（对齐 ESLint max-lines skipBlankLines/skipComments 口径） */
export function countEffectiveLines(source: string): number {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '' && !line.trim().startsWith('//')).length
}

/** 读取模块源码（源码级回归用） */
export function readModuleSources(dir: string): Array<{ file: string; content: string }> {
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

export const MODULE_SOURCES = [...readModuleSources(MODULE_SRC), ...readModuleSources(API_SRC)]

/* ------------------------------------------------------------------ 路由与挂载 */

/** 测试路由根路径占位组件（初始 location 为空串，缺根路径会触发无匹配告警） */
const RouteStub = { name: 'RouteStub', render: () => null }

/** 创建含本模块路由与根路径占位的内存路由（预置父菜单权供 beforeEnter 放行） */
export function createTestRouter(): Router {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()
  authStore.authMenuList = [
    { menuId: 1, menuName: '租客信息管理', menuUrl: '/managementinfo/index', state: 1 }
  ]
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      ...managementRoutes,
      { path: '/auth/noauth', component: RouteStub },
      { path: '/', component: RouteStub }
    ]
  })
}

/** 标准挂载选项 */
export function mountOptions(router: Router) {
  return { global: { plugins: [ElementPlus, router] } }
}

/** 按文案查找按钮 */
export function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/**
 * 按文案查找表格行内按钮
 * Element Plus 对 fixed 列会在 .hidden-columns 隐藏容器渲染一份空 row 副本
 * （仅用于列宽测算，生产环境不可见），故行内按钮一律限定在 .el-table__row 内查找
 */
export function findRowButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('.el-table__row button').find((item) => item.text().trim() === text)
}

/** 切换信息类型页签（jsdom 下 radio 点击不触发 change，按组件 change 事件断言） */
export async function switchTypeTab(wrapper: VueWrapper, value: number) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  if (!group.exists()) throw new Error('未找到信息类型页签组')
  group.vm.$emit('change', value)
  await flushPromises()
}

/**
 * 各分区组件挂载 props（键均取自真实组件 props，类型精确，避免索引签名兜底）
 * 覆盖：UtilityFeeSection(feeKind)、TenantInfoSection/LeaseSurrenderSection(tenantRows/loading/editMode)
 */
export type SectionMountProps = {
  projectId?: string
  isScan?: boolean
  feeKind?: 'power' | 'water'
  tenantRows?: ManagementTenantInfo[]
  loading?: boolean
  editMode?: boolean
}

/** TenantInfoSection 挂载覆盖项（真实 props 子集） */
export type TenantSectionOverrides = Partial<{
  tenantRows: ManagementTenantInfo[]
  loading: boolean
  isScan: boolean
}>

/** LeaseSurrenderSection 挂载覆盖项（真实 props 子集） */
export type SurrenderSectionOverrides = TenantSectionOverrides & { editMode?: boolean }

/** 挂载分区组件（projectId/isScan 默认值 + 分区特有 props） */
export function mountSection(component: Component, props: SectionMountProps = {}) {
  return mount(component, {
    ...mountOptions(createTestRouter()),
    props: { projectId: 'P-1001', isScan: false, ...props }
  })
}

/** 挂载列表页并完成首载 */
export async function mountListPage() {
  const router = createTestRouter()
  await router.push('/managementinfo/index')
  await router.isReady()
  const wrapper = mount(ManagementInfoListView, mountOptions(router))
  await flushPromises()
  return { router, wrapper }
}

/** 挂载详情页外壳并完成首载 */
export async function mountDetail(query: Record<string, string> = {}) {
  const router = createTestRouter()
  await router.push({ path: '/management/index', query: { projectId: 'P-1001', ...query } })
  await router.isReady()
  const wrapper = mount(ManagementDetailView, mountOptions(router))
  await flushPromises()
  return { router, wrapper }
}

/** 各业务分区组件（铁律② 挂载点与分区全链路复用） */
export const SECTION_COMPONENTS = {
  listView: ManagementInfoListView,
  tenant: TenantInfoSection,
  utility: UtilityFeeSection,
  carport: CarportSection,
  rent: RentRegisterSection,
  parkingFeeStat: ParkingFeeStatSection,
  parkingCard: ParkingCardSection,
  surrender: LeaseSurrenderSection
}

/** 信息类型页签取值（旧 handleType 实参） */
export { MANAGEMENT_TYPE }

/* ------------------------------------------ 弹窗断言（铁律②：teleport 至 document.body） */

/** 组件内部实例最小形状（teleport 后经 DOM 元素反查组件实例） */
interface VueComponentLike {
  type?: { name?: string }
  parent?: VueComponentLike | null
  emit?: (event: string, ...args: unknown[]) => void
}

/** teleport 后的弹窗根节点：内容在 document.body，wrapper 内查不到 */
export function bodyDialog(): Element {
  const el = document.body.querySelector('.el-dialog')
  if (!el) throw new Error('未找到已挂载弹窗')
  return el
}

/** 弹窗体内全部 input（按模板书写顺序） */
export function bodyInputs(): HTMLInputElement[] {
  return Array.from(bodyDialog().querySelectorAll<HTMLInputElement>('input'))
}

/** 弹窗体内按选择器取第 index 个元素（下拉 .el-select / 日期 .el-date-editor） */
export function bodyNth(selector: string, index: number): Element {
  const el = bodyDialog().querySelectorAll(selector)[index]
  if (!el) throw new Error(`未找到弹窗元素 ${selector}[${index}]`)
  return el
}

/** 经 DOM 反查组件实例并派发 update:modelValue（等价旧 wrapper.vm.$emit） */
export function emitBodyModelUpdate(rootEl: Element, componentName: string, value: unknown): void {
  const holder = rootEl as Element & { __vueParentComponent?: VueComponentLike | null }
  let instance = holder.__vueParentComponent
  while (instance) {
    if (instance.type?.name === componentName) {
      instance.emit?.('update:modelValue', value)
      return
    }
    instance = instance.parent ?? null
  }
  throw new Error(`弹窗内未找到 ${componentName} 组件实例`)
}

/** 设置弹窗体内第 index 个输入框值（原生 setValue 驱动 v-model） */
export async function setBodyInput(index: number, value: string) {
  const inputs = bodyInputs()
  if (inputs.length <= index) throw new Error(`弹窗输入框数量不足 ${index + 1}`)
  await new DOMWrapper(inputs[index]).setValue(value)
}

/** 点击弹窗 footer 按钮 */
export async function clickDialogButton(text: string) {
  const btn = Array.from(
    bodyDialog().querySelectorAll<HTMLButtonElement>('.el-dialog__footer button')
  ).find((item) => item.textContent?.trim() === text)
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  btn.click()
  await flushPromises()
}

/** 清理上一用例残留的 Teleport 节点（el-dialog/el-overlay 挂载于 document.body） */
export function clearTeleportNodes() {
  document.body
    .querySelectorAll('.el-dialog, .el-overlay, .el-message, .el-message-box, .el-popper')
    .forEach((el) => el.remove())
}

/** 点击查询栏「查询」/「重置」 */
export async function clickSearch(wrapper: VueWrapper) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

export async function clickReset(wrapper: VueWrapper) {
  await wrapper.find('.search-actions button.el-button:not(.el-button--primary)').trigger('click')
  await flushPromises()
}

/* ------------------------------------------------------------------ mock 数据 */

/** 静默消息句柄与确认结果（用真实返回值形状替代 never 强转） */
const silentMessage = { close: () => undefined } as ReturnType<typeof ElMessage.warning>
const confirmResult = Object.assign('confirm' as const, { value: '', action: 'confirm' as const })

/** 租客项目 mock 行 */
export function projectRow(overrides: Partial<ManagementProjectItem> = {}) {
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
export function tenantRow(overrides: Partial<ManagementTenantInfo> = {}) {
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

export const PROJECT_PAGE = { data: [projectRow()], total: 1, pages: 1 }
export const TENANT_PAGE = { data: [tenantRow()], total: 1, pages: 1 }
export const EMPTY_PAGE = { data: [], total: 0 }

/** 接口契约占位参数（端点回归仅关注 URL 与 POST，参数取各端点合法形状） */
export const PROJECT_QUERY: ManagementProjectQuery = { projectName: 'x', pageNo: 1, pageSize: 10 }
export const PROJECT_PAYLOAD: ManagementProjectPayload = {
  projectId: '',
  projectNo: 'a',
  projectName: 'b',
  types: '0',
  remarks: ''
}
export const TENANT_PAYLOAD: ManagementTenantInfo = { UnitName: '甲公司' }
export const LEDGER: ManagementLegacyFormPayload = {}

/** 静默 ElMessage / ElMessageBox（避免用例输出噪音，返回值形状与真实一致） */
export function installSilentMessages() {
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessage)
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessage)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessage)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(confirmResult)
}

/** 安装本模块全部接口 mock（离线 fixture，D19：不依赖真实后端） */
export function installManagementApiMocks() {
  vi.spyOn(managementApi, 'selectManagementProjectApi').mockResolvedValue(PROJECT_PAGE)
  vi.spyOn(managementApi, 'saveManagementProjectApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteManagementProjectApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectManagementTenantApi').mockResolvedValue(TENANT_PAGE)
  vi.spyOn(managementApi, 'updateManagementTenantApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'importManagementTenantApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectElectricityFeeApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteElectricityFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectWaterFeeApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteWaterFeeApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectCarportApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteCarportApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectRentRegisterApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteRentRegisterApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectParkingFeeStatApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteParkingFeeStatApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'selectParkingCardApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(managementApi, 'insertParkingCardApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'updateParkingCardApi').mockResolvedValue({})
  vi.spyOn(managementApi, 'deleteParkingCardApi').mockResolvedValue({})
}

/** http.post 间谍（接口契约回归用；post 泛型默认为 unknown，故可直接给普通对象） */
export function spyHttpPost(value: unknown = { data: [] }) {
  return vi.spyOn(http, 'post').mockResolvedValue(value)
}
