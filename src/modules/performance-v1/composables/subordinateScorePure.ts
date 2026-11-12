/**
 * 绩效考核打分页（Score）纯函数（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Score.vue：
 * - 报送名单三桶统计与 staffSize（:262-308 checkSubordinatePerformanceList）
 * - 名单文案拼装（顿号结尾替换「。\n」、空桶兜底「无。」/「无」）
 * - 截止时间超时判定与条幅文案（:140-162 isSubmissionExpired / employeeSubmissionDeadlineMsg）
 * - 关联部门绩效系数查找（:215-224 DEPARTMENT_LEVEL_OPTIONS 宽松 == 匹配）
 * 全部为纯函数，便于单测；文案逐字保留旧页（含「（已超时）」前的全角空格）。
 */
import { DEPARTMENT_LEVEL_OPTIONS } from '@/modules/performance-shared'

/** 报送名单三桶统计结果（旧 :266-284 局部变量收口） */
export interface SubmissionRoster {
  /** 未完成填报/打分人员名单（顿号分隔、顿号结尾） */
  unFinishPerformanceNames: string
  /** 已打分人员名单（顿号分隔、顿号结尾） */
  finishPerformanceNames: string
  /** 免考核人员名单（顿号分隔、顿号结尾） */
  dispensePerformanceNames: string
  /** 已打分人数（报送参数 staffSize，旧 :270/:280） */
  staffSize: number
}

/** 名单行形状（宽松口径：仅需 disableAssessment / leaderFormFillInTime / staffName） */
export interface SubmissionRosterItem {
  staffName?: unknown
  disableAssessment?: unknown
  leaderFormFillInTime?: unknown
  [key: string]: unknown
}

/**
 * 报送名单三桶统计（旧 :272-284 forEach 原样移植）：
 * disableAssessment == 1（宽松）归免考核桶；否则 leaderFormFillInTime 为真值归已打分桶并计数，
 * 否则归未打分桶。staffName 可能为 undefined，与旧 `item.staffName + '、'` 行为一致。
 */
export function buildSubmissionRoster(formList: SubmissionRosterItem[]): SubmissionRoster {
  let unFinishPerformanceNames = ''
  let finishPerformanceNames = ''
  let dispensePerformanceNames = ''
  let staffSize = 0

  formList.forEach((item) => {
    if (item.disableAssessment == 1) {
      dispensePerformanceNames += item.staffName + '、'
    } else if (!item.leaderFormFillInTime) {
      unFinishPerformanceNames += item.staffName + '、'
    } else {
      finishPerformanceNames += item.staffName + '、'
      staffSize++
    }
  })

  return { unFinishPerformanceNames, finishPerformanceNames, dispensePerformanceNames, staffSize }
}

/** 顿号结尾替换为「。\n」（旧 :295/:302/:304 replace(/、$/, '。\n')） */
export function replaceTrailingDunHao(names: string): string {
  return names.replace(/、$/, '。\n')
}

/** 未打分阻断 toast 文案（旧 :295，type error 由调用方决定） */
export function buildUnfinishedToastMessage(unFinishPerformanceNames: string): string {
  return '存在以下人员未完成填报/打分绩效考核:\n' + replaceTrailingDunHao(unFinishPerformanceNames)
}

/**
 * 报送 confirm 文案（旧 :301-305）：
 * 空桶兜底（finish→「无。」、dispense→「无」，均再过顿号替换，替换对兜底文案无影响）。
 */
export function buildSubmitConfirmMessage(roster: SubmissionRoster): string {
  const finishText = roster.finishPerformanceNames === '' ? '无。' : roster.finishPerformanceNames
  const dispenseText =
    roster.dispensePerformanceNames === '' ? '无' : roster.dispensePerformanceNames
  return (
    '已进行绩效考核打分人员: ' +
    replaceTrailingDunHao(finishText) +
    '  无需进行绩效考核打分人员: ' +
    replaceTrailingDunHao(dispenseText) +
    '\n\n 确认报送本期绩效考核结果嘛？(报送后不可进行修改)'
  )
}

/**
 * 截止时间是否已超时（旧 :140-150）：
 * `new Date(deadline)`，deadline 为空串/undefined 时为 Invalid Date，`now > Invalid` 恒 false（未超时），与旧一致。
 */
export function isDeadlineExpired(deadline: unknown, now: Date = new Date()): boolean {
  return now > new Date(deadline as string)
}

/**
 * 报送截止条幅文案（旧 :151-162）：超时追加「 （已超时）」（全角空格原样保留）；
 * deadline 为 undefined 时插值为空，条幅显示「报送截止时间：」，与旧一致。
 */
export function buildDeadlineMsg(deadline: unknown, now: Date = new Date()): string {
  if (now > new Date(deadline as string)) {
    return String(deadline) + ' （已超时）'
  }
  return deadline == null ? '' : String(deadline)
}

/**
 * 关联部门绩效系数查找（旧 :215-224）：
 * 按 orgPerformanceScoreLevel 宽松 == 匹配 DEPARTMENT_LEVEL_OPTIONS，查不到返回 undefined
 * （调用方 toast「部门考核评级不存在，无法关联部门绩效」阻断，旧 :217-220）。
 */
export function findDepartmentCoefficient(level: unknown): string | undefined {
  const coefficient = DEPARTMENT_LEVEL_OPTIONS.find((optionItem) => optionItem.value == level)
  return coefficient?.coefficient
}
