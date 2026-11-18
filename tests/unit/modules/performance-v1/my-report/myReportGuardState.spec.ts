/**
 * 我的绩效考核表——四拦截态判定与状态栏状态纯函数单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:354-394`
 * （shouldStartCountdown）、`:238-263`（currentStatus）。
 */
import { describe, expect, it } from 'vitest'
import { PERFORMANCE_STATUS } from '@/modules/performance-shared'
import {
  isDeadlinePassed,
  resolveCurrentStatus,
  resolveReportGuardState,
  type ReportGuardInput
} from '@/modules/performance-v1/composables/my-report/myReportGuardState'

const PAST_DEADLINE = '2020-01-01 00:00:00'
const FUTURE_DEADLINE = '2999-01-01 00:00:00'

/** 员工模式基础入参（月度启用、未超时、已配置表） */
function employeeInput(overrides: Partial<ReportGuardInput> = {}): ReportGuardInput {
  return {
    isFormMenu: true,
    performanceCycle: 0,
    enableEmployeePerformance: true,
    enableManagerPerformance: true,
    employeeReportDeadline: FUTURE_DEADLINE,
    managerReportDeadline: FUTURE_DEADLINE,
    employeeFormState: '' as number | string | '' | undefined,
    ratingFormId: 'form-1',
    isDisabled: false,
    leaderFormFillInTime: '',
    ...overrides
  }
}

describe('isDeadlinePassed（旧 :397-401）', () => {
  it('now > deadline 判超时', () => {
    expect(isDeadlinePassed(PAST_DEADLINE)).toBe(true)
    expect(isDeadlinePassed(FUTURE_DEADLINE)).toBe(false)
  })
})

describe('resolveReportGuardState（四拦截态判定，旧 :354-394）', () => {
  it('领导模式不拦截直接放行', () => {
    const result = resolveReportGuardState(
      employeeInput({
        isFormMenu: false,
        enableEmployeePerformance: false,
        ratingFormId: ''
      })
    )
    expect(result.proceed).toBe(true)
    expect(result.performanceDisable).toBe(false)
    expect(result.notConfiguredForm).toBe(false)
  })

  it('月度未启用 → performanceDisable', () => {
    const result = resolveReportGuardState(employeeInput({ enableEmployeePerformance: false }))
    expect(result.proceed).toBe(false)
    expect(result.performanceDisable).toBe(true)
  })

  it('季度未启用 → performanceDisable', () => {
    const result = resolveReportGuardState(
      employeeInput({ performanceCycle: 1, enableManagerPerformance: false })
    )
    expect(result.proceed).toBe(false)
    expect(result.performanceDisable).toBe(true)
  })

  it('月度超时且员工未提交 → timeOut；已提交(state=1)豁免', () => {
    const timeOut = resolveReportGuardState(
      employeeInput({ employeeReportDeadline: PAST_DEADLINE, employeeFormState: 0 })
    )
    expect(timeOut.proceed).toBe(false)
    expect(timeOut.timeOut).toBe(true)

    const exempt = resolveReportGuardState(
      employeeInput({ employeeReportDeadline: PAST_DEADLINE, employeeFormState: 1 })
    )
    expect(exempt.proceed).toBe(true)
    expect(exempt.timeOut).toBe(false)
  })

  it('季度超时判定走 managerReportDeadline', () => {
    const result = resolveReportGuardState(
      employeeInput({
        performanceCycle: 1,
        managerReportDeadline: PAST_DEADLINE,
        employeeReportDeadline: FUTURE_DEADLINE
      })
    )
    expect(result.timeOut).toBe(true)
  })

  it('拦截顺序：周期未启用优先于超时', () => {
    const result = resolveReportGuardState(
      employeeInput({ enableEmployeePerformance: false, employeeReportDeadline: PAST_DEADLINE })
    )
    expect(result.performanceDisable).toBe(true)
    expect(result.timeOut).toBe(false)
  })

  it('ratingFormId 为空 → notConfiguredForm', () => {
    const result = resolveReportGuardState(employeeInput({ ratingFormId: '' }))
    expect(result.proceed).toBe(false)
    expect(result.notConfiguredForm).toBe(true)
  })

  it('个人停用 → isDisabled', () => {
    const result = resolveReportGuardState(employeeInput({ isDisabled: true }))
    expect(result.proceed).toBe(false)
    expect(result.isDisabled).toBe(true)
  })

  it('全部通过且有领导打分时间 → 放行但置 alreadyScored（旧 :386-390）', () => {
    const result = resolveReportGuardState(
      employeeInput({ leaderFormFillInTime: '2026-01-01 10:00:00' })
    )
    expect(result.proceed).toBe(true)
    expect(result.alreadyScored).toBe(true)
  })
})

describe('resolveCurrentStatus（状态栏状态，旧 :238-263）', () => {
  it('员工模式：驳回 > 已评分 > 已提交 > 草稿 > 未开始', () => {
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '请重新填写',
        employeeFormState: 0,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.REJECTED)
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '',
        employeeFormState: 1,
        alreadyScored: true,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.SCORED)
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '',
        employeeFormState: 1,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.SUBMITTED)
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '',
        employeeFormState: 0,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.DRAFT)
    // 旧 :250 宽松比较 `employeeFormState == 0`：初始 '' == 0 为 true，
    // 无存量数据时旧页状态栏即显示「草稿」，原样保留
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '',
        employeeFormState: '',
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.DRAFT)
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '',
        employeeFormState: undefined,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.NOT_STARTED)
  })

  it('员工模式：驳回仅生效于未重新提交（state=1 时按已提交/已评分判定）', () => {
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: '请重新填写',
        employeeFormState: 1,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.SUBMITTED)
  })

  it('员工模式：refusalNote 为 null 时按草稿判定而非驳回', () => {
    expect(
      resolveCurrentStatus({
        isFormMenu: true,
        refusalNote: null,
        employeeFormState: 0,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.DRAFT)
  })

  it('领导模式：有打分时间 → 已评分；员工已提交 → 待评分；否则未开始', () => {
    expect(
      resolveCurrentStatus({
        isFormMenu: false,
        refusalNote: '',
        employeeFormState: '',
        alreadyScored: false,
        leaderFormFillInTime: '2026-01-01 10:00:00'
      })
    ).toBe(PERFORMANCE_STATUS.SCORED)
    expect(
      resolveCurrentStatus({
        isFormMenu: false,
        refusalNote: '',
        employeeFormState: 1,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.WAITING_SCORE)
    expect(
      resolveCurrentStatus({
        isFormMenu: false,
        refusalNote: '',
        employeeFormState: 0,
        alreadyScored: false,
        leaderFormFillInTime: ''
      })
    ).toBe(PERFORMANCE_STATUS.NOT_STARTED)
  })
})
