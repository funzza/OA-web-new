/**
 * 车辆管理与企业资质管理模块视图单元测试 · 第二分册（任务卡 T-0025 / T-0066）
 * 覆盖：车辆基础信息维护、油费报销登记、油费报销查询、企业资质信息管理、
 * LI-100① 根路由重定向与免授权白名单回归
 * 使用汇总/详情/类型/录入/编辑弹窗见 car-qual-views.spec.ts；
 * 共享工具与接口 mock 见 carQualSpecUtils.ts
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 * 铁律②：弹窗内容经 Teleport 挂到 document.body，断言一律面向 document.body / 组件实例
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from './carQualSpecUtils'
import { ElMessage } from 'element-plus'
import * as carQualApi from '@/api/car-qual'
import CarBasicMaintainView from '@/modules/car-qual/views/CarBasicMaintainView.vue'
import CarFuelRegistView from '@/modules/car-qual/views/CarFuelRegistView.vue'
import CarFuelSearchView from '@/modules/car-qual/views/CarFuelSearchView.vue'
import QualInfoView from '@/modules/car-qual/views/QualInfoView.vue'
import CarFuelExpenseDialog from '@/modules/car-qual/components/CarFuelExpenseDialog.vue'
import QualInfoEditDialog from '@/modules/car-qual/components/QualInfoEditDialog.vue'
import { carQualRoutes } from '@/modules/car-qual/routes'
import {
  bodyDateEditor,
  bodyDom,
  bodySelect,
  bodyText,
  clearTeleportNodes,
  clickDialogButton,
  clickReset,
  clickSearch,
  emitBodyModelUpdate,
  findButtonByText,
  installCarQualApiMocks,
  installSilentMessages,
  mockCarInfoList,
  mountOptions
} from './carQualSpecUtils'

beforeEach(() => {
  clearTeleportNodes()
  vi.clearAllMocks()
  installSilentMessages()
  vi.spyOn(window, 'open').mockImplementation(() => null)
  installCarQualApiMocks()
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
    // 空费用拦截（铁律②：弹窗内容已 Teleport 至 document.body）
    await clickDialogButton('保存')
    expect(carQualApi.maintainCarApi).not.toHaveBeenCalled()

    await bodyDom('.el-dialog__body input[placeholder="输入维护费用"]').setValue('300')
    await clickDialogButton('保存')
    expect(carQualApi.maintainCarApi).toHaveBeenCalledWith({
      carId: 66,
      maintainType: 1,
      maintainFee: 300
    })
    expect(ElMessage.success).toHaveBeenCalledWith('维护成功！')
    wrapper.unmount()
  })

  it('维护费用弹窗重开时清空上一条记录的费用（铁律⑤）', async () => {
    const { options } = mountOptions()
    const wrapper = mount(CarBasicMaintainView, options)
    await flushPromises()

    await wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('row-click', mockCarInfoList[0], {}, new MouseEvent('click'))
    await flushPromises()

    // 第一次打开并填入费用后取消（不保存）
    await findButtonByText(wrapper, '维修')!.trigger('click')
    await flushPromises()
    await bodyDom('.el-dialog__body input[placeholder="输入维护费用"]').setValue('300')
    await clickDialogButton('取消')
    await flushPromises()
    expect(carQualApi.maintainCarApi).not.toHaveBeenCalled()

    // 重新打开：费用必须回到空值，严禁残留上一条记录的 300
    await findButtonByText(wrapper, '维修')!.trigger('click')
    await flushPromises()
    expect(
      (bodyDom('.el-dialog__body input[placeholder="输入维护费用"]').element as HTMLInputElement)
        .value
    ).toBe('')
    await clickDialogButton('取消')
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
    // 铁律②：记录弹窗内容已 Teleport 至 document.body
    expect(bodyText()).toContain('【闽A12345】维护记录')
    expect(bodyText()).toContain('维修')
    expect(bodyText()).toContain('维护费用(元)')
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
    // 组件实例断言：车牌下拉与报销人下拉由视图层经 props 下发
    const dialog = wrapper.findComponent(CarFuelExpenseDialog)
    expect(dialog.props('carNoList')).toEqual(['闽A12345', '闽B67890'])
    expect(dialog.props('staffList')).toEqual([{ staffId: 1001, staffName: '张三' }])
    await clickDialogButton('确定')
    expect(carQualApi.regOilExpenseApi).not.toHaveBeenCalled()

    // 铁律②：登记弹窗内容已 Teleport 至 document.body，按弹窗体内下拉顺序取，
    // 避免误中 OaTable 分页 sizes 选择器
    emitBodyModelUpdate(bodySelect(0), 'ElSelect', '闽A12345')
    emitBodyModelUpdate(bodySelect(1), 'ElSelect', 1001)
    await flushPromises()
    await bodyDom('.el-dialog__body input[placeholder="输入余额"]').setValue('200')
    await bodyDom('.el-dialog__body input[placeholder="输入报销金额"]').setValue('500')
    emitBodyModelUpdate(bodyDateEditor(0), 'ElDatePicker', '2026-01-05')
    await flushPromises()
    await clickDialogButton('确定')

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

    expect(carQualApi.pageOilExpenseApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ beginTime: '' })
    )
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
    // 组件实例断言：顶级新增模式且无上级
    const editor = wrapper.findComponent(QualInfoEditDialog)
    expect(editor.props('mode')).toBe('top')
    expect(editor.props('parentId')).toBe('')
    // 铁律②：弹窗标题已 Teleport 至 document.body
    expect(bodyText()).toContain('资质信息新增【顶级资质信息】')

    await bodyDom('.el-dialog__body input[placeholder="请输入资质名称"]').setValue('新增资质')
    emitBodyModelUpdate(bodySelect(0), 'ElSelect', 1)
    await flushPromises()
    await clickDialogButton('确定')

    expect(carQualApi.saveQualInfoApi).toHaveBeenCalledWith({
      aptitudeName: '新增资质',
      aptitudeType: 1,
      sort: '10',
      upAptitudeId: 0
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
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
    // 组件实例断言：子级新增模式并携带选中节点作为上级
    expect(wrapper.findComponent(QualInfoEditDialog).props('mode')).toBe('sub')
    expect(wrapper.findComponent(QualInfoEditDialog).props('parentId')).toBe(10)
    expect(bodyText()).toContain('上级资质名称：施工资质')
    await bodyDom('.el-dialog__body input[placeholder="请输入资质名称"]').setValue('子级资质')
    emitBodyModelUpdate(bodySelect(0), 'ElSelect', 2)
    await flushPromises()
    await clickDialogButton('确定')
    expect(carQualApi.saveQualInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ aptitudeName: '子级资质', aptitudeType: 2, upAptitudeId: 10 })
    )

    // 保存成功后按旧语义清空选中，需重新点击节点再编辑
    const reNodes = wrapper.findAll('.el-tree-node')
    await reNodes[1].find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    // 组件实例断言：编辑态回传选中节点 aptitudeId
    expect(wrapper.findComponent(QualInfoEditDialog).props('mode')).toBe('edit')
    expect(wrapper.findComponent(QualInfoEditDialog).props('editing')).toMatchObject({
      aptitudeId: 10
    })
    expect(bodyText()).toContain('资质信息编辑')
    await clickDialogButton('确定')
    expect(carQualApi.updateQualInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ aptitudeId: 10, aptitudeName: '施工资质', aptitudeType: 1 })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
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

  it('SEC-026：/car/carusedetail 经 skipMenuAuth + beforeEnter 继承父菜单鉴权，/qualInfo/index 保持默认顶级菜单守卫', () => {
    const carParent = carQualRoutes.find((route) => route.path === '/car')
    const detail = carParent?.children?.find((child) => child.path === 'carusedetail')
    expect(detail?.name).toBe('CarUseDetail')
    expect(detail?.meta?.skipMenuAuth).toBe(true)
    expect(detail?.beforeEnter).toBeTypeOf('function')

    const qualParent = carQualRoutes.find((route) => route.path === '/qualInfo')
    const qualIndex = qualParent?.children?.find((child) => child.path === 'index')
    expect(qualIndex?.name).toBe('QualInfoIndex')
    expect(qualIndex?.meta?.skipMenuAuth).toBeUndefined()
    expect(qualIndex?.beforeEnter).toBeUndefined()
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
