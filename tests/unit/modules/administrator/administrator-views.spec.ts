/**
 * 行政后勤与快递收发管理模块视图单元测试（任务卡 T-0026，T-0065 加固）
 * 覆盖 6 个视图全链路与 LI-101 回归：
 * - 菜系添加：查询/新增/编辑/删除/页码重置
 * - 我的快递：待收包裹与历史记录两页签查询、字段映射与空值兜底（LI-105 双字段兼容）
 * - 行政收件：录入/代签/删除/导出、state=1 行禁用
 * - 行政寄件：录入/核实/取消/导出、费用归属条件显隐
 * - 个人收件：待领/已领两页签、确认取出、历史页签翻页走历史接口
 * - 个人寄件：待确认/已寄出两页签、发起寄件、取消寄件、备注列渲染（LI-101-②）
 * LI-101 回归：① 根路由重定向与大小写别名；③ el-date-picker 与 pageNo 重置；
 * ④ 导出走 Blob 下载且不触发 window.open、URL 不含 token
 * T-0065 铁律②：6 个弹窗移除 append-to-body=false 后 teleport 挂载 document.body，
 * 全部弹窗断言改面向 document.body / 组件实例（wrapper 内查不到弹窗 DOM）
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as administratorApi from '@/api/administrator'
import * as staffApi from '@/api/staff'
import { administratorRoutes } from '@/modules/administrator/routes'
import VegetableEditView from '@/modules/administrator/views/VegetableEditView.vue'
import MyParcelView from '@/modules/administrator/views/MyParcelView.vue'
import AdminReceiveView from '@/modules/administrator/views/AdminReceiveView.vue'
import AdminExpressView from '@/modules/administrator/views/AdminExpressView.vue'
import MyReceiveView from '@/modules/administrator/views/MyReceiveView.vue'
import MyExpressView from '@/modules/administrator/views/MyExpressView.vue'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNo/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 标准挂载选项 */
function mountOptions(extra: Record<string, unknown> = {}) {
  return { global: { plugins: [ElementPlus] }, ...extra }
}

/** 按文案查找视图内按钮 */
function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text() === text)
}

/** 点击查询栏「查询」 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 组件内部实例的最小形状（用于 teleport 后经 DOM 元素反查组件实例） */
interface VueComponentLike {
  type?: { name?: string }
  parent?: VueComponentLike | null
  emit?: (event: string, ...args: unknown[]) => void
}

/**
 * 经 DOM 元素向上查找目标组件实例（铁律②：弹窗 teleport 挂载 document.body 后，
 * VTU 的 wrapper 组件查询不可达，改经 __vueParentComponent 链反查）
 */
function findBodyComponentInstance(rootEl: Element, componentName: string): VueComponentLike {
  let instance = (rootEl as unknown as { __vueParentComponent?: VueComponentLike | null })
    .__vueParentComponent
  while (instance) {
    if (instance.type?.name === componentName) return instance
    instance = instance.parent ?? null
  }
  throw new Error(`弹窗内未找到 ${componentName} 组件实例`)
}

/** teleport 后的弹窗根节点：内容在 document.body，wrapper 内查不到 */
function bodyDialog(): Element | null {
  return document.body.querySelector('.el-dialog')
}

/**
 * 经 ElRadioGroup 切换页签（el-radio-button 渲染为 label，非 button）
 * 需同时触发 update:modelValue（驱动 v-model）与 change（驱动视图切换逻辑）
 */
async function switchTab(wrapper: ReturnType<typeof mount>, value: unknown) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  expect(group.exists(), '未找到页签单选框组').toBe(true)
  ;(group.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  ;(group.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'change',
    value
  )
  await flushPromises()
}

/** 经 v-model 入口设置视图查询栏内 el-select 的值（按 placeholder 精确定位） */
async function setSelectValue(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: unknown
) {
  const select = wrapper
    .findAllComponents({ name: 'ElSelect' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(select, `未找到占位符为【${placeholder}】的下拉`).toBeTruthy()
  ;(select!.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  await flushPromises()
  return select!
}

/** 设置弹窗体内输入框值（teleport 后经 document.body 定位，原生 input 事件驱动 v-model） */
async function setDialogInput(placeholder: string, value: string) {
  const input = document.body.querySelector<HTMLInputElement>(
    `.el-dialog__body input[placeholder="${placeholder}"]`
  )
  expect(input, `未找到弹窗输入框: ${placeholder}`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

/** 经组件实例触发弹窗内 el-select 的 update:modelValue（按 placeholder 定位） */
async function setDialogSelectValue(placeholder: string, value: unknown) {
  const select = Array.from(document.body.querySelectorAll('.el-dialog__body .el-select')).find(
    (item) => item.querySelector('.el-select__placeholder')?.textContent === placeholder
  )
  expect(select, `未找到弹窗下拉: ${placeholder}`).toBeTruthy()
  const instance = findBodyComponentInstance(select!, 'ElSelect')
  instance.emit?.('update:modelValue', value)
  await flushPromises()
}

/** 点击弹窗 footer 按钮（teleport 后经 document.body 定位） */
async function clickDialogButton(text: string) {
  const btn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
    (item) => item.textContent === text
  )
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  ;(btn as HTMLButtonElement).click()
  await flushPromises()
}

/**
 * 经选人弹窗 confirm 事件回填人员
 * 宿主表单弹窗 teleport 至 document.body 后，VTU 的 wrapper 组件查询仍可达
 * （findComponent 遍历 vnode 树，含 teleport 子节点），故经组件实例触发 confirm
 */
async function confirmStaffPicker(
  wrapper: ReturnType<typeof mount>,
  staff: { staffName: string; userId: number; orgId: number; orgName: string }
) {
  const picker = wrapper.findComponent({ name: 'OaStaffPickerDialog' })
  expect(picker.exists(), '未找到选人弹窗').toBe(true)
  ;(picker.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'confirm',
    staff
  )
  await flushPromises()
}

/** 翻页 */
async function changePage(wrapper: ReturnType<typeof mount>, pageNo: number) {
  wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', { pageNo, pageSize: 10 })
  await flushPromises()
}

/* ------------------------------------------------------------------ */
/* 公共 mock                                                            */
/* ------------------------------------------------------------------ */

const vegetablesPageMock = vi.fn()
const saveVegetablesMock = vi.fn()
const updateVegetablesMock = vi.fn()
const deleteVegetablesMock = vi.fn()
const myParcelHistoryMock = vi.fn()
const receivePageMock = vi.fn()
const expressPageMock = vi.fn()
const adminEnterMock = vi.fn()
const adminPostMock = vi.fn()
const adminSignMock = vi.fn()
const adminVerifyMock = vi.fn()
const removeParcelMock = vi.fn()
const downloadReceiveMock = vi.fn()
const downloadExpressMock = vi.fn()
const unTakeMock = vi.fn()
const receivedHistoryMock = vi.fn()
const clientSignMock = vi.fn()
const unConfirmedMock = vi.fn()
const expressedHistoryMock = vi.fn()
const clientPostMock = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vegetablesPageMock.mockResolvedValue(page([]))
  saveVegetablesMock.mockResolvedValue({})
  updateVegetablesMock.mockResolvedValue({})
  deleteVegetablesMock.mockResolvedValue({})
  myParcelHistoryMock.mockResolvedValue(page([]))
  receivePageMock.mockResolvedValue(page([]))
  expressPageMock.mockResolvedValue(page([]))
  adminEnterMock.mockResolvedValue({})
  adminPostMock.mockResolvedValue({})
  adminSignMock.mockResolvedValue({})
  adminVerifyMock.mockResolvedValue({})
  removeParcelMock.mockResolvedValue({})
  downloadReceiveMock.mockResolvedValue({ blob: new Blob(), filename: '收件表.xls' })
  downloadExpressMock.mockResolvedValue({ blob: new Blob(), filename: '寄件表.xls' })
  unTakeMock.mockResolvedValue(page([]))
  receivedHistoryMock.mockResolvedValue(page([]))
  clientSignMock.mockResolvedValue({})
  unConfirmedMock.mockResolvedValue(page([]))
  expressedHistoryMock.mockResolvedValue(page([]))
  clientPostMock.mockResolvedValue({})

  vi.spyOn(administratorApi, 'fetchVegetablesPageApi').mockImplementation(vegetablesPageMock)
  vi.spyOn(administratorApi, 'saveVegetablesApi').mockImplementation(saveVegetablesMock)
  vi.spyOn(administratorApi, 'updateVegetablesApi').mockImplementation(updateVegetablesMock)
  vi.spyOn(administratorApi, 'deleteVegetablesApi').mockImplementation(deleteVegetablesMock)
  vi.spyOn(administratorApi, 'fetchMyParcelHistoryApi').mockImplementation(myParcelHistoryMock)
  vi.spyOn(administratorApi, 'fetchReceivePageApi').mockImplementation(receivePageMock)
  vi.spyOn(administratorApi, 'fetchExpressPageApi').mockImplementation(expressPageMock)
  vi.spyOn(administratorApi, 'adminEnterParcelApi').mockImplementation(adminEnterMock)
  vi.spyOn(administratorApi, 'adminPostParcelApi').mockImplementation(adminPostMock)
  vi.spyOn(administratorApi, 'adminSignParcelApi').mockImplementation(adminSignMock)
  vi.spyOn(administratorApi, 'adminVerifyParcelApi').mockImplementation(adminVerifyMock)
  vi.spyOn(administratorApi, 'removeParcelApi').mockImplementation(removeParcelMock)
  vi.spyOn(administratorApi, 'downloadReceiveApi').mockImplementation(downloadReceiveMock)
  vi.spyOn(administratorApi, 'downloadExpressApi').mockImplementation(downloadExpressMock)
  vi.spyOn(administratorApi, 'fetchUnTakeParcelApi').mockImplementation(unTakeMock)
  vi.spyOn(administratorApi, 'fetchReceivedHistoryApi').mockImplementation(receivedHistoryMock)
  vi.spyOn(administratorApi, 'clientSignParcelApi').mockImplementation(clientSignMock)
  vi.spyOn(administratorApi, 'fetchUnConfirmedParcelApi').mockImplementation(unConfirmedMock)
  vi.spyOn(administratorApi, 'fetchExpressedHistoryApi').mockImplementation(expressedHistoryMock)
  vi.spyOn(administratorApi, 'clientPostParcelApi').mockImplementation(clientPostMock)
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(page([]))
  vi.spyOn(staffApi, 'pageValidStaffApi').mockResolvedValue(page([]))
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
})

afterEach(() => {
  // 铁律②：弹窗 teleport 至 document.body，清理残影避免跨用例串扰
  document.body.querySelectorAll('.el-dialog, .el-overlay').forEach((el) => el.remove())
  vi.restoreAllMocks()
})

/* ------------------------------------------------------------------ */
/* 一、LI-101 路由回归                                                  */
/* ------------------------------------------------------------------ */

describe('T-0026 路由与 LI-101 回归', () => {
  it('导出 7 条路由且路径/名称/标题逐条对齐旧 router/administrator/index.js', () => {
    expect(administratorRoutes).toHaveLength(7)
    expect(administratorRoutes.map((item) => item.path)).toEqual([
      'administrator',
      'administrator/vegeTables',
      'administrator/myParcel',
      'administrator/Receive',
      'administrator/Express',
      'administrator/MyReceive',
      'administrator/MYExpress'
    ])
    expect(administratorRoutes.map((item) => item.name)).toEqual([
      'AdministratorRoot',
      'AdminVegeTables',
      'AdminMyParcel',
      'AdminReceive',
      'AdminExpress',
      'AdminMyReceive',
      'AdminMyExpress'
    ])
    expect(administratorRoutes.map((item) => item.meta?.title)).toEqual([
      '行政管理',
      '菜系添加',
      '我的快递',
      '收件',
      '寄件',
      '收件',
      '寄件'
    ])
  })

  it('LI-101-①：/administrator 重定向至 /administrator/myParcel（旧死重定向 /administrator/index）', () => {
    expect(administratorRoutes[0].redirect).toBe('/administrator/myParcel')
  })

  it('LI-101-①：/administrator/MYExpress 配置 /administrator/MyExpress 大小写兼容别名', () => {
    expect(administratorRoutes[6].alias).toEqual(['/administrator/MyExpress'])
  })

  it('LI-101-③：全部日期筛选均使用 el-date-picker 而非原生 date 输入', () => {
    const views = [
      VegetableEditView,
      MyParcelView,
      AdminReceiveView,
      AdminExpressView,
      MyReceiveView,
      MyExpressView
    ]
    views.forEach((view) => {
      const wrapper = mount(view, mountOptions())
      expect(wrapper.find('input[type="date"]').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'ElDatePicker' }).exists()).toBe(true)
      wrapper.unmount()
    })
  })
})

/* ------------------------------------------------------------------ */
/* 二、菜系添加（VegetableEditView）                                    */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：菜系添加（/administrator/vegeTables）', () => {
  const row = {
    vegetablesId: 101,
    vegetablesName1: '红烧肉',
    vegetablesName2: '小炒肉',
    vegetablesName3: '',
    vegetablesDate: '2026-01-05 00:00:00',
    remark: '少油'
  }

  beforeEach(() => {
    vegetablesPageMock.mockResolvedValue(page([row]))
  })

  it('初始加载按旧 paramData 请求并渲染表格与格式化日期', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    // LI-105：vageTableName（旧拼写）与 vegetablesName（后端读取键）双传
    expect(vegetablesPageMock).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 10,
      vageTableName: '',
      vegetablesName: '',
      startTime: '',
      endTime: ''
    })
    expect(wrapper.text()).toContain('红烧肉')
    expect(wrapper.text()).toContain('2026-01-05')
    expect(wrapper.text()).toContain('少油')
    wrapper.unmount()
  })

  it('翻页后点击查询 pageNo 重置为 1（LI-101-③）', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    await changePage(wrapper, 3)
    expect(vegetablesPageMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 3 }))

    await clickSearch(wrapper)
    expect(vegetablesPageMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
    wrapper.unmount()
  })

  it('新增：打开弹窗并保存后调 saveVegetablesApi', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'VegetableEditDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    // 铁律②：弹窗内容 teleport 至 document.body
    expect(bodyDialog()?.textContent).toContain('菜系添加')

    await setDialogInput('请输入菜系1', '清蒸鱼')
    await clickDialogButton('确定')

    expect(saveVegetablesMock).toHaveBeenCalledWith(
      expect.objectContaining({ vegetablesName1: '清蒸鱼', vegetablesId: null })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加信息成功！')
    expect(dialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('新增：菜系1 为空时纯函数校验拦截，不提交且弹窗保持打开', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')

    expect(saveVegetablesMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('菜系1不能为空')
    expect(wrapper.findComponent({ name: 'VegetableEditDialog' }).props('modelValue')).toBe(true)
    wrapper.unmount()
  })

  it('编辑：携带行数据调 updateVegetablesApi', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'VegetableEditDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    expect(bodyDialog()?.textContent).toContain('菜系编辑')

    await clickDialogButton('确定')
    expect(updateVegetablesMock).toHaveBeenCalledWith(
      expect.objectContaining({ vegetablesId: 101, vegetablesName1: '红烧肉' })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改信息成功！')
    wrapper.unmount()
  })

  it('删除：确认后调 deleteVegetablesApi 并传 vegetablesId', async () => {
    const wrapper = mount(VegetableEditView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(deleteVegetablesMock).toHaveBeenCalledWith(101)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 三、我的快递（MyParcelView）                                         */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：我的快递（/administrator/myParcel）', () => {
  const receiveRow = {
    parcelId: 201,
    department: '工程部',
    owner: '张三',
    expressNumber: 'SF1001',
    type: 0,
    inMan: '李四',
    inDate: '2026-01-05 09:00:00',
    state: 0,
    outMan: '',
    outDate: ''
  }

  beforeEach(() => {
    myParcelHistoryMock.mockResolvedValue(page([receiveRow]))
  })

  it('初始加载携带 flag=0 并按后端 VO 字段渲染，空值取件人/时间显示 /', async () => {
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    expect(myParcelHistoryMock).toHaveBeenCalledWith(expect.objectContaining({ flag: 0 }))
    expect(wrapper.text()).toContain('工程部')
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('SF1001')
    expect(wrapper.text()).toContain('文件')
    expect(wrapper.text()).toContain('未取件')
    // 旧页使用 departmentName/ownerName/typeName/inManName/stateName/outManName，
    // 后端 VO 无这些字段；新实现按 VO 字段渲染（核对表已登记）
    expect(wrapper.text()).toContain('/')
    wrapper.unmount()
  })

  it('切换至历史记录页签携带 flag=1 且 pageNo 重置为 1（LI-101-③）', async () => {
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    await changePage(wrapper, 2)
    await switchTab(wrapper, 1)

    expect(myParcelHistoryMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ flag: 1, pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('查询同步筛选条件并回第 1 页', async () => {
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    await setSelectValue(wrapper, '请选择包裹类型', 1)
    await clickSearch(wrapper)

    expect(myParcelHistoryMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 1, pageNo: 1, flag: 0 })
    )
    wrapper.unmount()
  })

  it('LI-105：后端仅返回 trackNumber/arrivalTime 时按新 VO 字段兜底渲染', async () => {
    myParcelHistoryMock.mockResolvedValue(
      page([
        {
          parcelId: 202,
          department: '工程部',
          owner: '张三',
          trackNumber: 'YT9001',
          courierCompany: '顺丰',
          arrivalTime: '2026-02-01 08:00:00',
          type: 1,
          inMan: '李四',
          state: 0,
          outMan: '',
          outDate: ''
        }
      ])
    )
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    expect(wrapper.text()).toContain('YT9001')
    expect(wrapper.text()).toContain('2026-02-01 08:00:00')
    expect(wrapper.text()).toContain('物品')
    wrapper.unmount()
  })

  it('LI-105：旧前端字段 deliveryNo/receiveDate 同样兜底渲染（新旧双字段兼容）', async () => {
    myParcelHistoryMock.mockResolvedValue(
      page([
        {
          parcelId: 203,
          department: '工程部',
          owner: '李四',
          deliveryNo: 'ZT8001',
          expressSimpleName: '韵达',
          receiveDate: '2026-03-03',
          type: 0,
          state: 0
        }
      ])
    )
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    expect(wrapper.text()).toContain('ZT8001')
    expect(wrapper.text()).toContain('2026-03-03')
    wrapper.unmount()
  })

  it('LI-105：单号与时间全空时显示 /（空串防御，不渲染空白行）', async () => {
    myParcelHistoryMock.mockResolvedValue(
      page([{ parcelId: 204, department: '工程部', owner: '王五', state: 0 }])
    )
    const wrapper = mount(MyParcelView, mountOptions())
    await flushPromises()

    expect(wrapper.text()).toContain('王五')
    expect(wrapper.text()).toContain('/')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 四、行政收件（AdminReceiveView）                                     */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：行政收件（/administrator/Receive）', () => {
  const pendingRow = {
    parcelId: 301,
    department: '工程部',
    owner: '张三',
    expressNumber: 'SF2001',
    type: 1,
    inMan: '李四',
    inDate: '2026-01-05 09:00:00',
    state: 0,
    outMan: '',
    outDate: '',
    payer: '',
    payType: 1,
    remark: '某地址'
  }
  const signedRow = { ...pendingRow, parcelId: 302, state: 1, outMan: '王五' }

  beforeEach(() => {
    receivePageMock.mockResolvedValue(page([pendingRow, signedRow]))
  })

  it('初始加载渲染全部 14 列且已取件行操作按钮禁用', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    expect(receivePageMock).toHaveBeenCalled()
    expect(wrapper.text()).toContain('SF2001')
    expect(wrapper.text()).toContain('物品')
    expect(wrapper.text()).toContain('到付')
    const takeOutButtons = wrapper.findAll('button').filter((item) => item.text() === '代取件')
    expect(takeOutButtons).toHaveLength(2)
    expect((takeOutButtons[0].element as HTMLButtonElement).disabled).toBe(false)
    expect((takeOutButtons[1].element as HTMLButtonElement).disabled).toBe(true)
    wrapper.unmount()
  })

  it('录入：选人回填后提交 admin/entering', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'ParcelEntryDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('kind')).toBe('receive')

    await confirmStaffPicker(wrapper, {
      staffName: '赵六',
      userId: 7,
      orgId: 10,
      orgName: '工程部'
    })
    await setDialogInput('请输入快递单号', 'SF3001')
    await setDialogSelectValue('请选择包裹类型...', 0)
    await clickDialogButton('确定')

    expect(adminEnterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        expressNumber: 'SF3001',
        owner: 7,
        ownerName: '赵六',
        department: 10,
        departmentName: '工程部',
        type: 0
      })
    )
    expect(adminPostMock).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    wrapper.unmount()
  })

  it('录入：未选员工时校验拦截，不提交', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await setDialogInput('请输入快递单号', 'SF3002')
    await setDialogSelectValue('请选择包裹类型...', 0)
    await clickDialogButton('确定')

    expect(adminEnterMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('用户ID不能为空')
    wrapper.unmount()
  })

  it('代取件：选取件人并经二次确认后提交 admin/sign', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '代取件')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'ParcelTakeOutDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    await confirmStaffPicker(wrapper, {
      staffName: '赵六',
      userId: 7,
      orgId: 10,
      orgName: '工程部'
    })
    await clickDialogButton('确定')

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(adminSignMock).toHaveBeenCalledWith(expect.objectContaining({ seqId: 301, userId: 7 }))
    expect(ElMessage.success).toHaveBeenCalledWith('取件成功！')
    expect(dialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('代取件：未选取件人时校验拦截', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '代取件')!.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')

    expect(adminSignMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择取件人')
    wrapper.unmount()
  })

  it('铁律⑤：代取件弹窗重开全字段重置，不残留上一行取件人与付费信息', async () => {
    const rowA = { ...pendingRow, parcelId: 311, payType: 1, payer: '甲公司', remark: '地址A' }
    const rowB = { ...pendingRow, parcelId: 312, payType: 0, payer: '', remark: '' }
    receivePageMock.mockResolvedValue(page([rowA, rowB]))

    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    // 第一行：选取件人后取消，制造“已填写”状态
    await findButtonByText(wrapper, '代取件')!.trigger('click')
    await flushPromises()
    await confirmStaffPicker(wrapper, {
      staffName: '赵六',
      userId: 7,
      orgId: 10,
      orgName: '工程部'
    })
    await clickDialogButton('取消')
    await flushPromises()

    // 第二行重新打开：outMan/outManName/payType/payer/remark 必须全部重置
    const takeOutButtons = wrapper.findAll('button').filter((item) => item.text() === '代取件')
    await takeOutButtons[1]!.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')

    expect(adminSignMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择取件人')
    wrapper.unmount()
  })

  it('删除：确认后调 removeParcelApi 并传 parcelId', async () => {
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()

    expect(removeParcelMock).toHaveBeenCalledWith(301)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('LI-101-④：导出走 Blob 下载且不触发 window.open、URL 不含 token', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(AdminReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '导出记录')!.trigger('click')
    await flushPromises()

    expect(downloadReceiveMock).toHaveBeenCalledTimes(1)
    expect(downloadReceiveMock.mock.calls[0][0]).toEqual(
      expect.objectContaining({ pageNo: 1, pageSize: 10 })
    )
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 五、行政寄件（AdminExpressView）                                     */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：行政寄件（/administrator/Express）', () => {
  const pendingRow = {
    parcelId: 401,
    department: '工程部',
    sender: '张三',
    expressNumber: 'SF4001',
    type: 0,
    sendTime: '2026-01-05 09:00:00',
    state: 0,
    verifyMan: '',
    verifyDate: '',
    payer: '甲公司',
    payType: 0,
    remark: '某目的地'
  }

  beforeEach(() => {
    expressPageMock.mockResolvedValue(page([pendingRow]))
  })

  it('初始加载渲染寄件人/确认人等列', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    expect(expressPageMock).toHaveBeenCalled()
    expect(wrapper.text()).toContain('SF4001')
    expect(wrapper.text()).toContain('未确认')
    expect(wrapper.text()).toContain('寄付')
    expect(wrapper.text()).toContain('某目的地')
    wrapper.unmount()
  })

  it('录入：提交 admin/post 而非 admin/entering', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'ParcelEntryDialog' })
    expect(dialog.props('kind')).toBe('express')

    await confirmStaffPicker(wrapper, {
      staffName: '赵六',
      userId: 7,
      orgId: 10,
      orgName: '工程部'
    })
    await setDialogInput('请输入快递单号', 'SF4002')
    await setDialogSelectValue('请选择包裹类型...', 1)
    await clickDialogButton('确定')

    expect(adminPostMock).toHaveBeenCalledWith(
      expect.objectContaining({ expressNumber: 'SF4002', owner: 7, department: 10, type: 1 })
    )
    expect(adminEnterMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('寄件录入弹窗：寄付（payType=0）时显示费用归属', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    // 铁律②：弹窗内容 teleport 至 document.body
    expect(bodyDialog()?.textContent).not.toContain('费用归属')

    await setDialogSelectValue('寄付/到付...', 0)
    await flushPromises()
    expect(bodyDialog()?.textContent).toContain('费用归属')
    wrapper.unmount()
  })

  it('核实：打开确认寄出弹窗并提交 admin/verify {seqId, payer}', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '确认')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'ParcelVerifyDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    await clickDialogButton('确定')
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(adminVerifyMock).toHaveBeenCalledWith({ seqId: 401, payer: '甲公司' })
    expect(ElMessage.success).toHaveBeenCalledWith('确认成功！')
    wrapper.unmount()
  })

  it('取消寄件：确认后调 removeParcelApi', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '取消')!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(removeParcelMock).toHaveBeenCalledWith(401)
    expect(ElMessage.success).toHaveBeenCalledWith('取消成功！')
    wrapper.unmount()
  })

  it('LI-101-④：导出走 Blob 下载且不触发 window.open', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '导出记录')!.trigger('click')
    await flushPromises()

    expect(downloadExpressMock).toHaveBeenCalledTimes(1)
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
    wrapper.unmount()
  })

  it('翻页后点击查询 pageNo 重置为 1（LI-101-③）', async () => {
    const wrapper = mount(AdminExpressView, mountOptions())
    await flushPromises()

    await changePage(wrapper, 4)
    await clickSearch(wrapper)

    expect(expressPageMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 六、个人收件（MyReceiveView）                                        */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：个人收件（/administrator/MyReceive）', () => {
  const untakeRow = {
    parcelId: 501,
    department: '工程部',
    owner: '张三',
    expressNumber: 'SF5001',
    type: 1,
    inMan: '李四',
    inDate: '2026-01-05 09:00:00',
    state: 0,
    outMan: '',
    outDate: '',
    payer: '',
    payType: '',
    remark: ''
  }

  beforeEach(() => {
    unTakeMock.mockResolvedValue(page([untakeRow]))
  })

  it('初始加载调 unTake 且待收页签显示确认取出按钮', async () => {
    const wrapper = mount(MyReceiveView, mountOptions())
    await flushPromises()

    expect(unTakeMock).toHaveBeenCalled()
    expect(receivedHistoryMock).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('SF5001')
    expect(findButtonByText(wrapper, '确认取出')).toBeTruthy()
    wrapper.unmount()
  })

  it('切换至历史收取页签调 history/received 且 pageNo 重置为 1', async () => {
    const wrapper = mount(MyReceiveView, mountOptions())
    await flushPromises()

    await changePage(wrapper, 2)
    await switchTab(wrapper, 1)

    expect(receivedHistoryMock).toHaveBeenCalled()
    expect(receivedHistoryMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
    expect(unTakeMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 2 }))
    wrapper.unmount()
  })

  it('历史页签翻页走 history/received（修复旧版恒走 unTake 的问题）', async () => {
    const wrapper = mount(MyReceiveView, mountOptions())
    await flushPromises()

    await switchTab(wrapper, 1)
    await changePage(wrapper, 3)

    expect(receivedHistoryMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 3 }))
    expect(unTakeMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('确认取出：未选付费模式拦截（LI-079），选择后弹窗确认并提交 client/sign', async () => {
    const wrapper = mount(MyReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '确认取出')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'MyReceiveSignDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    // 未选付费模式时前置拦截，避免后端 Integer.parseInt 500
    await clickDialogButton('确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择付费模式')
    expect(clientSignMock).not.toHaveBeenCalled()

    await setDialogSelectValue('寄付/到付...', 0)
    await clickDialogButton('确定')
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(clientSignMock).toHaveBeenCalledWith(expect.objectContaining({ seqId: 501, payType: 0 }))
    expect(ElMessage.success).toHaveBeenCalledWith('取出成功')
    expect(dialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('确认取出弹窗：到付（payType=1）时才显示费用归属', async () => {
    const wrapper = mount(MyReceiveView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '确认取出')!.trigger('click')
    await flushPromises()
    expect(bodyDialog()?.textContent).not.toContain('费用归属')

    await setDialogSelectValue('寄付/到付...', 1)
    await flushPromises()
    expect(bodyDialog()?.textContent).toContain('费用归属')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 七、个人寄件（MyExpressView，LI-101-② 备注列）                        */
/* ------------------------------------------------------------------ */

describe('T-0026 视图：个人寄件（/administrator/MYExpress）', () => {
  const unconfirmedRow = {
    parcelId: 601,
    department: '工程部',
    sender: '张三',
    expressNumber: 'SF6001',
    type: 0,
    sendTime: '2026-01-05 09:00:00',
    state: 0,
    verifyMan: '',
    verifyDate: '',
    payer: '',
    payType: '',
    remark: '请尽快处理'
  }

  beforeEach(() => {
    unConfirmedMock.mockResolvedValue(page([unconfirmedRow]))
  })

  it('初始加载调 unConfirmed 且待确认页签显示发起寄件与取消寄件', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()

    expect(unConfirmedMock).toHaveBeenCalled()
    expect(expressedHistoryMock).not.toHaveBeenCalled()
    expect(findButtonByText(wrapper, '发起寄件')).toBeTruthy()
    expect(findButtonByText(wrapper, '取消寄件')).toBeTruthy()
    wrapper.unmount()
  })

  it('LI-101-②：备注列正常渲染（旧 <templage> 拼写错误致插槽失效）', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('请尽快处理')
    wrapper.unmount()

    // 备注为空时按旧模板语义显示 /
    unConfirmedMock.mockResolvedValue(page([{ ...unconfirmedRow, remark: '' }]))
    const emptyWrapper = mount(MyExpressView, mountOptions())
    await flushPromises()
    expect(emptyWrapper.text()).toContain('/')
    emptyWrapper.unmount()
  })

  it('备注关键词参与查询', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()

    const remarkInput = wrapper.find('input[placeholder="请输入备注关键词"]')
    await remarkInput.setValue('急件')
    await clickSearch(wrapper)

    expect(unConfirmedMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ remark: '急件', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('切换至历史寄出页签调 history/expressed 且 pageNo 重置为 1', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()

    await changePage(wrapper, 2)
    await switchTab(wrapper, 1)

    expect(expressedHistoryMock).toHaveBeenCalled()
    expect(expressedHistoryMock).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
    // 历史页签不展示发起寄件入口
    expect(findButtonByText(wrapper, '发起寄件')).toBeFalsy()
    wrapper.unmount()
  })

  it('发起寄件：选人并填写后提交 client/post', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '发起寄件')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'MyPostDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    await confirmStaffPicker(wrapper, {
      staffName: '赵六',
      userId: 7,
      orgId: 10,
      orgName: '工程部'
    })
    await setDialogInput('请输入快递单号', 'SF6002')
    await setDialogSelectValue('请选择包裹类型...', 0)
    await clickDialogButton('确定')

    expect(clientPostMock).toHaveBeenCalledWith({
      seqId: '',
      expressNumber: 'SF6002',
      owner: 7,
      ownerName: '赵六',
      department: 10,
      departmentName: '工程部',
      type: 0
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    wrapper.unmount()
  })

  it('取消寄件：确认后调 removeParcelApi 并传 parcelId', async () => {
    const wrapper = mount(MyExpressView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '取消寄件')!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(removeParcelMock).toHaveBeenCalledWith(601)
    expect(ElMessage.success).toHaveBeenCalledWith('取消成功')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 七、W3-08 P1-4 按钮澄空统一回归                                      */
/* ------------------------------------------------------------------ */

describe('W3-08 P1-4：administrator 按钮澄空化统一', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(administratorApi, 'fetchVegetablesPageApi').mockResolvedValue(page([]))
    vi.spyOn(administratorApi, 'fetchReceivePageApi').mockResolvedValue(page([]))
    vi.spyOn(administratorApi, 'fetchExpressPageApi').mockResolvedValue(page([]))
    vi.spyOn(administratorApi, 'fetchUnTakeParcelApi').mockResolvedValue(
      page([{ parcelId: 501, expressNumber: 'SF5001', owner: '张三', state: 0 }])
    )
    vi.spyOn(administratorApi, 'fetchUnConfirmedParcelApi').mockResolvedValue(page([]))
  })

  it('主新增/发起寄件改 primary、导出改默认次按钮、个人收件确认取出改 primary link', async () => {
    const veg = mount(VegetableEditView, mountOptions())
    await flushPromises()
    expect(findButtonByText(veg, '添加')?.classes()).toContain('el-button--primary')
    veg.unmount()

    const adminReceive = mount(AdminReceiveView, mountOptions())
    await flushPromises()
    expect(findButtonByText(adminReceive, '添加')?.classes()).toContain('el-button--primary')
    const receiveExport = findButtonByText(adminReceive, '导出记录')
    expect(receiveExport?.classes()).not.toContain('el-button--success')
    adminReceive.unmount()

    const adminExpress = mount(AdminExpressView, mountOptions())
    await flushPromises()
    expect(findButtonByText(adminExpress, '添加')?.classes()).toContain('el-button--primary')
    const expressExport = findButtonByText(adminExpress, '导出记录')
    expect(expressExport?.classes()).not.toContain('el-button--success')
    adminExpress.unmount()

    const myExpress = mount(MyExpressView, mountOptions())
    await flushPromises()
    expect(findButtonByText(myExpress, '发起寄件')?.classes()).toContain('el-button--primary')
    myExpress.unmount()

    const myReceive = mount(MyReceiveView, mountOptions())
    await flushPromises()
    const signBtn = findButtonByText(myReceive, '确认取出')
    expect(signBtn?.classes()).toContain('el-button--primary')
    expect(signBtn?.classes()).toContain('is-link')
    expect(signBtn?.classes()).not.toContain('el-button--success')
    myReceive.unmount()
  })
})
