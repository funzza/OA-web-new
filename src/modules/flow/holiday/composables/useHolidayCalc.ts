/**
 * 请假工时与天数折算纯函数集合（并重导出校验/过滤纯函数保持调用兼容）
 * 冬令时口径（T-0060）：下午作息 13:00-17:00 / 午休 1h。
 * 落实决策：LI-060（不可变类型过滤）
 */

import type { HolidayCalcInput, HolidayCalcResult } from '../types'
import { formatHourDisplay, normalizeHourValue, parseTimeString } from './holidayTimePure'

export { formatHourDisplay, normalizeHourValue, parseTimeString }
export {
  filterHolidayTypes,
  buildDefaultHolidayWfTitle,
  validateBeginDateChange,
  validateBeginHourChange,
  validateEndDateChange,
  validateEndHourChange,
  validateHolidayForm
} from './holidayValidationPure'

/** 工作时刻与常量（冬令时口径） */
export const MORNING_START = '08:30'
export const MORNING_END = '12:00'
export const AFTERNOON_START = '13:00'
export const AFTERNOON_END = '17:00'
export const WORK_HOURS_PER_DAY = 7.5
export const LUNCH_BREAK_HOURS = 1
export const MATERNITY_LEAVE_MAX_DAYS = 75

/**
 * 生成 21 个带“时”的工作时刻选项
 */
export function buildClockTimeOptions(): string[] {
  const options: string[] = []
  for (let i = 8; i <= 18; i++) {
    const maxMinutes = i === 18 ? 0 : 30
    for (let j = 0; j <= maxMinutes; j += 30) {
      const hh = i < 10 ? `0${i}` : `${i}`
      const mm = j < 10 ? `0${j}` : `${j}`
      options.push(`${hh}:${mm}时`)
    }
  }
  return options
}

/**
 * 构建日期当天 4 个关键时刻点 (08:30, 12:00, 13:00, 17:00)
 */
export function setWorkTimePoints(date: Date) {
  const mStart = new Date(date)
  mStart.setHours(8, 30, 0, 0)
  const mEnd = new Date(date)
  mEnd.setHours(12, 0, 0, 0)
  const aStart = new Date(date)
  aStart.setHours(13, 0, 0, 0)
  const aEnd = new Date(date)
  aEnd.setHours(17, 0, 0, 0)
  return { morningStart: mStart, morningEnd: mEnd, afternoonStart: aStart, afternoonEnd: aEnd }
}

/**
 * 将时间调整为有效工作时刻范围
 */
export function adjustToValidWorkTime(date: Date, type: 'start' | 'end'): Date {
  const { morningStart, morningEnd, afternoonStart, afternoonEnd } = setWorkTimePoints(date)
  if (type === 'start') {
    if (date < morningStart) return morningStart
    if (date >= morningEnd && date < afternoonStart) return afternoonStart
    if (date >= afternoonEnd) {
      const nextDay = new Date(morningStart)
      nextDay.setDate(morningStart.getDate() + 1)
      return nextDay
    }
  } else {
    if (date < morningStart) {
      const yesterday = new Date(afternoonEnd)
      yesterday.setDate(afternoonEnd.getDate() - 1)
      return yesterday
    }
    if (date > morningEnd && date <= afternoonStart) return morningEnd
    if (date > afternoonEnd) return afternoonEnd
  }
  return date
}

/**
 * 判断是否恰好为完整半天 (08:30-12:00 或 13:00-17:00)
 */
export function isHalfDayBeginEnd(beginDate: Date, endDate: Date): boolean {
  const bH = String(beginDate.getHours()).padStart(2, '0')
  const bM = String(beginDate.getMinutes()).padStart(2, '0')
  const eH = String(endDate.getHours()).padStart(2, '0')
  const eM = String(endDate.getMinutes()).padStart(2, '0')
  const bTime = `${bH}:${bM}`
  const eTime = `${eH}:${eM}`

  if (bTime === MORNING_START && (eTime === MORNING_END || eTime === AFTERNOON_START)) return true
  if ((bTime === AFTERNOON_START || bTime === MORNING_END) && eTime === AFTERNOON_END) return true
  return false
}

/**
 * 判断指定日期是否为工作日
 */
export function isWorkDay(date: Date, holidays: string[] = [], workDays: string[] = []): boolean {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const dateStr = `${y}-${m}-${d}`
  const day = date.getDay()

  if ((day === 6 || day === 0) && workDays.includes(dateStr)) return true
  if (day !== 6 && day !== 0 && !holidays.includes(dateStr)) return true
  return false
}

/**
 * 计算同一天内的有效工时
 */
export function calculateSameDayHours(
  beginDate: Date,
  endDate: Date,
  workDaysOnly: boolean,
  holidays: string[] = [],
  workDays: string[] = []
): number {
  if (workDaysOnly && !isWorkDay(beginDate, holidays, workDays)) return 0
  if (isHalfDayBeginEnd(beginDate, endDate)) return WORK_HOURS_PER_DAY / 2

  const { morningEnd, afternoonStart } = setWorkTimePoints(beginDate)
  let hours = (endDate.getTime() - beginDate.getTime()) / (1000 * 60 * 60)
  if (beginDate <= morningEnd && endDate >= afternoonStart) {
    hours -= LUNCH_BREAK_HOURS
  }
  return Math.max(0, hours)
}

/**
 * 计算跨日有效工时
 */
export function calculateCrossDaysHours(
  beginDate: Date,
  endDate: Date,
  workDaysOnly: boolean,
  holidays: string[] = [],
  workDays: string[] = []
): number {
  let totalHours = 0
  const cur = new Date(beginDate)
  cur.setHours(0, 0, 0, 0)
  const endDay = new Date(endDate)
  endDay.setHours(0, 0, 0, 0)

  const bDayStr = cur.toDateString()
  const eDayStr = endDay.toDateString()

  while (cur.getTime() <= endDay.getTime()) {
    if (workDaysOnly && !isWorkDay(cur, holidays, workDays)) {
      cur.setDate(cur.getDate() + 1)
      continue
    }
    const { morningStart, afternoonEnd } = setWorkTimePoints(cur)
    if (cur.toDateString() === bDayStr) {
      totalHours += calculateSameDayHours(beginDate, afternoonEnd, workDaysOnly, holidays, workDays)
    } else if (cur.toDateString() === eDayStr) {
      totalHours += calculateSameDayHours(morningStart, endDate, workDaysOnly, holidays, workDays)
    } else {
      totalHours += WORK_HOURS_PER_DAY
    }
    cur.setDate(cur.getDate() + 1)
  }
  return totalHours
}

/**
 * 解析并构造带小时分钟的 Date 对象
 */
function toDateTime(d: string | Date, hourStr: string): Date {
  const dateObj = typeof d === 'string' ? new Date(d.replace(/-/g, '/')) : new Date(d)
  const { hours, minutes } = parseTimeString(hourStr)
  dateObj.setHours(hours, minutes, 0, 0)
  return dateObj
}

/**
 * 工时与休假天数总折算
 */
export function calculateHolidayTotalDays(input: HolidayCalcInput): HolidayCalcResult {
  const { holidayType, beginDate, beginHour, endDate, endHour, isExpatriate } = input
  const holidays = input.holidays || []
  const workDays = input.workDays || []

  if (!beginDate || !endDate || !beginHour || !endHour) {
    return { totalDays: null, exceedMaternityLimit: false }
  }
  if (isExpatriate === null || isExpatriate === undefined || isExpatriate === '') {
    return { totalDays: null, exceedMaternityLimit: false }
  }

  const rawBegin = toDateTime(beginDate, beginHour)
  const rawEnd = toDateTime(endDate, endHour)
  const adjustedBegin = adjustToValidWorkTime(rawBegin, 'start')
  const adjustedEnd = adjustToValidWorkTime(rawEnd, 'end')

  if (adjustedBegin.getTime() >= adjustedEnd.getTime()) {
    return { totalDays: '0.00', exceedMaternityLimit: false }
  }

  // 产假分支：计算自然日，上限 75 天
  if (String(holidayType) === '4') {
    const days = Math.ceil((adjustedEnd.getTime() - adjustedBegin.getTime()) / (24 * 3600 * 1000))
    if (days > MATERNITY_LEAVE_MAX_DAYS) {
      return {
        totalDays: null,
        exceedMaternityLimit: true,
        message: '产假最多为75个自然日，请重新选择请假时间！'
      }
    }
    return { totalDays: Number(days).toFixed(2), exceedMaternityLimit: false }
  }

  // 非产假分支：按有效工时折算
  const workDaysOnly = Number(isExpatriate) === 1
  const bDay = new Date(adjustedBegin).setHours(0, 0, 0, 0)
  const eDay = new Date(adjustedEnd).setHours(0, 0, 0, 0)

  let totalHours = 0
  if (bDay === eDay) {
    totalHours = calculateSameDayHours(adjustedBegin, adjustedEnd, workDaysOnly, holidays, workDays)
  } else {
    totalHours = calculateCrossDaysHours(
      adjustedBegin,
      adjustedEnd,
      workDaysOnly,
      holidays,
      workDays
    )
  }

  const totalDays = (totalHours / WORK_HOURS_PER_DAY).toFixed(2)
  return { totalDays, exceedMaternityLimit: false }
}
