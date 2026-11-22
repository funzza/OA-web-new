/**
 * W3-07A 分片 B（crm-attendance）单元测试：
 * 1. Carbon #173：MyVacationView / useMyVacation（3 Tab）与 LeaveRecordView / useLeaveRecordQuery
 *    的 OaTable pageSize 联动（变更页容量重置 pageNo=1 并透传真实 pageSize）及死导出清理；
 * 2. CrmAttendanceManageView / useMonthAttendance 页容量联动与空串防御（铁律 ④）；
 * 3. P1-4（行内「查看」改澄空蓝 primary link）、P2-2（时长列宽 140）、P2-3（休假天数居中）。
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as attendanceApi from '@/api/crm/attendance'
import type {
  AttendanceDetailItem,
  AttendanceSummaryItem,
  HolidayCountInfo,
  HolidayRecordItem,
  ResumptionFromLeaveItem,
  VacationFlowRecordItem
} from '@/api/crm/attendance'
import type { PageResult } from '@/types/api'
import OaTable from '@/components/table/OaTable.vue'
import MyVacationView from '@/modules/crm-attendance/views/MyVacationView.vue'
import LeaveRecordView from '@/modules/crm-attendance/views/LeaveRecordView.vue'
import CrmAttendanceManageView from '@/modules/crm-attendance/views/CrmAttendanceManageView.vue'
import MyAttendanceView from '@/modules/crm-attendance/views/MyAttendanceView.vue'
import { useMyVacation } from '@/modules/crm-attendance/composables/useMyVacation'
import { useLeaveRecordQuery } from '@/modules/crm-attendance/composables/useLeaveRecordQuery'
import { useMonthAttendance } from '@/modules/crm-attendance/composables/useMonthAttendance'

const DummyView = defineComponent({ template: '<div />' })

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: DummyView },
      { path: '/flow/holiday', component: DummyView },
      { path: '/flow/resumptionFromLeave', component: DummyView }
    ]
  })
}

function makePage<T>(list: T[], total = list.length, pages = 3, pageSize = 10): PageResult<T> {
  return { list, total, pages, pageNo: 1, pageSize }
}

const DEFAULT_COUNT_INFO: HolidayCountInfo = { count: 4, days: 6, usedHolidayType2: 4 }

function mockMyVacationApis() {
  vi.spyOn(attendanceApi, 'getVacationTypeDictApi').mockResolvedValue([
    { keyValue: '5', valueName: '年假' }
  ])
  vi.spyOn(attendanceApi, 'getHolidayCountApi').mockResolvedValue(DEFAULT_COUNT_INFO)
  vi.spyOn(attendanceApi, 'getAnnualVacationResidueApi').mockResolvedValue(5)
  vi.spyOn(attendanceApi, 'getAwardVacationResidueApi').mockResolvedValue(1)
  vi.spyOn(attendanceApi, 'getWorkVacationResidueApi').mockResolvedValue(2)
  vi.spyOn(attendanceApi, 'getExpatriateVacationResidueApi').mockResolvedValue(0)
  vi.spyOn(attendanceApi, 'getMonthlyVacationResidueApi').mockResolvedValue(1)
  const leaveSpy = vi
    .spyOn(attendanceApi, 'pageHolidayRecordApi')
    .mockResolvedValue(
      makePage<VacationFlowRecordItem>([{ wfInstId: 101, type: '事假', days: 1 }], 35, 4, 10)
    )
  const resumptionSpy = vi
    .spyOn(attendanceApi, 'pageResumptionFromLeaveApi')
    .mockResolvedValue(
      makePage<ResumptionFromLeaveItem>([{ wfInstId: 202, type: 5, totalDays: 1 }], 28, 3, 10)
    )
  const vacationSpy = vi
    .spyOn(attendanceApi, 'pageMyVacationRecordApi')
    .mockResolvedValue(
      makePage<HolidayRecordItem>([{ seqId: 303, staffName: '张三', holDay: 2 }], 25, 3, 10)
    )
  return { leaveSpy, resumptionSpy, vacationSpy }
}

beforeEach(() => {
  vi.restoreAllMocks()
  setActivePinia(createPinia())
})

describe('W3-07A MyVacationView & useMyVacation 分页联动与澄空规范', () => {
  it('3 个 Tab 切换 pageSize 均重置 pageNo=1 并透传真实 pageSize，且已清理死导出', async () => {
    const { leaveSpy, resumptionSpy, vacationSpy } = mockMyVacationApis()
    const router = createTestRouter()
    let api!: ReturnType<typeof useMyVacation>
    const Host = defineComponent({
      setup() {
        api = useMyVacation()
        return {}
      },
      template: '<div />'
    })
    const wrapper = mount(Host, { global: { plugins: [router] } })

    expect('jumpPage' in api).toBe(false)
    expect('jumpOk' in api).toBe(false)
    expect('toPage' in api.leaveTab.value).toBe(false)

    await api.init()
    await api.changePage({ pageNo: 2, pageSize: 10 })
    expect(api.leaveTab.value.pageNo).toBe(2)

    await api.changePage({ pageNo: 2, pageSize: 20 })
    expect(api.leaveTab.value.pageNo).toBe(1)
    expect(api.leaveTab.value.pageSize).toBe(20)
    expect(leaveSpy).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 20 })

    await api.switchTab('resumption')
    await api.changePage({ pageNo: 2, pageSize: 10 })
    await api.changePage({ pageNo: 2, pageSize: 50 })
    expect(api.resumptionTab.value.pageNo).toBe(1)
    expect(api.resumptionTab.value.pageSize).toBe(50)
    expect(resumptionSpy).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 50 })

    await api.switchTab('vacation')
    await api.changePage({ pageNo: 3, pageSize: 10 })
    await api.changePage({ pageNo: 3, pageSize: 100 })
    expect(api.vacationTab.value.pageNo).toBe(1)
    expect(api.vacationTab.value.pageSize).toBe(100)
    expect(vacationSpy).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 100 })

    wrapper.unmount()
  })

  it('MyVacationView：OaTable pagination-change 透传 pageSize，行内「查看」改 primary link 且休假天数居中', async () => {
    const { leaveSpy, resumptionSpy } = mockMyVacationApis()
    const router = createTestRouter()
    const wrapper = mount(MyVacationView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const leaveTable = wrapper.findComponent(OaTable)
    expect(leaveTable.props('pageSize')).toBe(10)
    leaveTable.vm.$emit('pagination-change', { pageNo: 3, pageSize: 20 })
    await flushPromises()
    expect(leaveTable.props('pageNo')).toBe(1)
    expect(leaveTable.props('pageSize')).toBe(20)
    expect(leaveSpy).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 20 })

    const leaveViewBtn = wrapper.findAll('button').find((b) => b.text().trim() === '查看')
    expect(leaveViewBtn?.classes()).toContain('el-button--primary')
    expect(leaveViewBtn?.classes()).not.toContain('el-button--success')
    expect(wrapper.findAll('button.el-button--success').length).toBe(0)

    const daysHeader = wrapper.findAll('th').find((th) => th.text().includes('休假天数'))
    expect(daysHeader?.classes()).toContain('is-center')

    const resumptionRadio = wrapper.findAll('label').find((el) => el.text().includes('销假记录'))
    await resumptionRadio?.find('input').setValue(true)
    await flushPromises()
    expect(resumptionSpy).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })
    const resumptionViewBtn = wrapper.findAll('button').find((b) => b.text().trim() === '查看')
    expect(resumptionViewBtn?.classes()).toContain('el-button--primary')
    expect(resumptionViewBtn?.classes()).not.toContain('el-button--success')

    wrapper.findComponent(OaTable).vm.$emit('pagination-change', { pageNo: 2, pageSize: 50 })
    await flushPromises()
    expect(resumptionSpy).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 50 })

    wrapper.unmount()
  })
})

describe('W3-07A LeaveRecordView & useLeaveRecordQuery 分页联动与澄空规范', () => {
  function mockLeaveRecordApis() {
    vi.spyOn(attendanceApi, 'getDateModDictApi').mockResolvedValue([
      { keyValue: '1', valueName: '近一个月' }
    ])
    vi.spyOn(attendanceApi, 'getVacationTypeDictApi').mockResolvedValue([
      { keyValue: '2', valueName: '事假' }
    ])
    vi.spyOn(attendanceApi, 'getHolidayCountApi').mockResolvedValue(DEFAULT_COUNT_INFO)
    return vi
      .spyOn(attendanceApi, 'pageHolidayRecordApi')
      .mockResolvedValue(
        makePage<VacationFlowRecordItem>([{ wfInstId: 404, type: '事假', days: 2 }], 60, 6, 10)
      )
  }

  it('useLeaveRecordQuery 切换 pageSize 重置 pageNo=1 并透传接口，且清理死导出', async () => {
    const pageSpy = mockLeaveRecordApis()
    const router = createTestRouter()
    let api!: ReturnType<typeof useLeaveRecordQuery>
    const Host = defineComponent({
      setup() {
        api = useLeaveRecordQuery()
        return {}
      },
      template: '<div />'
    })
    const wrapper = mount(Host, { global: { plugins: [router] } })

    expect('toPage' in api).toBe(false)
    expect('jumpPage' in api).toBe(false)
    expect('jumpOk' in api).toBe(false)

    await api.init()
    await api.changePage({ pageNo: 3, pageSize: 10 })
    expect(api.param.pageNo).toBe(3)

    await api.changePage({ pageNo: 3, pageSize: 50 })
    expect(api.param.pageNo).toBe(1)
    expect(api.param.pageSize).toBe(50)
    expect(pageSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 50, entId: '1' })
    )

    await api.changePage({ pageNo: 2, pageSize: 50 })
    expect(api.param.pageNo).toBe(2)
    expect(api.param.pageSize).toBe(50)
    expect(pageSpy).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 2, pageSize: 50 }))

    wrapper.unmount()
  })

  it('LeaveRecordView：OaTable 切页容量生效且行内「查看」改 primary link', async () => {
    const pageSpy = mockLeaveRecordApis()
    const router = createTestRouter()
    const wrapper = mount(LeaveRecordView, { global: { plugins: [ElementPlus, router] } })
    await flushPromises()

    const table = wrapper.findComponent(OaTable)
    table.vm.$emit('pagination-change', { pageNo: 4, pageSize: 20 })
    await flushPromises()
    expect(table.props('pageNo')).toBe(1)
    expect(table.props('pageSize')).toBe(20)
    expect(pageSpy).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1, pageSize: 20 }))

    const viewBtn = wrapper.findAll('button').find((b) => b.text().trim() === '查看')
    expect(viewBtn?.classes()).toContain('el-button--primary')
    expect(viewBtn?.classes()).not.toContain('el-button--success')

    wrapper.unmount()
  })
})

describe('W3-07A 月度考勤分页联动与时长列宽防折字（P2-2）', () => {
  it('useMonthAttendance 概览与明细切换 pageSize 重置第 1 页并防御响应空串 pageSize', async () => {
    const emptyPageSizePayload: PageResult<AttendanceSummaryItem> = JSON.parse(
      '{"list":[],"total":40,"pages":4,"pageNo":1,"pageSize":""}'
    )
    const summarySpy = vi
      .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
      .mockResolvedValue(emptyPageSizePayload)
    const detailSpy = vi
      .spyOn(attendanceApi, 'pageMonthAttendanceDetailApi')
      .mockResolvedValue(makePage<AttendanceDetailItem>([], 40, 2, 20))

    const api = useMonthAttendance()
    await api.loadSummary()
    await api.changeSummaryPage(3, 10)
    expect(api.pageNo.value).toBe(3)

    await api.changeSummaryPage(3, 20)
    expect(api.pageNo.value).toBe(1)
    expect(api.pageSize.value).toBe(20)
    expect(summarySpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )

    await api.changeViewMode('detail')
    await api.changeDetailPage(2, 50)
    expect(api.pageNo.value).toBe(1)
    expect(detailSpy).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1, pageSize: 50 }))
  })

  it('CrmAttendanceManageView 与 MyAttendanceView 迟到/早退时长列宽为 140', async () => {
    vi.spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi').mockResolvedValue(
      makePage<AttendanceSummaryItem>([{ staffId: 1, staffName: '张三' }], 1, 1, 10)
    )
    vi.spyOn(attendanceApi, 'pageMonthAttendanceDetailApi').mockResolvedValue(
      makePage<AttendanceDetailItem>([], 0, 0, 10)
    )
    const router = createTestRouter()

    const manageWrapper = mount(CrmAttendanceManageView, {
      global: { plugins: [ElementPlus, router] }
    })
    const myWrapper = mount(MyAttendanceView, {
      global: { plugins: [ElementPlus, createPinia(), router] }
    })
    await flushPromises()

    for (const w of [manageWrapper, myWrapper]) {
      const cols = w.findAllComponents({ name: 'ElTableColumn' })
      const lateCol = cols.find((c) => c.props('prop') === 'lateMinuteCount')
      const earlyCol = cols.find((c) => c.props('prop') === 'earlyMinuteCount')
      const outCol = cols.find((c) => c.props('prop') === 'outHourCount')
      expect(lateCol?.props('width')).toBe(140)
      expect(earlyCol?.props('width')).toBe(140)
      expect(outCol?.props('width')).toBe(140)
      w.unmount()
    }
  })
})
