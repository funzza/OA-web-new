import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import WorkTravelApplyView from '@/modules/flow/hr-attendance/views/WorkTravelApplyView.vue'
import OutApplyView from '@/modules/flow/hr-attendance/views/OutApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as tripApi from '@/api/flow/hr-attendance/trip'
import * as outApi from '@/api/flow/hr-attendance/out'
import * as dictApi from '@/api/sys/dict'
import * as holidayApi from '@/api/flow/holiday'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'
import {
  buildTravelWfTitle,
  buildTogetherIdString,
  combineTravelDateAndHour,
  formatTravelDate,
  parseTravelDate,
  validateTravelEndDateChange,
  validateTravelEndHourChange,
  validateTravelForm,
  type WorkTravelFormData
} from '@/modules/flow/hr-attendance/composables/useWorkTravelForm'
import {
  buildOutWfTitle,
  calculateOutTotalHours,
  checkOutSupplementTimeLimit,
  formatOutDate,
  parseOutDate,
  validateOutEndDateChange,
  validateOutEndHourChange,
  validateOutForm,
  type OutApplyFormData
} from '@/modules/flow/hr-attendance/composables/useOutApplyForm'

/**
 * T-0047 §2.2 Subagent B（出差申请 + 外出申请）单测
 * 覆盖：天数折算 / 冬令时工时 / 补办时限 / defWfTitle / 联动校验消息 + 视图三态挂载
 * 后端未启动，一律 mock；固定日期口径 2026-11-16（周一）
 */

interface TravelVm {
  form: WorkTravelFormData
  switchType: number
}

interface OutVm {
  form: OutApplyFormData
  switchType: number
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

const ASSIGNEE: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

/** 出差详情 mock（编辑态基准：2026-11-16 09:30 ~ 2026-11-17 17:00） */
function buildTripDetail() {
  return {
    dest: '北京',
    vehicle: '1',
    vehicleName: '飞机',
    beginDate: new Date(2026, 10, 16, 9, 30).getTime(),
    endDate: new Date(2026, 10, 17, 17, 0).getTime(),
    totalDays: 2,
    totalHours: 0,
    tripReason: '项目考察',
    applyMan: 101,
    applyManName: '张三',
    orgName: '技术部',
    applyDate: new Date(2026, 10, 16).getTime(),
    together: '7;8;',
    togethers: [
      { staffId: 7, staffName: '李四' },
      { staffId: 8, staffName: '王五' }
    ],
    wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '张三_项目考察_出差申请', importance: '1' },
    attachs: []
  }
}

/** 外出详情 mock（2026-11-16 09:00 ~ 2026-11-16 18:00） */
function buildOutDetail() {
  return {
    totalHours: 7,
    outReason: '外出办事',
    beginDate: new Date(2026, 10, 16, 9, 0).getTime(),
    endDate: new Date(2026, 10, 16, 18, 0).getTime(),
    applyMan: 101,
    applyManName: '张三',
    orgName: '技术部',
    applyDate: new Date(2026, 10, 16).getTime(),
    wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '张三_外出办事_外出申请', importance: '1' },
    attachs: []
  }
}

function mockCommonApis() {
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
    { keyValue: '1', valueName: '飞机' },
    { keyValue: '2', valueName: '火车' }
  ])
  vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
  vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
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
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(tripApi, 'getTripInfoApi').mockResolvedValue(buildTripDetail())
  vi.spyOn(tripApi, 'saveTripApi').mockResolvedValue(10)
  vi.spyOn(tripApi, 'submitTripApi').mockResolvedValue({ success: true })
  vi.spyOn(outApi, 'getOutInfoApi').mockResolvedValue(buildOutDetail())
  vi.spyOn(outApi, 'saveOutApi').mockResolvedValue(10)
  vi.spyOn(outApi, 'submitOutApi').mockResolvedValue({ success: true })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const k of Object.keys(routeQuery)) delete routeQuery[k]
  mockCommonApis()
})

/* ------------------------------------------------------------------ */
/* 一、出差申请纯函数                                                   */
/* ------------------------------------------------------------------ */

describe('出差申请纯函数 (useWorkTravelForm)', () => {
  describe('defWfTitle（旧 :661-674）', () => {
    it('无同行人员：applyManName_tripReason_出差申请_天数：N', () => {
      expect(
        buildTravelWfTitle({ applyManName: '张三', tripReason: '项目考察', totalDays: 2 })
      ).toBe('张三_项目考察_出差申请_天数：2')
    })

    it('有同行人员：同行人员姓名以 ; 连接（含末尾分号）+ _天数：', () => {
      expect(
        buildTravelWfTitle({
          applyManName: '张三',
          tripReason: '项目考察',
          togetherNames: ['李四', '王五'],
          totalDays: 2
        })
      ).toBe('张三_项目考察_出差申请_同行人员:李四;王五;_天数：2')
    })

    it('totalDays 为空时标题以冒号结尾（复刻旧字符串拼接）', () => {
      expect(buildTravelWfTitle({ applyManName: '张三', tripReason: '事' })).toBe(
        '张三_事_出差申请_天数：'
      )
    })
  })

  describe('同行人员 staffId 串与日期时刻合成（旧 :816-819、:842-852）', () => {
    it('staffId 以 ; 连接且含末尾分号', () => {
      expect(buildTogetherIdString([{ staffId: 7 }, { staffId: 8 }])).toBe('7;8;')
      expect(buildTogetherIdString([])).toBe('')
    })

    it('日期 + 时刻合成为毫秒时间戳', () => {
      expect(combineTravelDateAndHour('2026-11-16', '09:30')).toBe(
        new Date(2026, 10, 16, 9, 30).getTime()
      )
      expect(combineTravelDateAndHour('', '09:30')).toBeNull()
    })
  })

  describe('日期解析与显示格式化（旧 util.format）', () => {
    it('parseTravelDate 兼容毫秒 / 日期串 / ISO 串', () => {
      expect(parseTravelDate(new Date(2026, 10, 16, 9, 30).getTime())).toEqual(
        new Date(2026, 10, 16, 9, 30)
      )
      expect(parseTravelDate('2026-11-16')).toEqual(new Date(2026, 10, 16))
      expect(parseTravelDate('2026-11-16T09:30:00')).toEqual(new Date(2026, 10, 16, 9, 30))
      expect(parseTravelDate(null)).toBeNull()
      expect(parseTravelDate('')).toBeNull()
    })

    it('formatTravelDate 输出 yyyy-MM-dd 与 yyyy-MM-dd hh:mm', () => {
      expect(formatTravelDate(new Date(2026, 10, 16, 9, 5).getTime())).toBe('2026-11-16')
      expect(formatTravelDate(new Date(2026, 10, 16, 9, 5).getTime(), true)).toBe(
        '2026-11-16 09:05'
      )
      expect(formatTravelDate(null)).toBe('')
    })
  })

  describe('联动校验消息（旧 watch :512-616）', () => {
    it('结束日期缺开始时刻 → 请先选择出差开始时间', () => {
      expect(validateTravelEndDateChange('2026-11-16', '', '2026-11-17')).toBe(
        '请先选择出差开始时间'
      )
      expect(validateTravelEndDateChange('', '', '2026-11-17')).toBe('请先选择出差开始时间')
    })

    it('结束日期早于开始日期 → 出差结束日期需晚于出差开始日期', () => {
      expect(validateTravelEndDateChange('2026-11-17', '09:00', '2026-11-16')).toBe(
        '出差结束日期需晚于出差开始日期'
      )
    })

    it('合法结束日期返回 null', () => {
      expect(validateTravelEndDateChange('2026-11-16', '09:00', '2026-11-17')).toBeNull()
      expect(validateTravelEndDateChange('2026-11-16', '09:00', '')).toBeNull()
    })

    it('结束时刻缺开始日期/时刻 → 请先选择出差开始时间', () => {
      expect(validateTravelEndHourChange('2026-11-16', '', '2026-11-16', '17:00')).toBe(
        '请先选择出差开始时间'
      )
      expect(validateTravelEndHourChange('', '09:00', '2026-11-16', '17:00')).toBe(
        '请先选择出差开始时间'
      )
    })

    it('结束时刻缺结束日期 → 请先选择出差结束日期', () => {
      expect(validateTravelEndHourChange('2026-11-16', '09:00', '', '17:00')).toBe(
        '请先选择出差结束日期'
      )
    })

    it('同日结束时刻小于开始时刻 → 结束时间不能小于开始时间', () => {
      expect(validateTravelEndHourChange('2026-11-16', '09:00', '2026-11-16', '08:00')).toBe(
        '结束时间不能小于开始时间'
      )
    })

    it('跨天时刻更早不拦截（仅同日比较，复刻旧逻辑）', () => {
      expect(validateTravelEndHourChange('2026-11-16', '17:00', '2026-11-17', '08:00')).toBeNull()
    })
  })

  describe('提交表单校验（旧 validateForm 顺序与文案）', () => {
    it('按 dest → vehicle → beginDate → endDate → tripReason 顺序返回首个失败项', () => {
      expect(validateTravelForm({})).toEqual({ valid: false, message: '目的地不能为空' })
      expect(validateTravelForm({ dest: '北京' })).toEqual({
        valid: false,
        message: '请选择交通工具'
      })
      expect(validateTravelForm({ dest: '北京', vehicle: '1' })).toEqual({
        valid: false,
        message: '请选择出差开始日期'
      })
      expect(validateTravelForm({ dest: '北京', vehicle: '1', beginDate: '2026-11-16' })).toEqual({
        valid: false,
        message: '请选择出差结束日期'
      })
      expect(
        validateTravelForm({
          dest: '北京',
          vehicle: '1',
          beginDate: '2026-11-16',
          endDate: '2026-11-17'
        })
      ).toEqual({ valid: false, message: '出差理由不能为空' })
    })

    it('全部填写通过校验', () => {
      expect(
        validateTravelForm({
          dest: '北京',
          vehicle: '1',
          beginDate: '2026-11-16',
          endDate: '2026-11-17',
          tripReason: '项目考察'
        })
      ).toEqual({ valid: true })
    })

    it('vehicle 为数字 0 视为非空（复刻旧 isEmpty 语义）', () => {
      expect(
        validateTravelForm({
          dest: '北京',
          vehicle: 0,
          beginDate: '2026-11-16',
          endDate: '2026-11-17',
          tripReason: '项目考察'
        })
      ).toEqual({ valid: true })
    })
  })
})

/* ------------------------------------------------------------------ */
/* 二、外出申请纯函数                                                   */
/* ------------------------------------------------------------------ */

describe('外出申请纯函数 (useOutApplyForm)', () => {
  describe('defWfTitle（旧 :349-351）', () => {
    it('applyManName_outReason_外出申请', () => {
      expect(buildOutWfTitle('张三', '外出办事')).toBe('张三_外出办事_外出申请')
      expect(buildOutWfTitle()).toBe('__外出申请')
    })
  })

  describe('联动校验消息（旧 watch :353-456）', () => {
    const now = new Date(2026, 10, 16, 10, 0)

    it('结束日期缺开始时刻 → 请先选择外出开始时间', () => {
      expect(validateOutEndDateChange({ beginDate: '2026-11-16' }, '2026-11-17', now)).toBe(
        '请先选择外出开始时间'
      )
      expect(validateOutEndDateChange({}, '2026-11-17', now)).toBe('请先选择外出开始时间')
    })

    it('结束日期早于开始日期 → 外出结束日期需晚于外出开始日期', () => {
      expect(
        validateOutEndDateChange({ beginDate: '2026-11-16', beginHour: '09:00' }, '2026-11-15', now)
      ).toBe('外出结束日期需晚于外出开始日期')
    })

    it('结束日期早于上一个工作日 → 不允许后补外出流程（已超过一个工作日）', () => {
      // now=2026-11-16（周一），上一个工作日为 2026-11-13（周五）
      expect(
        validateOutEndDateChange({ beginDate: '2026-11-10', beginHour: '09:00' }, '2026-11-12', now)
      ).toBe('不允许后补外出流程，请确认外出结束时间！(已超过一个工作日)')
    })

    it('结束日期不早于上一个工作日 → 放行', () => {
      expect(
        validateOutEndDateChange({ beginDate: '2026-11-13', beginHour: '09:00' }, '2026-11-16', now)
      ).toBeNull()
    })

    it('结束时刻缺开始/结束信息与同日时刻校验', () => {
      expect(validateOutEndHourChange('2026-11-16', '', '2026-11-16', '17:00')).toBe(
        '请先选择外出开始时间'
      )
      expect(validateOutEndHourChange('2026-11-16', '09:00', '', '17:00')).toBe(
        '请先选择外出结束日期'
      )
      expect(validateOutEndHourChange('2026-11-16', '09:00', '2026-11-16', '08:00')).toBe(
        '结束时间不能小于开始时间'
      )
      expect(validateOutEndHourChange('2026-11-16', '09:00', '2026-11-16', '18:00')).toBeNull()
    })
  })

  describe('补办上月考勤时限（旧 onSubmit:647-655）', () => {
    it('当前月份晚于开始月份且超过本月第 2 个工作日 → 拦截', () => {
      // 2026-11 第 2 个工作日为 11-03 23:59:59.999
      expect(checkOutSupplementTimeLimit('2026-10-15', new Date(2026, 10, 16, 10, 0), [], [])).toBe(
        '只有本月2个工作日内才能补上月考勤流程！'
      )
    })

    it('本月 2 个工作日内补办放行', () => {
      expect(
        checkOutSupplementTimeLimit('2026-10-15', new Date(2026, 10, 2, 10, 0), [], [])
      ).toBeNull()
    })

    it('当月与空开始日期不拦截', () => {
      expect(
        checkOutSupplementTimeLimit('2026-11-16', new Date(2026, 10, 16, 10, 0), [], [])
      ).toBeNull()
      expect(checkOutSupplementTimeLimit('', new Date(2026, 10, 16, 10, 0), [], [])).toBeNull()
    })
  })

  describe('提交表单校验（旧 validateForm 顺序与文案）', () => {
    it('按 totalHours → outReason → beginDate → endDate 顺序返回首个失败项', () => {
      expect(validateOutForm({})).toEqual({ valid: false, message: '请填写外出总小时数' })
      expect(validateOutForm({ totalHours: 3 })).toEqual({
        valid: false,
        message: '外出事由不能为空'
      })
      expect(validateOutForm({ totalHours: 3, outReason: '外出办事' })).toEqual({
        valid: false,
        message: '请选择休假开始时间'
      })
      expect(
        validateOutForm({ totalHours: 3, outReason: '外出办事', beginDate: '2026-11-16' })
      ).toEqual({ valid: false, message: '请选择休假结束时间' })
    })

    it('totalHours 为 0 视为非空（复刻旧 isEmpty 语义）', () => {
      expect(validateOutForm({ totalHours: 0 })).toEqual({
        valid: false,
        message: '外出事由不能为空'
      })
    })

    it('全部填写通过校验', () => {
      expect(
        validateOutForm({
          totalHours: 7,
          outReason: '外出办事',
          beginDate: '2026-11-16',
          endDate: '2026-11-16'
        })
      ).toEqual({ valid: true })
    })
  })

  describe('冬令时工时计算（旧 :898-951，#137）', () => {
    it('同一天 09:00-18:00 = 7 小时（扣午休）', () => {
      expect(
        calculateOutTotalHours({
          beginDate: '2026-11-16',
          beginHour: '09:00',
          endDate: '2026-11-16',
          endHour: '18:00'
        })
      ).toBe(7)
    })

    it('11:30-13:30 仅计 1 小时', () => {
      expect(
        calculateOutTotalHours({
          beginDate: '2026-11-16',
          beginHour: '11:30',
          endDate: '2026-11-16',
          endHour: '13:30'
        })
      ).toBe(1)
    })

    it('周末不计工时', () => {
      expect(
        calculateOutTotalHours({
          beginDate: '2026-11-14',
          beginHour: '09:00',
          endDate: '2026-11-14',
          endHour: '12:00'
        })
      ).toBe(0)
    })

    it('跨天（周五下午 → 周一上午）= 3.5 小时', () => {
      expect(
        calculateOutTotalHours({
          beginDate: '2026-11-13',
          beginHour: '15:00',
          endDate: '2026-11-16',
          endHour: '10:00'
        })
      ).toBe(3.5)
    })

    it('formatOutDate / parseOutDate 与出差同口径', () => {
      expect(formatOutDate(new Date(2026, 10, 16, 9, 5).getTime(), true)).toBe('2026-11-16 09:05')
      expect(parseOutDate('2026-11-16')).toEqual(new Date(2026, 10, 16))
    })
  })
})

/* ------------------------------------------------------------------ */
/* 三、视图：出差申请                                                   */
/* ------------------------------------------------------------------ */

describe('出差申请视图组件 (WorkTravelApplyView.vue)', () => {
  it('新建态：填写中徽标、保存/提交按钮与全部表单标签', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    const text = wrapper.text()
    expect(text).toContain('目的地')
    expect(text).toContain('交通工具')
    expect(text).toContain('出差时间')
    expect(text).toContain('总共')
    expect(text).toContain('出差事由')
    expect(text).toContain('同行人员')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交')
    expect(actionText).not.toContain('回退')
  })

  it('新建态：defWfTitle 随 tripReason 实时生成（旧 :661-674）', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as TravelVm
    vm.form.tripReason = '项目考察'
    await flushPromises()
    expect(wrapper.text()).toContain('张三_项目考察_出差申请_天数：')
  })

  it('编辑态联动：日期/时刻互相清空并按结束时刻折算天数（旧 :512-616、:1196-1230）', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as TravelVm

    // 选择开始日期 → 清空开始时刻/结束日期/结束时刻
    vm.form.beginDate = '2026-11-16'
    await flushPromises()
    expect(vm.form.beginHour).toBe('')
    expect(vm.form.endDate).toBe('')
    expect(vm.form.endHour).toBe('')

    // 无开始日期选时刻 → 拦截并清空
    vm.form.beginHour = '09:00'
    await flushPromises()
    expect(vm.form.beginHour).toBe('09:00')

    vm.form.endDate = '2026-11-17'
    await flushPromises()
    expect(vm.form.endHour).toBe('')

    // 结束时刻合法 → 折算 2 天（上午出发 1 天 + 下午返回 1 天）
    vm.form.endHour = '17:00'
    await flushPromises()
    expect(vm.form.totalDays).toBe(2)
  })

  it('编辑态联动：结束时刻缺开始时间提示并清空（旧 :535-543）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as TravelVm

    vm.form.endHour = '17:00'
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('请先选择出差开始时间')
    expect(vm.form.endHour).toBe('')
  })

  it('编辑态联动：同日结束时刻小于开始时刻提示且不折算天数（旧 :554-563）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as TravelVm

    vm.form.beginDate = '2026-11-16'
    await flushPromises()
    vm.form.beginHour = '09:00'
    await flushPromises()
    vm.form.endDate = '2026-11-16'
    await flushPromises()
    vm.form.endHour = '08:00'
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('结束时间不能小于开始时间')
    expect(vm.form.endHour).toBe('')
    expect(vm.form.totalDays).toBe('')
  })

  it('保存不执行表单校验（旧 onSave:953-971 校验被注释）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(warnSpy).not.toHaveBeenCalled()
    expect(tripApi.saveTripApi).toHaveBeenCalled()
  })

  it('提交执行表单校验：空表单拦截在目的地（旧 onSubmit:862-889）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('目的地不能为空')
    expect(tripApi.submitTripApi).not.toHaveBeenCalled()
  })

  it('编辑态详情回填：拆分时刻、日期格式化为 yyyy-MM-dd、同行人员回填（旧 :722-813）', async () => {
    useAuthStore().userInfo = CREATOR
    routeQuery.wfInstId = '10'
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as TravelVm
    expect(vm.form.beginHour).toBe('09:30')
    expect(vm.form.endHour).toBe('17:00')
    expect(vm.form.beginDate).toBe('2026-11-16')
    expect(vm.form.endDate).toBe('2026-11-17')
    expect(vm.form.dest).toBe('北京')
    expect(wrapper.text()).toContain('李四')
    expect(wrapper.text()).toContain('王五')
  })

  it('编辑态提交：载荷合成日期时刻毫秒、together 为 staffId 串、wfTitle 取 defWfTitle（旧 :814-859）', async () => {
    useAuthStore().userInfo = CREATOR
    routeQuery.wfInstId = '10'
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(tripApi.submitTripApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(tripApi.submitTripApi).mock.calls[0][0]
    expect(payload.beginDate).toBe(new Date(2026, 10, 16, 9, 30).getTime())
    expect(payload.endDate).toBe(new Date(2026, 10, 17, 17, 0).getTime())
    expect(payload.applyDate).toBe(new Date(2026, 10, 16).getTime())
    expect(payload.beginHour).toBe('09:30')
    expect(payload.endHour).toBe('17:00')
    expect(payload.together).toBe('7;8;')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_项目考察_出差申请_同行人员:李四;王五;_天数：2')
  })

  it('只读态详情回填：日期格式化为 yyyy-MM-dd hh:mm、申请日期格式化展示（旧 :753-756）', async () => {
    useAuthStore().userInfo = ASSIGNEE
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as TravelVm
    expect(vm.form.beginDate).toBe('2026-11-16 09:30')
    expect(vm.form.endDate).toBe('2026-11-17 17:00')
    // 同行人员只读展示姓名
    expect(wrapper.text()).toContain('李四;王五')
    // 申请日期只读格式化（旧 getWorkApply 未格式化 applyDate，新实现按可读性展示）
    expect(wrapper.text()).toContain('2026-11-16')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).toContain('回退')
  })

  it('同行人员选人确认后写入已选并参与提交载荷（旧 :88-198、:816-819）', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as TravelVm & { confirmTogether: (list: unknown[]) => void }

    vm.confirmTogether([{ staffId: 9, staffName: '赵六' }])
    await flushPromises()
    expect(wrapper.text()).toContain('赵六')

    vm.form.dest = '北京'
    await flushPromises()
    vm.form.vehicle = '1'
    await flushPromises()
    vm.form.beginDate = '2026-11-16'
    await flushPromises()
    vm.form.beginHour = '09:00'
    await flushPromises()
    vm.form.endDate = '2026-11-17'
    await flushPromises()
    vm.form.endHour = '17:00'
    await flushPromises()
    vm.form.tripReason = '项目考察'
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    const payload = vi.mocked(tripApi.submitTripApi).mock.calls[0][0]
    expect(payload.together).toBe('9;')
    expect(payload.wfBaseMsg.wfTitle).toContain('同行人员:赵六;')
  })

  it('归档态 (isH=1)：徽标已归档且隐藏编辑/审批按钮', async () => {
    useAuthStore().userInfo = CREATOR
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    const wrapper = mount(WorkTravelApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).not.toContain('回退')
  })
})

/* ------------------------------------------------------------------ */
/* 四、视图：外出申请                                                   */
/* ------------------------------------------------------------------ */

describe('外出申请视图组件 (OutApplyView.vue)', () => {
  beforeEach(() => {
    // 固定“现在”为 2026-11-16 10:00（周一），保证补办时限与上一个工作日校验确定性
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 16, 10, 0, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('新建态：填写中徽标、保存/提交按钮与表单标签', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    const text = wrapper.text()
    expect(text).toContain('外出时间')
    expect(text).toContain('总共')
    expect(text).toContain('外出事由')
    // 编辑态展示默认计算说明（旧 :121）
    expect(text).toContain('默认计算扣除周末及节假日')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交')
  })

  it('编辑态联动：结束时刻变化按冬令时折算总工时（旧 :376-404、:898-951）', async () => {
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as OutVm

    vm.form.beginDate = '2026-11-16'
    await flushPromises()
    expect(vm.form.beginHour).toBe('')
    expect(vm.form.endDate).toBe('')

    vm.form.beginHour = '09:00'
    await flushPromises()
    vm.form.endDate = '2026-11-16'
    await flushPromises()
    expect(vm.form.endHour).toBe('')

    vm.form.endHour = '18:00'
    await flushPromises()
    expect(vm.form.totalHours).toBe(7)
  })

  it('编辑态联动：结束日期早于上一个工作日被拦截并清空（旧 :425-434）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as OutVm

    vm.form.beginDate = '2026-11-10'
    await flushPromises()
    vm.form.beginHour = '09:00'
    await flushPromises()
    vm.form.endDate = '2026-11-12'
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith(
      '不允许后补外出流程，请确认外出结束时间！(已超过一个工作日)'
    )
    expect(vm.form.endDate).toBe('')
  })

  it('保存不执行表单校验（旧 onSave:633-645）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(warnSpy).not.toHaveBeenCalled()
    expect(outApi.saveOutApi).toHaveBeenCalled()
  })

  it('提交执行表单校验：空表单拦截在总小时数（旧 doSubmit:554-564）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('请填写外出总小时数')
    expect(outApi.submitOutApi).not.toHaveBeenCalled()
  })

  it('提交前置校验：超过本月 2 个工作日补办上月流程被拦截（旧 onSubmit:647-655）', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning')
    useAuthStore().userInfo = CREATOR
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const vm = wrapper.vm as unknown as OutVm

    vm.form.totalHours = 7
    vm.form.outReason = '外出办事'
    vm.form.beginDate = '2026-10-15'
    vm.form.beginHour = '09:00'
    vm.form.endDate = '2026-10-15'
    vm.form.endHour = '18:00'
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warnSpy).toHaveBeenCalledWith('只有本月2个工作日内才能补上月考勤流程！')
    expect(outApi.submitOutApi).not.toHaveBeenCalled()
  })

  it('编辑态详情回填：拆分时刻、日期格式化为 yyyy-MM-dd、applyDate 格式化（旧 :500-539）', async () => {
    useAuthStore().userInfo = CREATOR
    routeQuery.wfInstId = '10'
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as OutVm
    expect(vm.form.beginHour).toBe('09:00')
    expect(vm.form.endHour).toBe('18:00')
    expect(vm.form.beginDate).toBe('2026-11-16')
    expect(vm.form.endDate).toBe('2026-11-16')
    expect(vm.form.applyDate).toBe('2026-11-16')
    expect(vm.form.totalHours).toBe(7)
  })

  it('只读态详情回填：日期格式化为 yyyy-MM-dd hh:mm（旧 :522-533）', async () => {
    useAuthStore().userInfo = ASSIGNEE
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const vm = wrapper.vm as unknown as OutVm
    expect(vm.form.beginDate).toBe('2026-11-16 09:00')
    expect(vm.form.endDate).toBe('2026-11-16 18:00')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).toContain('回退')
  })

  it('编辑态提交：载荷仅提交日期毫秒且时刻独立承载、wfTitle 取 defWfTitle（旧 :573-592）', async () => {
    useAuthStore().userInfo = CREATOR
    routeQuery.wfInstId = '10'
    const wrapper = mount(OutApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(outApi.submitOutApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(outApi.submitOutApi).mock.calls[0][0]
    // 外出与出差不同：beginDate/endDate 仅日期部分毫秒
    expect(payload.beginDate).toBe(new Date(2026, 10, 16, 0, 0, 0, 0).getTime())
    expect(payload.endDate).toBe(new Date(2026, 10, 16, 0, 0, 0, 0).getTime())
    expect(payload.beginHour).toBe('09:00')
    expect(payload.endHour).toBe('18:00')
    expect(payload.applyDate).toBe(new Date(2026, 10, 16).getTime())
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_外出办事_外出申请')
    expect(payload.importance).toBe('1')
  })
})
