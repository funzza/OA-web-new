/**
 * 考勤外出组（g2）视图 mount 冒烟测试（T-0036）
 * 逐页验证初始加载调用契约、表格渲染、tab 切换、导出按钮显隐与参数形态
 * （对照旧页面行为；`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/views/stat/）。
 * src/api/stat/attendance 与 src/api/sys/dict 全量 vi.mock，不发真实请求。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import {
  attenAllegeStatTimesApi,
  attenAllegeStatTrendApi,
  exportAttenAllegeApi,
  exportOutApi,
  exportOvertimeDetailApi,
  exportTripApi,
  holidayStatApi,
  holidayStatTrendApi,
  outStatApi,
  overtimeStatApi,
  pageAttenAllegeApi,
  pageHolidayApi,
  pageOutApi,
  pageOvertimeApi,
  pageTripApi
} from '@/api/stat/attendance'
import StatAttenAllegeView from '@/modules/stat/views/StatAttenAllegeView.vue'
import StatHolidayView from '@/modules/stat/views/StatHolidayView.vue'
import StatOvertimeView from '@/modules/stat/views/StatOvertimeView.vue'
import StatOutView from '@/modules/stat/views/StatOutView.vue'
import StatTripView from '@/modules/stat/views/StatTripView.vue'

vi.mock('@/api/stat/attendance', () => ({
  pageAttenAllegeApi: vi.fn(),
  attenAllegeStatTrendApi: vi.fn(),
  attenAllegeStatTimesApi: vi.fn(),
  exportAttenAllegeApi: vi.fn(),
  pageHolidayApi: vi.fn(),
  holidayStatTrendApi: vi.fn(),
  holidayStatApi: vi.fn(),
  exportHolidayApi: vi.fn(),
  pageOvertimeApi: vi.fn(),
  overtimeStatApi: vi.fn(),
  exportOvertimeDetailApi: vi.fn(),
  exportOvertimeStatApi: vi.fn(),
  pageOutApi: vi.fn(),
  outStatApi: vi.fn(),
  exportOutApi: vi.fn(),
  pageTripApi: vi.fn(),
  exportTripApi: vi.fn()
}))

vi.mock('@/api/sys/dict', () => ({
  getSmDictValByKeyCodeApi: vi.fn().mockResolvedValue([{ keyValue: '30', valueName: '本月' }])
}))

/** 通用分页响应（多数页 res.data 直取形态） */
function pageOf<T>(list: T[], total = list.length, pageNum = 1) {
  return { list, total, pageSize: 10, pages: Math.max(1, Math.ceil(total / 10)), pageNum }
}

/** 统一挂载参数（OaChart stub：jsdom 无 canvas，图表交互另有装配单测覆盖） */
const mountOptions = {
  global: { plugins: [ElementPlus], stubs: { OaChart: true } }
}

/** 切到第二个 tab（统计视图），返回切换后的 wrapper */
async function switchToStatTab(wrapper: VueWrapper) {
  const radios = wrapper.findAll('input[type="radio"]')
  expect(radios.length).toBeGreaterThanOrEqual(2)
  await radios[1].setValue()
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.mocked(pageAttenAllegeApi).mockResolvedValue(
    pageOf([
      {
        applyManName: '张三',
        orgName: '工程部',
        clockDate: '2026-11-02 00:00:00',
        clockTime: '09:00',
        clockReason: '漏打卡',
        applyDate: '2026-11-03 00:00:00'
      }
    ]) as never
  )
  vi.mocked(attenAllegeStatTrendApi).mockResolvedValue([{ xAxis: '2026-11', yAxis: 2 }] as never)
  vi.mocked(attenAllegeStatTimesApi).mockResolvedValue([{ orgName: '工程部', times: 2 }] as never)
  vi.mocked(exportAttenAllegeApi).mockResolvedValue({ filename: 'x.xlsx' } as never)
  vi.mocked(pageHolidayApi).mockResolvedValue(
    pageOf([
      {
        applyManName: '李四',
        orgName: '综合部',
        holidayTypeName: '年假',
        tripReason: '休假',
        beginDate: '2026-11-01 00:00:00',
        endDate: '2026-11-03 00:00:00',
        totalDays: 3,
        applyDate: '2026-10-28 00:00:00'
      }
    ]) as never
  )
  vi.mocked(holidayStatTrendApi).mockResolvedValue([
    { xAxis: '2026-11', yAxisTimes: 1, yAxisTotalDays: 3 }
  ] as never)
  vi.mocked(holidayStatApi).mockResolvedValue([
    { holidayTypeName: '年假', times: 1, totalDays: 3 }
  ] as never)
  vi.mocked(pageOvertimeApi).mockResolvedValue(
    pageOf([
      {
        applyManName: '王五',
        orgName: '市场部',
        workReason: '项目赶工',
        isHolidayName: '否',
        beginTime: '2026-11-05 18:00:00',
        endTime: '2026-11-05 21:30:00',
        workHours: 3.5,
        applyDate: '2026-11-05 00:00:00'
      }
    ]) as never
  )
  vi.mocked(overtimeStatApi).mockResolvedValue(
    pageOf([{ applyManName: '王五', orgName: '市场部', times: 4, totalHours: 12 }]) as never
  )
  vi.mocked(exportOvertimeDetailApi).mockResolvedValue({ filename: 'x.xlsx' } as never)
  vi.mocked(pageOutApi).mockResolvedValue(
    pageOf([
      {
        applyManName: '赵六',
        orgName: '工程部',
        outReason: '现场踏勘',
        beginDate: '2026-11-06 09:00:00',
        endDate: '2026-11-06 17:00:00',
        totalHours: 8,
        applyDate: '2026-11-06 00:00:00'
      }
    ]) as never
  )
  vi.mocked(outStatApi).mockResolvedValue(
    pageOf([{ applyManName: '赵六', orgName: '工程部', times: 2, sumTotalHours: 16 }]) as never
  )
  vi.mocked(exportOutApi).mockResolvedValue({ filename: 'x.xlsx' } as never)
  vi.mocked(pageTripApi).mockResolvedValue({
    pageInfo: pageOf([
      {
        applyManName: '钱七',
        orgName: '工程部',
        dest: '杭州',
        beginDate: '2026-11-07 00:00:00',
        endDate: '2026-11-09 00:00:00',
        totalDays: 3,
        vehicleName: '高铁',
        tripReason: '投标',
        together: '张三'
      }
    ]),
    sumTotalDays: 12
  } as never)
  vi.mocked(exportTripApi).mockResolvedValue({ filename: 'x.xlsx' } as never)
})

afterEach(() => {
  // 还原权限 accessor 为默认空权限，避免用例间串扰
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
  vi.clearAllMocks()
})

describe('考勤异常统计（StatAttenAllegeView，旧 attenAllege/Index.vue）', () => {
  it('初始加载链：明细 → 走势 → 部门占比，共用同一 param（旧 :299-320）', async () => {
    const wrapper = mount(StatAttenAllegeView, mountOptions)
    await flushPromises()
    expect(pageAttenAllegeApi).toHaveBeenCalledTimes(1)
    const param = vi.mocked(pageAttenAllegeApi).mock.calls[0][0]
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'orgName',
      'reason',
      'pageNo',
      'pageSize'
    ])
    // 三接口共用同一 param 对象（旧链式 then 共用 param）
    expect(attenAllegeStatTrendApi).toHaveBeenCalledWith(param)
    expect(attenAllegeStatTimesApi).toHaveBeenCalledWith(param)
    // 明细表格渲染（日期列 yyyy-MM-dd 格式化）与标准带背景分页
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('2026-11-02')
    expect(wrapper.find('.el-pagination.is-background').exists()).toBe(true)
    expect(wrapper.find('.el-pagination__total').text()).toContain('1')
    expect(wrapper.find('.el-pagination__sizes').exists()).toBe(false)
    wrapper.unmount()
  })

  it('空态隐藏分页且 StatFilterCard 启用 inline 布局（W3-09 P1-1/P1-4）', async () => {
    vi.mocked(pageAttenAllegeApi).mockResolvedValueOnce(pageOf([], 0) as never)
    const wrapper = mount(StatAttenAllegeView, mountOptions)
    await flushPromises()
    expect(wrapper.find('.stat-filter-form.el-form--inline').exists()).toBe(true)
    expect(wrapper.find('.el-pagination').exists()).toBe(false)
    wrapper.unmount()
  })

  it('统计图表 tab：走势与占比两图标题渲染（旧 :113-123；切换不重查）', async () => {
    const wrapper = mount(StatAttenAllegeView, mountOptions)
    await flushPromises()
    await switchToStatTab(wrapper)
    expect(wrapper.text()).toContain('考勤异常走势图(次)')
    expect(wrapper.text()).toContain('部门考勤异常占比图(次)')
    // 旧 handleType 仅切本地 type，不重新发请求
    expect(pageAttenAllegeApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('导出：无权限隐藏；有权限且 type==0 时点击按当前页参数导出（旧 :16,346-355）', async () => {
    const wrapper = mount(StatAttenAllegeView, mountOptions)
    await flushPromises()
    expect(wrapper.text()).not.toContain('导出')
    wrapper.unmount()

    configurePermissionAccessor({
      getPermissions: () => ['rpt:attenAllege:export'],
      getMenuList: () => []
    })
    const authed = mount(StatAttenAllegeView, mountOptions)
    await flushPromises()
    const exportBtn = authed.findAll('button').find((btn) => btn.text().includes('导出'))
    expect(exportBtn).toBeTruthy()
    await exportBtn!.trigger('click')
    await flushPromises()
    expect(exportAttenAllegeApi).toHaveBeenCalledTimes(1)
    // 导出参数全键保留（空日期回填空串，LI-118② Blob 下载键集与旧一致）
    expect(vi.mocked(exportAttenAllegeApi).mock.calls[0][0]).toMatchObject({
      startTime: '',
      endTime: '',
      pageNo: 1,
      pageSize: 10
    })
    authed.unmount()
  })
})

describe('休假统计（StatHolidayView，旧 holiday/Index.vue）', () => {
  it('初始加载：param 固定 statType:1 且默认无 orgName 键（g2·⑤ 动态键）', async () => {
    const wrapper = mount(StatHolidayView, mountOptions)
    await flushPromises()
    const param = vi.mocked(pageHolidayApi).mock.calls[0][0]
    expect(param.statType).toBe(1)
    expect('orgName' in param).toBe(false)
    expect(holidayStatTrendApi).toHaveBeenCalledWith(param)
    expect(holidayStatApi).toHaveBeenCalledWith(param)
    // 起止时间列拼接（yyyy-MM-dd）
    expect(wrapper.text()).toContain('2026-11-01 - 2026-11-03')
    wrapper.unmount()
  })

  it('统计图表 tab：走势图标题与「休假类别统计」表渲染（旧 :108-129）', async () => {
    const wrapper = mount(StatHolidayView, mountOptions)
    await flushPromises()
    await switchToStatTab(wrapper)
    expect(wrapper.text()).toContain('休假统计走势图')
    expect(wrapper.text()).toContain('休假类别统计')
    expect(wrapper.text()).toContain('年假')
    wrapper.unmount()
  })
})

describe('加班统计（StatOvertimeView，旧 workOvertime/Index.vue）', () => {
  it('初始加载：明细与统计两接口按序调用，isHoliday 空串原样上送（g2·⑳）', async () => {
    const wrapper = mount(StatOvertimeView, mountOptions)
    await flushPromises()
    const param = vi.mocked(pageOvertimeApi).mock.calls[0][0]
    expect(param.isHoliday).toBe('')
    expect(overtimeStatApi).toHaveBeenCalledWith(param)
    // 起止时间列 yyyy-MM-dd hh:mm 两位补零拼接（旧 :85-87）
    expect(wrapper.text()).toContain('2026-11-05 18:00 - 2026-11-05 21:30')
    wrapper.unmount()
  })

  it('统计列表 tab：「加班统计」表渲染且无图表（旧 :110-119，g2·⑨ 死代码不复刻）', async () => {
    const wrapper = mount(StatOvertimeView, mountOptions)
    await flushPromises()
    await switchToStatTab(wrapper)
    expect(wrapper.text()).toContain('加班统计')
    expect(wrapper.text()).toContain('加班总时长(小时)')
    expect(wrapper.text()).toContain('王五')
    expect(wrapper.findComponent({ name: 'OaChart' }).exists()).toBe(false)
    wrapper.unmount()
  })

  it('导出：显隐仅看权限不限 tab（g2·⑩），点击走 exportDetail 端点（type==0）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['rpt:overtime:exportDetail'],
      getMenuList: () => []
    })
    const wrapper = mount(StatOvertimeView, mountOptions)
    await flushPromises()
    const exportBtn = wrapper.findAll('button').find((btn) => btn.text().includes('导出'))
    expect(exportBtn).toBeTruthy()
    await exportBtn!.trigger('click')
    await flushPromises()
    expect(exportOvertimeDetailApi).toHaveBeenCalledTimes(1)
    expect(vi.mocked(exportOvertimeDetailApi).mock.calls[0][0]).toMatchObject({
      isHoliday: '',
      startTime: '',
      endTime: ''
    })
    wrapper.unmount()
  })
})

describe('外出统计（StatOutView，旧 out/Index.vue）', () => {
  it('初始加载：明细 → 统计链式，统计列字段为 sumTotalHours（与加班页不同名）', async () => {
    const wrapper = mount(StatOutView, mountOptions)
    await flushPromises()
    const param = vi.mocked(pageOutApi).mock.calls[0][0]
    expect('orgName' in param).toBe(false)
    expect(outStatApi).toHaveBeenCalledWith(param)
    expect(wrapper.text()).toContain('2026-11-06 09:00 - 2026-11-06 17:00')
    await switchToStatTab(wrapper)
    expect(wrapper.text()).toContain('外出统计')
    expect(wrapper.text()).toContain('外出总时长(小时)')
    wrapper.unmount()
  })

  it('分页统一为带背景标准布局（无 sizes，空态隐藏；W3-09 P1-4）', async () => {
    const wrapper = mount(StatOutView, mountOptions)
    await flushPromises()
    expect(wrapper.find('.el-pagination.is-background').exists()).toBe(true)
    expect(wrapper.find('.el-pagination__jump').exists()).toBe(true)
    expect(wrapper.find('.el-pagination__sizes').exists()).toBe(false)
    wrapper.unmount()

    vi.mocked(pageOutApi).mockResolvedValueOnce(pageOf([], 0) as never)
    const emptyWrapper = mount(StatOutView, mountOptions)
    await flushPromises()
    expect(emptyWrapper.find('.el-pagination').exists()).toBe(false)
    emptyWrapper.unmount()
  })
})

describe('出差统计（StatTripView，旧 trip/Index.vue）', () => {
  it('初始加载：POST /rpt/trip/page 参数键序对齐 paramData，渲染累计天数与明细', async () => {
    const wrapper = mount(StatTripView, mountOptions)
    await flushPromises()
    const param = vi.mocked(pageTripApi).mock.calls[0][0]
    expect(Object.keys(param)).toEqual([
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'applyManName',
      'pageNo',
      'pageSize'
    ])
    // 累计天数栏（旧 :66-69）与明细行
    expect(wrapper.text()).toContain('出差累计天数')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('天')
    expect(wrapper.text()).toContain('钱七')
    expect(wrapper.text()).toContain('高铁')
    // 无明细/统计 tab（旧按钮组被注释）
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(0)
    // 跳页可用（g2·⑭ 修复：按 pageInfo.total/pages 计算）
    expect(wrapper.find('.el-pagination__jump').exists()).toBe(true)
    wrapper.unmount()
  })

  it('导出：显隐仅看权限，无 tab 恒显（旧 :16,299-309）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['rpt:trip:export'],
      getMenuList: () => []
    })
    const wrapper = mount(StatTripView, mountOptions)
    await flushPromises()
    const exportBtn = wrapper.findAll('button').find((btn) => btn.text().includes('导出'))
    expect(exportBtn).toBeTruthy()
    await exportBtn!.trigger('click')
    await flushPromises()
    expect(exportTripApi).toHaveBeenCalledTimes(1)
    expect(vi.mocked(exportTripApi).mock.calls[0][0]).toMatchObject({
      dateMod: '',
      someYear: '',
      startTime: '',
      endTime: '',
      applyManName: '',
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })
})
