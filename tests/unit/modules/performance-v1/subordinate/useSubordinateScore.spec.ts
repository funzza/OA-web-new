/**
 * T-0037 subordinate 组 —— Score 页 composable 单元测试
 * 覆盖：init 三请求参数（evaluatorStaffId 取登录用户）、报送校验链（未打分阻断/
 * 全免考核/确认后报送参数）、关联/取消关联（蛇形参数名、评级不存在阻断）、
 * 查看/评分跳转 query、周期切换全量刷新。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - Score.vue:170-242、:262-327、:330-340
 * 依赖说明：无真实后端（D19），vi.mock mock src/api/performance-v1 模块，
 * pinia 注入登录用户，vue-router 以 useRouter mock 替代。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import { flushPromises } from '@vue/test-utils'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import {
  bindOrgPerformance,
  checkCurrentDateSubmission,
  getSettingsExtend,
  getSubordinatePerformanceAssessmentList,
  submitCurrentPeriodPerformance,
  unBindOrgPerformance,
  type SubordinateAssessmentItem
} from '@/api/performance-v1'

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

vi.mock('@/api/performance-v1', () => ({
  getSubordinatePerformanceAssessmentList: vi.fn().mockResolvedValue([]),
  checkCurrentDateSubmission: vi.fn().mockResolvedValue(false),
  submitCurrentPeriodPerformance: vi.fn().mockResolvedValue(null),
  bindOrgPerformance: vi.fn().mockResolvedValue(undefined),
  unBindOrgPerformance: vi.fn().mockResolvedValue('已取消关联'),
  getSettingsExtend: vi.fn().mockResolvedValue({
    employeeSubmissionDeadline: '2026-01-01 00:00:00',
    managerSubmissionDeadline: '2026-04-01 00:00:00',
    enableSkipSelfEvaluationEmployee: false,
    enableSkipSelfEvaluationManager: true
  })
}))

import { useSubordinateScore } from '@/modules/performance-v1/composables/useSubordinateScore'

const listMock = vi.mocked(getSubordinatePerformanceAssessmentList)
const checkMock = vi.mocked(checkCurrentDateSubmission)
const submitMock = vi.mocked(submitCurrentPeriodPerformance)
const bindMock = vi.mocked(bindOrgPerformance)
const unBindMock = vi.mocked(unBindOrgPerformance)
const settingsMock = vi.mocked(getSettingsExtend)

function sub(overrides: Partial<SubordinateAssessmentItem>): SubordinateAssessmentItem {
  return {
    staffId: 1,
    staffName: '张三',
    formId: 'f1',
    disableAssessment: 0,
    employeeFormState: 1,
    leaderFormFillInTime: '2026-01-02 10:00',
    orgPerformanceScoreLevel: 0,
    bindOrgPerformance: 0,
    ...overrides
  }
}

async function setupView() {
  const view = useSubordinateScore()
  await view.init()
  await flushPromises()
  return view
}

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  const authStore = useAuthStore()
  authStore.userInfo = { staffId: 7 } as Partial<UserInfo> as UserInfo
  listMock.mockResolvedValue([])
  checkMock.mockResolvedValue(false)
  submitMock.mockResolvedValue(null)
  bindMock.mockResolvedValue(undefined)
  unBindMock.mockResolvedValue('已取消关联')
  settingsMock.mockResolvedValue({
    employeeSubmissionDeadline: '2026-01-01 00:00:00',
    managerSubmissionDeadline: '2026-04-01 00:00:00',
    enableSkipSelfEvaluationEmployee: false,
    enableSkipSelfEvaluationManager: true
  })
})

describe('init：三请求全量刷新（旧 :170-203）', () => {
  it('列表参数携带 evaluatorStaffId（登录用户 staffId）与 performanceCycle', async () => {
    await setupView()
    expect(listMock).toHaveBeenCalledWith({ evaluatorStaffId: 7, performanceCycle: 0 })
    expect(checkMock).toHaveBeenCalledWith({ performanceCycle: 0 })
    expect(settingsMock).toHaveBeenCalled()
  })

  it('周期切换后按新周期全量刷新（旧 :324-327）', async () => {
    const view = await setupView()
    listMock.mockClear()
    view.changePerformanceCycle(1)
    await flushPromises()
    expect(view.performanceCycle.value).toBe(1)
    expect(listMock).toHaveBeenCalledWith({ evaluatorStaffId: 7, performanceCycle: 1 })
    expect(checkMock).toHaveBeenCalledWith({ performanceCycle: 1 })
  })

  it('deadline 按周期取对应截止时间并驱动条幅（月度取 employeeSubmissionDeadline）', async () => {
    const view = await setupView()
    expect(view.deadlineMsg.value).toContain('2026-01-01 00:00:00')
    expect(view.isSubmissionExpired.value).toBe(true) // 2026-01-01 已过（当前 2026-11-11）
    view.changePerformanceCycle(1)
    await flushPromises()
    expect(view.deadlineMsg.value).toBe('2026-04-01 00:00:00 （已超时）')
  })
})

describe('查看/评分跳转（旧 :207-212）', () => {
  it('query {staffId, mode} 与旧一致', async () => {
    const view = await setupView()
    view.examine(7)
    expect(pushMock).toHaveBeenLastCalledWith({
      path: '/performance/MyPerformanceReport',
      query: { staffId: 7, mode: 'read' }
    })
    view.rating(9)
    expect(pushMock).toHaveBeenLastCalledWith({
      path: '/performance/MyPerformanceReport',
      query: { staffId: 9, mode: 'write' }
    })
  })
})

describe('评分按钮禁用判定（旧 :330-340 isSubordinateNotAssessable）', () => {
  it('已报送/未配置考核表/已停用均不可评分；正常行可评分', async () => {
    const view = await setupView()
    view.haveSubmitted.value = true
    expect(view.notAssessable(sub({}))).toBe(true)
    view.haveSubmitted.value = false
    expect(view.notAssessable(sub({ formId: '' }))).toBe(true)
    expect(view.notAssessable(sub({ disableAssessment: 1 }))).toBe(true)
    // 员工未提交（employeeFormState=0）且未开启免自评 → 不可评分（selfEvaluation 传 employeeFormState）
    expect(view.notAssessable(sub({ employeeFormState: 0 }))).toBe(true)
    expect(view.notAssessable(sub({}))).toBe(false)
  })
})

describe('报送校验链（旧 :262-322）', () => {
  it('存在未打分人员：toast 阻断，不弹 confirm、不报送', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.error>
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
    const view = await setupView()
    view.formList.value = [
      sub({ leaderFormFillInTime: '2026-01-02' }),
      sub({ staffId: 2, staffName: '李四', leaderFormFillInTime: '' })
    ]
    view.checkSubordinatePerformanceList()
    await flushPromises()
    expect(errorSpy).toHaveBeenCalledWith('存在以下人员未完成填报/打分绩效考核:\n李四。\n')
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(submitMock).not.toHaveBeenCalled()
    expect(view.haveSubmitted.value).toBe(false)
    errorSpy.mockRestore()
    confirmSpy.mockRestore()
  })

  it('全部已打分：confirm 文案含名单与「报送后不可修改」，确认后报送 {staffSize, performanceCycle} 并置已报送', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
    const view = await setupView()
    view.formList.value = [
      sub({ staffId: 1, staffName: '张三', leaderFormFillInTime: '2026-01-02' }),
      sub({ staffId: 2, staffName: '李四', leaderFormFillInTime: '2026-01-03' })
    ]
    view.checkSubordinatePerformanceList()
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    const [message, title, options] = confirmSpy.mock.calls[0] as [string, string, object]
    expect(title).toBe('提示')
    expect(options).toMatchObject({ type: 'warning' })
    expect(message).toContain('已进行绩效考核打分人员: 张三、李四。')
    expect(message).toContain('无需进行绩效考核打分人员: 无')
    expect(message).toContain('确认报送本期绩效考核结果嘛？(报送后不可进行修改)')
    expect(submitMock).toHaveBeenCalledWith({ staffSize: 2, performanceCycle: 0 })
    expect(view.haveSubmitted.value).toBe(true)
    expect(successSpy).toHaveBeenCalledWith('本期绩效考核报送成功!')
    confirmSpy.mockRestore()
    successSpy.mockRestore()
  })

  it('全部免考核：仍走 confirm（finish=「无。」、dispense=「无」），报送 staffSize=0', async () => {
    const confirmSpy = vi
      .spyOn(ElMessageBox, 'confirm')
      .mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
    const view = await setupView()
    view.formList.value = [
      sub({ staffId: 1, staffName: '张三', disableAssessment: 1 }),
      sub({ staffId: 2, staffName: '李四', disableAssessment: 1 })
    ]
    view.checkSubordinatePerformanceList()
    await flushPromises()
    const [message] = confirmSpy.mock.calls[0] as [string, string, object]
    expect(message).toContain('已进行绩效考核打分人员: 无。')
    expect(message).toContain('  无需进行绩效考核打分人员: 张三、李四。')
    expect(submitMock).toHaveBeenCalledWith({ staffSize: 0, performanceCycle: 0 })
    confirmSpy.mockRestore()
  })

  it('用户取消 confirm：不报送、不置已报送', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel')
    const view = await setupView()
    view.formList.value = [sub({ leaderFormFillInTime: '2026-01-02' })]
    view.checkSubordinatePerformanceList()
    await flushPromises()
    expect(submitMock).not.toHaveBeenCalled()
    expect(view.haveSubmitted.value).toBe(false)
    confirmSpy.mockRestore()
  })
})

describe('关联/取消关联部门绩效（旧 :214-242）', () => {
  it('评级存在：bindOrgPerformance 收蛇形参数 org_performance_coefficient，成功 toast 并刷新', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
    const view = await setupView()
    await view.bindItem(sub({ staffId: 7, orgPerformanceScoreLevel: 0 }))
    await flushPromises()
    expect(bindMock).toHaveBeenCalledWith({ staffId: 7, org_performance_coefficient: '1.2' })
    expect(successSpy).toHaveBeenCalledWith('关联成功')
    expect(listMock).toHaveBeenCalledTimes(2) // init + 刷新
    successSpy.mockRestore()
  })

  it('评级不存在（越界值）：toast 阻断，不调用关联接口', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.warning>
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
    const view = await setupView()
    await view.bindItem(sub({ orgPerformanceScoreLevel: 9 }))
    expect(warningSpy).toHaveBeenCalledWith('部门考核评级不存在，无法关联部门绩效')
    expect(bindMock).not.toHaveBeenCalled()
    warningSpy.mockRestore()
  })

  it('取消关联：参数 {staffId}，成功 toast 后端文案并刷新', async () => {
    const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
    const view = await setupView()
    await view.unBindItem(7)
    await flushPromises()
    expect(unBindMock).toHaveBeenCalledWith({ staffId: 7 })
    expect(successSpy).toHaveBeenCalledWith('已取消关联')
    expect(listMock).toHaveBeenCalledTimes(2)
    successSpy.mockRestore()
  })
})
