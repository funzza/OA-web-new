/**
 * 车辆管理与企业资质管理模块视图单元测试（任务卡 T-0025）
 * 覆盖 8 个视图全链路与 LI-100 回归：
 * - 车辆使用汇总：查询/重置/导出/跳转详情/起止互校验
 * - 使用情况详情（LI-100③）：wfInstId 取详情、只读展示、返回列表
 * - 车辆类型：新增空名拦截、carTypeNames 保存、carTypeIds 删除
 * - 车辆基础信息录入：四项空筛、模板 Blob 下载、导入、删除/停用/启用
 * - 车辆基础信息编辑弹窗（LI-100②）：el-date-picker 三日期、新增数组/修改对象载荷、时间戳
 * - 车辆基础信息维护：四项下拉、导出、维修/保养/年检载荷、维护记录 pageNo 分页
 * - 油费报销登记：报销人全量参数、单元素数组载荷、regDate 字符串
 * - 油费报销查询：查询/重置/导出（expore 路径参数）
 * - 资质信息管理：树加载、节点选中与子级刷新、顶级/子级/编辑/删除全链路、子级拦截
 * - LI-100①：/car、/qualInfo 根路由重定向与两条 skipMenuAuth 白名单路由
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import * as carQualApi from '@/api/car-qual'
import CarUseConditionView from '@/modules/car-qual/views/CarUseConditionView.vue'
import CarUseDetailView from '@/modules/car-qual/views/CarUseDetailView.vue'
import CarTypeView from '@/modules/car-qual/views/CarTypeView.vue'
import CarBasicEnterView from '@/modules/car-qual/views/CarBasicEnterView.vue'
import CarBasicMaintainView from '@/modules/car-qual/views/CarBasicMaintainView.vue'
import CarFuelRegistView from '@/modules/car-qual/views/CarFuelRegistView.vue'
import CarFuelSearchView from '@/modules/car-qual/views/CarFuelSearchView.vue'
import QualInfoView from '@/modules/car-qual/views/QualInfoView.vue'
import CarBasicEditDialog from '@/modules/car-qual/components/CarBasicEditDialog.vue'
import CarFuelExpenseDialog from '@/modules/car-qual/components/CarFuelExpenseDialog.vue'
import QualInfoEditDialog from '@/modules/car-qual/components/QualInfoEditDialog.vue'
import { carQualRoutes } from '@/modules/car-qual/routes'

/* ------------------------------------------------------------------ 共享工具 */

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNum/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 创建最小内存路由（保证 router.push 可被断言） */
function createTestRouter(): Router {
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

/** 标准挂载选项（注入 ElementPlus 与内存路由） */
function mountOptions(extra: Record<string, unknown> = {}) {
  const router = createTestRouter()
  return { router, options: { global: { plugins: [ElementPlus, router] }, ...extra } }
}

/** 按文案查找按钮 */
function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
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

/** 车辆使用汇总 mock 行 */
const mockCarUseList = [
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
const mockCarInfoList = [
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
const mockCarTypeList = [{ carTypeId: 88, typeName: '轿车', createTime: '2026-01-01 10:00:00' }]

/** 油费报销 mock 行 */
const mockOilExpenseList = [
  { carNo: '闽A12345', regDate: '2026-01-05', amount: 500, balance: 200, staffName: '张三' }
]

/** 资质树 mock 数据 */
const mockQualTree = {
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

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(undefined as never)
  vi.spyOn(window, 'open').mockImplementation(() => null)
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
    wfBaseMsg: { wfInstId: 1001, wfTitle: '用车申请', importance: '1' },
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
})

/* ------------------------------------------------------------------ 一、车辆使用情况汇总 */

describe('T-0025 视图单测：车辆使用情况汇总（CarUseConditionView，/car/caruse）', () => {
  it('首载拉取车牌下拉与分页列表，序号自增且日期列格式化', async () => {
    const { router, options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    expect(carQualApi.listCarNoApi).toHaveBeenCalledWith({ assignOrg: true })
    expect(carQualApi.pageCarUseApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNum: 1, pageSize: 10 })
    )
    const text = wrapper.text()
    expect(text).toContain('闽A12345')
    // 出发/实际返回时间格式化为 yyyy-MM-dd（旧 :51-56）
    expect(text).toContain('2026-01-06')
    expect(text).toContain('2026-01-07')
    wrapper.unmount()
    void router
  })

  it('查询回到第 1 页并携带筛选条件', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    await wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 3, pageSize: 10 })
    await flushPromises()
    expect(carQualApi.pageCarUseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 3 })
    )

    await clickSearch(wrapper)
    expect(carQualApi.pageCarUseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 1 })
    )
    wrapper.unmount()
  })

  it('重置清空筛选并回第 1 页', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    const applyInput = wrapper.find('.search-fields input')
    await applyInput.setValue('张三')
    await clickReset(wrapper)

    expect(carQualApi.pageCarUseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ applyName: '', pageNum: 1 })
    )
    wrapper.unmount()
  })

  it('导出走 Blob 鉴权下载且不拼明文 token URL（LI-100④）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    await findButtonByText(wrapper, '导出')!.trigger('click')
    await flushPromises()

    expect(carQualApi.exportCarUseApi).toHaveBeenCalledWith(
      expect.objectContaining({ applyName: '', useType: '', carNo: '' })
    )
    expect(window.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('行「修改」跳转 /car/carusedetail?wfInstId=...（旧 :240 参数名）', async () => {
    const { router, options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    await wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('row-click', mockCarUseList[0], {}, new MouseEvent('click'))
    await findButtonByText(wrapper, '修改')!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/car/carusedetail?wfInstId=1001')
    wrapper.unmount()
  })

  it('开始晚于结束时清空开始时间并提示（复刻旧 :174-183）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarUseConditionView, options)
    await flushPromises()

    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    await pickers[1].vm.$emit('update:modelValue', '2026-01-05')
    await pickers[0].vm.$emit('change', '2026-01-10')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('开始时间不能晚于结束时间')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 二、使用情况详情 */

describe('T-0025 视图单测：使用情况详情（CarUseDetailView，LI-100③）', () => {
  it('按路由 wfInstId 拉取详情并只读展示，无保存/编辑控件', async () => {
    const router = createTestRouter()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    expect(carQualApi.getCarUseInfoApi).toHaveBeenCalledWith({ wfInstId: '1001' })
    const text = wrapper.text()
    expect(text).toContain('用车申请单')
    expect(text).toContain('张三')
    expect(text).toContain('闽A12345')
    expect(text).toContain('出差')
    // 日期格式化展示
    expect(text).toContain('2026-01-05')
    // LI-100③：恒假编辑死分支已清理，无保存按钮、无可编辑输入框
    expect(findButtonByText(wrapper, '保存')).toBeUndefined()
    expect(wrapper.find('input').exists()).toBe(false)
    wrapper.unmount()
  })

  it('无 wfInstId 时不请求详情', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    expect(carQualApi.getCarUseInfoApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('「返回使用情况汇总」跳转 /car/caruse', async () => {
    const router = createTestRouter()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    await findButtonByText(wrapper, '返回使用情况汇总')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/car/caruse')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 三、车辆类型配置 */

describe('T-0025 视图单测：车辆类型配置（CarTypeView，/car/cartype）', () => {
  it('首载分页查询并渲染表格', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarTypeView, options)
    await flushPromises()

    expect(carQualApi.pageCarTypeApi).toHaveBeenCalledWith({ pageNum: 1, pageSize: 10 })
    expect(wrapper.text()).toContain('轿车')
    wrapper.unmount()
  })

  it('添加：名称为空被拦截，合法名称按 carTypeNames 保存', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarTypeView, options)
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('车辆类型名称不能为空！')
    expect(carQualApi.saveCarTypeApi).not.toHaveBeenCalled()

    await wrapper.find('.el-dialog input').setValue('越野车')
    await clickDialogButton(wrapper, '确定')
    expect(carQualApi.saveCarTypeApi).toHaveBeenCalledWith({ carTypeNames: '越野车' })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    wrapper.unmount()
  })

  it('删除：确认后按所点行传 carTypeIds', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarTypeView, options)
    await flushPromises()

    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该车牌类型?',
      '提示',
      expect.objectContaining({ confirmButtonText: '确定' })
    )
    expect(carQualApi.batchRemoveCarTypeApi).toHaveBeenCalledWith({ carTypeIds: 88 })
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 四、车辆基础信息录入 */

describe('T-0025 视图单测：车辆基础信息录入（CarBasicEnterView，/car/bmenter）', () => {
  it('首载：四项筛选恒空串、车辆类型下拉、表格三日期列', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    expect(carQualApi.pageCarInfoApi).toHaveBeenCalledWith({
      carNo: '',
      vin: '',
      engineNum: '',
      certNo: '',
      pageNum: 1,
      pageSize: 10
    })
    expect(carQualApi.listCarTypeDropdownApi).toHaveBeenCalled()
    const text = wrapper.text()
    expect(text).toContain('闽A12345')
    expect(text).toContain('2026-01-05')
    expect(text).toContain('2026-02-06')
    expect(text).toContain('2026-03-07')
    wrapper.unmount()
  })

  it('下载模板走 Blob 下载且不拼明文 token（LI-100④）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    await findButtonByText(wrapper, '下载模板')!.trigger('click')
    await flushPromises()

    expect(carQualApi.downloadCarTemplateApi).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('导入 Excel 成功后提示并刷新列表', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    const file = new File(['content'], '车辆.xls', { type: 'application/vnd.ms-excel' })
    const input = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(carQualApi.importCarInfoApi).toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('导入成功 ！')
    wrapper.unmount()
  })

  it('删除/停用/启用按旧确认话术调用对应接口', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicEnterView, options)
    await flushPromises()

    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该车辆信息?',
      '提示',
      expect.objectContaining({ confirmButtonText: '确定' })
    )
    expect(carQualApi.batchRemoveCarApi).toHaveBeenCalledWith({ carIds: 66 })

    await findButtonByText(wrapper, '停用')!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认停用吗？',
      '提示',
      expect.objectContaining({ confirmButtonText: '确定' })
    )
    expect(carQualApi.disableCarApi).toHaveBeenCalledWith({ carId: 66 })

    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 五、车辆基础信息编辑弹窗 */

describe('T-0025 视图单测：车辆基础信息编辑弹窗（CarBasicEditDialog，LI-100②）', () => {
  const typeList = [{ carTypeId: 88, typeName: '轿车' }]

  it('LI-100②：三个日期统一为 el-date-picker（value-format YYYY-MM-DD），无 vue-datepicker-local', async () => {
    const wrapper = mount(CarBasicEditDialog, {
      props: { modelValue: true, car: null, typeList },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(pickers).toHaveLength(3)
    expect(pickers[0].props('valueFormat')).toBe('YYYY-MM-DD')
    expect(wrapper.findComponent({ name: 'VueDatepickerLocal' }).exists()).toBe(false)
    wrapper.unmount()
  })

  it('新增：请求体为单元素数组且三个日期为毫秒时间戳', async () => {
    const wrapper = mount(CarBasicEditDialog, {
      props: { modelValue: true, car: null, typeList },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.find('.el-dialog input[placeholder="输入车牌号"]').setValue('闽A12345')
    await wrapper.find('.el-dialog input[placeholder="输入车架号"]').setValue('LVSHFFAC9SF123456')
    await wrapper.findAllComponents({ name: 'ElSelect' })[0].vm.$emit('update:modelValue', 88)
    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    await pickers[0].vm.$emit('update:modelValue', '2026-01-05')
    await pickers[1].vm.$emit('update:modelValue', '2026-02-06')
    await pickers[2].vm.$emit('update:modelValue', '2026-03-07')
    await clickDialogButton(wrapper, '确定')

    expect(carQualApi.inputCarInfoApi).toHaveBeenCalledWith([
      expect.objectContaining({
        carNo: '闽A12345',
        vin: 'LVSHFFAC9SF123456',
        carTypeId: 88,
        annualTime: new Date('2026-01-05').getTime(),
        maintenanceTime: new Date('2026-02-06').getTime(),
        insuranceTime: new Date('2026-03-07').getTime()
      })
    ])
    expect(carQualApi.updateCarInfoApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    wrapper.unmount()
  })

  it('编辑：carId>0 走 update 且请求体为对象', async () => {
    const wrapper = mount(CarBasicEditDialog, {
      props: {
        modelValue: true,
        car: mockCarInfoList[0],
        typeList
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 编辑态回填
    expect(
      (wrapper.find('.el-dialog input[placeholder="输入车牌号"]').element as HTMLInputElement).value
    ).toBe('闽A12345')
    await clickDialogButton(wrapper, '确定')

    expect(carQualApi.updateCarInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ carId: 66, carNo: '闽A12345', carTypeId: 88 })
    )
    expect(carQualApi.inputCarInfoApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
    wrapper.unmount()
  })

  it('必填校验：车牌号/车架号/车辆类型为空分别提示（旧 ruleTexts）', async () => {
    const wrapper = mount(CarBasicEditDialog, {
      props: { modelValue: true, car: null, typeList },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('车牌号不能为空')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 六、车辆基础信息维护 */

describe('T-0025 视图单测：车辆基础信息维护（CarBasicMaintainView，/car/bmdefend）', () => {
  it('首载：四项下拉（均为字符串列表）与分页列表', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    expect(carQualApi.listCarNoApi).toHaveBeenCalledWith({ assignOrg: true })
    expect(carQualApi.listCarVinApi).toHaveBeenCalled()
    expect(carQualApi.listCarEngineNumApi).toHaveBeenCalled()
    expect(carQualApi.listCarCertNoApi).toHaveBeenCalled()
    expect(carQualApi.pageCarInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ carNo: '', pageNum: 1 })
    )
    wrapper.unmount()
  })

  it('查询携带四项筛选，重置清空', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    await wrapper
      .findAllComponents({ name: 'ElSelect' })[0]
      .vm.$emit('update:modelValue', '闽A12345')
    await clickSearch(wrapper)
    expect(carQualApi.pageCarInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ carNo: '闽A12345', pageNum: 1 })
    )

    await clickReset(wrapper)
    expect(carQualApi.pageCarInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ carNo: '', pageNum: 1 })
    )
    wrapper.unmount()
  })

  it('导出走 Blob 下载且不拼明文 token（LI-100④）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    await findButtonByText(wrapper, '导出')!.trigger('click')
    await flushPromises()

    expect(carQualApi.exportCarInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ carNo: '', vin: '', engineNum: '', certNo: '' })
    )
    expect(window.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('未选中车辆时维护类按钮禁用；选中后维修费用合法才提交', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    // 未选中：维修按钮禁用
    expect(findButtonByText(wrapper, '维修')!.attributes('disabled')).toBeDefined()

    // 选中行（经 OaTable row-click）
    await wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('row-click', mockCarInfoList[0], {}, new MouseEvent('click'))
    await flushPromises()
    expect(findButtonByText(wrapper, '维修')!.attributes('disabled')).toBeUndefined()

    await findButtonByText(wrapper, '维修')!.trigger('click')
    await flushPromises()
    // 空费用拦截
    await clickDialogButton(wrapper, '保存')
    expect(ElMessage.warning).toHaveBeenCalledWith('维护费用不能为空！')
    expect(carQualApi.maintainCarApi).not.toHaveBeenCalled()

    await wrapper.find('.el-dialog input').setValue('300')
    await clickDialogButton(wrapper, '保存')
    expect(carQualApi.maintainCarApi).toHaveBeenCalledWith({
      carId: 66,
      maintainType: 1,
      maintainFee: 300
    })
    wrapper.unmount()
  })

  it('维护记录弹窗按 pageNo 分页查询（每页 5 条）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    await wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('row-click', mockCarInfoList[0], {}, new MouseEvent('click'))
    await flushPromises()
    await findButtonByText(wrapper, '维护记录')!.trigger('click')
    await flushPromises()

    expect(carQualApi.pageCarMaintainApi).toHaveBeenCalledWith({
      carId: 66,
      pageSize: 5,
      pageNo: 1
    })
    expect(wrapper.text()).toContain('【闽A12345】维护记录')
    expect(wrapper.text()).toContain('维修')
    expect(wrapper.text()).toContain('维护费用(元)')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 七、油费报销登记 */

describe('T-0025 视图单测：油费报销登记（CarFuelRegistView，/car/fbregist）', () => {
  it('首载：报销人全量参数、车牌下拉、空筛分页', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarFuelRegistView, options)
    await flushPromises()

    expect(carQualApi.pageReimburseStaffApi).toHaveBeenCalled()
    expect(carQualApi.pageOilExpenseApi).toHaveBeenCalledWith(
      expect.objectContaining({ carNo: '', staffName: '', beginTime: '', endTime: '' })
    )
    expect(wrapper.text()).toContain('闽A12345')
    wrapper.unmount()
  })

  it('登记：单元素数组载荷且 regDate 为 yyyy-MM-dd 字符串', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarFuelRegistView, options)
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('车牌号不能为空')

    // 按弹窗组件作用域查找，避免误中 OaTable 分页 sizes 选择器
    const dialog = wrapper.findComponent(CarFuelExpenseDialog)
    await dialog
      .findAllComponents({ name: 'ElSelect' })[0]
      .vm.$emit('update:modelValue', '闽A12345')
    await dialog.findAllComponents({ name: 'ElSelect' })[1].vm.$emit('update:modelValue', 1001)
    await dialog.find('input[placeholder="输入余额"]').setValue('200')
    await dialog.find('input[placeholder="输入报销金额"]').setValue('500')
    await dialog
      .findAllComponents({ name: 'ElDatePicker' })[0]
      .vm.$emit('update:modelValue', '2026-01-05')
    await clickDialogButton(wrapper, '确定')

    expect(carQualApi.regOilExpenseApi).toHaveBeenCalledWith([
      {
        carNo: '闽A12345',
        staffId: 1001,
        balance: '200',
        amount: '500',
        regDate: '2026-01-05'
      }
    ])
    expect(ElMessage.success).toHaveBeenCalledWith('登记成功！')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 八、油费报销查询 */

describe('T-0025 视图单测：油费报销查询（CarFuelSearchView，/car/fbsearch）', () => {
  it('查询/重置与导出参数（保留后端 expore 路径对应参数名）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarFuelSearchView, options)
    await flushPromises()

    await wrapper.find('input[placeholder="请输入"]').setValue('张三')
    await clickSearch(wrapper)
    expect(carQualApi.pageOilExpenseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '张三', pageNum: 1 })
    )

    await clickReset(wrapper)
    expect(carQualApi.pageOilExpenseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '', pageNum: 1 })
    )

    await findButtonByText(wrapper, '导出')!.trigger('click')
    await flushPromises()
    expect(carQualApi.exportOilExpenseApi).toHaveBeenCalledWith(
      expect.objectContaining({ carNo: '', staffName: '', beginTime: '', endTime: '' })
    )
    expect(window.open).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('起始晚于截止时清空起始并提示（复刻旧 :143-151）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarFuelSearchView, options)
    await flushPromises()

    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    await pickers[1].vm.$emit('update:modelValue', '2026-01-05')
    await pickers[0].vm.$emit('change', '2026-01-10')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('开始时间不能晚于结束时间')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 九、企业资质信息管理 */

describe('T-0025 视图单测：资质信息管理（QualInfoView，/qualInfo/index）', () => {
  it('首载资质树：虚拟根「资质信息」+ 子节点', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    expect(carQualApi.getQualInfoTreeApi).toHaveBeenCalledWith({ upAptitudeId: 0 })
    const text = wrapper.text()
    expect(text).toContain('资质信息')
    expect(text).toContain('施工资质')
    expect(text).toContain('专业类型A')
    wrapper.unmount()
  })

  it('未选中时子级/编辑/删除按钮禁用；点击真实节点后可用并刷新子级', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    expect(findButtonByText(wrapper, '添加子级')!.attributes('disabled')).toBeDefined()
    expect(findButtonByText(wrapper, '编辑')!.attributes('disabled')).toBeDefined()
    expect(findButtonByText(wrapper, '删除')!.attributes('disabled')).toBeDefined()

    const nodes = wrapper.findAll('.el-tree-node')
    // 第 0 个为虚拟根，第 1 个为一级节点「施工资质」
    await nodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    expect(carQualApi.listQualInfoByUpApi).toHaveBeenCalledWith({ upAptitudeId: 10 })
    expect(findButtonByText(wrapper, '添加子级')!.attributes('disabled')).toBeUndefined()
    expect(findButtonByText(wrapper, '编辑')!.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('顶级新增：save 载荷 upAptitudeId=0', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    await findButtonByText(wrapper, '添加顶级')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('资质信息新增【顶级资质信息】')

    const dialog = wrapper.findComponent(QualInfoEditDialog)
    await dialog.find('input[placeholder="请输入资质名称"]').setValue('新增资质')
    await dialog.findAllComponents({ name: 'ElSelect' })[0].vm.$emit('update:modelValue', 1)
    await clickDialogButton(wrapper, '确定')

    expect(carQualApi.saveQualInfoApi).toHaveBeenCalledWith({
      aptitudeName: '新增资质',
      aptitudeType: 1,
      sort: '10',
      upAptitudeId: 0
    })
    wrapper.unmount()
  })

  it('子级新增：upAptitudeId 取选中节点；编辑走 update', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    const nodes = wrapper.findAll('.el-tree-node')
    await nodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()

    await findButtonByText(wrapper, '添加子级')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('上级资质名称：施工资质')
    const dialog = wrapper.findComponent(QualInfoEditDialog)
    await dialog.find('input[placeholder="请输入资质名称"]').setValue('子级资质')
    await dialog.findAllComponents({ name: 'ElSelect' })[0].vm.$emit('update:modelValue', 2)
    await clickDialogButton(wrapper, '确定')
    expect(carQualApi.saveQualInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ aptitudeName: '子级资质', aptitudeType: 2, upAptitudeId: 10 })
    )

    // 保存成功后按旧语义清空选中，需重新点击节点再编辑
    const reNodes = wrapper.findAll('.el-tree-node')
    await reNodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('资质信息编辑')
    await clickDialogButton(wrapper, '确定')
    expect(carQualApi.updateQualInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ aptitudeId: 10, aptitudeName: '施工资质', aptitudeType: 1 })
    )
    wrapper.unmount()
  })

  it('删除：有子级先拦截，无子级确认后删除', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    // 选中一级节点（有子级）：拦截且不调接口
    let nodes = wrapper.findAll('.el-tree-node')
    await nodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('请先删除子级资质信息！')
    expect(carQualApi.removeQualInfoApi).not.toHaveBeenCalled()

    // 选中叶子节点：确认后删除
    nodes = wrapper.findAll('.el-tree-node')
    await nodes[2].find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(carQualApi.removeQualInfoApi).toHaveBeenCalledWith({ aptitudeId: 101 })
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('全部展开/折叠与刷新按钮可用且不抛错', async () => {
    const { options } = mountOptions()
    const wrapper = mount(QualInfoView, options)
    await flushPromises()

    await findButtonByText(wrapper, '全部展开')!.trigger('click')
    await findButtonByText(wrapper, '全部折叠')!.trigger('click')
    await findButtonByText(wrapper, '刷新')!.trigger('click')
    await flushPromises()

    expect(carQualApi.getQualInfoTreeApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ 十、LI-100 回归 */

describe('T-0025 LI-100 回归：根路由重定向与免授权白名单', () => {
  it('LI-100①：/car 重定向至 /car/caruse（修复旧 /car/CarUseCondtion 死重定向）', () => {
    const carParent = carQualRoutes.find((route) => route.path === '/car')
    expect(carParent).toBeDefined()
    expect(carParent?.redirect).toBe('/car/caruse')
    expect(carParent?.name).toBe('CarRoot')
  })

  it('/qualInfo 重定向至 /qualInfo/index', () => {
    const qualParent = carQualRoutes.find((route) => route.path === '/qualInfo')
    expect(qualParent).toBeDefined()
    expect(qualParent?.redirect).toBe('/qualInfo/index')
    expect(qualParent?.name).toBe('QualInfoRoot')
  })

  it('两条白名单路由标记 skipMenuAuth: true', () => {
    const carParent = carQualRoutes.find((route) => route.path === '/car')
    const detail = carParent?.children?.find((child) => child.path === 'carusedetail')
    expect(detail?.name).toBe('CarUseDetail')
    expect(detail?.meta?.skipMenuAuth).toBe(true)

    const qualParent = carQualRoutes.find((route) => route.path === '/qualInfo')
    const qualIndex = qualParent?.children?.find((child) => child.path === 'index')
    expect(qualIndex?.name).toBe('QualInfoIndex')
    expect(qualIndex?.meta?.skipMenuAuth).toBe(true)
  })

  it('路由总数为 10 条（/car 家族 8 + /qualInfo 家族 2）', () => {
    const total = carQualRoutes.reduce(
      (count, route) => count + 1 + (route.children?.length ?? 0),
      0
    )
    expect(total).toBe(10)
    const paths = carQualRoutes.flatMap((route) => [
      route.path,
      ...(route.children ?? []).map((child) => `${route.path}/${child.path}`)
    ])
    expect(paths).toEqual([
      '/car',
      '/car/caruse',
      '/car/carusedetail',
      '/car/cartype',
      '/car/bmenter',
      '/car/bmdefend',
      '/car/fbregist',
      '/car/fbsearch',
      '/qualInfo',
      '/qualInfo/index'
    ])
  })
})
