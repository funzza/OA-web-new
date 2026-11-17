import { describe, it, expect } from 'vitest'
import {
  buildClockTimeOptions,
  normalizeHourValue,
  formatHourDisplay,
  parseTimeString,
  adjustToValidWorkTime,
  isHalfDayBeginEnd,
  isWorkDay,
  calculateHolidayTotalDays,
  filterHolidayTypes,
  buildDefaultHolidayWfTitle,
  validateBeginDateChange,
  validateBeginHourChange,
  validateEndDateChange,
  validateEndHourChange,
  validateHolidayForm
} from '@/modules/flow/holiday/composables/useHolidayCalc'
import type { HolidayTypeOption } from '@/modules/flow/holiday/types'

describe('请假工时折算与纯函数逻辑 (useHolidayCalc)', () => {
  describe('工作时刻表与格式化', () => {
    it('生成 21 个带“时”字的工作时刻选项', () => {
      const options = buildClockTimeOptions()
      expect(options.length).toBe(21)
      expect(options[0]).toBe('08:00时')
      expect(options[1]).toBe('08:30时')
      expect(options[20]).toBe('18:00时')
    })

    it('normalizeHourValue 正确剥离末尾“时”字', () => {
      expect(normalizeHourValue('08:30时')).toBe('08:30')
      expect(normalizeHourValue('17:30')).toBe('17:30')
      expect(normalizeHourValue(null)).toBe('')
    })

    it('formatHourDisplay 确保末尾带“时”字', () => {
      expect(formatHourDisplay('08:30')).toBe('08:30时')
      expect(formatHourDisplay('08:30时')).toBe('08:30时')
      expect(formatHourDisplay(null)).toBe('')
    })

    it('parseTimeString 解析数字小时与分钟', () => {
      expect(parseTimeString('08:30时')).toEqual({ hours: 8, minutes: 30 })
      expect(parseTimeString('17:00')).toEqual({ hours: 17, minutes: 0 })
    })
  })

  describe('有效工作时刻平移 (adjustToValidWorkTime)', () => {
    it('开始时间平移调整', () => {
      const d1 = new Date('2026-05-11 08:00:00')
      const adj1 = adjustToValidWorkTime(d1, 'start')
      expect(adj1.getHours()).toBe(8)
      expect(adj1.getMinutes()).toBe(30)

      const d2 = new Date('2026-05-11 12:30:00')
      const adj2 = adjustToValidWorkTime(d2, 'start')
      expect(adj2.getHours()).toBe(13)
      expect(adj2.getMinutes()).toBe(0)

      const d3 = new Date('2026-05-11 18:00:00')
      const adj3 = adjustToValidWorkTime(d3, 'start')
      expect(adj3.getDate()).toBe(12)
      expect(adj3.getHours()).toBe(8)
      expect(adj3.getMinutes()).toBe(30)
    })

    it('结束时间平移调整', () => {
      const d1 = new Date('2026-05-11 08:00:00')
      const adj1 = adjustToValidWorkTime(d1, 'end')
      expect(adj1.getDate()).toBe(10)
      expect(adj1.getHours()).toBe(17)
      expect(adj1.getMinutes()).toBe(0)

      const d2 = new Date('2026-05-11 12:30:00')
      const adj2 = adjustToValidWorkTime(d2, 'end')
      expect(adj2.getHours()).toBe(12)
      expect(adj2.getMinutes()).toBe(0)

      const d3 = new Date('2026-05-11 18:00:00')
      const adj3 = adjustToValidWorkTime(d3, 'end')
      expect(adj3.getHours()).toBe(17)
      expect(adj3.getMinutes()).toBe(0)
    })
  })

  describe('工作日与半天判断', () => {
    it('isHalfDayBeginEnd 精确匹配上午与下午半天', () => {
      const mStart = new Date('2026-05-11 08:30:00')
      const mEnd = new Date('2026-05-11 12:00:00')
      expect(isHalfDayBeginEnd(mStart, mEnd)).toBe(true)

      const aStart = new Date('2026-05-11 13:00:00')
      const aEnd = new Date('2026-05-11 17:00:00')
      expect(isHalfDayBeginEnd(aStart, aEnd)).toBe(true)

      const nonHalf = new Date('2026-05-11 10:00:00')
      expect(isHalfDayBeginEnd(mStart, nonHalf)).toBe(false)
    })

    it('isWorkDay 识别普通工作日、周末、补班日与节假日', () => {
      // 2026-05-11 为周一
      expect(isWorkDay(new Date('2026-05-11'))).toBe(true)
      // 节假日剔除
      expect(isWorkDay(new Date('2026-05-11'), ['2026-05-11'])).toBe(false)

      // 2026-05-16 为周六
      expect(isWorkDay(new Date('2026-05-16'))).toBe(false)
      // 补班日命中
      expect(isWorkDay(new Date('2026-05-16'), [], ['2026-05-16'])).toBe(true)
    })
  })

  describe('休假天数折算 (calculateHolidayTotalDays)', () => {
    it('同一天半天与全天工时折算', () => {
      // 上午半天 (08:30 - 12:00) -> 3.75h -> 0.50 天
      const resMorning = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-05-11',
        beginHour: '08:30时',
        endDate: '2026-05-11',
        endHour: '12:00时',
        isExpatriate: 1
      })
      expect(resMorning.totalDays).toBe('0.50')

      // 全天 (08:30 - 17:00，扣除午休 1h 后为 7.5h) -> 1.00 天
      const resFull = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-05-11',
        beginHour: '08:30时',
        endDate: '2026-05-11',
        endHour: '17:00时',
        isExpatriate: 1
      })
      expect(resFull.totalDays).toBe('1.00')
    })

    it('跨天折算：本部人员(isExpatriate=1)排除周末，外派人员(isExpatriate=0)包含周末', () => {
      // 2026-05-15(周五) 08:30 至 2026-05-18(周一) 17:30
      // 本部人员：周五 1 天 + 周六日排除 + 周一 1 天 = 2.00 天
      const resHQ = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-05-15',
        beginHour: '08:30时',
        endDate: '2026-05-18',
        endHour: '17:30时',
        isExpatriate: 1
      })
      expect(resHQ.totalDays).toBe('2.00')

      // 外派人员：周五 + 周六 + 周日 + 周一 = 4.00 天
      const resExpat = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-05-15',
        beginHour: '08:30时',
        endDate: '2026-05-18',
        endHour: '17:30时',
        isExpatriate: 0
      })
      expect(resExpat.totalDays).toBe('4.00')
    })

    it('产假分支 (holidayType=4) 按自然日计算且拦截超出 75 天', () => {
      // 30 天产假自然日
      const resNormal = calculateHolidayTotalDays({
        holidayType: '4',
        beginDate: '2026-05-01',
        beginHour: '08:30时',
        endDate: '2026-05-31',
        endHour: '17:30时',
        isExpatriate: 1
      })
      expect(resNormal.exceedMaternityLimit).toBe(false)
      expect(Number(resNormal.totalDays)).toBeGreaterThan(25)

      // 80 天产假超出上限拦截
      const resExceed = calculateHolidayTotalDays({
        holidayType: '4',
        beginDate: '2026-05-01',
        beginHour: '08:30时',
        endDate: '2026-07-25',
        endHour: '17:30时',
        isExpatriate: 1
      })
      expect(resExceed.exceedMaternityLimit).toBe(true)
      expect(resExceed.totalDays).toBeNull()
      expect(resExceed.message).toContain('产假最多为75个自然日')
    })

    it('入参缺失或结束早于开始时安全返回', () => {
      expect(calculateHolidayTotalDays({}).totalDays).toBeNull()
      const inv = calculateHolidayTotalDays({
        holidayType: '2',
        beginDate: '2026-05-12',
        beginHour: '17:30时',
        endDate: '2026-05-11',
        endHour: '08:30时',
        isExpatriate: 1
      })
      expect(inv.totalDays).toBe('0.00')
    })
  })

  describe('请假类型不可变过滤 (filterHolidayTypes, LI-060)', () => {
    const rawList: HolidayTypeOption[] = [
      { keyValue: '1', valueName: '评优奖励假' },
      { keyValue: '2', valueName: '事假' },
      { keyValue: '3', valueName: '病假' },
      { keyValue: '4', valueName: '产假' },
      { keyValue: '5', valueName: '年假' },
      { keyValue: '7', valueName: '冬休假' },
      { keyValue: '8', valueName: '外派调休假' },
      { keyValue: '10', valueName: '加班调休假' },
      { keyValue: '12', valueName: '月休假' },
      { keyValue: '13', valueName: '路程假' }
    ]

    it('部门类型为 0 或 2 时剔除 7/12/13', () => {
      const filtered = filterHolidayTypes(rawList, { orgType: 0 })
      const keys = filtered.map((item) => item.keyValue)
      expect(keys).not.toContain('7')
      expect(keys).not.toContain('12')
      expect(keys).not.toContain('13')
      expect(rawList.length).toBe(10) // 验证不可变，原数组不被破坏
    })

    it('部门类型为 1 剔除 12，为 3 剔除 5', () => {
      const f1 = filterHolidayTypes(rawList, { orgType: 1 })
      expect(f1.map((i) => i.keyValue)).not.toContain('12')

      const f3 = filterHolidayTypes(rawList, { orgType: 3 })
      expect(f3.map((i) => i.keyValue)).not.toContain('5')
    })

    it('员工无年假资格或 5 类假期余额 <= 0 时精确剔除', () => {
      const filtered = filterHolidayTypes(rawList, {
        orgType: 99,
        haveAnnualVacation: 0,
        residues: {
          annual: 0,
          award: 0,
          work: 0,
          expatriate: 0,
          monthly: 0
        }
      })
      const keys = filtered.map((i) => i.keyValue)
      expect(keys).not.toContain('5')
      expect(keys).not.toContain('1')
      expect(keys).not.toContain('10')
      expect(keys).not.toContain('8')
      expect(keys).not.toContain('12')
      expect(keys).toContain('2') // 事假保留
      expect(keys).toContain('3') // 病假保留
    })

    it('Jackson2Object 空串防御：orgType 或 haveAnnualVacation 为空串时不误转为 0 剔除假期', () => {
      const filtered = filterHolidayTypes(rawList, {
        orgType: '',
        haveAnnualVacation: '',
        residues: {
          annual: 5,
          award: 2,
          work: 3,
          expatriate: 2,
          monthly: 2
        }
      })
      const keys = filtered.map((i) => i.keyValue)
      expect(keys).toContain('5')
      expect(keys).toContain('7')
      expect(keys).toContain('12')
      expect(keys).toContain('13')
    })
  })

  describe('流程标题生成与日期时序校验', () => {
    it('buildDefaultHolidayWfTitle 拼接默认标题', () => {
      const title = buildDefaultHolidayWfTitle({
        applyManName: '张三',
        tripReason: '身体不适',
        holidayTypeName: '病假',
        totalDays: '1.00'
      })
      expect(title).toBe('张三_身体不适_病假_1.00天_请假申请')
    })

    it('防倒签校验：开始日期早于今日零点时拦截', () => {
      const today = new Date('2026-05-12 10:00:00')
      expect(validateBeginDateChange('2026-05-11', today)).toContain('不允许后补请假流程')
      expect(validateBeginDateChange('2026-05-12', today)).toBeNull()
      expect(validateBeginDateChange('2026-05-13', today)).toBeNull()

      // 开始时刻防倒签校验
      expect(validateBeginHourChange(null, '08:30时', today)).toBe('请先选择休假开始日期！')
      expect(validateBeginHourChange('2026-05-12', '08:30时', today)).toContain(
        '不允许后补请假流程'
      )
      expect(validateBeginHourChange('2026-05-12', '11:00时', today)).toBeNull()
    })

    it('时序校验：结束时间早于开始时间拦截', () => {
      expect(validateEndDateChange('2026-05-12', '08:30时', '2026-05-11')).toContain(
        '请假结束日期需晚于请假开始日期'
      )
      expect(validateEndHourChange('2026-05-12', '14:00时', '2026-05-12', '09:00时')).toContain(
        '结束时间不能小于开始时间'
      )
    })
  })

  describe('完整表单 11 步校验 (validateHolidayForm)', () => {
    it('特定假期必传附件拦截', () => {
      const res = validateHolidayForm({ holidayType: '3' }, [])
      expect(res.valid).toBe(false)
      expect(res.message).toBe('请提供附件！')
    })

    it('非产假跨月休假拦截', () => {
      const res = validateHolidayForm(
        {
          holidayType: '2',
          beginDate: '2026-05-30',
          beginHour: '08:30时',
          endDate: '2026-06-02',
          endHour: '17:30时',
          isExpatriate: 1,
          totalDays: '2.00',
          tripReason: '事假'
        },
        []
      )
      expect(res.valid).toBe(false)
      expect(res.message).toContain('暂不支持跨月休假')
    })

    it('产假跨月休假允许', () => {
      const res = validateHolidayForm(
        {
          holidayType: '4',
          beginDate: '2026-05-30',
          beginHour: '08:30时',
          endDate: '2026-06-30',
          endHour: '17:30时',
          isExpatriate: 1,
          totalDays: '32.00',
          tripReason: '产假'
        },
        [{ fileId: 1 }]
      )
      expect(res.valid).toBe(true)
    })

    it('余额超限拦截', () => {
      const res = validateHolidayForm(
        {
          holidayType: '5', // 年假
          beginDate: '2026-05-11',
          beginHour: '08:30时',
          endDate: '2026-05-15',
          endHour: '17:30时',
          isExpatriate: 1,
          totalDays: '5.00',
          tripReason: '年假'
        },
        [],
        { annual: 3 }
      )
      expect(res.valid).toBe(false)
      expect(res.message).toBe('年假剩余可休天数为3天，当前申请已超出，请重新选择！')
    })
  })
})
