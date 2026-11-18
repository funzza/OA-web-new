import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import HolidayApplyView from '@/modules/flow/holiday/views/HolidayApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { StaffDetailInfo } from '@/api/staff'
import type { HolidayFormData } from '@/modules/flow/holiday/types'
import * as holidayApi from '@/api/flow/holiday'
import * as dictApi from '@/api/sys/dict'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'

interface HolidayApplyVm {
  form: HolidayFormData
  actionController: {
    selDealManVisible: { value: boolean }
  }
  switchType: number
}

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

describe('请假申请视图组件 (HolidayApplyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    // 默认 API Mock
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '2', valueName: '事假' },
      { keyValue: '3', valueName: '病假' },
      { keyValue: '5', valueName: '年假' }
    ])
    vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getAnnualVacationResidueApi').mockResolvedValue(5)
    vi.spyOn(holidayApi, 'getAwardVacationResidueApi').mockResolvedValue(2)
    vi.spyOn(holidayApi, 'getWorkVacationResidueApi').mockResolvedValue(3)
    vi.spyOn(holidayApi, 'getExpatriateVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(holidayApi, 'getMonthlyVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(orgApi, 'getOrgInfoApi').mockResolvedValue({ orgId: 10, shortName: '技术部', type: 1 })
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
    const mockStaffDetail: StaffDetailInfo = {
      staffId: 1001,
      staffName: '张三',
      haveAnnualVacation: 1
    }
    vi.spyOn(staffApi, 'getStaffInfoDetailApi').mockResolvedValue(mockStaffDetail)
    vi.spyOn(holidayApi, 'getHolidayInfoApi').mockResolvedValue({
      holiday: {
        wfInstId: 10,
        holidayType: '2',
        holidayTypeName: '事假',
        beginDate: 1746921600000,
        beginHour: '08:30',
        endDate: 1746921600000,
        endHour: '17:30',
        applyDate: 1746921600000,
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        totalDays: 1,
        tripReason: '处理私事'
      },
      wfBaseMsg: {
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_处理私事_事假_1天_请假申请',
        importance: '0'
      },
      attachs: []
    })
    vi.spyOn(holidayApi, 'saveHolidayApi').mockResolvedValue(10)
    vi.spyOn(holidayApi, 'submitHolidayApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  })

  it('新建态：渲染填写中徽标、展示岗位类别选择器与保存/提交按钮', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 徽标状态
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    // 岗位类别渲染（复刻 isFormEdit 为 true 时显示）
    expect(wrapper.text()).toContain('岗位类别')

    // 按钮显隐：存在保存与提交，无调度/回退/撤回
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交')
    expect(actionText).not.toContain('回退')
  })

  it('审批办理态 (isOprate)：岗位类别隐藏，渲染回退与调度提交按钮，表单字段只读', async () => {
    const authStore = useAuthStore()
    const leader: UserInfo = {
      userId: 202,
      userName: '李领导',
      loginCode: 'lilingdao',
      orgId: 10,
      orgName: '技术部',
      staffId: 2002,
      userType: 3
    }
    authStore.userInfo = leader

    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    routeQuery.taskId = '99'

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('待办理')

    // 岗位类别在非编辑态下不渲染
    expect(wrapper.text()).not.toContain('岗位类别')

    // 审批意见框展示
    expect(wrapper.find('#section-opinion').exists()).toBe(true)

    // 审批动作栏：有回退、提交，无保存
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('回退')
    expect(actionText).toContain('提交')
    expect(actionText).not.toContain('保存')
  })

  it('归档态 (isH = 1)：徽标已归档且隐藏编辑/审批操作按钮', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).not.toContain('回退')
  })

  it('可撤回态 (isRecall)：展示撤回按钮并触发撤回确认', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.taskId = '99'

    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('撤回')

    const recallBtn = wrapper.findAll('button').find((b) => b.text().includes('撤回'))
    expect(recallBtn).toBeDefined()
    await recallBtn!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(instApi.recallProcessApi).toHaveBeenCalledWith({ taskId: '99' })
  })

  it('保存表单前置校验拦截与成功执行', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()

    // 空表单保存触发拦截
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalled()

    // 补齐字段后保存
    const vm = wrapper.vm as unknown as HolidayApplyVm
    vm.form.holidayType = '2'
    vm.form.beginDate = '2026-05-11'
    vm.form.beginHour = '08:30时'
    vm.form.endDate = '2026-05-11'
    vm.form.endHour = '17:30时'
    vm.form.isExpatriate = 1
    vm.form.totalDays = '1.00'
    vm.form.tripReason = '私事处理'

    await saveBtn!.trigger('click')
    await flushPromises()
    expect(holidayApi.saveHolidayApi).toHaveBeenCalled()
  })

  it('提交流程需人工选人时调起 SelDealManDialog', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = wrapper.vm as unknown as HolidayApplyVm
    vm.form.holidayType = '2'
    vm.form.beginDate = '2026-05-11'
    vm.form.beginHour = '08:30时'
    vm.form.endDate = '2026-05-11'
    vm.form.endHour = '17:30时'
    vm.form.isExpatriate = 1
    vm.form.totalDays = '1.00'
    vm.form.tripReason = '私事处理'

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    expect(submitBtn).toBeDefined()

    await submitBtn!.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(vm.actionController.selDealManVisible.value).toBe(true)
  })

  it('三页签切换同步更新 switchType', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const tabButtons = wrapper.findAll('.form-tabbar button')
    expect(tabButtons.length).toBe(3)

    // 点击流程图
    await tabButtons[1].trigger('click')
    expect((wrapper.vm as unknown as HolidayApplyVm).switchType).toBe(2)

    // 点击流程日志
    await tabButtons[2].trigger('click')
    expect((wrapper.vm as unknown as HolidayApplyVm).switchType).toBe(3)
  })

  it('跨单重置：从详情态切换到新建态时完整清空残留字段与页签状态', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }

    routeQuery.wfInstId = '10'
    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = wrapper.vm as unknown as HolidayApplyVm
    expect(vm.form.tripReason).toBe('处理私事')
    vm.switchType = 3

    delete routeQuery.wfInstId
    routeQuery.wfId = '2'
    await flushPromises()

    expect(vm.form.wfInstId).toBeNull()
    expect(vm.form.wfId).toBe('2')
    expect(vm.form.tripReason).toBe('')
    expect(vm.form.totalDays).toBe('')
    expect(vm.switchType).toBe(1)
  })
})
