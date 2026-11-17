import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import ResumptionFromLeaveView from '@/modules/flow/hr-attendance/views/ResumptionFromLeaveView.vue'
import ReturnToWorkEarlyView from '@/modules/flow/hr-attendance/views/ReturnToWorkEarlyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrApi from '@/api/flow/hr-attendance'
import * as dictApi from '@/api/sys/dict'
import * as holidayApi from '@/api/flow/holiday'
import * as instApi from '@/api/flow/inst'
import * as modApi from '@/api/flow/mod'
import * as staffApi from '@/api/staff'
import {
  buildResumptionWfTitle,
  buildResumptionRelevanceFlowOptions,
  validateResumptionForm,
  buildResumptionPayload,
  type ResumptionFormData
} from '@/modules/flow/hr-attendance/composables/useResumptionFromLeaveForm'
import {
  RETURN_EARLY_FLOW_TYPE_OPTIONS,
  buildReturnEarlyWfTitle,
  checkReturnEarlyDate,
  checkReturnEarlyHour,
  buildReturnEarlyPayload,
  validateReturnEarlyForm,
  type ReturnToWorkEarlyFormData
} from '@/modules/flow/hr-attendance/composables/useReturnToWorkEarlyForm'
import {
  formatDateStr,
  getPreviousWorkday
} from '@/modules/flow/hr-attendance/composables/useAttendanceFlowShared'
import { flowHrAttendanceRoutes } from '@/modules/flow/hr-attendance/routes'

/** 销假视图实例（script setup 绑定在测试环境经 vm 暴露） */
interface ResumptionVm {
  form: ResumptionFormData
  hourOptions: string[]
  switchType: number
}

/** 提前返岗视图实例 */
interface ReturnEarlyVm {
  form: ReturnToWorkEarlyFormData
  hourOptions: string[]
  selectOperateFlowList: Array<{ wfInstId?: number | string; wfTitle?: string }>
  switchType: number
}

const routeQuery: Record<string, string> = {}
const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: routerPushMock, replace: vi.fn() })
}))

const applicantUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

const leaderUser: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

/** 空销假表单（用于纯函数校验/载荷测试） */
function emptyResumptionForm(): ResumptionFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    type: null,
    typeName: '',
    relevanceFlow: null,
    beginDate: '',
    beginHour: '',
    endDate: '',
    endHour: '',
    totalDays: '',
    reason: '',
    wfInstId: null,
    wfId: null,
    nextStaffId: null
  }
}

/** 空提前返岗表单（用于纯函数校验/载荷测试） */
function emptyReturnEarlyForm(): ReturnToWorkEarlyFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    applyOrg: '',
    relevanceFlowType: null,
    relevanceFlow: null,
    relevanceFlowTitle: '',
    returnToWorkEarlyDate: null,
    returnToWorkEarlyHour: '',
    actualTimeOnOutOrTrip: '',
    reason: '',
    wfInstId: null,
    wfId: null,
    nextStaffId: null
  }
}

/** 按标签定位 FlowFieldGrid 字段（剔除必填星号、字数统计与“系统生成”角标） */
function fieldOf(wrapper: VueWrapper, label: string) {
  const found = wrapper.findAll('.field').find((item) => {
    const labelEl = item.find('label')
    if (!labelEl.exists()) return false
    const cleaned = labelEl
      .text()
      .replace(/\*/g, '')
      .replace(/系统生成/g, '')
      .replace(/\d+\s*\/\s*\d+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    return cleaned === label
  })
  if (!found) throw new Error(`未找到字段：${label}`)
  return found
}

/** 点击底部动作栏按钮 */
async function clickAction(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((item) => item.text().includes(text))
  if (!button) throw new Error(`未找到按钮：${text}`)
  await button.trigger('click')
}

describe('销假流程纯函数 (useResumptionFromLeaveForm)', () => {
  it('buildResumptionWfTitle 拼接默认标题（旧 defWfTitle:419-421）', () => {
    expect(buildResumptionWfTitle('张三', '提前结束休假')).toBe('张三_提前结束休假_销假申请')
  })

  it('buildResumptionRelevanceFlowOptions 复刻关联流程选项文本（旧 getRelevanceFlow:685-693）', () => {
    const options = buildResumptionRelevanceFlowOptions([
      {
        wfInstId: 500,
        wfTitle: '张三_病假_请假申请',
        beginDate: '2026-11-10 08:30:00',
        endDate: '2026-11-14 17:00:00',
        beginHour: '08:30',
        endHour: '17:00',
        holidayType: '2'
      },
      {
        wfInstId: 501,
        wfTitle: '张三_年假_请假申请',
        beginDate: 1762732800000,
        endDate: 1762732800000,
        beginHour: '08:00',
        endHour: '17:30',
        holidayType: null
      }
    ])
    expect(options).toHaveLength(2)
    expect(options[0]).toEqual({
      label: '张三_病假_请假申请_2026-11-10-08:30~2026-11-14-17:00',
      value: 500,
      type: '2'
    })
    // 时间戳与空假期类别同样兼容
    expect(options[1].label).toContain('2025-11-10')
    expect(options[1].type).toBeNull()
    expect(buildResumptionRelevanceFlowOptions([])).toEqual([])
  })

  it('validateResumptionForm 按旧 form 键序输出必填文案（旧 ruleTexts:288-341）', () => {
    expect(validateResumptionForm(emptyResumptionForm()).message).toBe('关联休假流程不能为空')

    const withFlow = { ...emptyResumptionForm(), relevanceFlow: 500 }
    expect(validateResumptionForm(withFlow).message).toBe('销假开始日期不能为空')

    const withBeginDate = { ...withFlow, beginDate: '2026-11-10' }
    expect(validateResumptionForm(withBeginDate).message).toBe('销假开始小时不能为空')

    const withBeginHour = { ...withBeginDate, beginHour: '08:00' }
    expect(validateResumptionForm(withBeginHour).message).toBe('销假结束日期不能为空')

    const withEndDate = { ...withBeginHour, endDate: '2026-11-12' }
    expect(validateResumptionForm(withEndDate).message).toBe('销假结束小时不能为空')

    const withEndHour = { ...withEndDate, endHour: '17:30' }
    expect(validateResumptionForm(withEndHour).message).toBe('总销假时间不能为空')

    const withTotalDays = { ...withEndHour, totalDays: 3 }
    expect(validateResumptionForm(withTotalDays).message).toBe('销假原因不能为空')

    const withReason = { ...withTotalDays, reason: '提前结束休假' }
    expect(validateResumptionForm(withReason).message).toBe('销假类别不能为空')

    const withType = { ...withReason, type: '2' }
    expect(validateResumptionForm(withType).valid).toBe(true)
  })

  it('buildResumptionPayload 复刻旧 formInfoInit:718-753 载荷结构', () => {
    const form: ResumptionFormData = {
      ...emptyResumptionForm(),
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      orgName: '技术部',
      type: '2',
      typeName: '病假',
      relevanceFlow: 500,
      beginDate: '2026-11-10',
      beginHour: '08:00时',
      endDate: '2026-11-12',
      endHour: '17:30',
      totalDays: 3,
      reason: '提前结束休假',
      wfInstId: 10,
      wfId: 1
    }
    const payload = buildResumptionPayload(form, [{ fileId: 1, fileName: 'a.png' }])
    expect(payload.resumptionFromLeave).toEqual({
      wfInstId: 10,
      wfCode: 'ResumptionFromLeave',
      relevanceFlow: 500,
      beginDate: new Date(2026, 10, 10).getTime(),
      endDate: new Date(2026, 10, 12).getTime(),
      beginHour: '08:00',
      endHour: '17:30',
      totalDays: 3,
      reason: '提前结束休假',
      type: '2',
      applyDate: new Date(2026, 10, 16).getTime()
    })
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_提前结束休假_销假申请')
    expect(payload.wfBaseMsg.importance).toBe('1')
    // 附件键保留旧拼写 attaches
    expect(payload.attaches).toHaveLength(1)
    // 选人弹窗确认后覆盖 nextStaffId
    expect(buildResumptionPayload(form, [], 777).wfBaseMsg.nextStaffId).toBe(777)
  })
})

describe('提前返岗纯函数 (useReturnToWorkEarlyForm)', () => {
  it('类别选项与默认标题（旧 data:197-200、defWfTitle:355-357）', () => {
    expect(RETURN_EARLY_FLOW_TYPE_OPTIONS).toEqual([
      { label: '外出流程', value: 0 },
      { label: '出差流程', value: 1 }
    ])
    expect(buildReturnEarlyWfTitle('提前返岗')).toBe('【外出/出差】提前返岗_提前返岗')
  })

  it('checkReturnEarlyDate 范围/工作日/今日三条校验（旧 watch:361-394）', () => {
    const base = {
      flowBegin: new Date(2026, 10, 10, 8, 30),
      flowEnd: new Date(2026, 10, 20, 17, 0),
      now: new Date(2026, 10, 16, 10, 0),
      holidays: [],
      workDays: []
    }
    // 2026-11-16 为周一，上一个工作日为 11-13
    expect(checkReturnEarlyDate({ ...base, date: '2026-11-14' })).toEqual({
      valid: true,
      messages: []
    })
    // 早于原流程开始：范围提示 + 工作日提示
    const before = checkReturnEarlyDate({ ...base, date: '2026-11-09' })
    expect(before.valid).toBe(false)
    expect(before.messages).toContain('提前返岗时间应在原流程起止范围时间内，请检查！')
    expect(before.messages).toContain('提前返岗需在1个工作日内发起申请，当前已超过时间！')
    // 晚于原流程结束：范围提示 + 今日提示
    const after = checkReturnEarlyDate({ ...base, date: '2026-11-21' })
    expect(after.messages).toContain('提前返岗时间应在原流程起止范围时间内，请检查！')
    expect(after.messages).toContain('所选日期大于今日日期，请检查！')
    // 空日期直接跳过（旧 watch !val 分支）
    expect(checkReturnEarlyDate({ ...base, date: null }).valid).toBe(true)
  })

  it('checkReturnEarlyHour 时刻范围/此刻校验与实际工时（旧 watch:396-417、calculateWorkHours:884-935）', () => {
    const base = {
      flowBegin: new Date(2026, 10, 10, 8, 30),
      flowEnd: new Date(2026, 10, 20, 17, 0),
      now: new Date(2026, 10, 16, 10, 0),
      holidays: [],
      workDays: []
    }
    // 等于原流程开始时刻：不满足“严格大于”
    expect(checkReturnEarlyHour({ ...base, date: '2026-11-10', hour: '08:30' }).messages).toContain(
      '提前返岗时间应在原流程起止范围时间内，请检查！'
    )
    // 等于原流程结束时刻：不满足“严格小于”
    expect(checkReturnEarlyHour({ ...base, date: '2026-11-20', hour: '17:00' }).messages).toContain(
      '提前返岗时间应在原流程起止范围时间内，请检查！'
    )
    // 大于此刻
    expect(checkReturnEarlyHour({ ...base, date: '2026-11-16', hour: '23:30' }).messages).toContain(
      '所选时间大于此刻时间，请检查！'
    )
    // 合法时刻：11-10 全天 7.5h + 11-11 全天 7.5h + 11-12 全天 7.5h + 11-13 上午 3.5h + 13:00-13:30 0.5h
    const ok = checkReturnEarlyHour({ ...base, date: '2026-11-13', hour: '13:30' })
    expect(ok.valid).toBe(true)
    expect(ok.actualHours).toBe(26.5)
    // 未选日期时旧代码同样落入计算分支并得到 0
    expect(checkReturnEarlyHour({ ...base, date: null, hour: '13:30' }).actualHours).toBe(0)
  })

  it('validateReturnEarlyForm 按旧 form 键序输出必填文案（旧 ruleTexts:244-284）', () => {
    expect(validateReturnEarlyForm(emptyReturnEarlyForm()).message).toBe('关联流程不能为空')

    const withFlow = { ...emptyReturnEarlyForm(), relevanceFlow: 900 }
    expect(validateReturnEarlyForm(withFlow).message).toBe('返岗日期不得为空')

    const withDate = { ...withFlow, returnToWorkEarlyDate: '2026-11-13' }
    expect(validateReturnEarlyForm(withDate).message).toBe('返岗时间不得为空')

    const withHour = { ...withDate, returnToWorkEarlyHour: '13:30' }
    expect(validateReturnEarlyForm(withHour).message).toBe('备注说明不能为空')

    const withReason = { ...withHour, reason: '提前返岗' }
    expect(validateReturnEarlyForm(withReason).message).toBe('关联流程类别不能为空')

    expect(validateReturnEarlyForm({ ...withReason, relevanceFlowType: 0 }).valid).toBe(true)
  })

  it('buildReturnEarlyPayload 复刻旧 getUploadData:726-755 扁平载荷', () => {
    const flowItem = {
      wfInstId: 900,
      wfTitle: '外出申请A',
      beginDate: '2026-11-10 08:30:00',
      endDate: '2026-11-20 17:00:00'
    }
    const form: ReturnToWorkEarlyFormData = {
      ...emptyReturnEarlyForm(),
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-11-16',
      orgName: '技术部',
      applyOrg: 10,
      relevanceFlowType: 0,
      relevanceFlow: flowItem,
      returnToWorkEarlyDate: '2026-11-13',
      returnToWorkEarlyHour: '13:30',
      actualTimeOnOutOrTrip: 26.5,
      reason: '提前返岗',
      wfInstId: 20,
      wfId: 2
    }
    const payload = buildReturnEarlyPayload(form, [{ fileId: 88, fileName: 'b.png' }])
    // 选中项对象取出 wfInstId（旧 :727）
    expect(payload.returnToWorkEarlyExtend.relevanceFlow).toBe(900)
    expect(payload.returnToWorkEarlyExtend.returnToWorkEarlyDate).toBe(
      new Date(2026, 10, 13, 13, 30).getTime()
    )
    expect(payload.returnToWorkEarlyExtend.wfCode).toBe('returnToWorkEarlyApply')
    expect(payload.returnToWorkEarlyExtend.actualTimeOnOutOrTrip).toBe(26.5)
    // 旧代码整表摊平：isHide/applyOrg/importance 等一并进入载荷
    expect(payload.returnToWorkEarlyExtend.isHide).toBe('0')
    expect(payload.returnToWorkEarlyExtend.applyOrg).toBe(10)
    expect(payload.wfBaseMsg.wfTitle).toBe('【外出/出差】提前返岗_提前返岗')
    // 附件键保留旧拼写 attaches
    expect(payload.attaches).toHaveLength(1)
    // 详情态 relevanceFlow 已是 wfInstId，原样透传
    expect(
      buildReturnEarlyPayload({ ...form, relevanceFlow: 900 }, []).returnToWorkEarlyExtend
        .relevanceFlow
    ).toBe(900)
    expect(buildReturnEarlyPayload(form, [], 777).wfBaseMsg.nextStaffId).toBe(777)
  })
})

describe('销假流程视图 (ResumptionFromLeaveView.vue)', () => {
  beforeEach(() => {
    // 固定“现在”为 2026-11-16 10:00（周一），保证新建态默认申请日期（当天）断言确定性，
    // 消除跨零点/跨月日期漂移（对齐 travel-out.spec.ts 标准做法；仅伪造 Date，
    // setTimeout 保持真实，避免 flushPromises 微任务等待死锁）
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 16, 10, 0, 0))

    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '2', valueName: '病假' },
      { keyValue: '5', valueName: '年假' }
    ])
    vi.spyOn(hrApi, 'getHolidayRecordApi').mockResolvedValue([])
    vi.spyOn(hrApi, 'getResumptionInfoApi').mockResolvedValue({})
    vi.spyOn(hrApi, 'saveResumptionApi').mockResolvedValue(10)
    vi.spyOn(hrApi, 'submitResumptionApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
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
    vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({} as never)
    vi.spyOn(instApi, 'backDirectApi').mockResolvedValue({ success: true })
    vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({} as never)
    vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({} as never)
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('新建态：填写中徽标、保存/提交按钮与 20 项时刻下拉', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser

    const wrapper = mount(ResumptionFromLeaveView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')
    expect(actionText).not.toContain('回退')

    // 时刻下拉 08:00–17:30 共 20 项（旧 getClockTime:700-716）
    expect((wrapper.vm as unknown as ResumptionVm).hourOptions).toHaveLength(20)
    // 编辑态渲染关联流程下拉而非“查看”按钮
    expect(fieldOf(wrapper, '关联休假流程').find('button').exists()).toBe(false)
    expect(fieldOf(wrapper, '关联休假流程').findComponent({ name: 'ElSelect' }).exists()).toBe(true)
  })

  it('新建态保存：空表单被字段校验拦截，补齐后载荷正确', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    vi.spyOn(hrApi, 'getHolidayRecordApi').mockResolvedValue([
      {
        wfInstId: 500,
        wfTitle: '张三_病假_请假申请',
        beginDate: '2026-11-10 08:30:00',
        endDate: '2026-11-14 17:00:00',
        beginHour: '08:30',
        endHour: '17:00',
        holidayType: '2'
      }
    ])

    const wrapper = mount(ResumptionFromLeaveView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    // 空表单保存触发必填校验（旧 onSave:847-856）
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    await clickAction(wrapper, '保存')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('关联休假流程不能为空')
    expect(hrApi.saveResumptionApi).not.toHaveBeenCalled()

    const vm = wrapper.vm as unknown as ResumptionVm
    vm.form.relevanceFlow = 500
    await flushPromises()
    // 选中关联流程即回填销假类别（旧 watch:431-442 → fillType:829-838）
    expect(vm.form.type).toBe('2')
    expect(vm.form.typeName).toBe('病假')

    vm.form.beginDate = '2026-11-10'
    vm.form.beginHour = '08:00'
    vm.form.endDate = '2026-11-12'
    vm.form.endHour = '17:30'
    vm.form.totalDays = 3
    vm.form.reason = '提前结束休假'
    await clickAction(wrapper, '保存')
    await flushPromises()

    expect(hrApi.saveResumptionApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrApi.saveResumptionApi).mock.calls[0][0]
    expect(payload.resumptionFromLeave.wfCode).toBe('ResumptionFromLeave')
    expect(payload.resumptionFromLeave.relevanceFlow).toBe(500)
    expect(payload.resumptionFromLeave.beginDate).toBe(new Date(2026, 10, 10).getTime())
    expect(payload.resumptionFromLeave.applyDate).toBe(new Date(2026, 10, 16).getTime())
    expect(payload.attaches).toEqual([])
    // 保存后回填 wfInstId（旧 onSave:864）
    expect(vm.form.wfInstId).toBe(10)
  })

  it('编辑态详情回填：日期格式化、类别回填与附件', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    routeQuery.wfInstId = '10'
    routeQuery.tacheCode = 'wfApply'
    vi.spyOn(hrApi, 'getHolidayRecordApi').mockResolvedValue([
      {
        wfInstId: 500,
        wfTitle: '张三_病假_请假申请',
        beginDate: '2026-11-10 08:30:00',
        endDate: '2026-11-14 17:00:00',
        beginHour: '08:30',
        endHour: '17:00',
        holidayType: '2'
      }
    ])
    vi.spyOn(hrApi, 'getResumptionInfoApi').mockResolvedValue({
      resumptionFromLeave: {
        wfInstId: 10,
        relevanceFlow: 500,
        beginDate: '2026-11-10 00:00:00',
        endDate: '2026-11-12 00:00:00',
        beginHour: '08:00',
        endHour: '17:30',
        totalDays: 3,
        reason: '提前结束休假',
        type: 2,
        applyDate: '2026-11-16 00:00:00',
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部'
      },
      wfBaseMsg: {
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_提前结束休假_销假申请',
        importance: '1'
      },
      attaches: [{ fileId: 77, fileName: '证明材料.png' }]
    })

    const wrapper = mount(ResumptionFromLeaveView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const vm = wrapper.vm as unknown as ResumptionVm
    // 详情日期格式化为 yyyy-MM-dd（旧 getDetail:820-822）
    expect(vm.form.applyDate).toBe('2026-11-16')
    expect(vm.form.beginDate).toBe('2026-11-10')
    expect(vm.form.endDate).toBe('2026-11-12')
    // 附件键为旧拼写 attaches（旧 getDetail:807）
    expect(wrapper.text()).toContain('证明材料.png')
    // 关联流程命中后回填类别（数字归一为字符串匹配字典）
    expect(vm.form.type).toBe('2')
    expect(vm.form.typeName).toBe('病假')

    await clickAction(wrapper, '保存')
    await flushPromises()
    const payload = vi.mocked(hrApi.saveResumptionApi).mock.calls[0][0]
    expect(payload.resumptionFromLeave.relevanceFlow).toBe(500)
    expect(payload.resumptionFromLeave.type).toBe('2')
    expect(payload.resumptionFromLeave.endHour).toBe('17:30')
    expect(payload.attaches).toHaveLength(1)
  })

  it('办理态：渲染“查看”按钮并跳转原休假流程', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = leaderUser
    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    routeQuery.taskId = '99'
    vi.spyOn(hrApi, 'getHolidayRecordApi').mockResolvedValue([
      {
        wfInstId: 500,
        wfTitle: '张三_病假_请假申请',
        beginDate: '2026-11-10 08:30:00',
        endDate: '2026-11-14 17:00:00',
        beginHour: '08:30',
        endHour: '17:00',
        holidayType: '2'
      }
    ])
    vi.spyOn(hrApi, 'getResumptionInfoApi').mockResolvedValue({
      resumptionFromLeave: {
        wfInstId: 10,
        relevanceFlow: 500,
        beginDate: '2026-11-10 00:00:00',
        endDate: '2026-11-12 00:00:00',
        beginHour: '08:00',
        endHour: '17:30',
        totalDays: 3,
        reason: '提前结束休假',
        type: 2,
        applyDate: '2026-11-16 00:00:00',
        applyMan: 101
      },
      wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '张三_提前结束休假_销假申请' },
      attaches: []
    })

    const wrapper = mount(ResumptionFromLeaveView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('待办理')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('回退')
    expect(actionText).not.toContain('保存')

    const viewButton = fieldOf(wrapper, '关联休假流程').find('button')
    expect(viewButton.text()).toContain('查看')
    await viewButton.trigger('click')
    // 旧 :84、showFlow:840-845 跳转 /flow/holiday?wfInstId=<relevanceFlow>
    expect(routerPushMock).toHaveBeenCalledWith('/flow/holiday?wfInstId=500')
  })
})

describe('提前返岗视图 (ReturnToWorkEarlyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
    vi.spyOn(hrApi, 'getRelevanceFlowByOutApi').mockResolvedValue([])
    vi.spyOn(hrApi, 'getRelevanceFlowByTripApi').mockResolvedValue([])
    vi.spyOn(hrApi, 'getReturnToWorkEarlyInfoApi').mockResolvedValue({})
    vi.spyOn(hrApi, 'saveReturnToWorkEarlyApi').mockResolvedValue(20)
    vi.spyOn(hrApi, 'submitReturnToWorkEarlyApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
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
    vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({} as never)
    vi.spyOn(instApi, 'backDirectApi').mockResolvedValue({ success: true })
    vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({} as never)
    vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({} as never)
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  it('新建态：填写中徽标、18 项时刻下拉与关联流程下拉禁用', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    // 时刻下拉去掉 08:00 与 12:30 共 18 项（旧 getClockTime:758-784）
    expect((wrapper.vm as unknown as ReturnEarlyVm).hourOptions).toHaveLength(18)
    // 关联流程类别渲染，关联流程下拉在列表为空时禁用（旧 :86）
    expect(fieldOf(wrapper, '关联流程类别').findComponent({ name: 'ElSelect' }).exists()).toBe(true)
    expect(fieldOf(wrapper, '关联流程').findComponent({ name: 'ElSelect' }).props('disabled')).toBe(
      true
    )
  })

  it('类别切换：空列表提示且不清空禁用态，有列表时启用下拉', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const typeSelect = fieldOf(wrapper, '关联流程类别').findComponent({ name: 'ElSelect' })
    // 旧 relevanceFlowTypeChange:786-804：外出列表为空
    typeSelect.vm.$emit('change', 0)
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('当前没有可处理的外出流程')

    // 出差列表为空（旧 :795 文案原样保留）
    typeSelect.vm.$emit('change', 1)
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('当前没有可处理的处理流程')

    // 有可关联外出流程时启用下拉
    vi.spyOn(hrApi, 'getRelevanceFlowByOutApi').mockResolvedValue([
      {
        wfInstId: 900,
        wfTitle: '外出申请A',
        beginDate: '2026-11-10 08:30:00',
        endDate: '2026-11-20 17:00:00'
      }
    ])
    const wrapper2 = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()
    fieldOf(wrapper2, '关联流程类别').findComponent({ name: 'ElSelect' }).vm.$emit('change', 0)
    await flushPromises()
    expect((wrapper2.vm as unknown as ReturnEarlyVm).selectOperateFlowList).toHaveLength(1)
    expect(
      fieldOf(wrapper2, '关联流程').findComponent({ name: 'ElSelect' }).props('disabled')
    ).toBe(false)
  })

  it('日期与时刻校验：越界清空、合法时刻自动计算实际工时', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    const now = new Date()
    const previousWorkday = getPreviousWorkday(now)
    const previousStr = formatDateStr(previousWorkday)
    const flowBeginStr = formatDateStr(new Date(previousWorkday.getTime() - 7 * 86400000))
    const flowEndStr = formatDateStr(new Date(now.getTime() + 7 * 86400000))
    const flowItem = {
      wfInstId: 900,
      wfTitle: '外出申请A',
      beginDate: `${flowBeginStr} 08:30:00`,
      endDate: `${flowEndStr} 17:00:00`
    }
    vi.spyOn(hrApi, 'getRelevanceFlowByOutApi').mockResolvedValue([flowItem])
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    // 选择关联流程类别与关联流程（旧 relevanceFlowChange:806-815 记录原流程起止）
    fieldOf(wrapper, '关联流程类别').findComponent({ name: 'ElSelect' }).vm.$emit('change', 0)
    fieldOf(wrapper, '关联流程')
      .findComponent({ name: 'ElSelect' })
      .vm.$emit('update:modelValue', flowItem)
    await flushPromises()

    const vm = wrapper.vm as unknown as ReturnEarlyVm
    const datePicker = fieldOf(wrapper, '返岗时间').findComponent({ name: 'ElDatePicker' })
    const hourSelect = fieldOf(wrapper, '返岗时间').findComponent({ name: 'ElSelect' })

    // 合法日期：不早于上一个工作日且不大于今日（v-model 同步写入后触发 change）
    vm.form.returnToWorkEarlyDate = previousStr
    datePicker.vm.$emit('change', previousStr)
    await flushPromises()
    expect(warningSpy).not.toHaveBeenCalled()
    expect(vm.form.returnToWorkEarlyDate).toBe(previousStr)

    // 越界日期：范围提示并清空（旧 watch:372-375）
    warningSpy.mockClear()
    vm.form.returnToWorkEarlyDate = '2020-01-01'
    datePicker.vm.$emit('change', '2020-01-01')
    await flushPromises()
    expect(
      warningSpy.mock.calls.some((call) =>
        String(call[0]).includes('提前返岗时间应在原流程起止范围时间内')
      )
    ).toBe(true)
    expect(vm.form.returnToWorkEarlyDate).toBeNull()

    // 重新选择合法日期与合法时刻：自动计算实际工时（旧 watch:412-414）
    warningSpy.mockClear()
    vm.form.returnToWorkEarlyDate = previousStr
    datePicker.vm.$emit('change', previousStr)
    await flushPromises()
    expect(warningSpy).not.toHaveBeenCalled()

    vm.form.returnToWorkEarlyHour = '13:30'
    hourSelect.vm.$emit('change', '13:30')
    await flushPromises()
    expect(warningSpy).not.toHaveBeenCalled()
    expect(typeof vm.form.actualTimeOnOutOrTrip).toBe('number')
    expect(vm.form.actualTimeOnOutOrTrip as number).toBeGreaterThan(0)
  })

  it('编辑态详情回填：返岗日期拆分、时刻派生与保存载荷', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    routeQuery.wfInstId = '20'
    routeQuery.tacheCode = 'wfApply'
    vi.spyOn(hrApi, 'getReturnToWorkEarlyInfoApi').mockResolvedValue({
      returnToWorkEarlyExtend: {
        wfInstId: 20,
        relevanceFlow: 900,
        relevanceFlowTitle: '外出申请A',
        relevanceFlowType: 0,
        returnToWorkEarlyDate: '2026-11-13 13:30:00',
        reason: '提前返岗',
        applyDate: '2026-11-16 00:00:00',
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        applyOrg: 10,
        actualTimeOnOutOrTrip: 26.5
      },
      wfBaseMsg: {
        wfInstId: 20,
        wfId: 2,
        wfTitle: '【外出/出差】提前返岗_提前返岗',
        importance: '1'
      },
      attaches: [{ fileId: 88, fileName: '出差单.png' }]
    })

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const vm = wrapper.vm as unknown as ReturnEarlyVm
    // 后端无 return_to_work_early_hour 列，时刻由合成日期派生
    expect(vm.form.returnToWorkEarlyDate).toBe('2026-11-13')
    expect(vm.form.returnToWorkEarlyHour).toBe('13:30')
    expect(vm.form.applyDate).toBe('2026-11-16')
    expect(wrapper.text()).toContain('出差单.png')

    // 保存无字段校验（复刻旧 onSave:694-703，LI-CAND-2）
    await clickAction(wrapper, '保存')
    await flushPromises()
    expect(hrApi.saveReturnToWorkEarlyApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrApi.saveReturnToWorkEarlyApi).mock.calls[0][0]
    expect(payload.returnToWorkEarlyExtend.relevanceFlow).toBe(900)
    expect(payload.returnToWorkEarlyExtend.returnToWorkEarlyDate).toBe(
      new Date(2026, 10, 13, 13, 30).getTime()
    )
    expect(payload.returnToWorkEarlyExtend.wfCode).toBe('returnToWorkEarlyApply')
    expect(payload.attaches).toHaveLength(1)
  })

  it('办理态：点击关联流程标题跳转外出流程；空表单提交被拦截', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = leaderUser
    routeQuery.wfInstId = '20'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'leaderCheck'
    routeQuery.userId = '202'
    routeQuery.taskId = '99'
    vi.spyOn(hrApi, 'getReturnToWorkEarlyInfoApi').mockResolvedValue({
      returnToWorkEarlyExtend: {
        wfInstId: 20,
        relevanceFlow: 900,
        relevanceFlowTitle: '外出申请A',
        relevanceFlowType: 0,
        returnToWorkEarlyDate: '2026-11-13 13:30:00',
        reason: '提前返岗',
        applyDate: '2026-11-16 00:00:00',
        applyMan: 101
      },
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '【外出/出差】提前返岗_提前返岗' },
      attaches: []
    })

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('待办理')
    // 只读态关联流程类别按 options 匹配展示类别名
    expect(fieldOf(wrapper, '关联流程类别').text()).toContain('外出流程')
    // 旧 :85、showFlow:680-692：类别 0 跳 /flow/outapply
    await fieldOf(wrapper, '关联流程').find('.link-title').trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith('/flow/outapply?wfInstId=900')
  })

  it('新建态提交：空表单被字段校验拦截', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    await clickAction(wrapper, '提交申请')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('关联流程不能为空')
    expect(hrApi.submitReturnToWorkEarlyApi).not.toHaveBeenCalled()
  })

  it('Jackson2Object 空串防御与保存写回 wfInstId：relevanceFlowType 为空串时不误转为 0，保存成功后写回 wfInstId', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = applicantUser
    routeQuery.wfInstId = '20'
    routeQuery.tacheCode = 'wfApply'
    vi.spyOn(hrApi, 'getReturnToWorkEarlyInfoApi').mockResolvedValue({
      returnToWorkEarlyExtend: {
        wfInstId: 20,
        relevanceFlowType: '',
        relevanceFlow: '',
        returnToWorkEarlyDate: '',
        reason: '草稿备注',
        applyDate: '2026-11-16 00:00:00',
        applyMan: 101
      },
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '【外出/出差】提前返岗_草稿备注' },
      attaches: []
    })
    vi.spyOn(hrApi, 'saveReturnToWorkEarlyApi').mockResolvedValue(999)

    const wrapper = mount(ReturnToWorkEarlyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    const vm = wrapper.vm as unknown as ReturnEarlyVm
    expect(vm.form.relevanceFlowType).toBeNull()

    await clickAction(wrapper, '保存')
    await flushPromises()
    expect(vm.form.wfInstId).toBe('999')
  })

  it('路由权限标记：考勤假勤 6 条路由全部配置 meta.skipMenuAuth = true', () => {
    expect(flowHrAttendanceRoutes).toHaveLength(6)
    for (const route of flowHrAttendanceRoutes) {
      expect(route.meta?.skipMenuAuth).toBe(true)
    }
  })
})
