/**
 * 外出申请纯函数：日期解析格式化、标题生成、起止时间联动校验、补办时限与工时折算
 */

import {
  calculateWorkHoursInRange,
  formatDateStr,
  formatDateToHHmm,
  getPreviousWorkday,
  getSecondWorkDayOfMonth,
  isLegacyEmpty
} from './useAttendanceFlowShared'
import type { OutApplyFormData } from '../types'

/** 归一化日期解析：兼容毫秒时间戳 / Date / 'yyyy-MM-dd' / ISO 字符串 */
export function parseOutDate(value: unknown): Date | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return new Date(value)
  if (typeof value === 'number') return new Date(value)
  const dt = new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return isNaN(dt.getTime()) ? null : dt
}

/** 日期显示格式化：withTime=false → yyyy-MM-dd；true → yyyy-MM-dd hh:mm */
export function formatOutDate(value: unknown, withTime = false): string {
  const dt = parseOutDate(value)
  if (!dt) return ''
  const date = formatDateStr(dt)
  return withTime ? `${date} ${formatDateToHHmm(dt)}` : date
}

/** 默认流程标题生成：applyManName + '_' + outReason + '_外出申请' */
export function buildOutWfTitle(applyManName?: string, outReason?: string): string {
  return `${applyManName || ''}_${outReason || ''}_外出申请`
}

/** 结束日期联动校验（不允许后补超过一个工作日） */
export function validateOutEndDateChange(
  range: { beginDate?: string | null; beginHour?: string | null },
  endDate: string | null | undefined,
  now: Date = new Date(),
  holidays: string[] = [],
  workDays: string[] = []
): string | null {
  if (!endDate) return null
  if (!range.beginDate || !range.beginHour) return '请先选择外出开始时间'
  const b = parseOutDate(range.beginDate)
  const e = parseOutDate(endDate)
  if (b && e && b.getTime() > e.getTime()) return '外出结束日期需晚于外出开始日期'
  const previousWorkday = getPreviousWorkday(now, holidays, workDays)
  previousWorkday.setHours(0, 0, 0, 0)
  if (e && e.getTime() < previousWorkday.getTime()) {
    return '不允许后补外出流程，请确认外出结束时间！(已超过一个工作日)'
  }
  return null
}

/** 结束时刻联动校验 */
export function validateOutEndHourChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择外出开始时间'
  if (!endDate) return '请先选择外出结束日期'
  const b = parseOutDate(beginDate)
  const e = parseOutDate(endDate)
  if (b && e && b.getTime() === e.getTime() && String(endHour) < String(beginHour)) {
    return '结束时间不能小于开始时间'
  }
  return null
}

/**
 * 补办上月考勤时限校验：
 * 当前月份 > beginDate 月份 && 当前时间 > 本月第 2 个工作日(23:59:59.999) → 拦截
 */
export function checkOutSupplementTimeLimit(
  beginDate: string | number | Date | null | undefined,
  now: Date = new Date(),
  holidays: string[] = [],
  workDays: string[] = []
): string | null {
  const begin = parseOutDate(beginDate)
  if (!begin || now.getMonth() <= begin.getMonth()) return null
  const secondWorkDay = getSecondWorkDayOfMonth(now, holidays, workDays)
  return now.getTime() > secondWorkDay.getTime() ? '只有本月2个工作日内才能补上月考勤流程！' : null
}

type ValidateResult = { valid: boolean; message?: string }

type OutValidateInput = Partial<
  Pick<OutApplyFormData, 'totalHours' | 'outReason' | 'beginDate' | 'endDate'>
>

/**
 * 提交表单校验：按契约顺序校验 totalHours → outReason → beginDate → endDate
 * 注意：beginDate/endDate 提示语沿袭原文案“请选择休假开始/结束时间”，按接口契约保留
 */
export function validateOutForm(form: OutValidateInput): ValidateResult {
  if (isLegacyEmpty(form.totalHours)) return { valid: false, message: '请填写外出总小时数' }
  if (isLegacyEmpty(form.outReason)) return { valid: false, message: '外出事由不能为空' }
  if (isLegacyEmpty(form.beginDate)) return { valid: false, message: '请选择休假开始时间' }
  if (isLegacyEmpty(form.endDate)) return { valid: false, message: '请选择休假结束时间' }
  return { valid: true }
}

/**
 * 外出有效工时计算：默认冬令时作息（08:30-12:00 / 13:00-17:00），仅工作日、扣午休、半小时粒度
 */
export function calculateOutTotalHours(
  range: { beginDate?: string; beginHour?: string; endDate?: string; endHour?: string },
  holidays: string[] = [],
  workDays: string[] = []
): number {
  const begin = parseOutDate(range.beginDate)
  const end = parseOutDate(range.endDate)
  if (!begin || !end) return 0
  const [bh = 0, bm = 0] = String(range.beginHour).split(':').map(Number)
  const [eh = 0, em = 0] = String(range.endHour).split(':').map(Number)
  begin.setHours(bh, bm, 0, 0)
  end.setHours(eh, em, 0, 0)
  return calculateWorkHoursInRange({ beginDate: begin, endDate: end, holidays, workDays })
}
