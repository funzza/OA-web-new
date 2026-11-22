/**
 * 考勤假勤类流程：分节填写进度判定与分态底部提示纯函数
 * 依据：W3-03 P1-2（对照 UseCachetApplyView 与 W3-02 标杆）
 * 说明：
 * - hasNonEmptyValue：防后端 Jackson null -> "" 陷阱（数字 0 与合法 Date 均视为有值）
 * - resolveAttendanceSaveHint：编辑态动态提示缺失必填项；办理态、已归档/只读态切换准确文案
 */

import type { FlowSectionStatusMap, FlowState } from '@/flow/types'
import type { OutApplyFormData, ReturnToWorkEarlyFormData, WorkTravelFormData } from '../types'
import type { AttendanceUnusualFormData } from './useAttendanceUnusualForm'
import type { WorkOvertimeFormData } from './useWorkOvertimeForm'
import type { ResumptionFormData } from './useResumptionFromLeaveForm'

/** 单张考勤假勤表单的区块进度汇总 */
export interface AttendanceProgressResult {
  sectionStatus: FlowSectionStatusMap
  missingLabels: string[]
  /** 业务主区块待填必填项计数（用于 FlowSection :status-text） */
  pendingCount: number
}

/** 判定必填字段是否已填（数字 0 与合法 Date 视为有值，"" / 纯空格 / null / undefined / NaN 视为空） */
export function hasNonEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveAttendanceSaveHint(
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>,
  missingLabels: string[]
): string {
  if (!state.isFormEdit) {
    if (state.isOprate) {
      return '当前为审批办理态，可填写处理意见后办理或回退。'
    }
    if (state.isH) {
      return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    }
    return '当前为只读查阅态，仅支持流转查阅与打印。'
  }
  if (missingLabels.length === 0) {
    return '必填信息已完整，可保存或提交申请。'
  }
  return `还差 ${missingLabels.length} 项必填：${missingLabels.join('、')}`
}

function baseStatusOf(applyManName: unknown, applyDate: unknown): 'done' | 'todo' {
  return hasNonEmptyValue(applyManName) && hasNonEmptyValue(applyDate) ? 'done' : 'todo'
}

/** 1. 考勤异常情况说明表（提交前强制要求监控图片附件） */
export function buildUnusualProgress(
  form: Pick<AttendanceUnusualFormData, 'applyManName' | 'applyDate' | 'clockDate' | 'clockType'>,
  attachCount: number
): AttendanceProgressResult {
  const fieldMissing: string[] = []
  if (!hasNonEmptyValue(form.clockDate)) fieldMissing.push('未打卡日期')
  if (!hasNonEmptyValue(form.clockType)) fieldMissing.push('未打卡类别')

  const missingLabels = [...fieldMissing]
  const attachDone = attachCount > 0
  if (!attachDone) missingLabels.push('监控图片附件')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-unusual': fieldMissing.length === 0 ? 'done' : 'todo',
      'section-attach': attachDone ? 'done' : 'todo'
    },
    missingLabels,
    pendingCount: fieldMissing.length
  }
}

/** 2. 出差申请（附件选填；编辑态起止时间含时刻，只读态仅检查日期串） */
export function buildWorkTravelProgress(
  form: Pick<
    WorkTravelFormData,
    | 'applyManName'
    | 'applyDate'
    | 'dest'
    | 'vehicle'
    | 'beginDate'
    | 'beginHour'
    | 'endDate'
    | 'endHour'
    | 'tripReason'
  >,
  attachCount: number,
  isFormEdit: boolean
): AttendanceProgressResult {
  const missingLabels: string[] = []
  if (!hasNonEmptyValue(form.dest)) missingLabels.push('目的地')
  if (!hasNonEmptyValue(form.vehicle)) missingLabels.push('交通工具')
  if (!hasNonEmptyValue(form.beginDate) || (isFormEdit && !hasNonEmptyValue(form.beginHour))) {
    missingLabels.push('出差开始时间')
  }
  if (!hasNonEmptyValue(form.endDate) || (isFormEdit && !hasNonEmptyValue(form.endHour))) {
    missingLabels.push('出差结束时间')
  }
  if (!hasNonEmptyValue(form.tripReason)) missingLabels.push('出差事由')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-travel': missingLabels.length === 0 ? 'done' : 'todo',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    missingLabels,
    pendingCount: missingLabels.length
  }
}

/** 3. 外出申请（附件选填；totalHours 允许为 0 但不能为空串） */
export function buildOutApplyProgress(
  form: Pick<
    OutApplyFormData,
    | 'applyManName'
    | 'applyDate'
    | 'beginDate'
    | 'beginHour'
    | 'endDate'
    | 'endHour'
    | 'totalHours'
    | 'outReason'
  >,
  attachCount: number,
  isFormEdit: boolean
): AttendanceProgressResult {
  const missingLabels: string[] = []
  if (!hasNonEmptyValue(form.beginDate) || (isFormEdit && !hasNonEmptyValue(form.beginHour))) {
    missingLabels.push('外出开始时间')
  }
  if (!hasNonEmptyValue(form.endDate) || (isFormEdit && !hasNonEmptyValue(form.endHour))) {
    missingLabels.push('外出结束时间')
  }
  if (!hasNonEmptyValue(form.totalHours)) missingLabels.push('外出总小时数')
  if (!hasNonEmptyValue(form.outReason)) missingLabels.push('外出事由')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-out': missingLabels.length === 0 ? 'done' : 'todo',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    missingLabels,
    pendingCount: missingLabels.length
  }
}

/** 4. 加班申请（无附件区块） */
export function buildWorkOvertimeProgress(
  form: Pick<
    WorkOvertimeFormData,
    | 'applyManName'
    | 'applyDate'
    | 'isHoliday'
    | 'beginTime'
    | 'endTime'
    | 'workHours'
    | 'workReason'
  >
): AttendanceProgressResult {
  const missingLabels: string[] = []
  if (!hasNonEmptyValue(form.isHoliday)) missingLabels.push('是否法定假日加班')
  if (!hasNonEmptyValue(form.beginTime)) missingLabels.push('加班开始时间')
  if (!hasNonEmptyValue(form.endTime)) missingLabels.push('加班结束时间')
  if (!hasNonEmptyValue(form.workHours)) missingLabels.push('加班时长')
  if (!hasNonEmptyValue(form.workReason)) missingLabels.push('加班事由')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-overtime': missingLabels.length === 0 ? 'done' : 'todo'
    },
    missingLabels,
    pendingCount: missingLabels.length
  }
}

/** 5. 销假申请（附件选填；type 由关联流程回填） */
export function buildResumptionProgress(
  form: Pick<
    ResumptionFormData,
    | 'applyManName'
    | 'applyDate'
    | 'relevanceFlow'
    | 'beginDate'
    | 'beginHour'
    | 'endDate'
    | 'endHour'
    | 'totalDays'
    | 'reason'
  >,
  attachCount: number
): AttendanceProgressResult {
  const missingLabels: string[] = []
  if (!hasNonEmptyValue(form.relevanceFlow)) missingLabels.push('关联休假流程')
  if (!hasNonEmptyValue(form.beginDate) || !hasNonEmptyValue(form.beginHour)) {
    missingLabels.push('销假开始时间')
  }
  if (!hasNonEmptyValue(form.endDate) || !hasNonEmptyValue(form.endHour)) {
    missingLabels.push('销假结束时间')
  }
  if (!hasNonEmptyValue(form.totalDays)) missingLabels.push('总销假时间')
  if (!hasNonEmptyValue(form.reason)) missingLabels.push('销假说明')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-resumption': missingLabels.length === 0 ? 'done' : 'todo',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    missingLabels,
    pendingCount: missingLabels.length
  }
}

/** 6. 提前返岗申请（附件选填；relevanceFlowType 允许为 0） */
export function buildReturnEarlyProgress(
  form: Pick<
    ReturnToWorkEarlyFormData,
    | 'applyManName'
    | 'applyDate'
    | 'relevanceFlowType'
    | 'relevanceFlow'
    | 'returnToWorkEarlyDate'
    | 'returnToWorkEarlyHour'
    | 'reason'
  >,
  attachCount: number
): AttendanceProgressResult {
  const missingLabels: string[] = []
  if (!hasNonEmptyValue(form.relevanceFlowType)) missingLabels.push('关联流程类别')
  if (!hasNonEmptyValue(form.relevanceFlow)) missingLabels.push('关联流程')
  if (
    !hasNonEmptyValue(form.returnToWorkEarlyDate) ||
    !hasNonEmptyValue(form.returnToWorkEarlyHour)
  ) {
    missingLabels.push('返岗时间')
  }
  if (!hasNonEmptyValue(form.reason)) missingLabels.push('备注说明')

  return {
    sectionStatus: {
      'section-base': baseStatusOf(form.applyManName, form.applyDate),
      'section-return': missingLabels.length === 0 ? 'done' : 'todo',
      'section-attach': attachCount > 0 ? 'done' : 'optional'
    },
    missingLabels,
    pendingCount: missingLabels.length
  }
}
