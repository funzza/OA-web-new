import { describe, it, expect } from 'vitest'
import {
  WINTER_WORK_TIME_POINTS,
  STANDARD_WORK_TIME_POINTS,
  parseHourMinute,
  formatDateStr,
  formatDateToHHmm,
  toMidnight,
  toMs,
  stripHourSuffix,
  withHourSuffix,
  isWorkDay,
  getPreviousWorkday,
  getSecondWorkDayOfMonth,
  getSecondWorkDayOfApplyMonth,
  calculateWorkHoursInRange,
  calculateTravelTotalDays,
  buildHourOptions0800To1800,
  buildHourOptionsFullDay,
  buildHourOptions0800To1730,
  buildReturnEarlyHourOptions,
  buildClockTypeOptions
} from '@/modules/flow/hr-attendance/composables/useAttendanceFlowShared'

/**
 * 共享纯函数单测（T-0047 §2.2 共享层）
 * 固定日期口径：2026-11-16 为周一，11-13 为周五，11-14/15 为周末
 */
describe('人事考勤假勤共享纯函数 (useAttendanceFlowShared)', () => {
  describe('作息时间点（#137 冬令时）', () => {
    it('冬令时常数对齐旧前端 OutApply.vue:286-289', () => {
      expect(WINTER_WORK_TIME_POINTS).toEqual({
        morningStart: '08:30',
        morningEnd: '12:00',
        afternoonStart: '13:00',
        afternoonEnd: '17:00'
      })
    })

    it('标准作息对齐 useHolidayCalc 常数', () => {
      expect(STANDARD_WORK_TIME_POINTS.afternoonStart).toBe('13:30')
      expect(STANDARD_WORK_TIME_POINTS.afternoonEnd).toBe('17:30')
    })
  })

  describe('时间解析与格式化', () => {
    it('parseHourMinute 解析 HH:mm', () => {
      expect(parseHourMinute('08:30')).toEqual({ hours: 8, minutes: 30 })
      expect(parseHourMinute('17:00')).toEqual({ hours: 17, minutes: 0 })
    })

    it('formatDateStr 输出 yyyy-MM-dd 并兼容时间戳', () => {
      expect(formatDateStr('2026-11-16')).toBe('2026-11-16')
      expect(formatDateStr(new Date(2026, 10, 16, 9, 0, 0))).toBe('2026-11-16')
      expect(formatDateStr(new Date(2026, 10, 16, 9, 0, 0).getTime())).toBe('2026-11-16')
      expect(formatDateStr(null)).toBe('')
    })

    it('formatDateToHHmm 输出 HH:mm', () => {
      expect(formatDateToHHmm(new Date(2026, 10, 16, 8, 5, 0))).toBe('08:05')
      expect(formatDateToHHmm(new Date(2026, 10, 16, 17, 30, 0))).toBe('17:30')
    })

    it('toMidnight 归一当日零点', () => {
      const d = toMidnight(new Date(2026, 10, 16, 15, 42, 7, 9))
      expect(d.getHours()).toBe(0)
      expect(d.getMinutes()).toBe(0)
      expect(d.getSeconds()).toBe(0)
      expect(d.getMilliseconds()).toBe(0)
    })

    it('toMs 按本地时区解析 yyyy-MM-dd', () => {
      expect(toMs('2026-11-16')).toBe(new Date(2026, 10, 16, 0, 0, 0, 0).getTime())
      expect(toMs(new Date(2026, 10, 16, 9, 30))).toBe(new Date(2026, 10, 16, 9, 30).getTime())
      expect(toMs(null)).toBeNull()
      expect(toMs('')).toBeNull()
    })

    it('“时”字后缀增删', () => {
      expect(stripHourSuffix('08:30时')).toBe('08:30')
      expect(stripHourSuffix('08:30')).toBe('08:30')
      expect(stripHourSuffix(null)).toBe('')
      expect(withHourSuffix('08:30')).toBe('08:30时')
      expect(withHourSuffix(null)).toBe('')
    })
  })

  describe('工作日与补班日判定（isWorkDay）', () => {
    it('普通工作日为 true', () => {
      expect(isWorkDay(new Date(2026, 10, 16), [], [])).toBe(true)
    })

    it('周末为 false，命中补班日为 true', () => {
      expect(isWorkDay(new Date(2026, 10, 14), [], [])).toBe(false)
      expect(isWorkDay(new Date(2026, 10, 14), [], ['2026-11-14'])).toBe(true)
    })

    it('法定节假日为 false', () => {
      expect(isWorkDay(new Date(2026, 10, 16), ['2026-11-16'], [])).toBe(false)
    })
  })

  describe('上一个工作日（getPreviousWorkday）', () => {
    it('周六与周日均回溯到周五', () => {
      expect(formatDateStr(getPreviousWorkday(new Date(2026, 10, 16), [], []))).toBe('2026-11-13')
      expect(formatDateStr(getPreviousWorkday(new Date(2026, 10, 15), [], []))).toBe('2026-11-13')
    })

    it('周一回溯到上周五', () => {
      expect(formatDateStr(getPreviousWorkday(new Date(2026, 10, 16, 10, 0), [], []))).toBe(
        '2026-11-13'
      )
    })
  })

  describe('本月第 2 个工作日', () => {
    it('getSecondWorkDayOfMonth：2026-11 为 11-03 当天 23:59:59.999', () => {
      const d = getSecondWorkDayOfMonth(new Date(2026, 10, 16), [], [])
      expect(formatDateStr(d)).toBe('2026-11-03')
      expect(d.getHours()).toBe(23)
      expect(d.getMinutes()).toBe(59)
      expect(d.getSeconds()).toBe(59)
      expect(d.getMilliseconds()).toBe(999)
    })

    it('getSecondWorkDayOfApplyMonth：节假日顺延、补班日不计数（复刻旧逻辑）', () => {
      // 无节假日：第 2 个工作日为 11-03
      expect(formatDateStr(getSecondWorkDayOfApplyMonth(new Date(2026, 10, 16), [], []))).toBe(
        '2026-11-03'
      )
      // 11-03 为节假日：顺延至 11-04
      expect(
        formatDateStr(getSecondWorkDayOfApplyMonth(new Date(2026, 10, 16), ['2026-11-03'], []))
      ).toBe('2026-11-04')
      // 周末补班日（11-01 周日）不参与计数（旧代码行为，原样保留）
      expect(
        formatDateStr(getSecondWorkDayOfApplyMonth(new Date(2026, 10, 16), [], ['2026-11-01']))
      ).toBe('2026-11-03')
    })
  })

  describe('有效工时累加（calculateWorkHoursInRange，冬令时口径）', () => {
    const holidays: string[] = []
    const workDays: string[] = []

    it('同一天 09:00-18:00：上午 3h + 下午 4h = 7h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 16, 9, 0),
        endDate: new Date(2026, 10, 16, 18, 0),
        holidays,
        workDays
      })
      expect(hours).toBe(7)
    })

    it('扣除午休：11:30-13:30 仅计 1h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 16, 11, 30),
        endDate: new Date(2026, 10, 16, 13, 30),
        holidays,
        workDays
      })
      expect(hours).toBe(1)
    })

    it('开始向上取整、结束向下取整到半点：09:10-11:50 = 2h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 16, 9, 10),
        endDate: new Date(2026, 10, 16, 11, 50),
        holidays,
        workDays
      })
      expect(hours).toBe(2)
    })

    it('周末不计：周六 09:00-12:00 = 0h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 14, 9, 0),
        endDate: new Date(2026, 10, 14, 12, 0),
        holidays,
        workDays
      })
      expect(hours).toBe(0)
    })

    it('节假日不计：11-16 命中节假日 = 0h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 16, 9, 0),
        endDate: new Date(2026, 10, 16, 12, 0),
        holidays: ['2026-11-16'],
        workDays
      })
      expect(hours).toBe(0)
    })

    it('跨天（周五下午 → 周一上午）= 2h + 1.5h = 3.5h', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 13, 15, 0),
        endDate: new Date(2026, 10, 16, 10, 0),
        holidays,
        workDays
      })
      expect(hours).toBe(3.5)
    })

    it('标准作息参数可用（13:30-17:30）', () => {
      const hours = calculateWorkHoursInRange({
        beginDate: new Date(2026, 10, 16, 13, 0),
        endDate: new Date(2026, 10, 16, 14, 0),
        holidays,
        workDays,
        points: STANDARD_WORK_TIME_POINTS
      })
      // 13:00-13:30 不在标准下午区间内，仅 13:30-14:00 计 0.5h
      expect(hours).toBe(0.5)
    })
  })

  describe('出差天数折算（calculateTravelTotalDays，日历天口径）', () => {
    it('同天上午出发 = 1 天', () => {
      expect(
        calculateTravelTotalDays({
          beginDate: new Date(2026, 10, 16),
          endDate: new Date(2026, 10, 16),
          beginHour: '09:00',
          endHour: '17:00'
        })
      ).toBe(1)
    })

    it('同天下午出发 = 0.5 天', () => {
      expect(
        calculateTravelTotalDays({
          beginDate: new Date(2026, 10, 16),
          endDate: new Date(2026, 10, 16),
          beginHour: '14:00',
          endHour: '18:00'
        })
      ).toBe(0.5)
    })

    it('跨 3 天下午返回 = 1 + 2 + 1 = 4 天', () => {
      expect(
        calculateTravelTotalDays({
          beginDate: new Date(2026, 10, 13),
          endDate: new Date(2026, 10, 16),
          beginHour: '09:00',
          endHour: '17:00'
        })
      ).toBe(4)
    })

    it('跨 3 天上午返回 = 1 + 2 + 0.5 = 3.5 天', () => {
      expect(
        calculateTravelTotalDays({
          beginDate: new Date(2026, 10, 13),
          endDate: new Date(2026, 10, 16),
          beginHour: '09:00',
          endHour: '09:00'
        })
      ).toBe(3.5)
    })
  })

  describe('时刻下拉选项生成', () => {
    it('08:00-18:00 共 21 项', () => {
      const options = buildHourOptions0800To1800()
      expect(options.length).toBe(21)
      expect(options[0]).toBe('08:00')
      expect(options[20]).toBe('18:00')
    })

    it('00:00-23:30 共 48 项', () => {
      const options = buildHourOptionsFullDay()
      expect(options.length).toBe(48)
      expect(options[0]).toBe('00:00')
      expect(options[47]).toBe('23:30')
    })

    it('08:00-17:30 共 20 项', () => {
      const options = buildHourOptions0800To1730()
      expect(options.length).toBe(20)
      expect(options[0]).toBe('08:00')
      expect(options[19]).toBe('17:30')
    })

    it('提前返岗选项去掉 08:00 与 12:30 后共 18 项', () => {
      const options = buildReturnEarlyHourOptions()
      expect(options.length).toBe(18)
      expect(options).not.toContain('08:00')
      expect(options).not.toContain('12:30')
      expect(options[0]).toBe('08:30')
    })

    it('未打卡类别为上班卡/下班卡', () => {
      expect(buildClockTypeOptions()).toEqual([
        { label: '上班卡', value: '1' },
        { label: '下班卡', value: '2' }
      ])
    })
  })
})
