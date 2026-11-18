/**
 * 我的绩效考核表——四拦截态判定与状态栏状态纯函数（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:354-394`
 * （shouldStartCountdown）、`:397-401`（isDeadlinePassed）、`:238-263`
 * （currentStatus 计算属性），行为零改动。
 */
import { PERFORMANCE_STATUS, type PerformanceStatus } from '@/modules/performance-shared'

/** 判定入参（与旧页初始化链取值字段一一对应） */
export interface ReportGuardInput {
  /** true=员工本人模式（无 query.staffId），仅该模式判定拦截 */
  isFormMenu: boolean
  /** 考核周期：0 月度 / 1 季度（可为后端原始字符串值） */
  performanceCycle: number | string | undefined
  enableEmployeePerformance: boolean
  enableManagerPerformance: boolean
  employeeReportDeadline: string | undefined
  managerReportDeadline: string | undefined
  /** 员工填报状态（0 草稿 / 1 已提交；未加载数据时为 ''） */
  employeeFormState: number | string | '' | undefined
  /** 未配置个人考核表时为 ''（ratingFormId 缺失字段时与旧同为 undefined 形态） */
  ratingFormId: number | string | '' | undefined
  /** 个人考核停用（getPersonalSetting.disableAssessment == 1） */
  isDisabled: boolean
  /** 领导打分时间（非空=已评分） */
  leaderFormFillInTime: string
}

/** 判定结果：proceed=false 时按命中态展示拦截页并启动倒计时 */
export interface ReportGuardResult {
  proceed: boolean
  performanceDisable: boolean
  timeOut: boolean
  notConfiguredForm: boolean
  isDisabled: boolean
  alreadyScored: boolean
}

/** 截止时间是否已过：now > deadline（旧 :397-401） */
export function isDeadlinePassed(deadlineStr: string | undefined, now: Date = new Date()): boolean {
  const deadline = new Date(deadlineStr ?? '')
  return now > deadline
}

/**
 * 四拦截态判定（旧 shouldStartCountdown :354-394，顺序与短路一致）：
 * 领导模式不拦截直接放行；员工模式依次判 周期未启用 → 超时（已提交豁免）→
 * 未配置表单 → 个人停用；全部通过时 leaderFormFillInTime 非空置 alreadyScored
 * （旧 :386-390，不返回 false，仍放行渲染）。
 */
export function resolveReportGuardState(
  input: ReportGuardInput,
  now: Date = new Date()
): ReportGuardResult {
  const result: ReportGuardResult = {
    proceed: true,
    performanceDisable: false,
    timeOut: false,
    notConfiguredForm: false,
    isDisabled: false,
    alreadyScored: false
  }
  if (!input.isFormMenu) return result

  const cycleMonthly = input.performanceCycle == 0
  const cycleQuarterly = input.performanceCycle == 1

  if (
    (cycleMonthly && !input.enableEmployeePerformance) ||
    (cycleQuarterly && !input.enableManagerPerformance)
  ) {
    result.performanceDisable = true
    result.proceed = false
    return result
  }

  const deadlinePassed =
    (cycleMonthly && isDeadlinePassed(input.employeeReportDeadline, now)) ||
    (cycleQuarterly && isDeadlinePassed(input.managerReportDeadline, now))
  if (deadlinePassed && input.employeeFormState != 1) {
    result.timeOut = true
    result.proceed = false
    return result
  }

  if (input.ratingFormId == '') {
    result.notConfiguredForm = true
    result.proceed = false
    return result
  }

  if (input.isDisabled) {
    result.isDisabled = true
    result.proceed = false
    return result
  }

  if (input.leaderFormFillInTime != '') {
    result.alreadyScored = true
  }
  return result
}

/** 状态栏状态判定入参（旧 currentStatus 计算属性读取的字段） */
export interface CurrentStatusInput {
  isFormMenu: boolean
  refusalNote: string | null | undefined
  employeeFormState: number | string | '' | undefined
  alreadyScored: boolean
  leaderFormFillInTime: string
}

/**
 * 状态栏"当前状态"判定（旧 :238-263，宽松比较原样保留）：
 * 员工：驳回 > 已评分 > 已提交 > 草稿 > 未开始；
 * 领导：已评分（有打分时间）> 待评分（员工已提交）> 未开始。
 */
export function resolveCurrentStatus(input: CurrentStatusInput): PerformanceStatus {
  if (input.isFormMenu) {
    if (input.refusalNote !== '' && input.refusalNote != null && input.employeeFormState != 1) {
      return PERFORMANCE_STATUS.REJECTED
    }
    if (input.employeeFormState == 1 && input.alreadyScored) {
      return PERFORMANCE_STATUS.SCORED
    }
    if (input.employeeFormState == 1) {
      return PERFORMANCE_STATUS.SUBMITTED
    }
    if (input.employeeFormState == 0) {
      return PERFORMANCE_STATUS.DRAFT
    }
    return PERFORMANCE_STATUS.NOT_STARTED
  }
  if (
    input.leaderFormFillInTime != '' &&
    input.leaderFormFillInTime != null &&
    input.leaderFormFillInTime != undefined
  ) {
    return PERFORMANCE_STATUS.SCORED
  }
  if (input.employeeFormState == 1) {
    return PERFORMANCE_STATUS.WAITING_SCORE
  }
  return PERFORMANCE_STATUS.NOT_STARTED
}
