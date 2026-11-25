/**
 * 【外出/出差】提前返岗纯函数：选项、默认标题、日期/时刻校验、工时计算与保存/提交载荷
 * 冬令时作息口径见共享层 WINTER_WORK_TIME_POINTS（08:30-12:00 / 13:00-17:00）。
 */

import type { UploadedFileItem } from '@/api/file'
import type { ReturnToWorkEarlySaveSubmitPayload } from '@/api/flow/hr-attendance'
import {
  calculateWorkHoursInRange,
  getPreviousWorkday,
  isLegacyEmpty,
  parseHourMinute,
  toMidnight,
  toMs
} from './useAttendanceFlowShared'
import type { ReturnEarlyCheckInput, ReturnToWorkEarlyFormData } from '../types'

/** 关联流程类别选项（0 外出流程 / 1 出差流程） */
export const RETURN_EARLY_FLOW_TYPE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '外出流程', value: 0 },
  { label: '出差流程', value: 1 }
]

/** 默认流程标题 */
export function buildReturnEarlyWfTitle(reason: string): string {
  return `【外出/出差】提前返岗_${reason}`
}

/** 取关联流程 wfInstId（编辑态为流程对象，详情态已是 ID） */
export function pickFlowInstId(
  relevanceFlow: ReturnToWorkEarlyFormData['relevanceFlow']
): string | number | null | undefined {
  return relevanceFlow !== null && typeof relevanceFlow === 'object'
    ? relevanceFlow.wfInstId
    : relevanceFlow
}

/** 取日期当天零点毫秒（空值或不可解析返回 NaN） */
function dayStart(value: string | number | Date | null | undefined): number {
  const ms = toMs(value)
  return ms === null ? Number.NaN : toMidnight(new Date(ms)).getTime()
}

/** 日期字符串/时间戳转 Date（空值返回 null） */
export function toFlowDate(value: unknown): Date | null {
  if (isLegacyEmpty(value)) return null
  const ms = toMs(value as string | number | Date)
  return ms === null ? null : new Date(ms)
}

/** 日期 + 时刻合成为 Date（时刻取 HH:mm；任一缺失返回 null） */
function composeDateTime(date: string | null, hour: string | null): Date | null {
  if (!date || !hour) return null
  const ms = toMs(date)
  if (ms === null) return null
  const composed = new Date(ms)
  const { hours, minutes } = parseHourMinute(hour)
  composed.setHours(hours, minutes, 0, 0)
  return composed
}

/**
 * 返岗日期校验：三条规则顺序执行并收集全部命中文案（提示后清空日期）。
 */
export function checkReturnEarlyDate(input: ReturnEarlyCheckInput): {
  valid: boolean
  messages: string[]
} {
  const messages: string[] = []
  const dateMs = dayStart(input.date)
  if (Number.isNaN(dateMs)) return { valid: true, messages }
  const now = input.now ?? new Date()

  // 1. 须在原流程起止范围内（按日比较）
  if (
    input.flowBegin &&
    input.flowEnd &&
    (dateMs < dayStart(input.flowBegin) || dateMs > dayStart(input.flowEnd))
  ) {
    messages.push('提前返岗时间应在原流程起止范围时间内，请检查！')
  }
  // 2. 不早于上一个工作日
  if (dateMs < dayStart(getPreviousWorkday(now, input.holidays ?? [], input.workDays ?? []))) {
    messages.push('提前返岗需在1个工作日内发起申请，当前已超过时间！')
  }
  // 3. 不大于今天
  if (dateMs > dayStart(now)) {
    messages.push('所选日期大于今日日期，请检查！')
  }
  return { valid: messages.length === 0, messages }
}

/**
 * 返岗时刻校验与实际工时计算：
 * 日期+时刻须严格大于原流程 beginDate 且严格小于 endDate；不大于此刻；
 * 通过后按冬令时口径计算实际工时。
 */
export function checkReturnEarlyHour(input: ReturnEarlyCheckInput): {
  valid: boolean
  messages: string[]
  actualHours: number
} {
  const messages: string[] = []
  const composed = composeDateTime(input.date, input.hour ?? null)
  if (!composed) return { valid: true, messages, actualHours: 0 }
  const now = input.now ?? new Date()

  if (
    input.flowBegin &&
    input.flowEnd &&
    (composed.getTime() <= input.flowBegin.getTime() ||
      composed.getTime() >= input.flowEnd.getTime())
  ) {
    messages.push('提前返岗时间应在原流程起止范围时间内，请检查！')
  } else if (composed.getTime() > now.getTime()) {
    messages.push('所选时间大于此刻时间，请检查！')
  } else if (input.flowBegin) {
    return {
      valid: true,
      messages,
      actualHours: calculateWorkHoursInRange({
        beginDate: input.flowBegin,
        endDate: composed,
        holidays: input.holidays ?? [],
        workDays: input.workDays ?? []
      })
    }
  }
  return { valid: messages.length === 0, messages, actualHours: 0 }
}

/**
 * 保存/提交载荷：
 * 将 form 字段展开至 returnToWorkEarlyExtend（含 isHide/importance 等），
 * 仅在载荷中将 relevanceFlow 归一为 wfInstId，不就地改写表单状态；
 * 附件键保留契约拼写 attaches（接口契约零改动，LI-CAND-8）。
 */
export function buildReturnEarlyPayload(
  form: ReturnToWorkEarlyFormData,
  attachs: UploadedFileItem[],
  nextStaffId?: string | number | null
): ReturnToWorkEarlySaveSubmitPayload {
  const composed = composeDateTime(form.returnToWorkEarlyDate, form.returnToWorkEarlyHour)
  return {
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: buildReturnEarlyWfTitle(form.reason),
      importance: form.importance,
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    returnToWorkEarlyExtend: {
      ...form,
      relevanceFlow: pickFlowInstId(form.relevanceFlow) ?? null,
      returnToWorkEarlyDate: composed ? composed.getTime() : null,
      applyDate: toMs(form.applyDate),
      wfCode: 'returnToWorkEarlyApply'
    },
    attaches: attachs
  }
}

/** 表单字段校验（按字段契约顺序返回首个缺失项文案） */
export function validateReturnEarlyForm(form: ReturnToWorkEarlyFormData): {
  valid: boolean
  message?: string
} {
  if (isLegacyEmpty(form.relevanceFlow)) return { valid: false, message: '关联流程不能为空' }
  if (isLegacyEmpty(form.returnToWorkEarlyDate))
    return { valid: false, message: '返岗日期不得为空' }
  if (isLegacyEmpty(form.returnToWorkEarlyHour))
    return { valid: false, message: '返岗时间不得为空' }
  if (isLegacyEmpty(form.reason)) return { valid: false, message: '备注说明不能为空' }
  if (isLegacyEmpty(form.relevanceFlowType))
    return { valid: false, message: '关联流程类别不能为空' }
  return { valid: true }
}
