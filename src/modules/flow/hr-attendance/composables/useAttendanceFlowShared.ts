/**
 * 人事考勤假勤类流程公共纯函数（考勤工时 / 节假日 / 补班日辅助）
 * 任务卡 T-0047 §2.2：共享层由主 Agent 建立，3 个分片 Subagent 只读复用。
 * 对照旧前端基准 76d34685：
 * - 冬令时下午作息（#137）：OutApply.vue:286-289、WorkTravelApply.vue:504-507、ReturnToWorkEarlyApply.vue:306-309
 * - 半小时粒度工时累加：OutApply.vue:898-951、ReturnToWorkEarlyApply.vue:884-935
 * - 出差日历天折算：WorkTravelApply.vue:1196-1230
 * - 工作日/补班日判定：OutApply.vue:870-883、WorkTravelApply.vue:1167-1180、ReturnToWorkEarlyApply.vue:839-852
 * - 本月第 2 个工作日：OutApply.vue:613-629；考勤异常申请时限：AttendanceUnusual.vue:454-479
 * 本文件为零依赖纯函数集合，不做任何 API 调用，便于单测（LI-059：不引入轮询锁）。
 */

/** 工作作息时间点（上午起止 / 下午起止） */
export interface WorkTimePoints {
  morningStart: string
  morningEnd: string
  afternoonStart: string
  afternoonEnd: string
}

/**
 * 冬令时作息（08:30-12:00 / 13:00-17:00）
 * 对照旧前端 #137 冬令时下午作息修正，外出/出差/提前返岗三表均用此常数
 */
export const WINTER_WORK_TIME_POINTS: WorkTimePoints = {
  morningStart: '08:30',
  morningEnd: '12:00',
  afternoonStart: '13:00',
  afternoonEnd: '17:00'
}

/**
 * 标准作息（08:30-12:00 / 13:30-17:30）
 * 对齐已验收休假试点 useHolidayCalc 常数，备用
 */
export const STANDARD_WORK_TIME_POINTS: WorkTimePoints = {
  morningStart: '08:30',
  morningEnd: '12:00',
  afternoonStart: '13:30',
  afternoonEnd: '17:30'
}

/** 半小时毫秒数（旧代码 HALF_HOUR_MS） */
const HALF_HOUR_MS = 30 * 60 * 1000

/**
 * 解析 "HH:mm" 为数值小时与分钟
 * 对照旧前端：OutApply.vue:893-896（parseTimeString）
 */
export function parseHourMinute(timeString: string): { hours: number; minutes: number } {
  const [hours = 0, minutes = 0] = String(timeString).split(':').map(Number)
  return { hours, minutes }
}

/**
 * 日期格式化为 yyyy-MM-dd（兼容时间戳与 Date）
 * 对照旧前端：OutApply.vue:885-891（formatDate）
 */
export function formatDateStr(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  let dt: Date
  if (value instanceof Date) {
    dt = new Date(value)
  } else if (typeof value === 'number') {
    dt = new Date(value)
  } else {
    dt = new Date(String(value).replace(/-/g, '/'))
  }
  if (isNaN(dt.getTime())) return String(value)
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const d = String(dt.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Date 格式化为 "HH:mm"
 * 对照旧前端：OutApply.vue:970-975（formatDateToHHmm）
 */
export function formatDateToHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/** 日期归一为当日 00:00:00.000 */
export function toMidnight(date: Date): Date {
  const res = new Date(date)
  res.setHours(0, 0, 0, 0)
  return res
}

/**
 * 日期/日期字符串转毫秒时间戳（yyyy-MM-dd 按本地时区解析）
 * 与已验收休假试点 useHolidayForm 的 toMs 约定一致
 */
export function toMs(value: string | number | Date | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  const dt = new Date(String(value).replace(/-/g, '/'))
  return isNaN(dt.getTime()) ? null : dt.getTime()
}

/** 剥离末尾“时”字（兼容休假模块习惯写法） */
export function stripHourSuffix(hour: string | null | undefined): string {
  if (!hour) return ''
  return hour.replace(/时$/, '').trim()
}

/** 补齐末尾“时”字 */
export function withHourSuffix(hour: string | null | undefined): string {
  const clean = stripHourSuffix(hour)
  return clean ? `${clean}时` : ''
}

/**
 * 判断指定日期是否为工作日
 * 规则（旧三表同款）：周末补班日（workDays 命中）为工作日；周末且非补班为非工作日；
 * 工作日命中法定节假日（holidays）为非工作日；其余为工作日。
 * 对照旧前端：OutApply.vue:870-883
 */
export function isWorkDay(date: Date, holidays: string[] = [], workDays: string[] = []): boolean {
  const curDateStr = formatDateStr(date)
  const dayOfWeek = date.getDay()
  if (workDays.includes(curDateStr)) return true
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
  const isHoliday = holidays.includes(curDateStr)
  return !isHoliday && !isWeekend
}

/**
 * 获取上一个工作日（从 now 起向前找第一个工作日）
 * 对照旧前端：OutApply.vue:858-868（getPreviousWorkday）
 */
export function getPreviousWorkday(
  now: Date,
  holidays: string[] = [],
  workDays: string[] = []
): Date {
  const curDay = new Date(now)
  // 旧代码 while(true) 依赖工作日必然存在；此处加上安全上限防极端日历数据死循环
  for (let guard = 0; guard < 400; guard++) {
    curDay.setDate(curDay.getDate() - 1)
    if (isWorkDay(curDay, holidays, workDays)) return curDay
  }
  return curDay
}

/**
 * 获取本月第 2 个工作日（当天 23:59:59），作为补办上月考勤的截止时间
 * 对照旧前端：OutApply.vue:613-629（getSecondWorkDayOfMonth）
 */
export function getSecondWorkDayOfMonth(
  now: Date,
  holidays: string[] = [],
  workDays: string[] = []
): Date {
  const curDate = new Date(now)
  let day = 1
  let count = 0
  while (count < 2) {
    curDate.setDate(day)
    if (isWorkDay(curDate, holidays, workDays)) {
      count++
    }
    day++
  }
  curDate.setHours(23, 59, 59, 999)
  return curDate
}

/**
 * 考勤异常申请时限截止日：申请日期所在月的第 2 个“工作日”（当天 23:59:59）
 * 严格复刻旧前端计数逻辑（AttendanceUnusual.vue:458-478）：
 * 仅统计“非周末且非法定节假日”的自然日；周末补班日与节假日均不计数
 * （旧代码 workDays 在该函数中实际不参与计数，属旧行为，原样保留并在核对表登记）。
 */
export function getSecondWorkDayOfApplyMonth(
  applyDate: Date,
  holidays: string[] = [],
  workDays: string[] = []
): Date | null {
  let count = 0
  let closingDate: Date | null = null
  for (let i = 1; i <= 31; i++) {
    const tempDay = new Date(applyDate.getFullYear(), applyDate.getMonth(), i)
    const tempDayStr = formatDateStr(tempDay)
    const day = tempDay.getDay()
    if (day === 0 || day === 6) {
      // 周末跳过；旧逻辑中即使命中补班日也不计数（复刻 AttendanceUnusual.vue:463-466）
      if (!workDays.includes(tempDayStr)) continue
    } else if (holidays.includes(tempDayStr)) {
      // 法定节假日不计数
    } else {
      count++
      if (count === 2) {
        closingDate = tempDay
        break
      }
    }
  }
  if (!closingDate) return null
  closingDate.setHours(23, 59, 59, 0)
  return closingDate
}

/** 工时累加入参 */
export interface WorkHoursRangeInput {
  /** 起始时间（日期 + 时刻） */
  beginDate: Date
  /** 结束时间（日期 + 时刻） */
  endDate: Date
  /** 本年度法定节假日日期串 */
  holidays?: string[]
  /** 本年度周末补班日日期串 */
  workDays?: string[]
  /** 作息时间点，默认冬令时（#137） */
  points?: WorkTimePoints
}

/**
 * 计算起止时间范围内的有效工时（小时）
 * 规则复刻旧前端 OutApply.vue:898-951 / ReturnToWorkEarlyApply.vue:884-935：
 * - 仅统计工作日（周末补班日算工作日，法定节假日不算）；
 * - 每天有效区间为 [上午上班, 上午下班] 与 [下午上班, 下午下班]，午休不计；
 * - 开始时刻向上取整到半点、结束时刻向下取整到半点，按半小时粒度累加。
 */
export function calculateWorkHoursInRange(input: WorkHoursRangeInput): number {
  const points = input.points ?? WINTER_WORK_TIME_POINTS
  const holidays = input.holidays ?? []
  const workDays = input.workDays ?? []
  const beginDate = new Date(input.beginDate)
  const endDate = new Date(input.endDate)

  const morningStart = parseHourMinute(points.morningStart)
  const morningEnd = parseHourMinute(points.morningEnd)
  const afternoonStart = parseHourMinute(points.afternoonStart)
  const afternoonEnd = parseHourMinute(points.afternoonEnd)

  let totalHalfHours = 0
  const curDate = toMidnight(beginDate)
  const lastDay = toMidnight(endDate)

  while (curDate.getTime() <= lastDay.getTime()) {
    if (isWorkDay(curDate, holidays, workDays)) {
      const dayStart = new Date(curDate)
      dayStart.setHours(morningStart.hours, morningStart.minutes, 0, 0)
      const dayMorningEnd = new Date(curDate)
      dayMorningEnd.setHours(morningEnd.hours, morningEnd.minutes, 0, 0)
      const dayAfternoonStart = new Date(curDate)
      dayAfternoonStart.setHours(afternoonStart.hours, afternoonStart.minutes, 0, 0)
      const dayEnd = new Date(curDate)
      dayEnd.setHours(afternoonEnd.hours, afternoonEnd.minutes, 0, 0)

      let startTime = Math.max(dayStart.getTime(), beginDate.getTime())
      let endTime = Math.min(dayEnd.getTime(), endDate.getTime())

      if (startTime < endTime) {
        startTime = Math.ceil(startTime / HALF_HOUR_MS) * HALF_HOUR_MS
        endTime = Math.floor(endTime / HALF_HOUR_MS) * HALF_HOUR_MS
        for (let t = startTime; t < endTime; t += HALF_HOUR_MS) {
          const inMorning = t >= dayStart.getTime() && t < dayMorningEnd.getTime()
          const inAfternoon = t >= dayAfternoonStart.getTime() && t < dayEnd.getTime()
          if (inMorning || inAfternoon) totalHalfHours += 0.5
        }
      }
    }
    curDate.setDate(curDate.getDate() + 1)
  }
  return totalHalfHours
}

/** 出差天数折算入参 */
export interface TravelDaysInput {
  /** 出差开始日期（当日 00:00） */
  beginDate: Date
  /** 出差结束日期（当日 00:00） */
  endDate: Date
  /** 开始时刻 "HH:mm" */
  beginHour: string
  /** 结束时刻 "HH:mm" */
  endHour: string
}

/**
 * 出差总天数折算（日历天口径，不扣除周末与节假日）
 * 复刻旧前端 WorkTravelApply.vue:1196-1230（calculateWorkDays）：
 * - 出发日上午（< 12:00）计 1 天，下午计 0.5 天；
 * - 中间完整天数计 daysDiff - 1 天；
 * - 返回日上午（< 12:00）计 0.5 天，下午计 1 天（仅非同一天时计入）。
 */
export function calculateTravelTotalDays(input: TravelDaysInput): number {
  const beginDate = toMidnight(input.beginDate)
  const endDate = toMidnight(input.endDate)
  const beginTime = parseHourMinute(input.beginHour)
  const endTime = parseHourMinute(input.endHour)

  const daysDiff = Math.round((endDate.getTime() - beginDate.getTime()) / (1000 * 60 * 60 * 24))
  const morningEndHour = 12

  let totalDays = 0
  // 出发日
  if (beginTime.hours < morningEndHour) {
    totalDays += 1
  } else {
    totalDays += 0.5
  }
  // 中间天数
  if (daysDiff > 0) {
    totalDays += daysDiff - 1
  }
  // 返回日（仅跨天时计入）
  if (daysDiff > 0) {
    if (endTime.hours < morningEndHour) {
      totalDays += 0.5
    } else {
      totalDays += 1
    }
  }
  return totalDays
}

/**
 * 生成 08:00 ~ 18:00 每 30 分钟时刻选项（21 项，18 点仅 18:00）
 * 对照旧前端：OutApply.vue:541-551（getClockTime）
 */
export function buildHourOptions0800To1800(): string[] {
  const options: string[] = []
  for (let i = 8; i <= 18; i++) {
    const maxMinutes = i === 18 ? 0 : 30
    for (let j = 0; j <= maxMinutes; j += 30) {
      options.push(`${String(i).padStart(2, '0')}:${String(j).padStart(2, '0')}`)
    }
  }
  return options
}

/**
 * 生成 00:00 ~ 23:30 每 30 分钟时刻选项（48 项）
 * 对照旧前端：WorkTravelApply.vue:1141-1152（getClockTime）
 */
export function buildHourOptionsFullDay(): string[] {
  const options: string[] = []
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 60; j += 30) {
      options.push(`${String(i).padStart(2, '0')}:${String(j).padStart(2, '0')}`)
    }
  }
  return options
}

/**
 * 生成 08:00 ~ 17:30 每 30 分钟时刻选项（20 项）
 * 对照旧前端：ResumptionFromLeave.vue:700-716（getClockTime）
 */
export function buildHourOptions0800To1730(): string[] {
  const options: string[] = []
  for (let i = 8; i < 18; i++) {
    for (let j = 0; j < 60; j += 30) {
      options.push(`${String(i).padStart(2, '0')}:${String(j).padStart(2, '0')}`)
    }
  }
  return options
}

/**
 * 生成提前返岗时刻选项（18 项）
 * 在 08:00 ~ 17:30 基础上去掉 08:00 与 12:30
 * 对照旧前端：ReturnToWorkEarlyApply.vue:758-784（getClockTime）
 */
export function buildReturnEarlyHourOptions(): string[] {
  const options = buildHourOptions0800To1730()
  const removed = new Set(['08:00', '12:30'])
  return options.filter((item) => !removed.has(item))
}

/**
 * 考勤异常“未打卡类别”选项（上班卡 / 下班卡）
 * 对照旧前端：AttendanceUnusual.vue:162-165（clockTypeList）
 */
export function buildClockTypeOptions(): Array<{ label: string; value: string }> {
  return [
    { label: '上班卡', value: '1' },
    { label: '下班卡', value: '2' }
  ]
}

/**
 * 仅覆盖目标对象已声明的键（复刻旧代码 `if (this.form[n] !== undefined)` 语义）
 */
export function assignDefinedKeys(
  target: object,
  source: object | null | undefined,
  omitKeys: string[] = []
): void {
  if (!source) return
  for (const [key, value] of Object.entries(source)) {
    if (!omitKeys.includes(key) && key in target) {
      Reflect.set(target, key, value)
    }
  }
}
