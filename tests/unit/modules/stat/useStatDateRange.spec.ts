/**
 * 统计报表「时间段四件套」纯函数与 composable 单元测试（任务卡 T-0036）
 * 覆盖（对照旧源码行为，文件:行 相对旧仓 D:/hf-project/oa/frontend/src/）：
 * - buildSomeYearList：当前年起往前推 20 年（首尾边界）
 * - formatStatDate：yyyy-MM-dd 字符串输出与空值丢键语义（旧 utils/util.js:143-166）
 * - resolveDateModChange：dateModChange 三分支联动（旧 projectSealUse/Index.vue:285-297；
 *   旧 2018/2022 默认年差异见 constructorLicenceCost/index.vue:333、
 *   PerformanceOfContract/Index.vue:356；LI-123 起统一为当前年）
 * - checkStatDateRange：起止倒置互斥（旧 projectSealUse/Index.vue:247-261）
 * - useStatDateRange：composable 集成（补丁应用、参数输出、重置、告警回调）
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  buildSomeYearList,
  formatStatDate,
  resolveDateModChange,
  checkStatDateRange,
  useStatDateRange,
  DATE_MOD_BY_YEAR
} from '@/modules/stat/composables/useStatDateRange'

describe('buildSomeYearList 年份列表（旧 someYearList 生成式）', () => {
  it('首项为当前年、末项为 19 年前、共 20 项降序', () => {
    const list = buildSomeYearList(new Date('2026-06-15T08:00:00'))
    expect(list).toHaveLength(20)
    expect(list[0]).toBe(2026)
    expect(list[19]).toBe(2007)
    // 严格降序
    expect([...list].sort((a, b) => b - a)).toEqual(list)
  })

  it('跨年边界：1 月与 12 月均取系统时钟当前年', () => {
    expect(buildSomeYearList(new Date(2026, 0, 1))[0]).toBe(2026)
    expect(buildSomeYearList(new Date(2026, 11, 31))[0]).toBe(2026)
  })
})

describe('formatStatDate 日期格式化（旧 util.formatTime 等价）', () => {
  it('Date 对象转 yyyy-MM-dd 字符串（补零）', () => {
    expect(formatStatDate(new Date(2026, 0, 9))).toBe('2026-01-09')
    expect(formatStatDate(new Date(2026, 10, 20))).toBe('2026-11-20')
  })

  it('yyyy-MM-dd 字符串入参原样透传', () => {
    expect(formatStatDate('2026-11-01')).toBe('2026-11-01')
  })

  it('空值（""/null/undefined）返回 undefined（旧语义：字段不上送）', () => {
    expect(formatStatDate('')).toBeUndefined()
    expect(formatStatDate(null)).toBeUndefined()
    expect(formatStatDate(undefined)).toBeUndefined()
  })

  it('非法日期字符串返回 undefined（不抛错）', () => {
    expect(formatStatDate('not-a-date')).toBeUndefined()
  })
})

describe('resolveDateModChange dateMod 三分支联动', () => {
  // LI-123（T-0044，Owner 2026-11-12 裁定）后各页统一走缺省当前年；
  // 此处 2030/2001 仅作「传入默认年」参数样例，验证纯函数机制（不依赖真实时钟）
  const sampleYear = 2030

  it('切到 365（数字）：清空起止且 someYear 置传入的默认年', () => {
    expect(resolveDateModChange(365, sampleYear)).toEqual({
      startTime: '',
      endTime: '',
      someYear: sampleYear
    })
  })

  it("切到 '365'（字符串字典值）与数字 365 宽松等价（旧 == 比较）", () => {
    expect(resolveDateModChange('365', sampleYear)).toEqual({
      startTime: '',
      endTime: '',
      someYear: sampleYear
    })
  })

  it('传入非缺省年时按传入值置入（defaultSomeYear 参数机制保留）', () => {
    expect(resolveDateModChange(DATE_MOD_BY_YEAR, 2001).someYear).toBe(2001)
  })

  it('切到其他非空字典值：清空起止与 someYear', () => {
    expect(resolveDateModChange('30', sampleYear)).toEqual({
      startTime: '',
      endTime: '',
      someYear: ''
    })
  })

  it("切回 ''（请选择）：仅清空 someYear，起止保留（旧行为不对称，原样承接）", () => {
    expect(resolveDateModChange('', sampleYear)).toEqual({ someYear: '' })
  })
})

describe('checkStatDateRange 起止倒置校验（旧 g3 五页双侧 watch，亲证 bid/Index.vue:296-311）', () => {
  it('触发开始侧：开始晚于结束 → 清空开始侧 + 旧告警文案', () => {
    const result = checkStatDateRange('startTime', '2026-11-20', '2026-11-01')
    expect(result.violated).toBe(true)
    expect(result.clearField).toBe('startTime')
    expect(result.message).toBe('开始时间不能晚于结束时间')
  })

  it('触发结束侧：结束早于开始 → 清空结束侧 + 旧告警文案（B1 修复回归）', () => {
    const result = checkStatDateRange('endTime', '2026-11-20', '2026-11-01')
    expect(result.violated).toBe(true)
    expect(result.clearField).toBe('endTime')
    expect(result.message).toBe('结束时间不能早于开始时间')
  })

  it('Date 对象与字符串混合比较同样生效', () => {
    expect(checkStatDateRange('startTime', new Date(2026, 10, 20), '2026-11-01').violated).toBe(
      true
    )
  })

  it('同日不视为倒置（双侧触发均不倒置）', () => {
    expect(checkStatDateRange('startTime', '2026-11-01', '2026-11-01').violated).toBe(false)
    expect(checkStatDateRange('endTime', '2026-11-01', '2026-11-01').violated).toBe(false)
  })

  it('正常先后顺序不倒置（双侧）', () => {
    expect(checkStatDateRange('startTime', '2026-11-01', '2026-11-20').violated).toBe(false)
    expect(checkStatDateRange('endTime', '2026-11-01', '2026-11-20').violated).toBe(false)
  })

  it('另一侧为空不校验（旧 watch 先判空再比较，双侧对称）', () => {
    // 触发开始侧：结束为空 → 跳过（旧 :296-297）
    expect(checkStatDateRange('startTime', '2026-11-20', '').violated).toBe(false)
    expect(checkStatDateRange('startTime', '2026-11-20', null).violated).toBe(false)
    // 触发结束侧：开始为空 → 跳过（旧 :304-305）
    expect(checkStatDateRange('endTime', '', '2026-11-01').violated).toBe(false)
    expect(checkStatDateRange('endTime', undefined, '2026-11-01').violated).toBe(false)
  })
})

describe('useStatDateRange composable 集成', () => {
  // LI-123（T-0044，Owner 2026-11-12 裁定）：缺省默认年统一为当前年，替代旧硬编码 2018/2022。
  // 用假计时器锁定系统时钟，验证缺省值跟随「当前年」动态计算（而非写死某年）
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2030, 5, 15)) // 2030-06-15，避开跨年边界
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('dateModChange 应用补丁：365 → 起止清空 + someYear 置当前年（LI-123 缺省即当前年）', () => {
    const range = useStatDateRange()
    range.startTime.value = '2026-01-01'
    range.endTime.value = '2026-02-01'
    range.dateMod.value = 365
    range.dateModChange()
    expect(range.startTime.value).toBe('')
    expect(range.endTime.value).toBe('')
    expect(range.someYear.value).toBe(2030)
  })

  it('缺省默认年跟随系统时钟当前年（改锁 2031 亦跟随，证明非写死年）', () => {
    vi.setSystemTime(new Date(2031, 0, 2)) // 跨年次日
    const range = useStatDateRange()
    range.dateMod.value = 365
    range.dateModChange()
    expect(range.someYear.value).toBe(2031)
  })

  it('显式传入 defaultSomeYear 时按传入值生效（选项机制保留；LI-123 后各页均走缺省）', () => {
    const range = useStatDateRange({ defaultSomeYear: 2001 })
    range.dateMod.value = '365'
    range.dateModChange()
    expect(range.someYear.value).toBe(2001)
  })

  it('toDateRangeParam：空起止输出 undefined 键（丢键语义），dateMod/someYear 空串原样上送', () => {
    const range = useStatDateRange()
    const param = range.toDateRangeParam()
    expect(param).toEqual({ dateMod: '', someYear: '', startTime: undefined, endTime: undefined })
    // JSON 序列化后 startTime/endTime 键被丢弃（旧 undefined 丢键行为）
    expect(JSON.parse(JSON.stringify(param))).toEqual({ dateMod: '', someYear: '' })
  })

  it('toDateRangeParam：已选起止输出 yyyy-MM-dd 字符串', () => {
    const range = useStatDateRange()
    range.startTime.value = new Date(2026, 0, 9)
    range.endTime.value = '2026-11-20'
    expect(range.toDateRangeParam().startTime).toBe('2026-01-09')
    expect(range.toDateRangeParam().endTime).toBe('2026-11-20')
  })

  it("checkInverted('startTime')：开始侧倒置清空开始侧并回调告警（不直调 ElMessage）", () => {
    const onWarn = vi.fn()
    const range = useStatDateRange({ onWarn })
    range.startTime.value = '2026-11-20'
    range.endTime.value = '2026-11-01'
    expect(range.checkInverted('startTime')).toBe(true)
    expect(range.startTime.value).toBe('')
    expect(range.endTime.value).toBe('2026-11-01')
    expect(onWarn).toHaveBeenCalledWith('开始时间不能晚于结束时间')
  })

  it("checkInverted('endTime')：结束侧倒置清空结束侧并告警（旧 bid/Index.vue:303-310，B1 修复回归）", () => {
    const onWarn = vi.fn()
    const range = useStatDateRange({ onWarn })
    range.startTime.value = '2026-11-20'
    range.endTime.value = '2026-11-01'
    expect(range.checkInverted('endTime')).toBe(true)
    // 清空的是触发侧（结束），开始侧原样保留
    expect(range.endTime.value).toBe('')
    expect(range.startTime.value).toBe('2026-11-20')
    expect(onWarn).toHaveBeenCalledWith('结束时间不能早于开始时间')
  })

  it('reset 恢复四件套默认', () => {
    const range = useStatDateRange()
    range.dateMod.value = 365
    range.someYear.value = 2030
    range.startTime.value = '2026-01-01'
    range.reset()
    expect(range.dateMod.value).toBe('')
    expect(range.someYear.value).toBe('')
    expect(range.startTime.value).toBe('')
    expect(range.endTime.value).toBe('')
  })
})
