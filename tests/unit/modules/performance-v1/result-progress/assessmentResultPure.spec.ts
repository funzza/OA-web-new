/**
 * T-0037 result-progress 组 —— 员工考核结果纯逻辑单测
 * 对照旧 src/views/performance/resultManagement/EmployeeAssessmentResult.vue
 * （只读基准 76d3468）：姓名定位参数装配、周期归一、排序映射、
 * 姓名定位回填、周期切换联动、LI-046 等级回填转换。
 * 不依赖真实后端（D19）。
 */
import { describe, expect, it } from 'vitest'
import type { EvaluationFormDataMap } from '@/api/performance-v1'
import {
  buildCycleSwitchPatch,
  buildQueryParams,
  clearServerSort,
  contentTypeText,
  createDefaultQueryForm,
  createYearOptions,
  cycleText,
  evaluationTypeText,
  getCurrentMonthValue,
  getCurrentQuarter,
  mapSortChange,
  normalizeEnumNumber,
  normalizeGradeFieldValue,
  shouldSyncFiltersFromNameQuery,
  syncFiltersFromRecord,
  type ResultQueryForm
} from '@/modules/performance-v1/composables/assessmentResultPure'
import { EVALUATION_TYPE, PERFORMANCE_CYCLE } from '@/modules/performance-shared'

describe('默认值（旧 DEFAULT_QUERY :164-180 + initDefaults :247-255）', () => {
  it('默认月度+分数制+当年当月，分页 20', () => {
    const form = createDefaultQueryForm(new Date(2026, 4, 10))
    expect(form).toMatchObject({
      pageNo: 1,
      pageSize: 20,
      staffName: '',
      orgId: '',
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
      evaluationType: EVALUATION_TYPE.SCORE,
      resultCategory: null,
      year: 2026,
      month: 5,
      quarter: null,
      sortBy: null,
      sortOrder: null
    })
  })

  it('当前月份 yyyy-MM 补零与季度换算（旧 :257-268）', () => {
    expect(getCurrentMonthValue(new Date(2026, 0, 15))).toBe('2026-01')
    expect(getCurrentMonthValue(new Date(2026, 10, 2))).toBe('2026-11')
    expect(getCurrentQuarter(new Date(2026, 0, 1))).toBe(1)
    expect(getCurrentQuarter(new Date(2026, 3, 1))).toBe(2)
    expect(getCurrentQuarter(new Date(2026, 8, 30))).toBe(3)
    expect(getCurrentQuarter(new Date(2026, 11, 1))).toBe(4)
  })

  it('年份下拉为当年/去年/前年（旧 yearOptions :231-234）', () => {
    expect(createYearOptions(new Date(2026, 0, 1))).toEqual([2026, 2025, 2024])
  })
})

describe('查询参数装配（旧 buildQueryParams :294-330）', () => {
  const base = () => createDefaultQueryForm(new Date(2026, 4, 10))

  it('姓名定位模式：trim 非空时仅传 {pageNo,pageSize,staffName}', () => {
    const form = { ...base(), staffName: '  张三  ', orgId: 2, performanceCycle: 1 }
    expect(buildQueryParams(form, '2026-05')).toEqual({
      pageNo: 1,
      pageSize: 20,
      staffName: '张三'
    })
  })

  it('月度默认：selectedMonth 覆盖 year/month，清空 quarter/resultCategory', () => {
    const params = buildQueryParams(base(), '2026-05')
    expect(params).toMatchObject({
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
      evaluationType: EVALUATION_TYPE.SCORE,
      year: 2026,
      month: 5,
      quarter: null,
      resultCategory: null
    })
  })

  it('季度查询：不传 month（置 null），等级制保留', () => {
    const form = {
      ...base(),
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2025,
      quarter: 2,
      month: 5
    }
    const params = buildQueryParams(form, '')
    expect(params).toMatchObject({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2025,
      quarter: 2,
      month: null
    })
  })

  it('周期归一一刀切（旧 :302-309）：非季度按月度 0、非等级按分数制 0', () => {
    const form: ResultQueryForm = { ...base(), performanceCycle: 9, evaluationType: 3 }
    const params = buildQueryParams(form, '2026-05')
    expect(params.performanceCycle).toBe(PERFORMANCE_CYCLE.MONTHLY)
    expect(params.evaluationType).toBe(EVALUATION_TYPE.SCORE)
  })

  it('sortBy 为空时 sortOrder 置 null；有值时原样保留（旧 :325-327）', () => {
    expect(
      buildQueryParams({ ...base(), sortBy: null, sortOrder: 'asc' }, '2026-05').sortOrder
    ).toBeNull()
    const sorted = buildQueryParams({ ...base(), sortBy: 'kpiScore', sortOrder: 'desc' }, '2026-05')
    expect(sorted.sortBy).toBe('kpiScore')
    expect(sorted.sortOrder).toBe('desc')
  })
})

describe('姓名定位回填（旧 :332-366）', () => {
  it('仅姓名查询首页且返回非空才回填', () => {
    expect(shouldSyncFiltersFromNameQuery('张三', 1, [{}])).toBe(true)
    expect(shouldSyncFiltersFromNameQuery('', 1, [{}])).toBe(false)
    expect(shouldSyncFiltersFromNameQuery('张三', 2, [{}])).toBe(false)
    expect(shouldSyncFiltersFromNameQuery('张三', 1, [])).toBe(false)
  })

  it('季度记录：year/quarter 直接取记录值，selectedMonth 置空', () => {
    const synced = syncFiltersFromRecord({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2025,
      quarter: 3
    })
    expect(synced).toEqual({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2025,
      month: null,
      quarter: 3,
      resultCategory: null,
      selectedMonth: ''
    })
  })

  it('月度记录：selectedMonth 拼回 yyyy-MM，缺失按当前时间兜底（旧 :352-360）', () => {
    const synced = syncFiltersFromRecord(
      { performanceCycle: 0, evaluationType: 0, year: 2026, month: 3 },
      new Date(2026, 4, 10)
    )
    expect(synced.selectedMonth).toBe('2026-03')
    const fallback = syncFiltersFromRecord(
      { performanceCycle: 0, evaluationType: 0 },
      new Date(2026, 4, 10)
    )
    expect(fallback.year).toBe(2026)
    expect(fallback.month).toBe(5)
    expect(fallback.selectedMonth).toBe('2026-05')

    // Jackson2Object 空串防御：year/month 为 '' 时不产出 0-00，按当前时间兜底
    const emptyStrFallback = syncFiltersFromRecord(
      { performanceCycle: 0, evaluationType: 0, year: '', month: '' },
      new Date(2026, 4, 10)
    )
    expect(emptyStrFallback.year).toBe(2026)
    expect(emptyStrFallback.month).toBe(5)
    expect(emptyStrFallback.selectedMonth).toBe('2026-05')

    const emptyQtrFallback = syncFiltersFromRecord({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: '',
      quarter: ''
    })
    expect(emptyQtrFallback.year).toBeNull()
    expect(emptyQtrFallback.quarter).toBeNull()
  })

  it('Jackson2Object 空串与字符串枚举归一：performanceCycle/evaluationType 为 "" | "1" 时精确转数值与分流', () => {
    // 字符串 '1' 归一为数字 1，精确命中季度分支（不因 '1' !== 1 错落入月度分支）
    const strQuarterly = syncFiltersFromRecord({
      performanceCycle: '1',
      evaluationType: '1',
      year: '2025',
      quarter: '3'
    })
    expect(strQuarterly).toEqual({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2025,
      month: null,
      quarter: 3,
      resultCategory: null,
      selectedMonth: ''
    })
    expect(typeof strQuarterly.performanceCycle).toBe('number')
    expect(typeof strQuarterly.evaluationType).toBe('number')

    // 季度 + evaluationType/year/quarter 为空串：evaluationType 兜底 SCORE(0)，year/quarter 为 null
    const strQtrEmpty = syncFiltersFromRecord({
      performanceCycle: '1',
      evaluationType: '',
      year: '',
      quarter: ''
    })
    expect(strQtrEmpty).toEqual({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.SCORE,
      year: null,
      month: null,
      quarter: null,
      resultCategory: null,
      selectedMonth: ''
    })

    // performanceCycle 为空串：兜底 MONTHLY(0)，evaluationType 为 '1' 归一为 GRADE(1)
    const emptyCycleMonthly = syncFiltersFromRecord(
      {
        performanceCycle: '',
        evaluationType: '1',
        year: '',
        month: ''
      },
      new Date(2026, 4, 10)
    )
    expect(emptyCycleMonthly).toEqual({
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2026,
      month: 5,
      quarter: null,
      resultCategory: null,
      selectedMonth: '2026-05'
    })

    // performanceCycle/evaluationType 均为空串 + 字符串年月
    const strMonthly = syncFiltersFromRecord({
      performanceCycle: '',
      evaluationType: '',
      year: '2025',
      month: '8'
    })
    expect(strMonthly).toEqual({
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
      evaluationType: EVALUATION_TYPE.SCORE,
      year: 2025,
      month: 8,
      quarter: null,
      resultCategory: null,
      selectedMonth: '2025-08'
    })
  })

  it('normalizeEnumNumber：防御 Number("") === 0 与空白/非法串，非零兜底不被 0 覆盖', () => {
    expect(normalizeEnumNumber('', 1)).toBe(1)
    expect(normalizeEnumNumber('   ', 1)).toBe(1)
    expect(normalizeEnumNumber(null, 1)).toBe(1)
    expect(normalizeEnumNumber(undefined, 1)).toBe(1)
    expect(normalizeEnumNumber('abc', 1)).toBe(1)
    expect(normalizeEnumNumber(0, 1)).toBe(0)
    expect(normalizeEnumNumber('0', 1)).toBe(0)
    expect(normalizeEnumNumber('1', 0)).toBe(1)
    expect(normalizeEnumNumber(1, 0)).toBe(1)
  })
})

describe('周期切换联动（旧 onCycleChange :408-426）', () => {
  it('切季度：等级制 + 当年 + 当前季度 + selectedMonth 空；resultCategory 不覆盖', () => {
    const patch = buildCycleSwitchPatch(PERFORMANCE_CYCLE.QUARTERLY, new Date(2026, 4, 10))
    expect(patch).toMatchObject({
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: 2026,
      month: null,
      quarter: 2,
      selectedMonth: ''
    })
    expect(patch.resultCategory).toBeUndefined()
  })

  it('切月度：分数制 + resultCategory 清空 + selectedMonth 当前月', () => {
    const patch = buildCycleSwitchPatch(PERFORMANCE_CYCLE.MONTHLY, new Date(2026, 0, 9))
    expect(patch).toMatchObject({
      performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
      evaluationType: EVALUATION_TYPE.SCORE,
      year: 2026,
      month: 1,
      quarter: null,
      resultCategory: null,
      selectedMonth: '2026-01'
    })
  })
})

describe('排序映射（旧 onHeadClicked :386-405 → el-table @sort-change）', () => {
  it('ascending/descending 映射 asc/desc，服务端参数名一致', () => {
    expect(mapSortChange(null, 'kpiScore', 'ascending')).toEqual({
      sortBy: 'kpiScore',
      sortOrder: 'asc'
    })
    expect(mapSortChange('kpiScore', 'kpiScore', 'descending')).toEqual({
      sortBy: 'kpiScore',
      sortOrder: 'desc'
    })
  })

  it('第三态取消：sortBy/sortOrder 双清空', () => {
    expect(mapSortChange('kpiScore', 'kpiScore', null)).toEqual({ sortBy: null, sortOrder: null })
  })

  it('点非排序列头：已有服务端排序时清空，否则不动（旧 else 分支）', () => {
    expect(clearServerSort('kpiScore')).toEqual({ sortBy: null, sortOrder: null })
    expect(clearServerSort(null)).toBeNull()
  })
})

describe('LI-046 等级回填转换（旧 :540-543）', () => {
  it('int 等级转字符串；字符串/空值不改动', () => {
    const data: EvaluationFormDataMap = { performance_evaluation_grade: 2 }
    normalizeGradeFieldValue(data)
    expect(data.performance_evaluation_grade).toBe('2')

    const strData: EvaluationFormDataMap = { performance_evaluation_grade: '3' }
    normalizeGradeFieldValue(strData)
    expect(strData.performance_evaluation_grade).toBe('3')

    const emptyData: EvaluationFormDataMap = { performance_evaluation_grade: null, other: 1 }
    normalizeGradeFieldValue(emptyData)
    expect(emptyData.performance_evaluation_grade).toBeNull()

    const missing: EvaluationFormDataMap = {}
    normalizeGradeFieldValue(missing)
    expect(Object.prototype.hasOwnProperty.call(missing, 'performance_evaluation_grade')).toBe(
      false
    )
  })
})

describe('文案映射（旧 :437-445）', () => {
  it('周期/内容结构/评价方式未命中显示 -', () => {
    expect(cycleText(0)).toBe('月度')
    expect(cycleText(1)).toBe('季度')
    expect(cycleText(undefined)).toBe('-')
    expect(contentTypeText(0)).toBe('指标评分表')
    expect(contentTypeText(1)).toBe('工作计划表')
    expect(contentTypeText(null)).toBe('-')
    expect(evaluationTypeText(0)).toBe('分数制')
    expect(evaluationTypeText(1)).toBe('等级制')
    expect(evaluationTypeText(undefined)).toBe('-')
  })
})
