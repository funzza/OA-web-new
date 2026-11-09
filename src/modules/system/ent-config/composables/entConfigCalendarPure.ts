/**
 * 系统工作日历与节假日调休纯函数
 * 因 D18 单文件 400 行门禁从 entConfigPure.ts 抽取（对齐 T-0015 的同类先例），
 * 并由 entConfigPure.ts 再导出，业务侧导入路径保持不变
 * 对照旧前端：src/views/system/calendar/SysCalendar.vue:269-337,371-393,486-537,539-577
 * LI-076：节假日/调休/周末/工作日四态合并、备注透传、排班必填校验与 HH:mm:00 格式化
 */

import type { ExceptionDayItem, WorkScheduleTimesItem } from '@/api/system/entConfig'
import type {
  CalendarDayState,
  CalendarDayView,
  CalendarMonthView,
  ExceptionDayMaps,
  FormCheckResult,
  SplitWorkScheduleResult,
  WorkScheduleSeasonModel
} from '../types'
import { DEFAULT_WORK_SCHEDULE_SEASON_FORM } from '../types'

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']

/** 星期表头（周日为首日，对齐 el-calendar 周日历惯例） */
export function getWeekdayLabels(): string[] {
  return [...WEEKDAY_LABELS]
}

/** 本地时区日期键，避免 toISOString 跨时区偏移 */
export function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 取日期键星期（0 周日 ~ 6 周六） */
export function getWeekdayOf(dateKey: string): number {
  const matched = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(dateKey ?? ''))
  if (!matched) return 0
  return new Date(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3])).getDay()
}

/** 生成全年 12 个月日历网格（含邻月补位，inMonth 标记是否当月） */
export function buildYearMonths(year: number): CalendarMonthView[] {
  const months: CalendarMonthView[] = []
  for (let month = 1; month <= 12; month += 1) {
    const firstWeekday = new Date(year, month - 1, 1).getDay()
    const daysInMonth = new Date(year, month, 0).getDate()
    const weeks: CalendarDayView[][] = []
    let week: CalendarDayView[] = []
    for (let i = 0; i < firstWeekday; i += 1) {
      const date = new Date(year, month - 1, i - firstWeekday + 1)
      week.push({ date: toDateKey(date), day: date.getDate(), inMonth: false })
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      week.push({ date: toDateKey(new Date(year, month - 1, day)), day, inMonth: true })
      if (week.length === 7) {
        weeks.push(week)
        week = []
      }
    }
    if (week.length) {
      let nextDay = 1
      while (week.length < 7) {
        const date = new Date(year, month, nextDay)
        week.push({ date: toDateKey(date), day: date.getDate(), inMonth: false })
        nextDay += 1
      }
      weeks.push(week)
    }
    months.push({ year, month, weeks })
  }
  return months
}

/** 合并节假日与周末调休上班列表为日期集合 */
export function mergeExceptionDays(
  festivalList?: ExceptionDayItem[] | null,
  weekendWorkList?: ExceptionDayItem[] | null
): ExceptionDayMaps {
  const festivalMap: Record<string, string> = {}
  ;(festivalList || []).forEach((item) => {
    if (item && item.date) festivalMap[item.date] = item.note ?? ''
  })
  const weekendWorkMap: Record<string, string> = {}
  ;(weekendWorkList || []).forEach((item) => {
    if (item && item.date) weekendWorkMap[item.date] = item.note ?? ''
  })
  return { festivalMap, weekendWorkMap }
}

/** 计算单日状态：节假日 > 调休上班 > 普通周末 > 普通工作日 */
export function buildCalendarDayState(date: string, maps: ExceptionDayMaps): CalendarDayState {
  if (Object.prototype.hasOwnProperty.call(maps.festivalMap, date)) {
    return { kind: 'festival', note: maps.festivalMap[date] }
  }
  if (Object.prototype.hasOwnProperty.call(maps.weekendWorkMap, date)) {
    return { kind: 'weekendWork', note: maps.weekendWorkMap[date] }
  }
  const weekday = getWeekdayOf(date)
  if (weekday === 0 || weekday === 6) return { kind: 'weekend', note: '' }
  return { kind: 'workday', note: '' }
}

/** 工作时间模式文案（对照旧 SysCalendar.vue:321-325） */
export function getSeasonText(season?: number | string): string {
  return String(season ?? '') === '1' ? '夏令时' : '冬令时'
}

/** 生成上下班时间下拉选项 08:00 ~ 17:30（步进 30 分，对齐旧 SysCalendar.vue:339-354） */
export function buildClockTimeOptions(startHour = 8, endHour = 18, stepMinutes = 30): string[] {
  const options: string[] = []
  for (let hour = startHour; hour < endHour; hour += 1) {
    for (let minute = 0; minute < 60; minute += stepMinutes) {
      options.push(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`)
    }
  }
  return options
}

/** 归一化为 MM-dd（兼容 Date 与 yyyy-MM-dd / MM-dd 字符串，对齐旧 formatTime(x,'MM-dd')） */
export function formatMonthDay(value: string | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date) {
    return `${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }
  const matched = /^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})/.exec(String(value).trim())
  if (matched) return `${matched[2].padStart(2, '0')}-${matched[3].padStart(2, '0')}`
  return String(value).trim()
}

/** 任务卡 §3.2：上下班时间格式化为 HH:mm:00 */
export function formatWorkTime(value: unknown): string {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const matched = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(raw)
  if (!matched) return raw
  return `${matched[1].padStart(2, '0')}:${matched[2].padStart(2, '0')}:00`
}

/** 单个季节排班表单初始模型 */
export function createWorkScheduleSeasonModel(): WorkScheduleSeasonModel {
  return { ...DEFAULT_WORK_SCHEDULE_SEASON_FORM }
}

/** 按 season 拆分后端返回的上下班时间配置（对照旧 SysCalendar.vue:293-299） */
export function splitWorkScheduleInfo(
  list?: WorkScheduleTimesItem[] | null
): SplitWorkScheduleResult {
  const summer = createWorkScheduleSeasonModel()
  const winter = createWorkScheduleSeasonModel()
  ;(list || []).forEach((item) => {
    const target = String(item.season ?? '') === '1' ? summer : winter
    target.effectiveDate = formatMonthDay(item.effectiveDate)
    target.endDate = formatMonthDay(item.endDate)
    target.morningStartTime = item.morningStartTime ?? ''
    target.morningEndTime = item.morningEndTime ?? ''
    target.afternoonStartTime = item.afternoonStartTime ?? ''
    target.afternoonEndTime = item.afternoonEndTime ?? ''
  })
  return { summer, winter }
}

/** LI-076：单个季节排班表单 6 字段必填校验 */
export function validateWorkScheduleSeasonForm(
  form: WorkScheduleSeasonModel,
  label: string
): FormCheckResult {
  const fields: Array<[keyof WorkScheduleSeasonModel, string]> = [
    ['effectiveDate', `${label}开始日期`],
    ['endDate', `${label}结束日期`],
    ['morningStartTime', `${label}上午上班时间`],
    ['morningEndTime', `${label}上午下班时间`],
    ['afternoonStartTime', `${label}下午上班时间`],
    ['afternoonEndTime', `${label}下午下班时间`]
  ]
  for (const [key, name] of fields) {
    if (!String(form[key] ?? '').trim()) return { isOk: false, error: `${name}不能为空` }
  }
  return { isOk: true, error: '' }
}

/** LI-076：夏令时 + 冬令时整体必填校验 */
export function validateWorkScheduleForms(
  summer: WorkScheduleSeasonModel,
  winter: WorkScheduleSeasonModel
): FormCheckResult {
  const summerResult = validateWorkScheduleSeasonForm(summer, '夏令时')
  if (!summerResult.isOk) return summerResult
  return validateWorkScheduleSeasonForm(winter, '冬令时')
}

/** 构造上下班时间保存载荷（夏/冬令时两条，日期 MM-dd、时间 HH:mm:00） */
export function buildWorkScheduleSavePayload(
  summer: WorkScheduleSeasonModel,
  winter: WorkScheduleSeasonModel
): WorkScheduleTimesItem[] {
  const build = (form: WorkScheduleSeasonModel, season: 1 | 2): WorkScheduleTimesItem => ({
    season,
    effectiveDate: formatMonthDay(form.effectiveDate),
    endDate: formatMonthDay(form.endDate),
    morningStartTime: formatWorkTime(form.morningStartTime),
    morningEndTime: formatWorkTime(form.morningEndTime),
    afternoonStartTime: formatWorkTime(form.afternoonStartTime),
    afternoonEndTime: formatWorkTime(form.afternoonEndTime)
  })
  return [build(summer, 1), build(winter, 2)]
}
