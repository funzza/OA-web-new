/**
 * T-0060 阶段 4 增量清零：/flow/holiday 冬令时工时折算回归单测
 * 逐条镜像旧仓 test/unit/specs/flow/attendanceWinterSchedule.spec.js（PR #137 f0c619f）：
 * 下午作息 13:00-17:00、午休 1h、全天 7.5h（上午 3.5h + 下午 4.0h）。
 * 旧前端基准 76d3468578c79a71bf2c14c58f364049fc76109a（HolidayApply.vue:326-332）。
 */

import { describe, it, expect } from 'vitest'
import {
  MORNING_START,
  MORNING_END,
  AFTERNOON_START,
  AFTERNOON_END,
  WORK_HOURS_PER_DAY,
  LUNCH_BREAK_HOURS,
  buildClockTimeOptions,
  setWorkTimePoints,
  adjustToValidWorkTime,
  isHalfDayBeginEnd,
  isWorkDay,
  calculateHolidayTotalDays
} from '@/modules/flow/holiday/composables/useHolidayCalc'

/** 与旧仓 attendanceWinterSchedule.spec.js 的 date() 同口径（本地时区） */
function date(year: number, month: number, day: number, hours = 0, minutes = 0): Date {
  return new Date(year, month - 1, day, hours, minutes, 0, 0)
}

describe('冬令时工时折算（对照旧仓 attendanceWinterSchedule.spec.js）', () => {
  describe('基础常数（旧 HolidayApply.vue:326-332）', () => {
    it('冬令时下午作息与一小时午休', () => {
      expect(MORNING_START).toBe('08:30')
      expect(MORNING_END).toBe('12:00')
      expect(AFTERNOON_START).toBe('13:00')
      expect(AFTERNOON_END).toBe('17:00')
      expect(LUNCH_BREAK_HOURS).toBe(1)
      expect(WORK_HOURS_PER_DAY).toBe(7.5)
    })

    it('时刻表关键点落在 13:00 与 17:00', () => {
      const points = setWorkTimePoints(date(2026, 11, 2))
      expect(points.morningStart.getHours()).toBe(8)
      expect(points.morningStart.getMinutes()).toBe(30)
      expect(points.morningEnd.getHours()).toBe(12)
      expect(points.morningEnd.getMinutes()).toBe(0)
      expect(points.afternoonStart.getHours()).toBe(13)
      expect(points.afternoonStart.getMinutes()).toBe(0)
      expect(points.afternoonEnd.getHours()).toBe(17)
      expect(points.afternoonEnd.getMinutes()).toBe(0)
    })
  })

  describe('同一天半天与全天折算（旧 spec cases 逐条同值）', () => {
    const cases: Array<[string, string, string]> = [
      ['08:30', '17:00', '1.00'],
      ['08:30', '12:00', '0.50'],
      ['08:30', '13:00', '0.50'],
      ['12:00', '17:00', '0.50'],
      ['13:00', '17:00', '0.50'],
      ['10:00', '15:00', '0.53']
    ]

    for (const [beginHour, endHour, expected] of cases) {
      it(`${beginHour}-${endHour} → ${expected} 天`, () => {
        const res = calculateHolidayTotalDays({
          holidayType: '2',
          beginDate: '2026-11-02',
          beginHour: `${beginHour}时`,
          endDate: '2026-11-02',
          endHour: `${endHour}时`,
          isExpatriate: 0
        })
        expect(res.totalDays).toBe(expected)
      })
    }
  })

  describe('跨日折算（中间工作日按 7.5h 计）', () => {
    it('2026-11-02 08:30 至 2026-11-04 17:00 → 3.00 天', () => {
      const res = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-11-02',
        beginHour: '08:30时',
        endDate: '2026-11-04',
        endHour: '17:00时',
        isExpatriate: 0
      })
      expect(res.totalDays).toBe('3.00')
    })
  })

  describe('产假按自然日、本部/外派按工作日（旧 spec 同值）', () => {
    it('产假 11-02 08:30 至 11-03 12:00 → 2.00 天', () => {
      const res = calculateHolidayTotalDays({
        holidayType: '4',
        beginDate: '2026-11-02',
        beginHour: '08:30时',
        endDate: '2026-11-03',
        endHour: '12:00时',
        isExpatriate: 0
      })
      expect(res.totalDays).toBe('2.00')
    })

    it('普通假期同一区间 → 1.50 天（首日全天 7.5h + 次日上午半天 3.75h）', () => {
      const res = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-11-02',
        beginHour: '08:30时',
        endDate: '2026-11-03',
        endHour: '12:00时',
        isExpatriate: 0
      })
      expect(res.totalDays).toBe('1.50')
    })

    it('本部人员（isExpatriate=1）跨周末 11-06 至 11-09 → 2.00 天', () => {
      const res = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-11-06',
        beginHour: '08:30时',
        endDate: '2026-11-09',
        endHour: '17:00时',
        isExpatriate: 1
      })
      expect(res.totalDays).toBe('2.00')
    })

    it('外派人员（isExpatriate=0）跨周末 11-06 至 11-09 → 4.00 天', () => {
      const res = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-11-06',
        beginHour: '08:30时',
        endDate: '2026-11-09',
        endHour: '17:00时',
        isExpatriate: 0
      })
      expect(res.totalDays).toBe('4.00')
    })
  })

  describe('边界平移与半天判定', () => {
    it('开始时刻：早于 08:30 归至 08:30，午休区间归至 13:00', () => {
      const early = adjustToValidWorkTime(date(2026, 11, 2, 8, 0), 'start')
      expect(early.getHours()).toBe(8)
      expect(early.getMinutes()).toBe(30)

      const noon = adjustToValidWorkTime(date(2026, 11, 2, 12, 30), 'start')
      expect(noon.getHours()).toBe(13)
      expect(noon.getMinutes()).toBe(0)
    })

    it('结束时刻：早于 08:30 归至前一日 17:00，晚于 17:00 归至 17:00', () => {
      const before = adjustToValidWorkTime(date(2026, 11, 2, 8, 0), 'end')
      expect(before.getDate()).toBe(1)
      expect(before.getHours()).toBe(17)
      expect(before.getMinutes()).toBe(0)

      const after = adjustToValidWorkTime(date(2026, 11, 2, 18, 0), 'end')
      expect(after.getHours()).toBe(17)
      expect(after.getMinutes()).toBe(0)
    })

    it('下午完整半天为 13:00-17:00（3.75h）', () => {
      expect(isHalfDayBeginEnd(date(2026, 11, 2, 13, 0), date(2026, 11, 2, 17, 0))).toBe(true)
      expect(isHalfDayBeginEnd(date(2026, 11, 2, 8, 30), date(2026, 11, 2, 13, 0))).toBe(true)
      expect(isHalfDayBeginEnd(date(2026, 11, 2, 12, 0), date(2026, 11, 2, 17, 0))).toBe(true)
      expect(isHalfDayBeginEnd(date(2026, 11, 2, 10, 0), date(2026, 11, 2, 15, 0))).toBe(false)
    })

    it('周末与补班日判定不受作息调整影响', () => {
      // 2026-11-07 为周六、11-08 为周日、11-09 为周一
      expect(isWorkDay(date(2026, 11, 7))).toBe(false)
      expect(isWorkDay(date(2026, 11, 7), [], ['2026-11-07'])).toBe(true)
      expect(isWorkDay(date(2026, 11, 9))).toBe(true)
    })
  })

  describe('时刻下拉选项（旧 spec：13:00 与 17:00 必须可选）', () => {
    it('21 个时刻选项包含 13:00 与 17:00', () => {
      const options = buildClockTimeOptions()
      expect(options).toContain('13:00时')
      expect(options).toContain('17:00时')
      expect(options).toContain('13:30时')
      expect(options).toContain('17:30时')
      expect(options.length).toBe(21)
    })
  })
})
