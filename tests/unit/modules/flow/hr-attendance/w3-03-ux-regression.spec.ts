/**
 * Wave 3 W3-03 分片 B（考勤假勤 6 张流程视图）P1/P2 修复与体验升级回归单测
 * 覆盖清单：
 * - P1-2：6 张视图 :section-status 进度映射 + 动态分态 :save-hint（编辑态/办理态/已归档只读态）
 * - P1-3：出差（天）/ 外出（小时）/ 加班（小时）时长自定义插槽 #append 单位后缀
 * - P1-4：销假/提前返岗空关联流程 no-data-text 引导 + 提前返岗空态 placeholder
 * - P2-2：全 6 张视图 eyebrow 统一为 'HUMAN RESOURCES'
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowShell from '@/flow/components/FlowShell.vue'
import AttendanceUnusualView from '@/modules/flow/hr-attendance/views/AttendanceUnusualView.vue'
import WorkTravelApplyView from '@/modules/flow/hr-attendance/views/WorkTravelApplyView.vue'
import OutApplyView from '@/modules/flow/hr-attendance/views/OutApplyView.vue'
import WorkOvertimeView from '@/modules/flow/hr-attendance/views/WorkOvertimeView.vue'
import ResumptionFromLeaveView from '@/modules/flow/hr-attendance/views/ResumptionFromLeaveView.vue'
import ReturnToWorkEarlyView from '@/modules/flow/hr-attendance/views/ReturnToWorkEarlyView.vue'
import {
  buildOutApplyProgress,
  buildResumptionProgress,
  buildReturnEarlyProgress,
  buildUnusualProgress,
  buildWorkOvertimeProgress,
  buildWorkTravelProgress,
  hasNonEmptyValue,
  resolveAttendanceSaveHint
} from '@/modules/flow/hr-attendance/composables/attendanceProgress'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrAttendanceApi from '@/api/flow/hr-attendance'
import * as holidayApi from '@/api/flow/holiday'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as modApi from '@/api/flow/mod'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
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

const APPROVER: UserInfo = {
  userId: 202,
  userName: '李审批',
  loginCode: 'lishenpi',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

function mockApis() {
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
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
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({ wfInstId: 10, procInstId: 50 })
  vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({})
  vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({})
  vi.spyOn(hrAttendanceApi, 'getAttenInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '张三_忘记打卡_考勤异常情况说明表' },
    attenAllege: {
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      clockDate: '2026-11-15',
      clockType: '1'
    },
    attachs: [{ fileId: 1, fileName: '监控.png' }]
  })
  vi.spyOn(hrAttendanceApi, 'getTripInfoApi').mockResolvedValue({
    wfInstId: 10,
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2026-11-16',
    dest: '上海',
    vehicle: '1',
    beginDate: '2026-11-17 09:00',
    endDate: '2026-11-18 17:00',
    tripReason: '现场调研'
  })
  vi.spyOn(hrAttendanceApi, 'getOutInfoApi').mockResolvedValue({
    wfInstId: 10,
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2026-11-16',
    beginDate: '2026-11-17 09:00',
    endDate: '2026-11-17 12:00',
    totalHours: 3,
    outReason: '客户拜访'
  })
  vi.spyOn(hrAttendanceApi, 'getOvertimeInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 20, wfId: 2 },
    overtime: {
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      isHoliday: '0',
      beginTime: '2026-11-16 18:00:00',
      endTime: '2026-11-16 21:30:00',
      workHours: '3.50',
      workReason: '上线保障'
    }
  })
  vi.spyOn(hrAttendanceApi, 'getHolidayRecordApi').mockResolvedValue([])
  vi.spyOn(hrAttendanceApi, 'getResumptionInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 30, wfId: 3 },
    resumptionFromLeave: {
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      relevanceFlow: 99,
      beginDate: '2026-11-17',
      beginHour: '09:00',
      endDate: '2026-11-17',
      endHour: '17:00',
      totalDays: 1,
      reason: '提前返岗销假'
    },
    attaches: []
  })
  vi.spyOn(hrAttendanceApi, 'getRelevanceFlowByOutApi').mockResolvedValue([])
  vi.spyOn(hrAttendanceApi, 'getRelevanceFlowByTripApi').mockResolvedValue([])
  vi.spyOn(hrAttendanceApi, 'getReturnToWorkEarlyInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 40, wfId: 4 },
    returnToWorkEarlyExtend: {
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      relevanceFlowType: 0,
      relevanceFlow: 88,
      relevanceFlowTitle: '原外出单',
      returnToWorkEarlyDate: '2026-11-17 14:00:00',
      reason: '提前完成'
    },
    attaches: []
  })
}

function mountView(comp: Component, user: UserInfo = CREATOR) {
  useAuthStore().userInfo = user
  return mount(comp, { global: { plugins: [ElementPlus] } })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  mockApis()
})

describe('W3-03 分片 B：进度判定与分态提示纯函数', () => {
  it('hasNonEmptyValue 防御 Jackson null->"" 且保留数字 0 与合法 Date', () => {
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)
    expect(hasNonEmptyValue(Number.NaN)).toBe(false)
    expect(hasNonEmptyValue(new Date('invalid'))).toBe(false)

    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue('0')).toBe(true)
    expect(hasNonEmptyValue(new Date(2026, 10, 16))).toBe(true)
  })

  it('resolveAttendanceSaveHint 按编辑态/办理态/已归档/普通只读态准确切换文案', () => {
    expect(
      resolveAttendanceSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [
        '目的地',
        '交通工具'
      ])
    ).toBe('还差 2 项必填：目的地、交通工具')
    expect(resolveAttendanceSaveHint({ isFormEdit: true, isOprate: false, isH: false }, [])).toBe(
      '必填信息已完整，可保存或提交申请。'
    )
    expect(
      resolveAttendanceSaveHint({ isFormEdit: false, isOprate: true, isH: false }, ['目的地'])
    ).toBe('当前为审批办理态，可填写处理意见后办理或回退。')
    expect(
      resolveAttendanceSaveHint({ isFormEdit: false, isOprate: false, isH: true }, ['目的地'])
    ).toBe('当前为已归档只读查阅态，仅支持流转查阅与打印。')
    expect(
      resolveAttendanceSaveHint({ isFormEdit: false, isOprate: false, isH: false }, ['目的地'])
    ).toBe('当前为只读查阅态，仅支持流转查阅与打印。')
  })

  it('6 个 build*Progress 正确计算区块状态与必填缺失清单', () => {
    const unusual = buildUnusualProgress(
      { applyManName: '张三', applyDate: '2026-11-16', clockDate: '2026-11-15', clockType: '1' },
      0
    )
    expect(unusual.sectionStatus).toEqual({
      'section-base': 'done',
      'section-unusual': 'done',
      'section-attach': 'todo'
    })
    expect(unusual.missingLabels).toEqual(['监控图片附件'])

    const travel = buildWorkTravelProgress(
      {
        applyManName: '张三',
        applyDate: '2026-11-16',
        dest: '北京',
        vehicle: '1',
        beginDate: '2026-11-17',
        beginHour: '09:00',
        endDate: '2026-11-18',
        endHour: '17:00',
        tripReason: '评审'
      },
      0,
      true
    )
    expect(travel.sectionStatus).toEqual({
      'section-base': 'done',
      'section-travel': 'done',
      'section-attach': 'optional'
    })

    const out = buildOutApplyProgress(
      {
        applyManName: '张三',
        applyDate: '2026-11-16',
        beginDate: '2026-11-17',
        beginHour: '09:00',
        endDate: '2026-11-17',
        endHour: '10:00',
        totalHours: 0,
        outReason: '外勤'
      },
      1,
      true
    )
    expect(out.sectionStatus).toEqual({
      'section-base': 'done',
      'section-out': 'done',
      'section-attach': 'done'
    })

    const overtime = buildWorkOvertimeProgress({
      applyManName: '张三',
      applyDate: '2026-11-16',
      isHoliday: '0',
      beginTime: '',
      endTime: '',
      workHours: '',
      workReason: ''
    })
    expect(overtime.pendingCount).toBe(4)
    expect(overtime.sectionStatus['section-overtime']).toBe('todo')

    const resumption = buildResumptionProgress(
      {
        applyManName: '张三',
        applyDate: '2026-11-16',
        relevanceFlow: 12,
        beginDate: '2026-11-17',
        beginHour: '09:00',
        endDate: '2026-11-17',
        endHour: '17:00',
        totalDays: 1,
        reason: '提前销假'
      },
      0
    )
    expect(resumption.sectionStatus['section-resumption']).toBe('done')

    const ret = buildReturnEarlyProgress(
      {
        applyManName: '张三',
        applyDate: '2026-11-16',
        relevanceFlowType: 0,
        relevanceFlow: { wfInstId: 88, wfTitle: '外出单' },
        returnToWorkEarlyDate: '2026-11-17',
        returnToWorkEarlyHour: '14:00',
        reason: '提前返回'
      },
      0
    )
    expect(ret.sectionStatus['section-return']).toBe('done')
    expect(ret.missingLabels).toEqual([])
  })
})

describe('W3-03 分片 B：6 张视图集成回归（P1-2 / P1-3 / P1-4 / P2-2）', () => {
  const ALL_VIEWS: Array<{ name: string; comp: Component; mainSectionId: string }> = [
    {
      name: 'AttendanceUnusualView',
      comp: AttendanceUnusualView,
      mainSectionId: 'section-unusual'
    },
    { name: 'WorkTravelApplyView', comp: WorkTravelApplyView, mainSectionId: 'section-travel' },
    { name: 'OutApplyView', comp: OutApplyView, mainSectionId: 'section-out' },
    { name: 'WorkOvertimeView', comp: WorkOvertimeView, mainSectionId: 'section-overtime' },
    {
      name: 'ResumptionFromLeaveView',
      comp: ResumptionFromLeaveView,
      mainSectionId: 'section-resumption'
    },
    { name: 'ReturnToWorkEarlyView', comp: ReturnToWorkEarlyView, mainSectionId: 'section-return' }
  ]

  it('P2-2 & P1-2：全部 6 张视图 eyebrow 统一为 HUMAN RESOURCES，且传入实时 sectionStatus 与 saveHint', async () => {
    for (const item of ALL_VIEWS) {
      const wrapper = mountView(item.comp)
      await flushPromises()

      const shell = wrapper.findComponent(FlowShell)
      expect(shell.props('eyebrow'), item.name).toBe('HUMAN RESOURCES')
      const statusMap = shell.props('sectionStatus')
      expect(statusMap, item.name).toBeDefined()
      expect(statusMap?.['section-base'], item.name).toBe('done')
      expect(statusMap?.[item.mainSectionId], item.name).toBe('todo')
      expect(shell.props('saveHint'), item.name).toContain('还差')
    }
  })

  it('P1-2 分态文案：已归档态与审批办理态动态切换 saveHint', async () => {
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.isH = '1'
    const archived = mountView(WorkTravelApplyView)
    await flushPromises()
    expect(archived.findComponent(FlowShell).props('saveHint')).toBe(
      '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    )

    delete routeQuery.isH
    routeQuery.tacheCode = 'deptAudit'
    routeQuery.taskId = '999'
    routeQuery.userId = String(APPROVER.userId)
    const operating = mountView(WorkTravelApplyView, APPROVER)
    await flushPromises()
    expect(operating.findComponent(FlowShell).props('saveHint')).toBe(
      '当前为审批办理态，可填写处理意见后办理或回退。'
    )
  })

  it('P1-3：出差（天）/ 外出（小时）/ 加班（小时）时长输入框渲染单位后缀', async () => {
    const travel = mountView(WorkTravelApplyView)
    await flushPromises()
    expect(travel.find('.el-input-group__append').text().trim()).toBe('天')

    const out = mountView(OutApplyView)
    await flushPromises()
    expect(out.find('.el-input-group__append').text().trim()).toBe('小时')

    const overtime = mountView(WorkOvertimeView)
    await flushPromises()
    expect(overtime.find('.el-input-group__append').text().trim()).toBe('小时')
  })

  it('P1-4：销假与提前返岗关联流程下拉具备明确空态引导 no-data-text 与 placeholder', async () => {
    const resumption = mountView(ResumptionFromLeaveView)
    await flushPromises()
    const resSelects = resumption.findAllComponents({ name: 'ElSelect' })
    const resRelaSelect = resSelects.find(
      (s) => s.props('noDataText') === '暂无可关联的已审批休假流程'
    )
    expect(resRelaSelect).toBeDefined()

    const retEarly = mountView(ReturnToWorkEarlyView)
    await flushPromises()
    const retSelects = retEarly.findAllComponents({ name: 'ElSelect' })
    const retRelaSelect = retSelects.find(
      (s) => s.props('noDataText') === '请先选择类别或暂无可关联流程'
    )
    expect(retRelaSelect).toBeDefined()
    expect(retRelaSelect?.props('placeholder')).toBe('请先选择关联流程类别')
  })
})
