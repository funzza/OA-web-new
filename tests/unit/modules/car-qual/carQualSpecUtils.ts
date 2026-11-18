/**
 * 车辆管理与企业资质管理模块视图单测共享工具（任务卡 T-0025 / T-0066）
 * 供 car-qual-views.spec.ts 与 car-qual-views-more.spec.ts 复用；
 * 本文件不被 vitest 收集（include 仅匹配 *.{test,spec}.ts）。
 *
 * T-0066 铁律②：本分片 6 处内联弹窗挂载属性清零后 OaDialog 默认 appendToBody=true，
 * el-dialog 经 Teleport 挂到 document.body，wrapper 作用域内查不到弹窗 DOM，
 * 故弹窗内断言一律面向 document.body / 组件实例
 * （手法同 tests/unit/modules/personal/schedule-edit-dialog.spec.ts）
 */

import { vi } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import * as carQualApi from '@/api/car-qual'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNum/pageSize/pages） */
export function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 创建最小内存路由（保证 router.push 可被断言） */
export function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/car/caruse', name: 'CarUseCondition', component: { render: () => null } },
      { path: '/car/carusedetail', name: 'CarUseDetail', component: { render: () => null } },
      { path: '/car/cartype', name: 'CarTypeConfig', component: { render: () => null } },
      { path: '/car/bmenter', name: 'CarBasicEnter', component: { render: () => null } },
      { path: '/car/bmdefend', name: 'CarBasicMaintain', component: { render: () => null } },
      { path: '/car/fbregist', name: 'CarFuelRegist', component: { render: () => null } },
      { path: '/car/fbsearch', name: 'CarFuelSearch', component: { render: () => null } },
      { path: '/qualInfo/index', name: 'QualInfoIndex', component: { render: () => null } },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

/** 附加挂载项（透传给 VTU mount 的挂载容器等配置） */
export interface MountExtra {
  attachTo?: HTMLElement
}

/** 标准挂载选项（注入 ElementPlus 与内存路由） */
export function mountOptions(extra: MountExtra = {}) {
  const router = createTestRouter()
  return { router, options: { global: { plugins: [ElementPlus, router] }, ...extra } }
}

/** 按文案查找按钮（视图工具栏按钮仍位于 wrapper 作用域内） */
export function findButtonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 组件内部实例的最小形状（用于 teleport 后经 DOM 元素反查组件实例） */
export interface VueComponentLike {
  type?: { name?: string }
  parent?: VueComponentLike | null
  props?: { valueFormat?: string }
  emit?: (event: string, ...args: unknown[]) => void
}

/** 经 DOM 元素向上查找目标组件实例（teleport 后 VTU 的 wrapper 组件查询不可达） */
export function findBodyComponentInstance(
  rootEl: Element,
  componentName: string
): VueComponentLike {
  const holder = rootEl as Element & { __vueParentComponent?: VueComponentLike | null }
  let instance = holder.__vueParentComponent
  while (instance) {
    if (instance.type?.name === componentName) return instance
    instance = instance.parent ?? null
  }
  throw new Error(`弹窗内未找到 ${componentName} 组件实例`)
}

/** 当前文档正文文本（含 Teleport 到 document.body 的弹窗文案） */
export function bodyText(): string {
  return document.body.textContent || ''
}

/** 取弹窗体内的 DOM 包装器（铁律②：弹窗内容已 Teleport 至 document.body） */
export function bodyDom(selector: string): DOMWrapper<Element> {
  const el = document.body.querySelector(selector)
  if (!el) throw new Error(`未找到弹窗元素: ${selector}`)
  return new DOMWrapper<Element>(el)
}

/** 弹窗体内第 index 个下拉根元素（顺序与模板书写顺序一致） */
export function bodySelect(index: number): Element {
  const el = document.body.querySelectorAll('.el-dialog__body .el-select')[index]
  if (!el) throw new Error(`未找到弹窗内第 ${index + 1} 个下拉`)
  return el
}

/** 弹窗体内第 index 个日期选择器根元素（el-date-picker 根类名为 el-date-editor） */
export function bodyDateEditor(index: number): Element {
  const el = document.body.querySelectorAll('.el-dialog__body .el-date-editor')[index]
  if (!el) throw new Error(`未找到弹窗内第 ${index + 1} 个日期选择器`)
  return el
}

/** teleport 后经 DOM 反查组件实例并派发 update:modelValue（等价于旧 wrapper.vm.$emit） */
export function emitBodyModelUpdate(rootEl: Element, componentName: string, value: unknown): void {
  findBodyComponentInstance(rootEl, componentName).emit?.('update:modelValue', value)
}

/** 点击查询栏「查询」 */
export async function clickSearch(wrapper: VueWrapper) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 点击查询栏「重置」 */
export async function clickReset(wrapper: VueWrapper) {
  await wrapper.find('.search-actions button.el-button:not(.el-button--primary)').trigger('click')
  await flushPromises()
}

/** 点击弹窗 footer 按钮（铁律②：footer 已 Teleport 至 document.body） */
export async function clickDialogButton(text: string) {
  const btn = Array.from(
    document.body.querySelectorAll<HTMLButtonElement>('.oa-dialog-footer button')
  ).find((item) => item.textContent?.trim() === text)
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  btn.click()
  await flushPromises()
}

/** 车辆使用汇总 mock 行 */
export const mockCarUseList = [
  {
    instId: 1001,
    carNo: '闽A12345',
    applyMan: '张三',
    applyTime: '2026-01-05 08:00:00',
    useTypeName: '正常使用',
    useReason: '出差',
    beginTime: '2026-01-06 09:00:00',
    endTime: '2026-01-07 20:00:00',
    miles: 200
  }
]

/** 车辆基础信息 mock 行 */
export const mockCarInfoList = [
  {
    carId: 66,
    carNo: '闽A12345',
    vin: 'LVSHFFAC9SF123456',
    engineNum: 'E123456',
    carTypeId: 88,
    carTypeName: '轿车',
    certNo: 'C123456',
    annualTime: '2026-01-05 00:00:00',
    maintenanceTime: '2026-02-06 00:00:00',
    insuranceTime: '2026-03-07 00:00:00',
    state: 1
  }
]

/** 车辆类型 mock 行 */
export const mockCarTypeList = [
  { carTypeId: 88, typeName: '轿车', createTime: '2026-01-01 10:00:00' }
]

/** 油费报销 mock 行 */
export const mockOilExpenseList = [
  { carNo: '闽A12345', regDate: '2026-01-05', amount: 500, balance: 200, staffName: '张三' }
]

/** 资质树 mock 数据 */
export const mockQualTree = {
  aptitudeId: 0,
  aptitudeName: '资质信息',
  subAptitudes: [
    {
      aptitudeId: 10,
      aptitudeName: '施工资质',
      aptitudeType: 1,
      upAptitudeId: 0,
      sort: 10,
      subAptitudes: [
        {
          aptitudeId: 101,
          aptitudeName: '专业类型A',
          aptitudeType: 2,
          upAptitudeId: 10,
          sort: 10,
          subAptitudes: []
        }
      ]
    }
  ]
}

/**
 * 安装本分片全部接口 mock（离线 fixture，不依赖真实后端，D19）
 * 需在各 spec 的 beforeEach 中调用
 */
export function installCarQualApiMocks(): void {
  vi.spyOn(carQualApi, 'listCarNoApi').mockResolvedValue(['闽A12345', '闽B67890'])
  vi.spyOn(carQualApi, 'pageCarUseApi').mockResolvedValue(page(mockCarUseList))
  vi.spyOn(carQualApi, 'exportCarUseApi').mockResolvedValue({ blob: new Blob(), filename: 'x.xls' })
  vi.spyOn(carQualApi, 'pageCarTypeApi').mockResolvedValue(page(mockCarTypeList))
  vi.spyOn(carQualApi, 'saveCarTypeApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'batchRemoveCarTypeApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'pageCarInfoApi').mockResolvedValue(page(mockCarInfoList))
  vi.spyOn(carQualApi, 'listCarTypeDropdownApi').mockResolvedValue([
    { carTypeId: 88, typeName: '轿车' }
  ])
  vi.spyOn(carQualApi, 'inputCarInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'updateCarInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'batchRemoveCarApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'enableCarApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'disableCarApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'downloadCarTemplateApi').mockResolvedValue({
    blob: new Blob(),
    filename: '车辆基础信息.xls'
  })
  vi.spyOn(carQualApi, 'importCarInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'exportCarInfoApi').mockResolvedValue({
    blob: new Blob(),
    filename: 'x.xls'
  })
  vi.spyOn(carQualApi, 'pageCarMaintainApi').mockResolvedValue(
    page([{ carId: 66, maintainType: 1, maintainDate: '2026-01-05', maintainFee: 200 }])
  )
  vi.spyOn(carQualApi, 'maintainCarApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'listCarVinApi').mockResolvedValue(['LVSHFFAC9SF123456'])
  vi.spyOn(carQualApi, 'listCarEngineNumApi').mockResolvedValue(['E123456'])
  vi.spyOn(carQualApi, 'listCarCertNoApi').mockResolvedValue(['C123456'])
  vi.spyOn(carQualApi, 'pageOilExpenseApi').mockResolvedValue(page(mockOilExpenseList))
  vi.spyOn(carQualApi, 'regOilExpenseApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'exportOilExpenseApi').mockResolvedValue({
    blob: new Blob(),
    filename: 'x.xls'
  })
  vi.spyOn(carQualApi, 'pageReimburseStaffApi').mockResolvedValue(
    page([{ staffId: 1001, staffName: '张三' }], 1)
  )
  vi.spyOn(carQualApi, 'getQualInfoTreeApi').mockResolvedValue(mockQualTree)
  vi.spyOn(carQualApi, 'listQualInfoByUpApi').mockImplementation(async (params) =>
    Number(params.upAptitudeId) === 10
      ? [
          {
            aptitudeId: 101,
            aptitudeName: '专业类型A',
            aptitudeType: 2,
            upAptitudeId: 10,
            sort: 10
          }
        ]
      : []
  )
  vi.spyOn(carQualApi, 'removeQualInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'saveQualInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'updateQualInfoApi').mockResolvedValue(undefined)
  vi.spyOn(carQualApi, 'getCarUseInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: '1001', wfTitle: '用车申请', importance: '1' },
    carUse: {
      applyManName: '张三',
      applyDate: '2026-01-05 08:00:00',
      useTypeName: '正常使用',
      carNo: '闽A12345',
      destination: '福州',
      beginTime: '2026-01-06 09:00:00',
      expectBackTime: '2026-01-07 18:00:00',
      endTime: '2026-01-07 20:00:00',
      beginMiles: '1000',
      endMiles: '1200',
      miles: '200',
      useReason: '出差'
    }
  })
  vi.spyOn(carQualApi, 'listCanUseCarApi').mockResolvedValue([{ carId: 66, carNo: '闽A12345' }])
}

/** 静默消息句柄与确认结果（用真实返回值形状替代 never 强转） */
export function installSilentMessages(): void {
  // Object.assign 手法同 tests/unit/modules/performance-v2-hr/progress-page.spec.ts:447-450
  const silentMessage = { close: () => undefined } as ReturnType<typeof ElMessage.warning>
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessage)
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessage)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessage)
  const confirmData = Object.assign('confirm' as const, { value: '', action: 'confirm' as const })
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(confirmData)
}

/** 清理上一用例残留的 Teleport 节点（铁律②：el-dialog/el-overlay 挂载于 document.body） */
export function clearTeleportNodes(): void {
  document.body
    .querySelectorAll('.el-dialog, .el-overlay, .el-message, .el-message-box, .el-popper')
    .forEach((el) => el.remove())
}

/** 供引用方复用 VTU 的 mount（避免各 spec 重复导入同一符号） */
export { mount, flushPromises }
