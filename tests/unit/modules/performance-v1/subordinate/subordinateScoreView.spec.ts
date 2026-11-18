/**
 * T-0037 / S4-1 subordinate 组 —— Score 视图挂载单元测试
 * 覆盖：直接挂载 SubordinatePerformanceScoreView 时 onMounted 自动并发触发三请求、
 * 列表 8 个业务列渲染、截止条幅正常/超时文案、报送按钮四态禁用规则、
 * 行内评分/关联部门绩效按钮禁用态、季度考核切换刷新与竞态序号防护。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/performance/subordinatePerformanceMangement/Score.vue:1-67、:140-203、:324-340
 * 依赖说明：无真实后端（D19），全部接口经 vi.spyOn mock，严禁在测试侧手动调用 init()。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import * as performanceApi from '@/api/performance-v1'
import type { PerformanceSettingsExtend, SubordinateAssessmentItem } from '@/api/performance-v1'
import type { UserInfo } from '@/api/sys/types'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import SubordinatePerformanceScoreView from '@/modules/performance-v1/views/SubordinatePerformanceScoreView.vue'
import { useAuthStore } from '@/stores/auth'

const FUTURE_SETTINGS: PerformanceSettingsExtend = {
  employeeSubmissionDeadline: '2099-12-31 23:59:59',
  managerSubmissionDeadline: '2099-06-30 18:00:00',
  enableSkipSelfEvaluationEmployee: false,
  enableSkipSelfEvaluationManager: false
}

const EXPIRED_SETTINGS: PerformanceSettingsExtend = {
  employeeSubmissionDeadline: '2020-01-01 00:00:00',
  managerSubmissionDeadline: '2020-04-01 00:00:00',
  enableSkipSelfEvaluationEmployee: false,
  enableSkipSelfEvaluationManager: false
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function makeSubordinateRow(
  overrides: Partial<SubordinateAssessmentItem>
): SubordinateAssessmentItem {
  return {
    staffId: 1,
    orgName: '默认部门',
    stationName: '默认岗位',
    staffName: '默认员工',
    formId: 'f1',
    disableAssessment: 0,
    employeeFormState: 1,
    employeeFormFillInTime: '2026-11-01 09:00',
    leaderFormFillInTime: '',
    evaluationType: 0,
    totalScore: '',
    orgPerformanceScoreLevel: '0',
    bindOrgPerformance: 0,
    ...overrides
  }
}

const activeWrappers: VueWrapper[] = []

async function mountScoreView(staffId = 7): Promise<VueWrapper> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore(pinia)
  const scorerUser: UserInfo = {
    userId: staffId,
    userName: '测试评分人',
    loginCode: 'scorer',
    staffId
  }
  authStore.userInfo = scorerUser

  const router = createRouter({
    history: createMemoryHistory(),
    routes: performanceV1Routes
  })
  await router.push('/performance/SubordinatePerformanceScore')
  await router.isReady()

  const wrapper = mount(SubordinatePerformanceScoreView, {
    global: {
      plugins: [ElementPlus, pinia, router]
    },
    attachTo: document.body
  })
  activeWrappers.push(wrapper)
  return wrapper
}

function findTopButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().trim() === text)
}

function findRowButton(rowWrapper: ReturnType<VueWrapper['findAll']>[number], text: string) {
  return rowWrapper.findAll('button').find((btn) => btn.text().trim() === text)
}

function isButtonDisabled(btn: ReturnType<typeof findTopButton>): boolean {
  if (!btn) return false
  return btn.attributes('disabled') !== undefined || (btn.element as HTMLButtonElement).disabled
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  vi.spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList').mockResolvedValue([])
  vi.spyOn(performanceApi, 'checkCurrentDateSubmission').mockResolvedValue(false)
  vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue(FUTURE_SETTINGS)
})

afterEach(() => {
  while (activeWrappers.length > 0) {
    activeWrappers.pop()?.unmount()
  }
  document.body.innerHTML = ''
})

describe('SubordinatePerformanceScoreView（直接挂载首屏加载与渲染）', () => {
  it('挂载即自动并发发出三请求，无需手动调用 init()', async () => {
    const listDeferred = createDeferred<SubordinateAssessmentItem[]>()
    const checkDeferred = createDeferred<boolean>()
    const settingsDeferred = createDeferred<PerformanceSettingsExtend>()

    const listSpy = vi
      .spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList')
      .mockReturnValue(listDeferred.promise)
    const checkSpy = vi
      .spyOn(performanceApi, 'checkCurrentDateSubmission')
      .mockReturnValue(checkDeferred.promise)
    const settingsSpy = vi
      .spyOn(performanceApi, 'getSettingsExtend')
      .mockReturnValue(settingsDeferred.promise)

    await mountScoreView(7)

    // 三个请求在首轮任一 Promise resolve 前即已同时发出（证明并发执行）
    expect(listSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledWith({ evaluatorStaffId: 7, performanceCycle: 0 })
    expect(checkSpy).toHaveBeenCalledTimes(1)
    expect(checkSpy).toHaveBeenCalledWith({ performanceCycle: 0 })
    expect(settingsSpy).toHaveBeenCalledTimes(1)

    listDeferred.resolve([])
    checkDeferred.resolve(false)
    settingsDeferred.resolve(FUTURE_SETTINGS)
    await flushPromises()
  })

  it('列表行正确渲染部门/岗位/姓名/状态/填写时间/打分时间/评分等级/部门考核评级与行内按钮禁用态', async () => {
    const rowsFixture: SubordinateAssessmentItem[] = [
      makeSubordinateRow({
        staffId: 101,
        orgName: '技术部',
        stationName: '前端工程师',
        staffName: '张三',
        formId: 'f1',
        disableAssessment: 0,
        employeeFormState: 1,
        employeeFormFillInTime: '2026-11-01 09:00',
        leaderFormFillInTime: '2026-11-02 10:00',
        evaluationType: 0,
        totalScore: 95,
        orgPerformanceScoreLevel: '0',
        bindOrgPerformance: 0
      }),
      makeSubordinateRow({
        staffId: 102,
        orgName: '财务部',
        stationName: '会计',
        staffName: '李四',
        formId: 'f2',
        disableAssessment: 0,
        employeeFormState: 1,
        employeeFormFillInTime: '2026-11-03 14:00',
        leaderFormFillInTime: '',
        evaluationType: 1,
        gradeName: 'B',
        orgPerformanceScoreLevel: '',
        bindOrgPerformance: 0
      }),
      makeSubordinateRow({
        staffId: 103,
        orgName: '综合部',
        stationName: '专员',
        staffName: '王五',
        formId: '',
        disableAssessment: 0,
        employeeFormState: 0,
        employeeFormFillInTime: '',
        leaderFormFillInTime: '',
        evaluationType: 0,
        totalScore: '',
        orgPerformanceScoreLevel: '1',
        bindOrgPerformance: 0
      }),
      makeSubordinateRow({
        staffId: 104,
        orgName: '市场部',
        stationName: '经理',
        staffName: '赵六',
        formId: 'f4',
        disableAssessment: 1,
        employeeFormState: '',
        employeeFormFillInTime: '',
        leaderFormFillInTime: '',
        orgPerformanceScoreLevel: '',
        bindOrgPerformance: 0
      }),
      makeSubordinateRow({
        staffId: 105,
        orgName: '人力部',
        stationName: '招聘专员',
        staffName: '钱七',
        formId: 'f5',
        disableAssessment: 0,
        employeeFormState: 0,
        employeeFormFillInTime: '',
        leaderFormFillInTime: '',
        evaluationType: 0,
        totalScore: '',
        orgPerformanceScoreLevel: '2',
        bindOrgPerformance: 0
      })
    ]
    vi.spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList').mockResolvedValue(
      rowsFixture
    )

    const wrapper = await mountScoreView(7)
    await flushPromises()

    const tableRows = wrapper.findAll('.el-table__row')
    expect(tableRows).toHaveLength(5)

    // 行 1：已评分分数制 + 部门评级优秀 → 评分与关联部门绩效均可用
    const row1 = tableRows[0]!
    expect(row1.text()).toContain('技术部')
    expect(row1.text()).toContain('前端工程师')
    expect(row1.text()).toContain('张三')
    expect(row1.text()).toContain('已评分')
    expect(row1.text()).toContain('已于2026-11-01 09:00填写')
    expect(row1.text()).toContain('已于2026-11-02 10:00打分')
    expect(row1.text()).toContain('95')
    expect(row1.text()).toContain('优秀')
    expect(isButtonDisabled(findRowButton(row1, '评分'))).toBe(false)
    expect(isButtonDisabled(findRowButton(row1, '关联部门绩效'))).toBe(false)

    // 行 2：待评分等级制 + 部门未考核 → 评分可用，关联部门绩效禁用
    const row2 = tableRows[1]!
    expect(row2.text()).toContain('财务部')
    expect(row2.text()).toContain('会计')
    expect(row2.text()).toContain('李四')
    expect(row2.text()).toContain('待评分')
    expect(row2.text()).toContain('已于2026-11-03 14:00填写')
    expect(row2.text()).toContain('否')
    expect(row2.text()).toContain('B')
    expect(row2.text()).toContain('部门未考核')
    expect(isButtonDisabled(findRowButton(row2, '评分'))).toBe(false)
    expect(isButtonDisabled(findRowButton(row2, '关联部门绩效'))).toBe(true)

    // 行 3：未配置考核表 + 部门良好 → 评分与关联部门绩效均禁用
    const row3 = tableRows[2]!
    expect(row3.text()).toContain('综合部')
    expect(row3.text()).toContain('专员')
    expect(row3.text()).toContain('王五')
    expect(row3.text()).toContain('未配置考核表，请联系管理员')
    expect(row3.text()).toContain('未配置考核表')
    expect(row3.text()).toContain('-')
    expect(row3.text()).toContain('良好')
    expect(isButtonDisabled(findRowButton(row3, '评分'))).toBe(true)
    expect(isButtonDisabled(findRowButton(row3, '关联部门绩效'))).toBe(true)

    // 行 4：已停用 → 评分与关联部门绩效均禁用
    const row4 = tableRows[3]!
    expect(row4.text()).toContain('市场部')
    expect(row4.text()).toContain('经理')
    expect(row4.text()).toContain('赵六')
    expect(row4.text()).toContain('您的考核已被禁用')
    expect(row4.text()).toContain('已停用')
    expect(row4.text()).toContain('部门未考核')
    expect(isButtonDisabled(findRowButton(row4, '评分'))).toBe(true)
    expect(isButtonDisabled(findRowButton(row4, '关联部门绩效'))).toBe(true)

    // 行 5：员工草稿未提交 + 部门合格 → 评分禁用（未免自评）、关联部门绩效禁用
    const row5 = tableRows[4]!
    expect(row5.text()).toContain('人力部')
    expect(row5.text()).toContain('招聘专员')
    expect(row5.text()).toContain('钱七')
    expect(row5.text()).toContain('草稿')
    expect(row5.text()).toContain('合格')
    expect(isButtonDisabled(findRowButton(row5, '评分'))).toBe(true)
    expect(isButtonDisabled(findRowButton(row5, '关联部门绩效'))).toBe(true)
  })

  it('截止条幅与报送按钮：未超时且未报送（含空列表）可用；超时或已报送均禁用并联动行内按钮', async () => {
    // 1. 正常未超时 + 未报送 + 空列表 → 条幅无「（已超时）」，报送按钮可用
    const wrapperNormal = await mountScoreView(7)
    await flushPromises()

    expect(wrapperNormal.find('.submission-bar').text()).toContain(
      '报送截止时间：2099-12-31 23:59:59'
    )
    expect(wrapperNormal.find('.submission-bar').text()).not.toContain('（已超时）')
    expect(isButtonDisabled(findTopButton(wrapperNormal, '报送'))).toBe(false)

    // 2. 已超时 + 未报送 → 条幅追加「 （已超时）」，报送按钮禁用
    vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue(EXPIRED_SETTINGS)
    const wrapperExpired = await mountScoreView(7)
    await flushPromises()

    expect(wrapperExpired.find('.submission-bar').text()).toContain(
      '报送截止时间：2020-01-01 00:00:00 （已超时）'
    )
    expect(isButtonDisabled(findTopButton(wrapperExpired, '报送'))).toBe(true)

    // 3. 未超时 + 已报送 → 报送按钮禁用，且行内评分与关联部门绩效均禁用
    vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue(FUTURE_SETTINGS)
    vi.spyOn(performanceApi, 'checkCurrentDateSubmission').mockResolvedValue(true)
    vi.spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList').mockResolvedValue([
      makeSubordinateRow({
        staffId: 201,
        staffName: '已报送员工',
        employeeFormState: 1,
        orgPerformanceScoreLevel: '0'
      })
    ])
    const wrapperSubmitted = await mountScoreView(7)
    await flushPromises()

    expect(isButtonDisabled(findTopButton(wrapperSubmitted, '报送'))).toBe(true)
    const row = wrapperSubmitted.findAll('.el-table__row')[0]!
    expect(isButtonDisabled(findRowButton(row, '评分'))).toBe(true)
    expect(isButtonDisabled(findRowButton(row, '关联部门绩效'))).toBe(true)
  })

  it('点击「季度考核」自动触发 performanceCycle=1 新一轮三请求并更新截止条幅为 managerSubmissionDeadline', async () => {
    const mixedSettings: PerformanceSettingsExtend = {
      employeeSubmissionDeadline: '2020-01-01 00:00:00',
      managerSubmissionDeadline: '2099-06-30 18:00:00',
      enableSkipSelfEvaluationEmployee: false,
      enableSkipSelfEvaluationManager: false
    }
    const listSpy = vi
      .spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList')
      .mockResolvedValue([])
    const checkSpy = vi.spyOn(performanceApi, 'checkCurrentDateSubmission').mockResolvedValue(false)
    const settingsSpy = vi
      .spyOn(performanceApi, 'getSettingsExtend')
      .mockResolvedValue(mixedSettings)

    const wrapper = await mountScoreView(7)
    await flushPromises()

    expect(wrapper.find('.submission-bar').text()).toContain(
      '报送截止时间：2020-01-01 00:00:00 （已超时）'
    )
    expect(isButtonDisabled(findTopButton(wrapper, '报送'))).toBe(true)

    listSpy.mockClear()
    checkSpy.mockClear()
    settingsSpy.mockClear()

    await findTopButton(wrapper, '季度考核')?.trigger('click')
    await flushPromises()

    expect(listSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledWith({ evaluatorStaffId: 7, performanceCycle: 1 })
    expect(checkSpy).toHaveBeenCalledTimes(1)
    expect(checkSpy).toHaveBeenCalledWith({ performanceCycle: 1 })
    expect(settingsSpy).toHaveBeenCalledTimes(1)

    expect(wrapper.find('.submission-bar').text()).toContain('报送截止时间：2099-06-30 18:00:00')
    expect(wrapper.find('.submission-bar').text()).not.toContain('（已超时）')
    expect(isButtonDisabled(findTopButton(wrapper, '报送'))).toBe(false)
  })

  it('周期快速切换竞态防护：慢请求晚返回不覆盖新周期数据', async () => {
    const slowMonthlyList = createDeferred<SubordinateAssessmentItem[]>()
    const fastQuarterlyList = createDeferred<SubordinateAssessmentItem[]>()

    vi.spyOn(performanceApi, 'getSubordinatePerformanceAssessmentList').mockImplementation(
      (params) =>
        params.performanceCycle === 0 ? slowMonthlyList.promise : fastQuarterlyList.promise
    )

    const wrapper = await mountScoreView(7)
    await findTopButton(wrapper, '季度考核')?.trigger('click')

    // 季度请求先返回
    fastQuarterlyList.resolve([
      makeSubordinateRow({ staffId: 901, staffName: '季度员工', orgName: '季度部' })
    ])
    await flushPromises()
    expect(wrapper.text()).toContain('季度员工')

    // 过期月度请求后返回，不应覆盖当前季度列表
    slowMonthlyList.resolve([
      makeSubordinateRow({ staffId: 801, staffName: '过期月度员工', orgName: '月度部' })
    ])
    await flushPromises()
    expect(wrapper.text()).toContain('季度员工')
    expect(wrapper.text()).not.toContain('过期月度员工')
  })
})
