/**
 * 请假计算与校验纯函数集合
 * 对照旧前端：HolidayApply.vue:326-332,387-389,416-531,618-1013,1055-1064,1169-1276
 * 冬令时同步（T-0060，阶段 4 增量清零）：旧前端 PR #137（f0c619f）将下午作息由
 * 13:30-17:30 / 午休 1.5h 调整为 13:00-17:00 / 午休 1h，本文件常数已同步对齐。
 * 落实决策：LI-060（不可变类型过滤）、单文件 ≤ 400 行
 */

import type {
  HolidayCalcInput,
  HolidayCalcResult,
  HolidayFilterContext,
  HolidayFormData,
  HolidayTypeOption,
  FormValidationResult,
  VacationResidues
} from '../types'

/** 工作时刻与常量（冬令时口径，对照旧前端 HolidayApply.vue:326-332，PR #137 f0c619f） */
export const MORNING_START = '08:30'
export const MORNING_END = '12:00'
export const AFTERNOON_START = '13:00'
export const AFTERNOON_END = '17:00'
export const WORK_HOURS_PER_DAY = 7.5
export const LUNCH_BREAK_HOURS = 1
export const MATERNITY_LEAVE_MAX_DAYS = 75

/**
 * 剥离末尾“时”字，规范为 "HH:mm"
 */
export function normalizeHourValue(hour: string | null | undefined): string {
  if (!hour) return ''
  return hour.replace(/时$/, '').trim()
}

/**
 * 确保时刻带“时”字，如 "08:30时"
 */
export function formatHourDisplay(hour: string | null | undefined): string {
  if (!hour) return ''
  const clean = normalizeHourValue(hour)
  return clean ? `${clean}时` : ''
}

/**
 * 生成 21 个带“时”的工作时刻选项
 * 对照旧前端：HolidayApply.vue:1055-1064 (getClockTime)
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
 * 解析 "HH:mm" 为数值小时与分钟
 */
export function parseTimeString(timeString: string): { hours: number; minutes: number } {
  const clean = normalizeHourValue(timeString)
  const [hours = 0, minutes = 0] = clean.split(':').map(Number)
  return { hours, minutes }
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
 * 对照旧前端：HolidayApply.vue:862-890 (adjustToValidWorkTime)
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
 * 对照旧前端：HolidayApply.vue:782-837 (countTime)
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

/**
 * 请假类型不可变过滤 (LI-060)
 * 对照旧前端：HolidayApply.vue:618-754 (filltrationByOrg)
 */
export function filterHolidayTypes(
  rawList: HolidayTypeOption[],
  context: HolidayFilterContext
): HolidayTypeOption[] {
  const excludedKeys = new Set<string>()
  const orgType =
    context.orgType !== undefined && context.orgType !== null && context.orgType !== ''
      ? Number(context.orgType)
      : null

  if (orgType === 0 || orgType === 2) {
    excludedKeys.add('7') // 冬休假
    excludedKeys.add('12') // 月休假
    excludedKeys.add('13') // 路程假
  } else if (orgType === 1) {
    excludedKeys.add('12')
  } else if (orgType === 3) {
    excludedKeys.add('5') // 年假
  }

  const haveAnnual =
    context.haveAnnualVacation !== undefined &&
    context.haveAnnualVacation !== null &&
    context.haveAnnualVacation !== ''
      ? Number(context.haveAnnualVacation)
      : null
  const residues = context.residues

  if (haveAnnual !== null && haveAnnual !== 1) {
    excludedKeys.add('5')
  } else if (residues?.annual !== undefined && Number(residues.annual) <= 0) {
    excludedKeys.add('5')
  }

  if (residues?.award !== undefined && Number(residues.award) <= 0) excludedKeys.add('1')
  if (residues?.work !== undefined && Number(residues.work) <= 0) excludedKeys.add('10')
  if (residues?.expatriate !== undefined && Number(residues.expatriate) <= 0) excludedKeys.add('8')
  if (residues?.monthly !== undefined && Number(residues.monthly) <= 0) excludedKeys.add('12')

  return rawList.filter((item) => !excludedKeys.has(String(item.keyValue)))
}

/**
 * 默认流程标题生成
 * 对照旧前端：HolidayApply.vue:387-389 (defWfTitle)
 */
export function buildDefaultHolidayWfTitle(params: {
  applyManName?: string
  tripReason?: string
  holidayTypeName?: string
  totalDays?: string | number
}): string {
  const man = params.applyManName || ''
  const reason = params.tripReason || ''
  const typeName = params.holidayTypeName || ''
  const days =
    params.totalDays !== undefined && params.totalDays !== null ? `${params.totalDays}天` : ''
  return `${man}_${reason}_${typeName}_${days}_请假申请`
}

/**
 * 日期归一为当日 00:00:00
 */
function toMidnight(d: string | Date): Date {
  const res = typeof d === 'string' ? new Date(d.replace(/-/g, '/')) : new Date(d)
  res.setHours(0, 0, 0, 0)
  return res
}

/** 开始日期防倒签校验 */
export function validateBeginDateChange(
  beginDate: string | Date | null | undefined,
  now = new Date()
): string | null {
  if (!beginDate) return null
  const bDate = toMidnight(beginDate)
  const today = toMidnight(now)
  if (bDate.getTime() < today.getTime()) {
    return '不允许后补请假流程，请确认请假开始时间！'
  }
  return null
}

/** 开始时刻防倒签校验 */
export function validateBeginHourChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  now = new Date()
): string | null {
  if (!beginHour) return null
  if (!beginDate) return '请先选择休假开始日期！'

  const bDate = toMidnight(beginDate)
  const today = toMidnight(now)
  if (bDate.getTime() === today.getTime()) {
    const { hours, minutes } = parseTimeString(beginHour)
    const selected = new Date(now)
    selected.setHours(hours, minutes, 0, 0)
    if (selected.getTime() < now.getTime()) {
      return '不允许后补请假流程，请确认请假开始时间！'
    }
  }
  return null
}

/** 结束日期时序校验 */
export function validateEndDateChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | Date | null | undefined
): string | null {
  if (!endDate) return null
  if (!beginDate || !beginHour) return '请先选择请假开始时间'
  const bDate = toMidnight(beginDate)
  const eDate = toMidnight(endDate)
  if (eDate.getTime() < bDate.getTime()) {
    return '请假结束日期需晚于请假开始日期'
  }
  return null
}

/** 结束时刻时序校验 */
export function validateEndHourChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | Date | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择请假开始时间'
  if (!endDate) return '请先选择请假结束日期'

  const bDate = toMidnight(beginDate)
  const eDate = toMidnight(endDate)
  if (bDate.getTime() === eDate.getTime()) {
    const bClean = normalizeHourValue(beginHour)
    const eClean = normalizeHourValue(endHour)
    if (eClean < bClean) {
      return '结束时间不能小于开始时间'
    }
  }
  return null
}

const ATTACH_REQUIRED_TYPES = new Set(['3', '4', '6', '7', '9', '13'])

/**
 * 完整表单 11 步校验（严格保持旧前端顺序与文案）
 * 对照旧前端：HolidayApply.vue:1169-1276 (checkForm)
 */
export function validateHolidayForm(
  form: HolidayFormData,
  attachs: unknown[] = [],
  residues?: Partial<VacationResidues>
): FormValidationResult {
  const typeStr =
    form.holidayType !== undefined && form.holidayType !== null ? String(form.holidayType) : ''
  if (ATTACH_REQUIRED_TYPES.has(typeStr) && attachs.length === 0) {
    return { valid: false, message: '请提供附件！' }
  }
  if (!typeStr) return { valid: false, message: '请选择请假类型！' }
  if (!form.beginDate) return { valid: false, message: '请选择请假开始日期！' }
  if (!form.beginHour) return { valid: false, message: '请选择请假开始时间！' }
  if (!form.endDate) return { valid: false, message: '请选择请假结束日期！' }
  if (!form.endHour) return { valid: false, message: '请选择请假结束时间！' }
  if (form.isExpatriate === '' || form.isExpatriate === null || form.isExpatriate === undefined) {
    return { valid: false, message: '请选择岗位类别！' }
  }
  const daysNum = Number(form.totalDays)
  if (!form.totalDays || isNaN(daysNum) || daysNum <= 0) {
    return { valid: false, message: '请正确填写请假天数！' }
  }
  if (!form.tripReason || !form.tripReason.trim()) {
    return { valid: false, message: '请填写请假事由！' }
  }

  // 非产假跨月检查
  if (typeStr !== '4') {
    const bDate = toMidnight(form.beginDate)
    const eDate = toMidnight(form.endDate)
    if (bDate.getFullYear() !== eDate.getFullYear() || bDate.getMonth() !== eDate.getMonth()) {
      return {
        valid: false,
        message:
          '暂不支持跨月休假，请分批次申请(一条流程内，请假开始日期与结束日期在同一月)，谢谢！'
      }
    }
  }

  // 5 类假期余额超限检查
  const resLimitMap: Record<string, { key: keyof VacationResidues; name: string }> = {
    '1': { key: 'award', name: '评优奖励假' },
    '5': { key: 'annual', name: '年假' },
    '8': { key: 'expatriate', name: '外派调休假' },
    '10': { key: 'work', name: '加班调休假' },
    '12': { key: 'monthly', name: '月休假' }
  }

  const limitConfig = resLimitMap[typeStr]
  if (limitConfig && residues) {
    const maxDays = Number(residues[limitConfig.key] ?? 0)
    if (daysNum > maxDays) {
      return {
        valid: false,
        message: `${limitConfig.name}剩余可休天数为${maxDays}天，当前申请已超出，请重新选择！`
      }
    }
  }

  return { valid: true }
}
