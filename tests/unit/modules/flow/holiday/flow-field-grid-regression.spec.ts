import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { ESLint } from 'eslint'
import HolidayApplyView from '@/modules/flow/holiday/views/HolidayApplyView.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { StaffDetailInfo } from '@/api/staff'
import type { HolidayFormData } from '@/modules/flow/holiday/types'
import type { HolidaySaveSubmitPayload } from '@/api/flow/holiday'
import * as holidayApi from '@/api/flow/holiday'
import * as dictApi from '@/api/sys/dict'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'

/**
 * T-0053 分片 A 回归单测：HolidayApplyView.vue 的 FlowFieldGrid 接线
 *
 * 背景（任务卡 §2.1）：FlowFieldGrid.updateFieldValue 以整对象浅拷贝触发
 * update:modelValue，而 useHolidayForm 返回的 form 为 reactive(...)（非 ref）。
 * 视图模板误写 `<FlowFieldGrid v-model="form">` 时，Vue 3 编译出
 * `$event => (_isRef(form) ? (form.value = $event) : null)`，导致全部内置控件
 * （非自定义插槽）的用户输入被静默丢弃。
 *
 * 本文件挂载真实 HolidayApplyView + 真实 FlowFieldGrid（不 stub 组件），
 * 从「真实 DOM 输入 → composable 状态 → 保存载荷 → 门禁接线 → ESLint 零违规」
 * 五层锁定正确接线范式 `:model-value="form"` + `@change="onFieldChange"`。
 * mock 骨架完整复用 tests/unit/modules/flow/holiday-apply-view.spec.ts。
 */

interface HolidayApplyVm {
  form: HolidayFormData
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 新建态默认登录用户（触发 isFormEdit = true） */
const applicantUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

/** 回归测试专用输入值 */
const WF_TITLE_INPUT = '系统管理员_请假申请'
const TRIP_REASON_INPUT = '家中有事处理'

describe('HolidayApplyView FlowFieldGrid 内置控件写回回归 (T-0053)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    // 默认 API Mock（与 holiday-apply-view.spec.ts 保持一致）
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

  /** 挂载真实视图（含真实 FlowFieldGrid，不 stub 任何流程组件） */
  async function mountApplyView() {
    useAuthStore().userInfo = applicantUser
    const wrapper = mount(HolidayApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    return wrapper
  }

  it('回归层 1：内置控件真实 DOM 输入必须经 @change 写回同一 reactive form', async () => {
    const wrapper = await mountApplyView()

    // 新建态：wfTitle（type: text，span 2，未标 readonly）渲染内置 el-input，
    // 是第一个 .field-wide。注意 Element Plus 的 el-input 不会把 :id 透传到内层
    // <input>（id 只落在 <label for>），故不按 input#field-wfTitle 定位。
    const wideFields = wrapper.findAll('.field-wide')
    expect(wideFields.length).toBeGreaterThanOrEqual(3)
    const wfTitleInput = wideFields[0].find('input.el-input__inner')
    expect(wfTitleInput.exists()).toBe(true)
    await wfTitleInput.setValue(WF_TITLE_INPUT)

    const vm = wrapper.vm as unknown as HolidayApplyVm
    expect(vm.form.wfTitle).toBe(WF_TITLE_INPUT)

    // 内置 textarea：tripReason（type: textarea，未配 slotName，span 2）
    const tripReasonTextarea = wideFields[2].find('textarea.el-textarea__inner')
    expect(tripReasonTextarea.exists()).toBe(true)
    await tripReasonTextarea.setValue(TRIP_REASON_INPUT)
    expect(vm.form.tripReason).toBe(TRIP_REASON_INPUT)
  })

  it('回归层 2：内置控件输入值必须进入保存载荷（wfBaseMsg.wfTitle / holiday.tripReason）', async () => {
    const wrapper = await mountApplyView()

    // 承接回归层 1 的输入方式与取值：仅通过真实 DOM 输入两个内置控件
    await wrapper.findAll('.field-wide')[0].find('input.el-input__inner').setValue(WF_TITLE_INPUT)
    await wrapper
      .findAll('.field-wide')[2]
      .find('textarea.el-textarea__inner')
      .setValue(TRIP_REASON_INPUT)

    const vm = wrapper.vm as unknown as HolidayApplyVm
    expect(vm.form.wfTitle).toBe(WF_TITLE_INPUT)
    expect(vm.form.tripReason).toBe(TRIP_REASON_INPUT)

    // 补齐其余必填项（插槽字段，由插槽自行 v-model 绑定，与 holiday-apply-view.spec.ts 一致）
    vm.form.holidayType = '2'
    vm.form.beginDate = '2026-05-11'
    vm.form.beginHour = '08:30时'
    vm.form.endDate = '2026-05-11'
    vm.form.endHour = '17:30时'
    vm.form.isExpatriate = 1
    vm.form.totalDays = '1.00'

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(holidayApi.saveHolidayApi).toHaveBeenCalledTimes(1)
    // 载荷键路径依据 useHolidayForm.getSaveSubmitPayload：wfBaseMsg.wfTitle 与 holiday.tripReason
    const payload = vi.mocked(holidayApi.saveHolidayApi).mock
      .calls[0][0] as HolidaySaveSubmitPayload
    expect(payload.wfBaseMsg.wfTitle).toBe(WF_TITLE_INPUT)
    expect(payload.holiday.tripReason).toBe(TRIP_REASON_INPUT)
  })

  it('回归层 3：FlowFieldGrid 的 change 事件必须被 @change 单键原地写回（门禁接线）', async () => {
    const wrapper = await mountApplyView()

    const vm = wrapper.vm as unknown as HolidayApplyVm
    const formRefBefore = vm.form

    // 逐个 FlowFieldGrid 派发 change(key, value)（真实组件实例，非 stub），
    // 并在每个网格上立即断言：任一网格缺失 @change 监听，其写回断言当即失败，
    // 不会因另一个网格的监听代为写回而被掩盖。
    const grids = wrapper.findAllComponents(FlowFieldGrid)
    expect(grids.length).toBe(2)
    for (const grid of grids) {
      grid.vm.$emit('change', 'wfTitle', '门禁回归值')
      expect(vm.form.wfTitle).toBe('门禁回归值')
      grid.vm.$emit('change', 'importance', '1')
      expect(vm.form.importance).toBe('1')
    }
    await flushPromises()

    // 修复前视图侧没有 @change 监听，这两个断言必然失败——构成真正的回归网
    expect(vm.form.wfTitle).toBe('门禁回归值')
    expect(vm.form.importance).toBe('1')
    // 原地写回：仍是同一个 reactive 实例，未发生整体替换
    expect(vm.form).toBe(formRefBefore)
  })

  it('回归层 4：门禁零违规自锁——HolidayApplyView.vue 不得命中 vue/no-restricted-syntax', async () => {
    const eslint = new ESLint()
    const results = await eslint.lintFiles(['src/modules/flow/holiday/views/HolidayApplyView.vue'])
    const messages = results.flatMap((r) => r.messages)

    // 门禁规则 0 命中（过滤 ruleId，避免被其他 vue 规则干扰）
    const gateHits = messages.filter((m) => m.ruleId === 'vue/no-restricted-syntax')
    expect(gateHits).toHaveLength(0)

    // 自锁：该文件不得残留任何 error 级消息
    const errors = messages.filter((m) => m.severity === 2)
    expect(errors).toHaveLength(0)
  }, 60000)
})
