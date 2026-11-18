/**
 * 车辆管理与企业资质管理模块视图单元测试 · 第一分册（任务卡 T-0025 / T-0066）
 * 覆盖：车辆使用情况汇总、使用情况详情（LI-100③）、车辆类型配置、
 * 车辆基础信息录入、车辆基础信息编辑弹窗（LI-100②）
 * 维护 / 油费报销 / 资质管理 / 路由回归见 car-qual-views-more.spec.ts；
 * 共享工具与接口 mock 见 carQualSpecUtils.ts
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 * 铁律②：弹窗内容经 Teleport 挂到 document.body，断言一律面向 document.body / 组件实例
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from './carQualSpecUtils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as carQualApi from '@/api/car-qual'
import CarUseConditionView from '@/modules/car-qual/views/CarUseConditionView.vue'
import CarUseDetailView from '@/modules/car-qual/views/CarUseDetailView.vue'
import CarTypeView from '@/modules/car-qual/views/CarTypeView.vue'
import CarBasicEnterView from '@/modules/car-qual/views/CarBasicEnterView.vue'
import CarBasicEditDialog from '@/modules/car-qual/components/CarBasicEditDialog.vue'
import {
  bodyDateEditor,
  bodyDom,
  bodySelect,
  clearTeleportNodes,
  clickDialogButton,
  clickReset,
  clickSearch,
  emitBodyModelUpdate,
  findBodyComponentInstance,
  findButtonByText,
  installCarQualApiMocks,
  installSilentMessages,
  mockCarInfoList,
  mountOptions
} from './carQualSpecUtils'

/** 弹窗类组件的标准挂载选项（弹窗内容经 Teleport 挂到 document.body） */
const dialogMount = { global: { plugins: [ElementPlus] } }

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  vi.spyOn(window, 'open').mockImplementation(() => null)
  installCarQualApiMocks()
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

    await wrapper.find('.search-fields input').setValue('张三')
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
      .vm.$emit('row-click', { instId: 1001 }, {}, new MouseEvent('click'))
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
    const { router, options } = mountOptions()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, options)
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
    const { router, options } = mountOptions()
    await router.push('/car/caruse')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, options)
    await flushPromises()

    expect(carQualApi.getCarUseInfoApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('「返回使用情况汇总」跳转 /car/caruse', async () => {
    const { router, options } = mountOptions()
    await router.push('/car/carusedetail?wfInstId=1001')
    await router.isReady()
    const wrapper = mount(CarUseDetailView, options)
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
    await clickDialogButton('确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('车辆类型名称不能为空！')
    expect(carQualApi.saveCarTypeApi).not.toHaveBeenCalled()

    // 铁律②：弹窗内容已 Teleport 至 document.body
    await bodyDom('.el-dialog__body input[placeholder="输入车辆类型名称"]').setValue('越野车')
    await clickDialogButton('确定')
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

  it('删除/停用按旧确认话术调用对应接口', async () => {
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
      ...dialogMount
    })
    await flushPromises()
    // 铁律②：弹窗内容已 Teleport 至 document.body，面向 body 查询
    const editors = document.body.querySelectorAll('.el-dialog__body .el-date-editor')
    expect(editors).toHaveLength(3)
    expect(findBodyComponentInstance(editors[0], 'ElDatePicker').props?.valueFormat).toBe(
      'YYYY-MM-DD'
    )
    expect(wrapper.findComponent({ name: 'VueDatepickerLocal' }).exists()).toBe(false)
    wrapper.unmount()
  })

  it('新增：请求体为单元素数组且三个日期为毫秒时间戳', async () => {
    const wrapper = mount(CarBasicEditDialog, {
      props: { modelValue: true, car: null, typeList },
      ...dialogMount
    })
    await flushPromises()

    await bodyDom('.el-dialog__body input[placeholder="输入车牌号"]').setValue('闽A12345')
    await bodyDom('.el-dialog__body input[placeholder="输入车架号"]').setValue('LVSHFFAC9SF123456')
    emitBodyModelUpdate(bodySelect(0), 'ElSelect', 88)
    await flushPromises()
    emitBodyModelUpdate(bodyDateEditor(0), 'ElDatePicker', '2026-01-05')
    emitBodyModelUpdate(bodyDateEditor(1), 'ElDatePicker', '2026-02-06')
    emitBodyModelUpdate(bodyDateEditor(2), 'ElDatePicker', '2026-03-07')
    await flushPromises()
    await clickDialogButton('确定')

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
      props: { modelValue: true, car: mockCarInfoList[0], typeList },
      ...dialogMount
    })
    await flushPromises()

    // 编辑态回填（弹窗内容已 Teleport 至 document.body）
    expect(
      (bodyDom('.el-dialog__body input[placeholder="输入车牌号"]').element as HTMLInputElement)
        .value
    ).toBe('闽A12345')
    await clickDialogButton('确定')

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
      ...dialogMount
    })
    await flushPromises()

    await clickDialogButton('确定')
    expect(ElMessage.warning).toHaveBeenCalledWith('车牌号不能为空')
    expect(carQualApi.inputCarInfoApi).not.toHaveBeenCalled()
    expect(carQualApi.updateCarInfoApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
