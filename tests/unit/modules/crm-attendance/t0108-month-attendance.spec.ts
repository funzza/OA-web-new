/**
 * T-0108 / P0-6 月度考勤三方根治单元测试
 * 覆盖：
 * 1. buildMonthAttendanceParams：空姓名/空部门剥离两键（走 Redis ZSet 原生分页）；仅填姓名保留 orgName:''；
 * 2. normalizeMonthAttendancePage：空表 total 归零兜底、模糊分支超 pageSize 列表安全切片；
 * 3. useMonthAttendance + CrmAttendanceManageView：列宽 124px、前 3 列左对齐、OaTable error 态与重试。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as attendanceApi from '@/api/crm/attendance'
import type { AttendanceSummaryItem } from '@/api/crm/attendance'
import type { PageResult } from '@/types/api'
import OaTable from '@/components/table/OaTable.vue'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import CrmAttendanceManageView from '@/modules/crm-attendance/views/CrmAttendanceManageView.vue'
import { useMonthAttendance } from '@/modules/crm-attendance/composables/useMonthAttendance'
import {
  buildMonthAttendanceParams,
  normalizeMonthAttendancePage
} from '@/modules/crm-attendance/composables/monthAttendancePure'

function makeSummaryRows(count: number): AttendanceSummaryItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    staffId: idx + 1,
    staffName: `员工${idx + 1}`,
    orgName: '工程部',
    stationName: '工程师'
  }))
}

function makePage<T>(list: T[], total = list.length, pages = 1, pageSize = 10): PageResult<T> {
  return { list, total, pages, pageNo: 1, pageSize }
}

beforeEach(() => {
  vi.restoreAllMocks()
  setActivePinia(createPinia())
})

describe('T-0108 P0-6 月度考勤参数剥离与分页归一纯函数', () => {
  it('姓名与部门均为空或仅空白时省略 staffName/orgName 键', () => {
    const params = buildMonthAttendanceParams({
      pageNo: 1,
      pageSize: 10,
      month: '2026-11',
      staffName: '   ',
      orgName: ''
    })
    expect(params).toEqual({ pageNo: 1, pageSize: 10, month: '2026-11' })
    expect('staffName' in params).toBe(false)
    expect('orgName' in params).toBe(false)
  })

  it('仅填姓名时保留 orgName: "" 以命中后端 AttendanceHandle.java:632 模糊分支', () => {
    const params = buildMonthAttendanceParams({
      pageNo: 1,
      pageSize: 10,
      month: '2026-11',
      staffName: ' 张三 ',
      orgName: ''
    })
    expect(params).toEqual({
      pageNo: 1,
      pageSize: 10,
      month: '2026-11',
      staffName: '张三',
      orgName: ''
    })
  })

  it('模糊筛选或第 1 页返回空列表但后端虚报 total=123 时强制归零', () => {
    const fuzzyEmpty = normalizeMonthAttendancePage<AttendanceSummaryItem>(
      makePage([], 123, 13, 10),
      { pageNo: 1, pageSize: 10, isFuzzyFilter: true }
    )
    expect(fuzzyEmpty.list).toEqual([])
    expect(fuzzyEmpty.total).toBe(0)
    expect(fuzzyEmpty.pages).toBe(0)

    const firstPageEmpty = normalizeMonthAttendancePage<AttendanceSummaryItem>(
      makePage([], 123, 13, 10),
      { pageNo: 1, pageSize: 10, isFuzzyFilter: false }
    )
    expect(firstPageEmpty.total).toBe(0)
    expect(firstPageEmpty.pages).toBe(0)
  })

  it('模糊分支后端一次返回超 pageSize 的全量 25 条数据时按页码安全切片', () => {
    const allRows = makeSummaryRows(25)
    const p1 = normalizeMonthAttendancePage(makePage(allRows, 123, 13, 10), {
      pageNo: 1,
      pageSize: 10,
      isFuzzyFilter: true
    })
    expect(p1.list).toHaveLength(10)
    expect(p1.list[0].staffName).toBe('员工1')
    expect(p1.total).toBe(25)
    expect(p1.pages).toBe(3)

    const p3 = normalizeMonthAttendancePage(makePage(allRows, 123, 13, 10), {
      pageNo: 3,
      pageSize: 10,
      isFuzzyFilter: true
    })
    expect(p3.list).toHaveLength(5)
    expect(p3.list[0].staffName).toBe('员工21')
    expect(p3.total).toBe(25)
  })
})

describe('T-0108 P0-6 useMonthAttendance 与 CrmAttendanceManageView 集成回归', () => {
  it('首次加载不传 staffName/orgName；按姓名筛选传 orgName:"" 并对超长返回切片', async () => {
    const summarySpy = vi
      .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
      .mockResolvedValueOnce(makePage([], 0, 0, 10))
      .mockResolvedValueOnce(makePage(makeSummaryRows(15), 40, 4, 10))

    const api = useMonthAttendance()
    await api.loadSummary()
    const firstArg = summarySpy.mock.calls[0]?.[0]
    expect(firstArg).toBeDefined()
    expect('staffName' in (firstArg ?? {})).toBe(false)
    expect('orgName' in (firstArg ?? {})).toBe(false)
    expect(api.summaryTotal.value).toBe(0)

    api.staffName.value = '员工'
    await api.search()
    expect(summarySpy.mock.calls[1][0]).toMatchObject({ staffName: '员工', orgName: '' })
    expect(api.summaryList.value).toHaveLength(10)
    expect(api.summaryTotal.value).toBe(15)
    expect(api.summaryPages.value).toBe(2)
  })

  it('CrmAttendanceManageView：7 字（次）列宽为 124、前 3 列左对齐、接口报错进入 OaTable error 态且可重试', async () => {
    const summarySpy = vi
      .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
      .mockRejectedValueOnce(new Error('考勤服务繁忙'))
      .mockResolvedValueOnce(makePage(makeSummaryRows(1), 1, 1, 10))

    const wrapper = mount(CrmAttendanceManageView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(wrapper.text()).toContain('考勤服务繁忙')

    errorState.vm.$emit('retry')
    await flushPromises()
    expect(summarySpy).toHaveBeenCalledTimes(2)
    expect(wrapper.findComponent(OaTable).props('error')).toBe(false)

    const cols = wrapper.findAllComponents({ name: 'ElTableColumn' })
    for (const prop of ['staffName', 'orgName', 'stationName']) {
      const col = cols.find((c) => c.props('prop') === prop)
      expect(col?.props('align'), `${prop} 应左对齐`).toBe('left')
    }
    for (const prop of [
      'allUnjustifiedAbsenceCount',
      'lateCount',
      'earlyCount',
      'absenteeismCount'
    ]) {
      const col = cols.find((c) => c.props('prop') === prop)
      expect(col?.props('width'), `${prop} 列宽应为 124`).toBe(124)
      expect(col?.props('align'), `${prop} 数值列应右对齐`).toBe('right')
    }

    wrapper.unmount()
  })
})
