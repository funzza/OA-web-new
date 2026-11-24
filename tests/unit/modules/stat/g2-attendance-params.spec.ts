/**
 * 考勤外出组（g2）纯函数单测：单元格格式化 / 起止倒置互斥 / 五页查询与导出参数构造
 * 对照旧源码（文件:行 相对旧仓 D:/hf-project/oa/frontend/src/）：
 * - time-filter.js:46-75 dateFormat（yyyy-MM-dd 与 yyyy-MM-dd hh:mm，`-`→`/`、去 T/Z 解析）
 * - attenAllege/Index.vue:228-242 等五页起止倒置 watch（对称清空 + warning 文案）
 * - 五页 paramData 键序（attenAllege:140-150 / holiday:145-154 / workOvertime:134-143 /
 *   out:117-125 / trip:114-122）与提交形态（查询日期 yyyy-MM-dd 空值丢键；导出全键保留）
 */

import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  REPORT_PAGE_SIZE,
  applyReportDateInvertedCheck,
  buildAttenAllegeExportParam,
  buildAttenAllegeQueryParam,
  buildHolidayExportParam,
  buildHolidayQueryParam,
  buildOutExportParam,
  buildOutQueryParam,
  buildOvertimeExportParam,
  buildOvertimeQueryParam,
  buildStartToEndText,
  buildTripExportParam,
  buildTripQueryParam,
  checkReportDateInverted,
  formatStatCellDate,
  formatStatCellDateTime,
  useReportDatePickers
} from '@/modules/stat/composables/attenAllegeReportShared'
import { useStatDateRange } from '@/modules/stat/composables/useStatDateRange'

/** 组装五页公共四件套输入的工厂（默认值 = 旧 paramData 空态） */
function baseInput() {
  return {
    dateMod: '' as string | number,
    someYear: '' as string | number,
    startTime: '' as string | Date | null,
    endTime: '' as string | Date | null,
    pageNo: 1,
    pageSize: REPORT_PAGE_SIZE
  }
}

describe('单元格日期格式化（旧 time-filter.js:46-75 dateFormat 等价）', () => {
  it('yyyy-MM-dd：后端字符串原样规整为日期', () => {
    expect(formatStatCellDate('2026-11-01 10:30:00')).toBe('2026-11-01')
    expect(formatStatCellDate('2026-11-01')).toBe('2026-11-01')
  })

  it('yyyy-MM-dd hh:mm：24 时制两位补零（旧 "h+"=getHours 非 12 时制）', () => {
    expect(formatStatCellDateTime('2026-11-01 09:05:00')).toBe('2026-11-01 09:05')
    expect(formatStatCellDateTime('2026-11-01 23:59:59')).toBe('2026-11-01 23:59')
    // 单位数月/日/时/分补零（旧 ("00"+o[k]).substr 补零分支）
    expect(formatStatCellDateTime('2026-1-2 3:5')).toBe('2026-01-02 03:05')
  })

  it('ISO 字符串去 T/Z 后按本地时区解析（旧 :50 兼容处理保真）', () => {
    expect(formatStatCellDateTime('2026-11-01T09:05:00')).toBe('2026-11-01 09:05')
  })

  it('空值/非法值返回空字符串（旧 dateFormat 空值返回 undefined → 模板显示空）', () => {
    expect(formatStatCellDate('')).toBe('')
    expect(formatStatCellDate(null)).toBe('')
    expect(formatStatCellDate(undefined)).toBe('')
    expect(formatStatCellDateTime('')).toBe('')
    expect(formatStatCellDateTime('not-a-date')).toBe('')
  })

  it('起止拼接列：holiday 页日期粒度 / overtime·out 页含时分（旧 startToEnd 插槽）', () => {
    expect(buildStartToEndText('2026-11-01', '2026-11-05', false)).toBe('2026-11-01 - 2026-11-05')
    expect(buildStartToEndText('2026-11-01 08:00', '2026-11-01 18:30', true)).toBe(
      '2026-11-01 08:00 - 2026-11-01 18:30'
    )
    // 空值一侧显示空段（旧行为：dateFormat(undefined) 为空串渲染）
    expect(buildStartToEndText('', '2026-11-05', false)).toBe(' - 2026-11-05')
  })
})

describe('起止倒置互斥（旧五页 watch 对称行为，attenAllege/Index.vue:229-242）', () => {
  it('触发开始侧：开始晚于结束 → 清空开始 +「开始时间不能晚于结束时间」', () => {
    expect(checkReportDateInverted('startTime', '2026-11-05', '2026-11-01')).toEqual({
      violated: true,
      clearField: 'startTime',
      message: '开始时间不能晚于结束时间'
    })
  })

  it('触发结束侧：结束早于开始 → 清空结束 +「结束时间不能早于开始时间」', () => {
    expect(checkReportDateInverted('endTime', '2026-11-05', '2026-11-01')).toEqual({
      violated: true,
      clearField: 'endTime',
      message: '结束时间不能早于开始时间'
    })
  })

  it('另一侧为空则跳过（旧 watch 先判另一侧空串直接 return）', () => {
    expect(checkReportDateInverted('startTime', '2026-11-05', '').violated).toBe(false)
    expect(checkReportDateInverted('endTime', '', '2026-11-01').violated).toBe(false)
  })

  it('同日/正序不判倒置；Date 对象与字符串均可比较', () => {
    expect(checkReportDateInverted('startTime', '2026-11-01', '2026-11-01').violated).toBe(false)
    expect(checkReportDateInverted('startTime', new Date(2026, 10, 1), '2026-11-05').violated).toBe(
      false
    )
  })

  it('applyReportDateInvertedCheck：清空触发侧并回调 warning（视图 @change 行为）', () => {
    const startTime = ref<string | Date>('2026-11-05')
    const endTime = ref<string | Date>('2026-11-01')
    const onWarn = vi.fn()
    applyReportDateInvertedCheck('endTime', startTime, endTime, onWarn)
    expect(endTime.value).toBe('')
    expect(startTime.value).toBe('2026-11-05')
    expect(onWarn).toHaveBeenCalledWith('结束时间不能早于开始时间')
  })

  it('useReportDatePickers：el-date-picker 清空（null）归一为空串', () => {
    const range = useStatDateRange()
    const { startTimeModel, endTimeModel } = useReportDatePickers(range)
    startTimeModel.value = asDirtyBackendPayload<string>(null)
    endTimeModel.value = asDirtyBackendPayload<string>(null)
    expect(range.startTime.value).toBe('')
    expect(range.endTime.value).toBe('')
    startTimeModel.value = '2026-11-01'
    expect(range.startTime.value).toBe('2026-11-01')
  })
})

describe('考勤异常参数构造（旧 attenAllege/Index.vue:140-150,294-297,346-355）', () => {
  const input = {
    ...baseInput(),
    applyManName: '张三',
    orgName: '',
    reason: '漏打卡'
  }

  it('查询参数：日期空值丢键、空串字段原样上送、键序对齐 paramData', () => {
    const param = buildAttenAllegeQueryParam(input)
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'orgName',
      'reason',
      'pageNo',
      'pageSize'
    ])
    expect(param.startTime).toBeUndefined()
    expect(param.endTime).toBeUndefined()
    expect(param).toMatchObject({
      applyManName: '张三',
      dateMod: '',
      someYear: '',
      orgName: '',
      reason: '漏打卡',
      pageNo: 1,
      pageSize: 10
    })
  })

  it('查询参数：已选日期转 yyyy-MM-dd 字符串（旧 util.formatTime）', () => {
    const param = buildAttenAllegeQueryParam({
      ...input,
      startTime: new Date(2026, 10, 1),
      endTime: '2026-11-05'
    })
    expect(param.startTime).toBe('2026-11-01')
    expect(param.endTime).toBe('2026-11-05')
  })

  it('导出参数：全键保留（日期空值回填空串）+ pageNo/pageSize 随当前页（旧 onOutput 遍历 this.param）', () => {
    const param = buildAttenAllegeExportParam({ ...input, pageNo: 3 })
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'orgName',
      'reason',
      'pageNo',
      'pageSize'
    ])
    expect(param.startTime).toBe('')
    expect(param.endTime).toBe('')
    expect(param.pageNo).toBe(3)
  })
})

describe('休假参数构造（旧 holiday/Index.vue:145-154；statType:1 固定、orgName 动态键 g2·⑤）', () => {
  const input = { ...baseInput(), applyManName: '', orgName: '' }

  it('查询参数：statType 固定 1；orgName 为空不带键（动态键语义）', () => {
    const param = buildHolidayQueryParam(input)
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'statType',
      'pageNo',
      'pageSize'
    ])
    expect(param.statType).toBe(1)
    expect('orgName' in param).toBe(false)
  })

  it('查询/导出参数：orgName 非空时携带（用户输入过才存在该键）', () => {
    expect(buildHolidayQueryParam({ ...input, orgName: '工程部' }).orgName).toBe('工程部')
    expect(buildHolidayExportParam({ ...input, orgName: '工程部' }).orgName).toBe('工程部')
  })

  it('导出参数：statType 同样随导出提交，日期空值保留空串键', () => {
    const param = buildHolidayExportParam(input)
    expect(param.statType).toBe(1)
    expect(param.startTime).toBe('')
    expect(param.endTime).toBe('')
  })
})

describe('加班参数构造（旧 workOvertime/Index.vue:134-143；isHoliday 空串原样上送 g2·⑳）', () => {
  const input = { ...baseInput(), applyManName: '', orgName: '', isHoliday: '' }

  it('查询参数：键序对齐 paramData（isHoliday 紧随 applyManName），orgName 动态键', () => {
    const param = buildOvertimeQueryParam(input)
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'isHoliday',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'pageNo',
      'pageSize'
    ])
    expect(param.isHoliday).toBe('')
    expect('orgName' in param).toBe(false)
  })

  it('isHoliday 数字字面量选项 1/0 原样提交（旧 :34-38）', () => {
    expect(buildOvertimeQueryParam({ ...input, isHoliday: 1 }).isHoliday).toBe(1)
    expect(buildOvertimeQueryParam({ ...input, isHoliday: 0 }).isHoliday).toBe(0)
    expect(buildOvertimeExportParam({ ...input, isHoliday: 1, orgName: '综合部' })).toMatchObject({
      isHoliday: 1,
      orgName: '综合部',
      startTime: '',
      endTime: ''
    })
  })
})

describe('外出参数构造（旧 out/Index.vue:117-125；orgName 动态键 g2·⑪）', () => {
  const input = { ...baseInput(), applyManName: '', orgName: '' }

  it('查询参数：默认无 orgName 键、日期空值丢键', () => {
    const param = buildOutQueryParam(input)
    expect(Object.keys(param)).toEqual([
      'applyManName',
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'pageNo',
      'pageSize'
    ])
  })

  it('导出参数：orgName 非空携带、空日期回填空串', () => {
    const param = buildOutExportParam({ ...input, orgName: '市场部', pageNo: 2 })
    expect(param.orgName).toBe('市场部')
    expect(param.startTime).toBe('')
    expect(param.pageNo).toBe(2)
  })
})

describe('出差参数构造（旧 trip/Index.vue:114-122；applyManName 位于四件套之后）', () => {
  const input = { ...baseInput(), applyManName: '' }

  it('查询参数：键序对齐 paramData（dateMod 起头），日期空值丢键', () => {
    const param = buildTripQueryParam(input)
    expect(Object.keys(param)).toEqual([
      'dateMod',
      'someYear',
      'startTime',
      'endTime',
      'applyManName',
      'pageNo',
      'pageSize'
    ])
    expect(param.startTime).toBeUndefined()
    expect(param.applyManName).toBe('')
  })

  it('dateMod=365 时 someYear 为数字年份（旧 dateModChange 置 2018，g2·⑱）', () => {
    const param = buildTripExportParam({ ...input, dateMod: 365, someYear: 2018 })
    expect(param).toMatchObject({ dateMod: 365, someYear: 2018, startTime: '', endTime: '' })
  })
})
